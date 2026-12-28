// editor-3d/js/engine/mesh-edit.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  let editOverlayGroup = null;
  let boundObjId = null;

  function getActiveMesh() {
    const obj = State.getActiveObject();
    if (!obj || obj.type !== 'mesh' || !obj.data.meshData) return null;
    return { obj, md: obj.data.meshData };
  }

  function faceNormal(verts, face) {
    if (face.length < 3) return [0, 0, 1];
    const a = verts[face[0]];
    const b = verts[face[1]];
    const c = verts[face[2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  function faceCenter(verts, face) {
    let x = 0, y = 0, z = 0;
    for (const vi of face) {
      x += verts[vi][0];
      y += verts[vi][1];
      z += verts[vi][2];
    }
    const n = face.length || 1;
    return [x / n, y / n, z / n];
  }

  function ensureSelectionArrays(md) {
    if (!Array.isArray(md.selectedVerts)) md.selectedVerts = [];
    if (!Array.isArray(md.selectedEdges)) md.selectedEdges = [];
    if (!Array.isArray(md.selectedFaces)) md.selectedFaces = [];
  }

  function collectEdges(md) {
    const edgeSet = new Map();
    for (const f of md.faces) {
      for (let i = 0; i < f.length; i += 1) {
        const a = f[i];
        const b = f[(i + 1) % f.length];
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (!edgeSet.has(key)) edgeSet.set(key, [Math.min(a, b), Math.max(a, b)]);
      }
    }
    return Array.from(edgeSet.values());
  }

  function syncSelectionFromSubMode(md, subMode) {
    ensureSelectionArrays(md);
    if (subMode === 'face') {
      const vSet = new Set();
      md.selectedFaces.forEach((fi) => {
        (md.faces[fi] || []).forEach((vi) => vSet.add(vi));
      });
      md.selectedVerts = Array.from(vSet);
    } else if (subMode === 'edge') {
      const edges = collectEdges(md);
      const vSet = new Set();
      md.selectedEdges.forEach((ei) => {
        const e = edges[ei];
        if (e) { vSet.add(e[0]); vSet.add(e[1]); }
      });
      md.selectedVerts = Array.from(vSet);
    }
  }

  function rebuildEditOverlay() {
    if (!E3D.Viewport3D || typeof window.THREE === 'undefined') return;
    const scene = E3D.Viewport3D.getScene();
    if (!scene) return;
    if (editOverlayGroup) {
      scene.remove(editOverlayGroup);
      editOverlayGroup = null;
    }
    const s = State.get();
    if (s.mode !== 'edit') return;
    const active = getActiveMesh();
    if (!active) return;

    const { obj, md } = active;
    ensureSelectionArrays(md);
    const T = window.THREE;
    editOverlayGroup = new T.Group();
    editOverlayGroup.position.set(obj.location[0], obj.location[1], obj.location[2]);
    editOverlayGroup.rotation.set(
      Utils.degToRad(obj.rotation[0]),
      Utils.degToRad(obj.rotation[1]),
      Utils.degToRad(obj.rotation[2])
    );
    editOverlayGroup.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
    editOverlayGroup.renderOrder = 950;

    // Edges wireframe
    const edgePts = [];
    const edges = collectEdges(md);
    const selEdgeSet = new Set(md.selectedEdges);
    const selEdgePts = [];
    edges.forEach(([a, b], idx) => {
      const va = md.vertices[a];
      const vb = md.vertices[b];
      if (!va || !vb) return;
      if (selEdgeSet.has(idx)) {
        selEdgePts.push(va[0], va[1], va[2], vb[0], vb[1], vb[2]);
      } else {
        edgePts.push(va[0], va[1], va[2], vb[0], vb[1], vb[2]);
      }
    });
    if (edgePts.length) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(edgePts, 3));
      editOverlayGroup.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x151515 })));
    }
    if (selEdgePts.length) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(selEdgePts, 3));
      editOverlayGroup.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xffa62b })));
    }

    // Vertex dots
    if (s.meshSubMode === 'vertex' || md.selectedVerts.length > 0) {
      const selVSet = new Set(md.selectedVerts);
      const unselPos = [];
      const selPos = [];
      md.vertices.forEach((v, i) => {
        if (selVSet.has(i)) selPos.push(v[0], v[1], v[2]);
        else unselPos.push(v[0], v[1], v[2]);
      });
      if (unselPos.length) {
        const pg = new T.BufferGeometry();
        pg.setAttribute('position', new T.Float32BufferAttribute(unselPos, 3));
        editOverlayGroup.add(new T.Points(pg, new T.PointsMaterial({ color: 0x050505, size: 5, sizeAttenuation: false })));
      }
      if (selPos.length) {
        const pg = new T.BufferGeometry();
        pg.setAttribute('position', new T.Float32BufferAttribute(selPos, 3));
        editOverlayGroup.add(new T.Points(pg, new T.PointsMaterial({ color: 0xffa62b, size: 7, sizeAttenuation: false })));
      }
    }

    // Face highlight & normals
    if (md.selectedFaces.length > 0) {
      const triPos = [];
      for (const fi of md.selectedFaces) {
        const f = md.faces[fi];
        if (!f || f.length < 3) continue;
        for (let i = 1; i < f.length - 1; i += 1) {
          const v0 = md.vertices[f[0]];
          const v1 = md.vertices[f[i]];
          const v2 = md.vertices[f[i + 1]];
          triPos.push(v0[0], v0[1], v0[2], v1[0], v1[1], v1[2], v2[0], v2[1], v2[2]);
        }
      }
      if (triPos.length) {
        const fg = new T.BufferGeometry();
        fg.setAttribute('position', new T.Float32BufferAttribute(triPos, 3));
        const fm = new T.MeshBasicMaterial({
          color: 0xff9822,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
          side: T.DoubleSide
        });
        editOverlayGroup.add(new T.Mesh(fg, fm));
      }
    }

    if (s.viewport.showNormals) {
      const nPts = [];
      for (const f of md.faces) {
        const c = faceCenter(md.vertices, f);
        const n = faceNormal(md.vertices, f);
        nPts.push(c[0], c[1], c[2], c[0] + n[0] * 0.35, c[1] + n[1] * 0.35, c[2] + n[2] * 0.35);
      }
      const ng = new T.BufferGeometry();
      ng.setAttribute('position', new T.Float32BufferAttribute(nPts, 3));
      editOverlayGroup.add(new T.LineSegments(ng, new T.LineBasicMaterial({ color: 0x3ec6ff })));
    }

    scene.add(editOverlayGroup);
    boundObjId = obj.id;
  }

  function finishEditOp(obj, title, params = {}) {
    State.setLastOperation({ title, params });
    Events.emit('object:rebuilt', { id: obj.id });
    rebuildEditOverlay();
  }

  const MeshEdit = {
    init() {
      Events.on('mode:changed', rebuildEditOverlay);
      Events.on('meshSubMode:changed', rebuildEditOverlay);
      Events.on('selection:changed', rebuildEditOverlay);
      Events.on('object:rebuilt', () => {
        if (State.get().mode === 'edit') rebuildEditOverlay();
      });
      Events.on('viewport:changed', () => {
        if (State.get().mode === 'edit') rebuildEditOverlay();
      });
    },

    rebuildEditOverlay,

    selectAll(toggle = true) {
      const active = getActiveMesh();
      if (!active) return;
      const { md } = active;
      ensureSelectionArrays(md);
      const edges = collectEdges(md);
      const allSelected = md.selectedVerts.length === md.vertices.length && md.vertices.length > 0;
      if (toggle && allSelected) {
        md.selectedVerts = [];
        md.selectedEdges = [];
        md.selectedFaces = [];
      } else {
        md.selectedVerts = md.vertices.map((_, i) => i);
        md.selectedEdges = edges.map((_, i) => i);
        md.selectedFaces = md.faces.map((_, i) => i);
      }
      rebuildEditOverlay();
    },

    invertSelection() {
      const active = getActiveMesh();
      if (!active) return;
      const { md } = active;
      ensureSelectionArrays(md);
      const sub = State.get().meshSubMode;
      if (sub === 'face') {
        const s = new Set(md.selectedFaces);
        md.selectedFaces = md.faces.map((_, i) => i).filter((i) => !s.has(i));
      } else if (sub === 'edge') {
        const edges = collectEdges(md);
        const s = new Set(md.selectedEdges);
        md.selectedEdges = edges.map((_, i) => i).filter((i) => !s.has(i));
      } else {
        const s = new Set(md.selectedVerts);
        md.selectedVerts = md.vertices.map((_, i) => i).filter((i) => !s.has(i));
      }
      syncSelectionFromSubMode(md, sub);
      rebuildEditOverlay();
    },

    selectElementByRay(clientX, clientY, additive = false) {
      const active = getActiveMesh();
      const cam = E3D.Viewport3D && E3D.Viewport3D.getCamera();
      const cvs = document.getElementById('e3d-canvas');
      if (!active || !cam || !cvs || typeof window.THREE === 'undefined') return false;

      const { obj, md } = active;
      ensureSelectionArrays(md);
      const rect = cvs.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      const T = window.THREE;

      const modelMat = new T.Matrix4().compose(
        new T.Vector3(...obj.location),
        new T.Quaternion().setFromEuler(new T.Euler(
          Utils.degToRad(obj.rotation[0]),
          Utils.degToRad(obj.rotation[1]),
          Utils.degToRad(obj.rotation[2])
        )),
        new T.Vector3(...obj.scale)
      );

      const sub = State.get().meshSubMode;
      const projectPt = (pt) => {
        const v = new T.Vector3(pt[0], pt[1], pt[2]).applyMatrix4(modelMat).project(cam);
        return [(v.x * 0.5 + 0.5) * rect.width, (-v.y * 0.5 + 0.5) * rect.height, v.z];
      };

      if (sub === 'vertex') {
        let bestIdx = -1;
        let bestDist = 18;
        md.vertices.forEach((v, idx) => {
          const p = projectPt(v);
          const d = Math.hypot(p[0] - mx, p[1] - my);
          if (d < bestDist) { bestDist = d; bestIdx = idx; }
        });
        if (bestIdx >= 0) {
          if (additive) {
            md.selectedVerts = md.selectedVerts.includes(bestIdx)
              ? md.selectedVerts.filter((x) => x !== bestIdx)
              : [...md.selectedVerts, bestIdx];
          } else {
            md.selectedVerts = [bestIdx];
          }
          rebuildEditOverlay();
          return true;
        }
      } else if (sub === 'edge') {
        const edges = collectEdges(md);
        let bestIdx = -1;
        let bestDist = 20;
        edges.forEach(([a, b], idx) => {
          const va = md.vertices[a], vb = md.vertices[b];
          const mid = [(va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5];
          const p = projectPt(mid);
          const d = Math.hypot(p[0] - mx, p[1] - my);
          if (d < bestDist) { bestDist = d; bestIdx = idx; }
        });
        if (bestIdx >= 0) {
          if (additive) {
            md.selectedEdges = md.selectedEdges.includes(bestIdx)
              ? md.selectedEdges.filter((x) => x !== bestIdx)
              : [...md.selectedEdges, bestIdx];
          } else {
            md.selectedEdges = [bestIdx];
          }
          syncSelectionFromSubMode(md, 'edge');
          rebuildEditOverlay();
          return true;
        }
      } else if (sub === 'face') {
        let bestIdx = -1;
        let bestDist = 28;
        md.faces.forEach((f, idx) => {
          const c = faceCenter(md.vertices, f);
          const p = projectPt(c);
          const d = Math.hypot(p[0] - mx, p[1] - my);
          if (d < bestDist) { bestDist = d; bestIdx = idx; }
        });
        if (bestIdx >= 0) {
          if (additive) {
            md.selectedFaces = md.selectedFaces.includes(bestIdx)
              ? md.selectedFaces.filter((x) => x !== bestIdx)
              : [...md.selectedFaces, bestIdx];
          } else {
            md.selectedFaces = [bestIdx];
          }
          syncSelectionFromSubMode(md, 'face');
          rebuildEditOverlay();
          return true;
        }
      }
      return false;
    },

    extrudeFaces(distance = 0.4) {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      ensureSelectionArrays(md);
      const targetFaces = md.selectedFaces.length ? [...md.selectedFaces] : md.faces.map((_, i) => i);
      if (!targetFaces.length) return;

      State.pushUndo('Extrude Region');
      const newSelectedFaces = [];
      const newSelectedVerts = [];

      for (const fi of targetFaces) {
        const face = md.faces[fi];
        if (!face || face.length < 3) continue;
        const n = faceNormal(md.vertices, face);
        const newRing = [];
        for (const vi of face) {
          const v = md.vertices[vi];
          const nvIdx = md.vertices.length;
          md.vertices.push([v[0] + n[0] * distance, v[1] + n[1] * distance, v[2] + n[2] * distance]);
          newRing.push(nvIdx);
          newSelectedVerts.push(nvIdx);
        }
        // Create side quads
        for (let i = 0; i < face.length; i += 1) {
          const next = (i + 1) % face.length;
          md.faces.push([face[i], face[next], newRing[next], newRing[i]]);
        }
        // Cap extruded top face (replace original face in-place to keep surface manifold)
        md.faces[fi] = newRing;
        newSelectedFaces.push(fi);
      }
      md.selectedFaces = newSelectedFaces;
      md.selectedVerts = newSelectedVerts;
      finishEditOp(obj, 'Extrude Region', { distance });
    },

    insetFaces(thickness = 0.2, depth = 0) {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      ensureSelectionArrays(md);
      const targetFaces = md.selectedFaces.length ? [...md.selectedFaces] : md.faces.map((_, i) => i);
      if (!targetFaces.length) return;

      State.pushUndo('Inset Faces');
      const t = Utils.clamp(thickness, 0.01, 0.95);
      const newSelectedFaces = [];

      for (const fi of targetFaces) {
        const face = md.faces[fi];
        if (!face || face.length < 3) continue;
        const c = faceCenter(md.vertices, face);
        const n = faceNormal(md.vertices, face);
        const innerRing = [];
        for (const vi of face) {
          const v = md.vertices[vi];
          const nvIdx = md.vertices.length;
          md.vertices.push([
            Utils.lerp(v[0], c[0], t) + n[0] * depth,
            Utils.lerp(v[1], c[1], t) + n[1] * depth,
            Utils.lerp(v[2], c[2], t) + n[2] * depth
          ]);
          innerRing.push(nvIdx);
        }
        for (let i = 0; i < face.length; i += 1) {
          const next = (i + 1) % face.length;
          md.faces.push([face[i], face[next], innerRing[next], innerRing[i]]);
        }
        md.faces[fi] = innerRing;
        newSelectedFaces.push(fi);
      }
      md.selectedFaces = newSelectedFaces;
      syncSelectionFromSubMode(md, 'face');
      finishEditOp(obj, 'Inset Faces', { thickness, depth });
    },

    subdivide(cuts = 1) {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      State.pushUndo('Subdivide');

      for (let iter = 0; iter < Math.max(1, cuts); iter += 1) {
        const edgeMidMap = new Map();
        const getMid = (a, b) => {
          const key = a < b ? `${a}_${b}` : `${b}_${a}`;
          if (edgeMidMap.has(key)) return edgeMidMap.get(key);
          const va = md.vertices[a], vb = md.vertices[b];
          const idx = md.vertices.length;
          md.vertices.push([(va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5]);
          edgeMidMap.set(key, idx);
          return idx;
        };

        const nextFaces = [];
        for (const face of md.faces) {
          if (face.length === 4) {
            const m0 = getMid(face[0], face[1]);
            const m1 = getMid(face[1], face[2]);
            const m2 = getMid(face[2], face[3]);
            const m3 = getMid(face[3], face[0]);
            const c = faceCenter(md.vertices, face);
            const ci = md.vertices.length;
            md.vertices.push(c);
            nextFaces.push([face[0], m0, ci, m3], [m0, face[1], m1, ci], [ci, m1, face[2], m2], [m3, ci, m2, face[3]]);
          } else if (face.length === 3) {
            const m0 = getMid(face[0], face[1]);
            const m1 = getMid(face[1], face[2]);
            const m2 = getMid(face[2], face[0]);
            nextFaces.push([face[0], m0, m2], [m0, face[1], m1], [m2, m1, face[2]], [m0, m1, m2]);
          } else {
            const c = faceCenter(md.vertices, face);
            const ci = md.vertices.length;
            md.vertices.push(c);
            for (let i = 0; i < face.length; i += 1) {
              nextFaces.push([face[i], face[(i + 1) % face.length], ci]);
            }
          }
        }
        md.faces = nextFaces;
      }
      md.selectedFaces = [];
      md.selectedVerts = [];
      finishEditOp(obj, 'Subdivide', { cuts });
    },

    bevelSelected(amount = 0.12) {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      State.pushUndo('Bevel');
      // Corner chamfer split on selected faces or all faces
      const targetSet = new Set(md.selectedFaces.length ? md.selectedFaces : md.faces.map((_, i) => i));
      const newFaces = [];
      const t = Utils.clamp(amount, 0.02, 0.45);
      md.faces.forEach((f, fi) => {
        if (!targetSet.has(fi) || f.length < 3) {
          newFaces.push(f);
          return;
        }
        const c = faceCenter(md.vertices, f);
        const n = faceNormal(md.vertices, f);
        const inner = f.map((vi) => {
          const v = md.vertices[vi];
          const idx = md.vertices.length;
          md.vertices.push([
            Utils.lerp(v[0], c[0], t) + n[0] * t * 0.5,
            Utils.lerp(v[1], c[1], t) + n[1] * t * 0.5,
            Utils.lerp(v[2], c[2], t) + n[2] * t * 0.5
          ]);
          return idx;
        });
        for (let i = 0; i < f.length; i += 1) {
          const next = (i + 1) % f.length;
          newFaces.push([f[i], f[next], inner[next], inner[i]]);
        }
        newFaces.push(inner);
      });
      md.faces = newFaces;
      finishEditOp(obj, 'Bevel', { amount });
    },

    triangulate() {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      State.pushUndo('Triangulate Faces');
      const tris = [];
      for (const f of md.faces) {
        for (let i = 1; i < f.length - 1; i += 1) {
          tris.push([f[0], f[i], f[i + 1]]);
        }
      }
      md.faces = tris;
      finishEditOp(obj, 'Triangulate');
    },

    flipNormals() {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      State.pushUndo('Flip Normals');
      const targets = md.selectedFaces.length ? new Set(md.selectedFaces) : null;
      md.faces = md.faces.map((f, i) => (!targets || targets.has(i) ? [...f].reverse() : f));
      finishEditOp(obj, 'Flip Normals');
    },

    recalculateNormals() {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      State.pushUndo('Recalculate Normals Outside');
      // Centroid radial outward check
      let cx = 0, cy = 0, cz = 0;
      md.vertices.forEach((v) => { cx += v[0]; cy += v[1]; cz += v[2]; });
      const n = md.vertices.length || 1;
      cx /= n; cy /= n; cz /= n;
      md.faces = md.faces.map((f) => {
        const fc = faceCenter(md.vertices, f);
        const fn = faceNormal(md.vertices, f);
        const dot = (fc[0] - cx) * fn[0] + (fc[1] - cy) * fn[1] + (fc[2] - cz) * fn[2];
        return dot < 0 ? [...f].reverse() : f;
      });
      finishEditOp(obj, 'Recalculate Normals');
    },

    mergeByDistance(threshold = 0.001) {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      State.pushUndo('Merge by Distance');
      const newVerts = [];
      const remap = new Array(md.vertices.length);
      let removed = 0;

      for (let i = 0; i < md.vertices.length; i += 1) {
        const v = md.vertices[i];
        let found = -1;
        for (let j = 0; j < newVerts.length; j += 1) {
          const u = newVerts[j];
          if (Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]) <= threshold) {
            found = j;
            break;
          }
        }
        if (found >= 0) {
          remap[i] = found;
          removed += 1;
        } else {
          remap[i] = newVerts.length;
          newVerts.push([...v]);
        }
      }

      md.vertices = newVerts;
      md.faces = md.faces
        .map((f) => {
          const mapped = f.map((vi) => remap[vi]);
          return mapped.filter((vi, idx) => vi !== mapped[(idx + 1) % mapped.length]);
        })
        .filter((f) => f.length >= 3);
      md.selectedVerts = [];
      md.selectedFaces = [];
      finishEditOp(obj, `Merge by Distance (${removed} removed)`, { threshold });
    },

    mergeAtCenter() {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      ensureSelectionArrays(md);
      if (md.selectedVerts.length < 2) return;
      State.pushUndo('Merge at Center');
      let cx = 0, cy = 0, cz = 0;
      for (const vi of md.selectedVerts) {
        cx += md.vertices[vi][0];
        cy += md.vertices[vi][1];
        cz += md.vertices[vi][2];
      }
      const len = md.selectedVerts.length;
      const centerIdx = md.selectedVerts[0];
      md.vertices[centerIdx] = [cx / len, cy / len, cz / len];
      const killSet = new Set(md.selectedVerts.slice(1));
      md.faces = md.faces
        .map((f) => f.map((vi) => (killSet.has(vi) ? centerIdx : vi)))
        .map((f) => f.filter((vi, i) => vi !== f[(i + 1) % f.length]))
        .filter((f) => f.length >= 3);
      md.selectedVerts = [centerIdx];
      finishEditOp(obj, 'Merge at Center');
    },

    deleteSelectedElements(kind = 'faces') {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      ensureSelectionArrays(md);
      State.pushUndo(`Delete ${kind}`);
      if (kind === 'faces' && md.selectedFaces.length) {
        const kill = new Set(md.selectedFaces);
        md.faces = md.faces.filter((_, i) => !kill.has(i));
        md.selectedFaces = [];
      } else if (md.selectedVerts.length) {
        const kill = new Set(md.selectedVerts);
        md.faces = md.faces.filter((f) => !f.some((vi) => kill.has(vi)));
        md.selectedVerts = [];
        md.selectedFaces = [];
      }
      finishEditOp(obj, `Delete ${kind}`);
    },

    smoothSelected(factor = 0.5, repeat = 1) {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      State.pushUndo('Smooth Vertices');
      const adj = md.vertices.map(() => new Set());
      for (const f of md.faces) {
        for (let i = 0; i < f.length; i += 1) {
          const a = f[i], b = f[(i + 1) % f.length];
          adj[a].add(b);
          adj[b].add(a);
        }
      }
      const selSet = md.selectedVerts.length ? new Set(md.selectedVerts) : null;
      for (let r = 0; r < repeat; r += 1) {
        const next = md.vertices.map((v) => [...v]);
        md.vertices.forEach((v, i) => {
          if (selSet && !selSet.has(i)) return;
          if (!adj[i].size) return;
          let ax = 0, ay = 0, az = 0;
          adj[i].forEach((ni) => {
            ax += md.vertices[ni][0];
            ay += md.vertices[ni][1];
            az += md.vertices[ni][2];
          });
          const c = adj[i].size;
          next[i][0] = Utils.lerp(v[0], ax / c, factor);
          next[i][1] = Utils.lerp(v[1], ay / c, factor);
          next[i][2] = Utils.lerp(v[2], az / c, factor);
        });
        md.vertices = next;
      }
      finishEditOp(obj, 'Smooth Vertices', { factor, repeat });
    },

    translateSelectedVertices(dx, dy, dz) {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      ensureSelectionArrays(md);
      if (!md.selectedVerts.length) return;
      const s = State.get();

      if (s.proportional.enabled && md.selectedVerts.length < md.vertices.length) {
        const radius = Math.max(0.05, s.proportional.radius || 1.0);
        const selSet = new Set(md.selectedVerts);
        md.vertices.forEach((v, i) => {
          if (selSet.has(i)) {
            v[0] += dx; v[1] += dy; v[2] += dz;
            return;
          }
          let minDist = Infinity;
          for (const si of md.selectedVerts) {
            const sv = md.vertices[si];
            const d = Math.hypot(v[0] - sv[0], v[1] - sv[1], v[2] - sv[2]);
            if (d < minDist) minDist = d;
          }
          if (minDist < radius) {
            const t = 1 - minDist / radius;
            const w = s.proportional.falloff === 'linear' ? t : t * t * (3 - 2 * t);
            v[0] += dx * w; v[1] += dy * w; v[2] += dz * w;
          }
        });
      } else {
        for (const vi of md.selectedVerts) {
          md.vertices[vi][0] += dx;
          md.vertices[vi][1] += dy;
          md.vertices[vi][2] += dz;
        }
      }
      Events.emit('object:rebuilt', { id: obj.id });
    },

    separateSelection() {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      ensureSelectionArrays(md);
      if (!md.selectedFaces.length) return;
      State.pushUndo('Separate Selection');
      const selSet = new Set(md.selectedFaces);
      const keepFaces = [];
      const sepFacesRaw = [];
      md.faces.forEach((f, i) => {
        if (selSet.has(i)) sepFacesRaw.push(f);
        else keepFaces.push(f);
      });
      if (!sepFacesRaw.length) return;

      const vRemap = new Map();
      const sepVerts = [];
      const sepFaces = sepFacesRaw.map((f) => f.map((vi) => {
        if (!vRemap.has(vi)) {
          vRemap.set(vi, sepVerts.length);
          sepVerts.push([...md.vertices[vi]]);
        }
        return vRemap.get(vi);
      }));

      md.faces = keepFaces;
      md.selectedFaces = [];
      const s = State.get();
      const newObj = State.createObjectRecord({
        name: State.uniqueName(`${obj.name}_Part`),
        type: 'mesh',
        location: [...obj.location],
        rotation: [...obj.rotation],
        scale: [...obj.scale],
        materialId: obj.materialId,
        data: { meshData: { vertices: sepVerts, faces: sepFaces, uvs: [], selectedVerts: [], selectedEdges: [], selectedFaces: [] } }
      });
      s.objects[newObj.id] = newObj;
      s.objectOrder.push(newObj.id);
      Events.emit('scene:changed');
    }
  };

  E3D.MeshEdit = MeshEdit;
})(window.Editor3D);
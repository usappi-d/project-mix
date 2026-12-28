// editor-3d/js/engine/mesh-edit.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  let editOverlayGroup = null;
  let toolPreviewGroup = null;

  function getActiveMesh() {
    const obj = State.getActiveObject();
    if (!obj || obj.type !== 'mesh' || !obj.data.meshData) return null;
    return { obj, md: obj.data.meshData };
  }

  function faceNormal(verts, face) {
    if (face.length < 3) return [0, 0, 1];
    const a = verts[face[0]], b = verts[face[1]], c = verts[face[2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  function faceCenter(verts, face) {
    let x = 0, y = 0, z = 0;
    for (const vi of face) { x += verts[vi][0]; y += verts[vi][1]; z += verts[vi][2]; }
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
        const a = f[i], b = f[(i + 1) % f.length];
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
      md.selectedFaces.forEach((fi) => (md.faces[fi] || []).forEach((vi) => vSet.add(vi)));
      md.selectedVerts = Array.from(vSet);
    } else if (subMode === 'edge') {
      const edges = collectEdges(md);
      const vSet = new Set();
      md.selectedEdges.forEach((ei) => { const e = edges[ei]; if (e) { vSet.add(e[0]); vSet.add(e[1]); } });
      md.selectedVerts = Array.from(vSet);
    }
  }

  function disposeGroup(grp) {
    if (!grp) return;
    grp.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    });
  }

  function clearToolPreview() {
    const scene = E3D.Viewport3D?.getScene();
    if (toolPreviewGroup && scene) {
      scene.remove(toolPreviewGroup);
      disposeGroup(toolPreviewGroup);
      toolPreviewGroup = null;
    }
  }

  function rebuildEditOverlay() {
    if (!E3D.Viewport3D || typeof window.THREE === 'undefined') return;
    const scene = E3D.Viewport3D.getScene();
    if (!scene) return;
    if (editOverlayGroup) {
      scene.remove(editOverlayGroup);
      disposeGroup(editOverlayGroup);
      editOverlayGroup = null;
    }
    const s = State.get();
    if (s.mode !== 'edit') {
      clearToolPreview();
      E3D.Viewport3D.renderNow?.();
      return;
    }
    const active = getActiveMesh();
    if (!active) return;

    const { obj, md } = active;
    ensureSelectionArrays(md);
    const T = window.THREE;
    editOverlayGroup = new T.Group();
    editOverlayGroup.position.set(obj.location[0], obj.location[1], obj.location[2]);
    editOverlayGroup.rotation.set(Utils.degToRad(obj.rotation[0]), Utils.degToRad(obj.rotation[1]), Utils.degToRad(obj.rotation[2]));
    editOverlayGroup.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
    editOverlayGroup.renderOrder = 950;

    const edgePts = [], selEdgePts = [];
    const edges = collectEdges(md), selEdgeSet = new Set(md.selectedEdges);
    edges.forEach(([a, b], idx) => {
      const va = md.vertices[a], vb = md.vertices[b];
      if (!va || !vb) return;
      if (selEdgeSet.has(idx)) selEdgePts.push(va[0], va[1], va[2], vb[0], vb[1], vb[2]);
      else edgePts.push(va[0], va[1], va[2], vb[0], vb[1], vb[2]);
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

    if (s.meshSubMode === 'vertex' || md.selectedVerts.length > 0) {
      const selVSet = new Set(md.selectedVerts), unselPos = [], selPos = [];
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

    if (md.selectedFaces.length > 0) {
      const triPos = [];
      for (const fi of md.selectedFaces) {
        const f = md.faces[fi];
        if (!f || f.length < 3) continue;
        for (let i = 1; i < f.length - 1; i += 1) {
          const v0 = md.vertices[f[0]], v1 = md.vertices[f[i]], v2 = md.vertices[f[i + 1]];
          triPos.push(v0[0], v0[1], v0[2], v1[0], v1[1], v1[2], v2[0], v2[1], v2[2]);
        }
      }
      if (triPos.length) {
        const fg = new T.BufferGeometry();
        fg.setAttribute('position', new T.Float32BufferAttribute(triPos, 3));
        editOverlayGroup.add(new T.Mesh(fg, new T.MeshBasicMaterial({
          color: 0xff9822, transparent: true, opacity: 0.34, depthWrite: false, side: T.DoubleSide
        })));
      }
    }

    if (s.viewport.showNormals) {
      const nPts = [];
      for (const f of md.faces) {
        const c = faceCenter(md.vertices, f), n = faceNormal(md.vertices, f);
        nPts.push(c[0], c[1], c[2], c[0] + n[0] * 0.35, c[1] + n[1] * 0.35, c[2] + n[2] * 0.35);
      }
      const ng = new T.BufferGeometry();
      ng.setAttribute('position', new T.Float32BufferAttribute(nPts, 3));
      editOverlayGroup.add(new T.LineSegments(ng, new T.LineBasicMaterial({ color: 0x3ec6ff })));
    }

    scene.add(editOverlayGroup);
  }

  function finishEditOp(obj, title, params = {}) {
    State.setLastOperation({ title, params });
    Events.emit('object:rebuilt', { id: obj.id });
    rebuildEditOverlay();
  }

  function sliceMeshByLocalPlane(md, planePt, planeNorm) {
    const nx = planeNorm[0], ny = planeNorm[1], nz = planeNorm[2];
    const signedDist = (v) => (v[0] - planePt[0]) * nx + (v[1] - planePt[1]) * ny + (v[2] - planePt[2]) * nz;
    const edgeVertCache = new Map();
    const getSplitVert = (a, b, da, db) => {
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (edgeVertCache.has(key)) return edgeVertCache.get(key);
      const t = da / (da - db), va = md.vertices[a], vb = md.vertices[b], idx = md.vertices.length;
      md.vertices.push([Utils.lerp(va[0], vb[0], t), Utils.lerp(va[1], vb[1], t), Utils.lerp(va[2], vb[2], t)]);
      edgeVertCache.set(key, idx);
      return idx;
    };

    const nextFaces = [], newCutVerts = [];
    for (const face of md.faces) {
      if (face.length < 3) continue;
      const dists = face.map((vi) => signedDist(md.vertices[vi]));
      if (!dists.some((d) => d > 1e-5) || !dists.some((d) => d < -1e-5)) { nextFaces.push(face); continue; }
      const posPoly = [], negPoly = [];
      for (let i = 0; i < face.length; i += 1) {
        const curV = face[i], nextV = face[(i + 1) % face.length];
        const dc = dists[i], dn = dists[(i + 1) % face.length];
        if (dc >= -1e-5) posPoly.push(curV);
        if (dc <= 1e-5) negPoly.push(curV);
        if ((dc > 1e-5 && dn < -1e-5) || (dc < -1e-5 && dn > 1e-5)) {
          const sv = getSplitVert(curV, nextV, dc, dn);
          posPoly.push(sv); negPoly.push(sv); newCutVerts.push(sv);
        }
      }
      if (posPoly.length >= 3) nextFaces.push(posPoly);
      if (negPoly.length >= 3) nextFaces.push(negPoly);
    }
    md.faces = nextFaces;
    return Array.from(new Set(newCutVerts));
  }

  function computeMeshAxisBounds(md, axisIdx) {
    let min = Infinity, max = -Infinity;
    for (const v of md.vertices) {
      if (v[axisIdx] < min) min = v[axisIdx];
      if (v[axisIdx] > max) max = v[axisIdx];
    }
    return { min, max };
  }

  const MeshEdit = {
    init() {
      Events.on('mode:changed', rebuildEditOverlay);
      Events.on('meshSubMode:changed', rebuildEditOverlay);
      Events.on('selection:changed', rebuildEditOverlay);
      Events.on('object:rebuilt', () => { if (State.get().mode === 'edit') rebuildEditOverlay(); });
      Events.on('viewport:changed', () => { if (State.get().mode === 'edit') rebuildEditOverlay(); });
    },

    rebuildEditOverlay,
    clearToolPreview,

    getSelectionPivotAndNormal(obj) {
      const md = obj && obj.data && obj.data.meshData;
      if (!md) return null;
      ensureSelectionArrays(md);
      const selVerts = md.selectedVerts.length ? md.selectedVerts : md.vertices.map((_, i) => i);
      if (!selVerts.length) return null;
      let px = 0, py = 0, pz = 0;
      selVerts.forEach((vi) => { const v = md.vertices[vi]; if (v) { px += v[0]; py += v[1]; pz += v[2]; } });
      px /= selVerts.length; py /= selVerts.length; pz /= selVerts.length;

      let nx = 0, ny = 0, nz = 0;
      const targetFaces = md.selectedFaces.length ? md.selectedFaces : md.faces.map((_, i) => i);
      targetFaces.forEach((fi) => {
        const f = md.faces[fi];
        if (!f) return;
        const n = faceNormal(md.vertices, f);
        nx += n[0]; ny += n[1]; nz += n[2];
      });
      const len = Math.hypot(nx, ny, nz);
      const normalLocal = len > 1e-4 ? [nx / len, ny / len, nz / len] : [0, 0, 1];
      return { pivotLocal: [px, py, pz], normalLocal, hasExplicitSelection: md.selectedVerts.length > 0 || md.selectedFaces.length > 0 };
    },

    // Non-destructive interactive preview for drag-driven active tools (shrink_fatten, smooth, shear, spin, etc.)
    applyInteractiveToolPreview(obj, baseMd, toolId, amount) {
      const md = Utils.deepClone(baseMd);
      ensureSelectionArrays(md);
      const selSet = md.selectedVerts.length ? new Set(md.selectedVerts) : null;

      if (toolId === 'shrink_fatten' || toolId === 'push_pull') {
        const vNorms = md.vertices.map(() => [0, 0, 0]);
        for (const f of md.faces) {
          const n = faceNormal(md.vertices, f);
          for (const vi of f) { vNorms[vi][0] += n[0]; vNorms[vi][1] += n[1]; vNorms[vi][2] += n[2]; }
        }
        md.vertices.forEach((v, i) => {
          if (selSet && !selSet.has(i)) return;
          const vn = vNorms[i], len = Math.hypot(vn[0], vn[1], vn[2]) || 1;
          v[0] += (vn[0] / len) * amount; v[1] += (vn[1] / len) * amount; v[2] += (vn[2] / len) * amount;
        });
      } else if (toolId === 'shear') {
        md.vertices.forEach((v, i) => { if (!selSet || selSet.has(i)) v[0] += v[2] * amount; });
      } else if (toolId === 'to_sphere') {
        const fac = Utils.clamp(Math.abs(amount), 0, 1);
        let cx = 0, cy = 0, cz = 0, cnt = 0, avgR = 0;
        md.vertices.forEach((v, i) => { if (!selSet || selSet.has(i)) { cx += v[0]; cy += v[1]; cz += v[2]; cnt += 1; } });
        if (cnt > 0) {
          cx /= cnt; cy /= cnt; cz /= cnt;
          md.vertices.forEach((v, i) => { if (!selSet || selSet.has(i)) avgR += Math.hypot(v[0] - cx, v[1] - cy, v[2] - cz); });
          avgR = (avgR / cnt) || 1;
          md.vertices.forEach((v, i) => {
            if (selSet && !selSet.has(i)) return;
            const dx = v[0] - cx, dy = v[1] - cy, dz = v[2] - cz, d = Math.hypot(dx, dy, dz) || 1;
            v[0] = Utils.lerp(v[0], cx + (dx / d) * avgR, fac);
            v[1] = Utils.lerp(v[1], cy + (dy / d) * avgR, fac);
            v[2] = Utils.lerp(v[2], cz + (dz / d) * avgR, fac);
          });
        }
      } else if (toolId === 'smooth') {
        const fac = Utils.clamp(Math.abs(amount), 0, 1);
        const adj = md.vertices.map(() => new Set());
        for (const f of md.faces) for (let i = 0; i < f.length; i += 1) {
          adj[f[i]].add(f[(i + 1) % f.length]); adj[f[(i + 1) % f.length]].add(f[i]);
        }
        const next = md.vertices.map((v) => [...v]);
        md.vertices.forEach((v, i) => {
          if ((selSet && !selSet.has(i)) || !adj[i].size) return;
          let ax = 0, ay = 0, az = 0;
          adj[i].forEach((ni) => { ax += md.vertices[ni][0]; ay += md.vertices[ni][1]; az += md.vertices[ni][2]; });
          const c = adj[i].size;
          next[i] = [Utils.lerp(v[0], ax / c, fac), Utils.lerp(v[1], ay / c, fac), Utils.lerp(v[2], az / c, fac)];
        });
        md.vertices = next;
      } else if (toolId === 'randomize') {
        const amp = Math.abs(amount) * 0.5;
        md.vertices.forEach((v, i) => {
          if (selSet && !selSet.has(i)) return;
          const h1 = Math.sin(i * 12.9898) * 43758.5453;
          const h2 = Math.sin(i * 78.233) * 43758.5453;
          const h3 = Math.sin(i * 45.164) * 43758.5453;
          v[0] += ((h1 - Math.floor(h1)) - 0.5) * amp;
          v[1] += ((h2 - Math.floor(h2)) - 0.5) * amp;
          v[2] += ((h3 - Math.floor(h3)) - 0.5) * amp;
        });
      } else if (toolId === 'spin') {
        const targetFaces = md.selectedFaces.length ? [...md.selectedFaces] : (md.faces[0] ? [0] : []);
        const steps = 6;
        const angStep = Utils.degToRad((amount * 90) / steps);
        for (const fi of targetFaces) {
          let curFace = md.faces[fi];
          for (let s = 1; s <= steps; s += 1) {
            const a = angStep * s, cos = Math.cos(a), sin = Math.sin(a);
            const nextRing = curFace.map((vi) => {
              const v = md.vertices[vi], idx = md.vertices.length;
              md.vertices.push([v[0] * cos - v[1] * sin, v[0] * sin + v[1] * cos, v[2]]);
              return idx;
            });
            for (let i = 0; i < curFace.length; i += 1) {
              const nx = (i + 1) % curFace.length;
              md.faces.push([curFace[i], curFace[nx], nextRing[nx], nextRing[i]]);
            }
            curFace = nextRing;
          }
        }
      } else if (toolId === 'rip') {
        const targetFaces = md.selectedFaces.length ? md.selectedFaces : [];
        for (const fi of targetFaces) {
          const f = md.faces[fi];
          if (!f) continue;
          md.faces[fi] = f.map((vi) => {
            const v = md.vertices[vi], idx = md.vertices.length;
            md.vertices.push([v[0], v[1], v[2] + amount]);
            return idx;
          });
        }
      }

      obj.data.meshData = md;
      Events.emit('object:rebuilt', { id: obj.id });
    },

    showPreviewLines(obj, localSegmentPairs, colorHex = 0xffa62b) {
      clearToolPreview();
      const scene = E3D.Viewport3D?.getScene();
      if (!scene || !obj || !localSegmentPairs.length || typeof window.THREE === 'undefined') return;
      const T = window.THREE;
      toolPreviewGroup = new T.Group();
      toolPreviewGroup.position.set(obj.location[0], obj.location[1], obj.location[2]);
      toolPreviewGroup.rotation.set(Utils.degToRad(obj.rotation[0]), Utils.degToRad(obj.rotation[1]), Utils.degToRad(obj.rotation[2]));
      toolPreviewGroup.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
      toolPreviewGroup.renderOrder = 995;

      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(localSegmentPairs, 3));
      toolPreviewGroup.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: colorHex, depthTest: false })));
      scene.add(toolPreviewGroup);
    },

    buildLoopCutPreviewSegments(md, axisIdx, cuts, slide) {
      const { min, max } = computeMeshAxisBounds(md, axisIdx);
      const span = max - min;
      if (span < 1e-4) return { segs: [] };
      const segs = [];
      for (let c = 1; c <= cuts; c += 1) {
        const baseT = c / (cuts + 1);
        const t = Utils.clamp(baseT + slide * (0.45 / (cuts + 1)), 0.02, 0.98);
        const planeVal = min + span * t;
        for (const f of md.faces) {
          const hitPts = [];
          for (let i = 0; i < f.length; i += 1) {
            const va = md.vertices[f[i]], vb = md.vertices[f[(i + 1) % f.length]];
            const da = va[axisIdx] - planeVal, db = vb[axisIdx] - planeVal;
            if ((da > 1e-5 && db < -1e-5) || (da < -1e-5 && db > 1e-5)) {
              const frac = da / (da - db);
              hitPts.push([Utils.lerp(va[0], vb[0], frac), Utils.lerp(va[1], vb[1], frac), Utils.lerp(va[2], vb[2], frac)]);
            }
          }
          if (hitPts.length >= 2) segs.push(hitPts[0][0], hitPts[0][1], hitPts[0][2], hitPts[1][0], hitPts[1][1], hitPts[1][2]);
        }
      }
      return { segs };
    },

    applyLoopCut(axisIdx = 0, cuts = 1, slide = 0) {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      const { min, max } = computeMeshAxisBounds(md, axisIdx);
      const span = max - min;
      if (span < 1e-4) return;
      State.pushUndo('Loop Cut and Slide');
      const norm = [axisIdx === 0 ? 1 : 0, axisIdx === 1 ? 1 : 0, axisIdx === 2 ? 1 : 0];
      let lastCutVerts = [];
      for (let c = 1; c <= cuts; c += 1) {
        const baseT = c / (cuts + 1);
        const t = Utils.clamp(baseT + slide * (0.45 / (cuts + 1)), 0.02, 0.98);
        const pt = [0, 0, 0];
        pt[axisIdx] = min + span * t;
        lastCutVerts = sliceMeshByLocalPlane(md, pt, norm);
      }
      md.selectedVerts = lastCutVerts;
      clearToolPreview();
      finishEditOp(obj, 'Loop Cut', { cuts, slide: Utils.formatNumber(slide, 2) });
    },

    applyKnifeCut(localP1, localP2, localViewDir) {
      const active = getActiveMesh();
      if (!active) return;
      const { obj, md } = active;
      const T = window.THREE;
      const edgeDir = new T.Vector3(localP2[0] - localP1[0], localP2[1] - localP1[1], localP2[2] - localP1[2]);
      if (edgeDir.length() < 1e-4) return;
      const vDir = new T.Vector3(...localViewDir).normalize();
      const normal = new T.Vector3().crossVectors(edgeDir, vDir).normalize();
      if (normal.length() < 1e-4) return;
      State.pushUndo('Knife Cut');
      md.selectedVerts = sliceMeshByLocalPlane(md, localP1, [normal.x, normal.y, normal.z]);
      clearToolPreview();
      finishEditOp(obj, 'Knife Cut');
    },

    selectAll(toggle = true) {
      const active = getActiveMesh();
      if (!active) return;
      const { md } = active;
      ensureSelectionArrays(md);
      const edges = collectEdges(md);
      const allSelected = md.selectedVerts.length === md.vertices.length && md.vertices.length > 0;
      if (toggle && allSelected) { md.selectedVerts = []; md.selectedEdges = []; md.selectedFaces = []; }
      else { md.selectedVerts = md.vertices.map((_, i) => i); md.selectedEdges = edges.map((_, i) => i); md.selectedFaces = md.faces.map((_, i) => i); }
      rebuildEditOverlay();
    },

    invertSelection() {
      const active = getActiveMesh();
      if (!active) return;
      const { md } = active;
      ensureSelectionArrays(md);
      const sub = State.get().meshSubMode;
      if (sub === 'face') {
        const s = new Set(md.selectedFaces); md.selectedFaces = md.faces.map((_, i) => i).filter((i) => !s.has(i));
      } else if (sub === 'edge') {
        const edges = collectEdges(md), s = new Set(md.selectedEdges); md.selectedEdges = edges.map((_, i) => i).filter((i) => !s.has(i));
      } else {
        const s = new Set(md.selectedVerts); md.selectedVerts = md.vertices.map((_, i) => i).filter((i) => !s.has(i));
      }
      syncSelectionFromSubMode(md, sub);
      rebuildEditOverlay();
    },

    selectElementByRay(clientX, clientY, additive = false) {
      const active = getActiveMesh();
      const cam = E3D.Viewport3D?.getCamera();
      const cvs = document.getElementById('e3d-canvas');
      if (!active || !cam || !cvs || typeof window.THREE === 'undefined') return false;
      const { obj, md } = active;
      ensureSelectionArrays(md);
      const rect = cvs.getBoundingClientRect();
      const mx = clientX - rect.left, my = clientY - rect.top, T = window.THREE;

      const modelMat = new T.Matrix4().compose(
        new T.Vector3(...obj.location),
        new T.Quaternion().setFromEuler(new T.Euler(Utils.degToRad(obj.rotation[0]), Utils.degToRad(obj.rotation[1]), Utils.degToRad(obj.rotation[2]))),
        new T.Vector3(...obj.scale)
      );

      const sub = State.get().meshSubMode;
      const projectPt = (pt) => {
        const v = new T.Vector3(pt[0], pt[1], pt[2]).applyMatrix4(modelMat).project(cam);
        return [(v.x * 0.5 + 0.5) * rect.width, (-v.y * 0.5 + 0.5) * rect.height, v.z];
      };

      if (sub === 'vertex') {
        let bestIdx = -1, bestDist = 20;
        md.vertices.forEach((v, idx) => { const d = Math.hypot(projectPt(v)[0] - mx, projectPt(v)[1] - my); if (d < bestDist) { bestDist = d; bestIdx = idx; } });
        if (bestIdx >= 0) {
          md.selectedVerts = additive ? (md.selectedVerts.includes(bestIdx) ? md.selectedVerts.filter((x) => x !== bestIdx) : [...md.selectedVerts, bestIdx]) : [bestIdx];
          rebuildEditOverlay(); return true;
        }
      } else if (sub === 'edge') {
        const edges = collectEdges(md);
        let bestIdx = -1, bestDist = 22;
        edges.forEach(([a, b], idx) => {
          const va = md.vertices[a], vb = md.vertices[b];
          const p = projectPt([(va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5]);
          const d = Math.hypot(p[0] - mx, p[1] - my);
          if (d < bestDist) { bestDist = d; bestIdx = idx; }
        });
        if (bestIdx >= 0) {
          md.selectedEdges = additive ? (md.selectedEdges.includes(bestIdx) ? md.selectedEdges.filter((x) => x !== bestIdx) : [...md.selectedEdges, bestIdx]) : [bestIdx];
          syncSelectionFromSubMode(md, 'edge'); rebuildEditOverlay(); return true;
        }
      } else if (sub === 'face') {
        const ndc = new T.Vector2((mx / rect.width) * 2 - 1, -(my / rect.height) * 2 + 1);
        const rc = new T.Raycaster();
        rc.setFromCamera(ndc, cam);
        rc.ray.applyMatrix4(modelMat.clone().invert());
        let bestIdx = -1, bestRayDist = Infinity;
        md.faces.forEach((f, idx) => {
          if (f.length < 3) return;
          for (let i = 1; i < f.length - 1; i += 1) {
            const hitPt = new T.Vector3();
            if (rc.ray.intersectTriangle(new T.Vector3(...md.vertices[f[0]]), new T.Vector3(...md.vertices[f[i]]), new T.Vector3(...md.vertices[f[i + 1]]), false, hitPt)) {
              const d = rc.ray.origin.distanceTo(hitPt);
              if (d < bestRayDist) { bestRayDist = d; bestIdx = idx; }
            }
          }
        });
        if (bestIdx >= 0) {
          md.selectedFaces = additive ? (md.selectedFaces.includes(bestIdx) ? md.selectedFaces.filter((x) => x !== bestIdx) : [...md.selectedFaces, bestIdx]) : [bestIdx];
          syncSelectionFromSubMode(md, 'face'); rebuildEditOverlay(); return true;
        }
      }
      return false;
    },

    applyModalVertexTransform(obj, snapshot, type, payload) {
      const md = obj.data.meshData, { baseVerts, selVerts, pivotLocal } = snapshot;
      if (!md || !selVerts.length) return;
      const s = State.get(), selSet = new Set(selVerts), radius = Math.max(0.05, s.proportional.radius || 1.0);

      const getWeight = (vi) => {
        if (selSet.has(vi)) return 1.0;
        if (!s.proportional.enabled) return 0;
        const bv = baseVerts[vi];
        let minDist = Infinity;
        for (const si of selVerts) { const sv = baseVerts[si]; const d = Math.hypot(bv[0] - sv[0], bv[1] - sv[1], bv[2] - sv[2]); if (d < minDist) minDist = d; }
        if (minDist >= radius) return 0;
        const t = 1 - minDist / radius;
        return s.proportional.falloff === 'linear' ? t : t * t * (3 - 2 * t);
      };

      for (let i = 0; i < baseVerts.length; i += 1) {
        const w = getWeight(i), bv = baseVerts[i];
        if (w <= 0) { md.vertices[i] = [bv[0], bv[1], bv[2]]; continue; }
        if (type === 'move') md.vertices[i] = [bv[0] + payload[0] * w, bv[1] + payload[1] * w, bv[2] + payload[2] * w];
        else if (type === 'rotate') {
          const ang = Utils.degToRad(payload.deg * w), cos = Math.cos(ang), sin = Math.sin(ang);
          const px = bv[0] - pivotLocal[0], py = bv[1] - pivotLocal[1], pz = bv[2] - pivotLocal[2];
          let rx = px, ry = py, rz = pz;
          if (payload.axis === 'x') { ry = py * cos - pz * sin; rz = py * sin + pz * cos; }
          else if (payload.axis === 'y') { rx = px * cos + pz * sin; rz = -px * sin + pz * cos; }
          else { rx = px * cos - py * sin; ry = px * sin + py * cos; }
          md.vertices[i] = [pivotLocal[0] + rx, pivotLocal[1] + ry, pivotLocal[2] + rz];
        } else if (type === 'scale') {
          const f = Utils.lerp(1, payload.factor, w), ax = payload.axis;
          const sx = (!ax || ax.includes('x')) ? f : 1, sy = (!ax || ax.includes('y')) ? f : 1, sz = (!ax || ax.includes('z')) ? f : 1;
          md.vertices[i] = [pivotLocal[0] + (bv[0] - pivotLocal[0]) * sx, pivotLocal[1] + (bv[1] - pivotLocal[1]) * sy, pivotLocal[2] + (bv[2] - pivotLocal[2]) * sz];
        }
      }
      Events.emit('object:rebuilt', { id: obj.id });
    },

    prepareExtrudeZero() {
      const active = getActiveMesh();
      if (!active) return null;
      const { obj, md } = active;
      ensureSelectionArrays(md);
      const targetFaces = md.selectedFaces.length ? [...md.selectedFaces] : md.faces.map((_, i) => i);
      if (!targetFaces.length) return null;

      State.pushUndo('Extrude Region');
      const newSelectedFaces = [], newSelectedVerts = [];
      let avgNx = 0, avgNy = 0, avgNz = 0;

      for (const fi of targetFaces) {
        const face = md.faces[fi];
        if (!face || face.length < 3) continue;
        const n = faceNormal(md.vertices, face);
        avgNx += n[0]; avgNy += n[1]; avgNz += n[2];
        const newRing = face.map((vi) => {
          const v = md.vertices[vi], nvIdx = md.vertices.length;
          md.vertices.push([v[0], v[1], v[2]]);
          newSelectedVerts.push(nvIdx);
          return nvIdx;
        });
        for (let i = 0; i < face.length; i += 1) {
          const next = (i + 1) % face.length;
          md.faces.push([face[i], face[next], newRing[next], newRing[i]]);
        }
        md.faces[fi] = newRing;
        newSelectedFaces.push(fi);
      }
      const len = Math.hypot(avgNx, avgNy, avgNz) || 1;
      md.selectedFaces = newSelectedFaces;
      md.selectedVerts = newSelectedVerts;
      Events.emit('object:rebuilt', { id: obj.id });
      rebuildEditOverlay();
      return [avgNx / len, avgNy / len, avgNz / len];
    },

    beginModalExtrude() {
      const n = MeshEdit.prepareExtrudeZero();
      if (n) E3D.Viewport3D?.startModalTransform('extrude', { normal: n });
    },

    beginModalInset() {
      const active = getActiveMesh();
      if (!active || !active.md.faces.length) return;
      ensureSelectionArrays(active.md);
      State.pushUndo('Inset Faces');
      E3D.Viewport3D?.startModalTransform('inset', { baseMeshData: Utils.deepClone(active.md) });
    },

    applyInsetPreview(obj, baseMd, thickness = 0.2, depth = 0) {
      const md = Utils.deepClone(baseMd);
      ensureSelectionArrays(md);
      const targetFaces = md.selectedFaces.length ? [...md.selectedFaces] : md.faces.map((_, i) => i);
      const t = Utils.clamp(thickness, 0.01, 0.95), newSelectedFaces = [];
      for (const fi of targetFaces) {
        const face = md.faces[fi];
        if (!face || face.length < 3) continue;
        const c = faceCenter(md.vertices, face), n = faceNormal(md.vertices, face);
        const innerRing = face.map((vi) => {
          const v = md.vertices[vi], nvIdx = md.vertices.length;
          md.vertices.push([Utils.lerp(v[0], c[0], t) + n[0] * depth, Utils.lerp(v[1], c[1], t) + n[1] * depth, Utils.lerp(v[2], c[2], t) + n[2] * depth]);
          return nvIdx;
        });
        for (let i = 0; i < face.length; i += 1) { const nx = (i + 1) % face.length; md.faces.push([face[i], face[nx], innerRing[nx], innerRing[i]]); }
        md.faces[fi] = innerRing;
        newSelectedFaces.push(fi);
      }
      md.selectedFaces = newSelectedFaces;
      syncSelectionFromSubMode(md, 'face');
      obj.data.meshData = md;
      Events.emit('object:rebuilt', { id: obj.id });
    },

    beginModalBevel() {
      const active = getActiveMesh();
      if (!active || !active.md.faces.length) return;
      ensureSelectionArrays(active.md);
      State.pushUndo('Bevel');
      E3D.Viewport3D?.startModalTransform('bevel', { baseMeshData: Utils.deepClone(active.md) });
    },

    applyBevelPreview(obj, baseMd, amount = 0.12) {
      const md = Utils.deepClone(baseMd);
      ensureSelectionArrays(md);
      const targetSet = new Set(md.selectedFaces.length ? md.selectedFaces : md.faces.map((_, i) => i));
      const newFaces = [], t = Utils.clamp(amount, 0.01, 0.45);
      md.faces.forEach((f, fi) => {
        if (!targetSet.has(fi) || f.length < 3) { newFaces.push(f); return; }
        const c = faceCenter(md.vertices, f), n = faceNormal(md.vertices, f);
        const inner = f.map((vi) => {
          const v = md.vertices[vi], idx = md.vertices.length;
          md.vertices.push([Utils.lerp(v[0], c[0], t) + n[0] * t * 0.5, Utils.lerp(v[1], c[1], t) + n[1] * t * 0.5, Utils.lerp(v[2], c[2], t) + n[2] * t * 0.5]);
          return idx;
        });
        for (let i = 0; i < f.length; i += 1) { const nx = (i + 1) % f.length; newFaces.push([f[i], f[nx], inner[nx], inner[i]]); }
        newFaces.push(inner);
      });
      md.faces = newFaces;
      obj.data.meshData = md;
      Events.emit('object:rebuilt', { id: obj.id });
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
          const va = md.vertices[a], vb = md.vertices[b], idx = md.vertices.length;
          md.vertices.push([(va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5]);
          edgeMidMap.set(key, idx); return idx;
        };
        const nextFaces = [];
        for (const face of md.faces) {
          if (face.length === 4) {
            const m0 = getMid(face[0], face[1]), m1 = getMid(face[1], face[2]), m2 = getMid(face[2], face[3]), m3 = getMid(face[3], face[0]);
            const ci = md.vertices.length; md.vertices.push(faceCenter(md.vertices, face));
            nextFaces.push([face[0], m0, ci, m3], [m0, face[1], m1, ci], [ci, m1, face[2], m2], [m3, ci, m2, face[3]]);
          } else {
            const m0 = getMid(face[0], face[1]), m1 = getMid(face[1], face[2]), m2 = getMid(face[2], face[0]);
            nextFaces.push([face[0], m0, m2], [m0, face[1], m1], [m2, m1, face[2]], [m0, m1, m2]);
          }
        }
        md.faces = nextFaces;
      }
      md.selectedFaces = []; md.selectedVerts = [];
      finishEditOp(obj, 'Subdivide', { cuts });
    },

    triangulate() {
      const active = getActiveMesh(); if (!active) return;
      const { obj, md } = active; State.pushUndo('Triangulate Faces');
      const tris = []; for (const f of md.faces) for (let i = 1; i < f.length - 1; i += 1) tris.push([f[0], f[i], f[i + 1]]);
      md.faces = tris; finishEditOp(obj, 'Triangulate');
    },

    flipNormals() {
      const active = getActiveMesh(); if (!active) return;
      const { obj, md } = active; State.pushUndo('Flip Normals');
      const targets = md.selectedFaces.length ? new Set(md.selectedFaces) : null;
      md.faces = md.faces.map((f, i) => (!targets || targets.has(i) ? [...f].reverse() : f));
      finishEditOp(obj, 'Flip Normals');
    },

    recalculateNormals() {
      const active = getActiveMesh(); if (!active) return;
      const { obj, md } = active; State.pushUndo('Recalculate Normals');
      let cx = 0, cy = 0, cz = 0; md.vertices.forEach((v) => { cx += v[0]; cy += v[1]; cz += v[2]; });
      const n = md.vertices.length || 1; cx /= n; cy /= n; cz /= n;
      md.faces = md.faces.map((f) => {
        const fc = faceCenter(md.vertices, f), fn = faceNormal(md.vertices, f);
        return ((fc[0] - cx) * fn[0] + (fc[1] - cy) * fn[1] + (fc[2] - cz) * fn[2]) < 0 ? [...f].reverse() : f;
      });
      finishEditOp(obj, 'Recalculate Normals');
    },

    mergeByDistance(threshold = 0.001) {
      const active = getActiveMesh(); if (!active) return;
      const { obj, md } = active; State.pushUndo('Merge by Distance');
      const newVerts = [], remap = new Array(md.vertices.length); let removed = 0;
      for (let i = 0; i < md.vertices.length; i += 1) {
        const v = md.vertices[i]; let found = -1;
        for (let j = 0; j < newVerts.length; j += 1) { const u = newVerts[j]; if (Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]) <= threshold) { found = j; break; } }
        if (found >= 0) { remap[i] = found; removed += 1; } else { remap[i] = newVerts.length; newVerts.push([...v]); }
      }
      md.vertices = newVerts;
      md.faces = md.faces.map((f) => { const m = f.map((vi) => remap[vi]); return m.filter((vi, idx) => vi !== m[(idx + 1) % m.length]); }).filter((f) => f.length >= 3);
      md.selectedVerts = []; md.selectedFaces = [];
      finishEditOp(obj, `Merge by Distance (${removed})`, { threshold });
    },

    mergeAtCenter() {
      const active = getActiveMesh(); if (!active) return;
      const { obj, md } = active; ensureSelectionArrays(md); if (md.selectedVerts.length < 2) return;
      State.pushUndo('Merge at Center');
      let cx = 0, cy = 0, cz = 0; for (const vi of md.selectedVerts) { cx += md.vertices[vi][0]; cy += md.vertices[vi][1]; cz += md.vertices[vi][2]; }
      const len = md.selectedVerts.length, centerIdx = md.selectedVerts[0];
      md.vertices[centerIdx] = [cx / len, cy / len, cz / len];
      const killSet = new Set(md.selectedVerts.slice(1));
      md.faces = md.faces.map((f) => f.map((vi) => (killSet.has(vi) ? centerIdx : vi))).map((f) => f.filter((vi, i) => vi !== f[(i + 1) % f.length])).filter((f) => f.length >= 3);
      md.selectedVerts = [centerIdx];
      finishEditOp(obj, 'Merge at Center');
    },

    deleteSelectedElements(kind = 'faces') {
      const active = getActiveMesh(); if (!active) return;
      const { obj, md } = active; ensureSelectionArrays(md); State.pushUndo(`Delete ${kind}`);
      if (kind === 'faces' && md.selectedFaces.length) { const kill = new Set(md.selectedFaces); md.faces = md.faces.filter((_, i) => !kill.has(i)); md.selectedFaces = []; }
      else if (md.selectedVerts.length) { const kill = new Set(md.selectedVerts); md.faces = md.faces.filter((f) => !f.some((vi) => kill.has(vi))); md.selectedVerts = []; md.selectedFaces = []; }
      finishEditOp(obj, `Delete ${kind}`);
    },

    smoothSelected(factor = 0.5, repeat = 1) {
      const active = getActiveMesh(); if (!active) return;
      const { obj, md } = active; State.pushUndo('Smooth Vertices');
      for (let r = 0; r < repeat; r += 1) MeshEdit.applyInteractiveToolPreview(obj, md, 'smooth', factor);
      finishEditOp(obj, 'Smooth Vertices', { factor, repeat });
    },

    separateSelection() {
      const active = getActiveMesh(); if (!active) return;
      const { obj, md } = active; ensureSelectionArrays(md); if (!md.selectedFaces.length) return;
      State.pushUndo('Separate Selection');
      const selSet = new Set(md.selectedFaces), keepFaces = [], sepFacesRaw = [];
      md.faces.forEach((f, i) => (selSet.has(i) ? sepFacesRaw.push(f) : keepFaces.push(f)));
      if (!sepFacesRaw.length) return;
      const vRemap = new Map(), sepVerts = [];
      const sepFaces = sepFacesRaw.map((f) => f.map((vi) => {
        if (!vRemap.has(vi)) { vRemap.set(vi, sepVerts.length); sepVerts.push([...md.vertices[vi]]); }
        return vRemap.get(vi);
      }));
      md.faces = keepFaces; md.selectedFaces = [];
      const s = State.get();
      const newObj = State.createObjectRecord({
        name: State.uniqueName(`${obj.name}_Part`), type: 'mesh',
        location: [...obj.location], rotation: [...obj.rotation], scale: [...obj.scale], materialId: obj.materialId,
        data: { meshData: { vertices: sepVerts, faces: sepFaces, uvs: [], selectedVerts: [], selectedEdges: [], selectedFaces: [] } }
      });
      s.objects[newObj.id] = newObj; s.objectOrder.push(newObj.id); Events.emit('scene:changed');
    }
  };

  E3D.MeshEdit = MeshEdit;
})(window.Editor3D);
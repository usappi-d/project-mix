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
      const edges = collectEdges(md), vSet = new Set();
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
    if (toolPreviewGroup && scene) { scene.remove(toolPreviewGroup); disposeGroup(toolPreviewGroup); toolPreviewGroup = null; }
  }

  function rebuildEditOverlay() {
    if (!E3D.Viewport3D || typeof window.THREE === 'undefined') return;
    const scene = E3D.Viewport3D.getScene();
    if (!scene) return;
    if (editOverlayGroup) { scene.remove(editOverlayGroup); disposeGroup(editOverlayGroup); editOverlayGroup = null; }
    const s = State.get();
    if (s.mode !== 'edit') { clearToolPreview(); E3D.Viewport3D.renderNow?.(); return; }
    const active = getActiveMesh();
    if (!active) { E3D.Viewport3D.renderNow?.(); return; }

    const { obj, md } = active;
    ensureSelectionArrays(md);
    const T = window.THREE;
    editOverlayGroup = new T.Group();
    editOverlayGroup.position.set(obj.location[0], obj.location[1], obj.location[2]);
    editOverlayGroup.rotation.set(Utils.degToRad(obj.rotation[0]), Utils.degToRad(obj.rotation[1]), Utils.degToRad(obj.rotation[2]));
    editOverlayGroup.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
    editOverlayGroup.renderOrder = 950;

    const edgePts = [], selEdgePts = [], edges = collectEdges(md), selEdgeSet = new Set(md.selectedEdges);
    edges.forEach(([a, b], idx) => {
      const va = md.vertices[a], vb = md.vertices[b];
      if (!va || !vb) return;
      if (selEdgeSet.has(idx)) selEdgePts.push(va[0], va[1], va[2], vb[0], vb[1], vb[2]);
      else edgePts.push(va[0], va[1], va[2], vb[0], vb[1], vb[2]);
    });
    if (edgePts.length) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(edgePts, 3));
      editOverlayGroup.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x151515 })));
    }
    if (selEdgePts.length) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(selEdgePts, 3));
      editOverlayGroup.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xffa62b })));
    }

    if (s.meshSubMode === 'vertex' || md.selectedVerts.length > 0) {
      const selVSet = new Set(md.selectedVerts), unselPos = [], selPos = [];
      md.vertices.forEach((v, i) => { if (selVSet.has(i)) selPos.push(v[0], v[1], v[2]); else unselPos.push(v[0], v[1], v[2]); });
      if (unselPos.length) {
        const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(unselPos, 3));
        editOverlayGroup.add(new T.Points(pg, new T.PointsMaterial({ color: 0x050505, size: 5, sizeAttenuation: false })));
      }
      if (selPos.length) {
        const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(selPos, 3));
        editOverlayGroup.add(new T.Points(pg, new T.PointsMaterial({ color: 0xffa62b, size: 7, sizeAttenuation: false })));
      }
    }

    if (md.selectedFaces.length > 0) {
      const triPos = [];
      for (const fi of md.selectedFaces) {
        const f = md.faces[fi]; if (!f || f.length < 3) continue;
        for (let i = 1; i < f.length - 1; i += 1) {
          const v0 = md.vertices[f[0]], v1 = md.vertices[f[i]], v2 = md.vertices[f[i + 1]];
          triPos.push(v0[0], v0[1], v0[2], v1[0], v1[1], v1[2], v2[0], v2[1], v2[2]);
        }
      }
      if (triPos.length) {
        const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(triPos, 3));
        editOverlayGroup.add(new T.Mesh(fg, new T.MeshBasicMaterial({ color: 0xff9822, transparent: true, opacity: 0.34, depthWrite: false, side: T.DoubleSide })));
      }
    }

    if (s.viewport.showNormals) {
      const nPts = [];
      for (const f of md.faces) {
        const c = faceCenter(md.vertices, f), n = faceNormal(md.vertices, f);
        nPts.push(c[0], c[1], c[2], c[0] + n[0] * 0.35, c[1] + n[1] * 0.35, c[2] + n[2] * 0.35);
      }
      const ng = new T.BufferGeometry(); ng.setAttribute('position', new T.Float32BufferAttribute(nPts, 3));
      editOverlayGroup.add(new T.LineSegments(ng, new T.LineBasicMaterial({ color: 0x3ec6ff })));
    }

    scene.add(editOverlayGroup);
    E3D.Viewport3D.renderNow?.();
  }

  function finishEditOp(obj, title, params = {}) {
    State.setLastOperation({ title, params });
    Events.emit('object:rebuilt', { id: obj.id });
    rebuildEditOverlay();
  }

  function buildObjectModelMatrix(obj) {
    const T = window.THREE;
    return new T.Matrix4().compose(
      new T.Vector3(...obj.location),
      new T.Quaternion().setFromEuler(new T.Euler(Utils.degToRad(obj.rotation[0]), Utils.degToRad(obj.rotation[1]), Utils.degToRad(obj.rotation[2]))),
      new T.Vector3(...obj.scale)
    );
  }

  function getActiveThreeMesh(objId) {
    const tObj = E3D.Viewport3D?.getObjectMap()?.get(objId);
    if (!tObj) return null;
    let found = null;
    tObj.traverse((c) => { if (!found && c.isMesh && !c.userData.isOverlay) found = c; });
    return found;
  }

  function isPointVisibleFromCamera(cam, targetMesh, worldPt) {
    const T = window.THREE;
    const dir = worldPt.clone().sub(cam.position);
    const dist = dir.length();
    if (dist < 1e-4 || !targetMesh) return true;
    dir.divideScalar(dist);
    const rc = new T.Raycaster(cam.position, dir, 0.01, dist + 0.5);
    const hits = rc.intersectObject(targetMesh, false);
    if (!hits.length) return true;
    return hits[0].distance >= dist - 0.09;
  }

  function segmentIntersectsRect(x1, y1, x2, y2, minX, maxX, minY, maxY) {
    if ((x1 >= minX && x1 <= maxX && y1 >= minY && y1 <= maxY) ||
        (x2 >= minX && x2 <= maxX && y2 >= minY && y2 <= maxY)) return true;
    if ((x1 < minX && x2 < minX) || (x1 > maxX && x2 > maxX) ||
        (y1 < minY && y2 < minY) || (y1 > maxY && y2 > maxY)) return false;
    const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
    if (mx >= minX && mx <= maxX && my >= minY && my <= maxY) return true;
    const dx = x2 - x1, dy = y2 - y1;
    if (Math.abs(dx) > 1e-5) {
      for (const bx of [minX, maxX]) {
        const t = (bx - x1) / dx;
        if (t >= 0 && t <= 1) { const yy = y1 + t * dy; if (yy >= minY && yy <= maxY) return true; }
      }
    }
    if (Math.abs(dy) > 1e-5) {
      for (const by of [minY, maxY]) {
        const t = (by - y1) / dy;
        if (t >= 0 && t <= 1) { const xx = x1 + t * dx; if (xx >= minX && xx <= maxX) return true; }
      }
    }
    return false;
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
      edgeVertCache.set(key, idx); return idx;
    };

    const nextFaces = [], newCutVerts = [];
    for (const face of md.faces) {
      if (face.length < 3) continue;
      const dists = face.map((vi) => signedDist(md.vertices[vi]));
      if (!dists.some((d) => d > 1e-5) || !dists.some((d) => d < -1e-5)) { nextFaces.push(face); continue; }
      const posPoly = [], negPoly = [];
      for (let i = 0; i < face.length; i += 1) {
        const curV = face[i], nextV = face[(i + 1) % face.length], dc = dists[i], dn = dists[(i + 1) % face.length];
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
    for (const v of md.vertices) { if (v[axisIdx] < min) min = v[axisIdx]; if (v[axisIdx] > max) max = v[axisIdx]; }
    return { min, max };
  }

  const MeshEdit = {
    init() {
      Events.on('mode:changed', rebuildEditOverlay);
      Events.on('meshSubMode:changed', rebuildEditOverlay);
      Events.on('selection:changed', rebuildEditOverlay);
      Events.on('state:restored', rebuildEditOverlay);
      Events.on('object:rebuilt', () => { if (State.get().mode === 'edit') rebuildEditOverlay(); });
      Events.on('viewport:changed', () => { if (State.get().mode === 'edit') rebuildEditOverlay(); });
    },

    rebuildEditOverlay,
    clearToolPreview,

    selectElementsInScreenRect(x1, y1, x2, y2, additive = false) {
      const active = getActiveMesh(), cam = E3D.Viewport3D?.getCamera(), cvs = document.getElementById('e3d-canvas');
      if (!active || !cam || !cvs || typeof window.THREE === 'undefined') return;
      const { obj, md } = active;
      ensureSelectionArrays(md);
      const rect = cvs.getBoundingClientRect(), T = window.THREE;
      const minX = Math.min(x1, x2), maxX = Math.max(x1, x2), minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
      const modelMat = buildObjectModelMatrix(obj);
      const rotQuat = new T.Quaternion().setFromEuler(new T.Euler(Utils.degToRad(obj.rotation[0]), Utils.degToRad(obj.rotation[1]), Utils.degToRad(obj.rotation[2])));
      const xray = Boolean(State.get().viewport.xray);
      const targetMesh = xray ? null : getActiveThreeMesh(obj.id);

      const projectWorld = (wPt) => {
        const ndc = wPt.clone().project(cam);
        return { sx: rect.left + (ndc.x * 0.5 + 0.5) * rect.width, sy: rect.top + (-ndc.y * 0.5 + 0.5) * rect.height, ndcZ: ndc.z };
      };
      const ptInBox = (sx, sy, ndcZ) => ndcZ <= 1 && sx >= minX && sx <= maxX && sy >= minY && sy <= maxY;

      const vertWorldPos = md.vertices.map((v) => new T.Vector3(v[0], v[1], v[2]).applyMatrix4(modelMat));
      const vertProj = vertWorldPos.map(projectWorld);
      const vertFrontFacing = new Array(md.vertices.length).fill(true);

      if (!xray) {
        const vNorms = md.vertices.map(() => [0, 0, 0]);
        for (const f of md.faces) { const n = faceNormal(md.vertices, f); for (const vi of f) { vNorms[vi][0] += n[0]; vNorms[vi][1] += n[1]; vNorms[vi][2] += n[2]; } }
        md.vertices.forEach((_, i) => {
          const vn = new T.Vector3(vNorms[i][0], vNorms[i][1], vNorms[i][2]).applyQuaternion(rotQuat).normalize();
          vertFrontFacing[i] = vn.dot(cam.position.clone().sub(vertWorldPos[i]).normalize()) > -0.18;
        });
      }

      const sub = State.get().meshSubMode;
      if (sub === 'vertex') {
        const matched = [];
        md.vertices.forEach((_, i) => {
          const p = vertProj[i];
          if (!ptInBox(p.sx, p.sy, p.ndcZ)) return;
          if (!xray && (!vertFrontFacing[i] || !isPointVisibleFromCamera(cam, targetMesh, vertWorldPos[i]))) return;
          matched.push(i);
        });
        md.selectedVerts = additive ? Array.from(new Set([...md.selectedVerts, ...matched])) : matched;
      } else if (sub === 'edge') {
        const edges = collectEdges(md), matched = [];
        edges.forEach(([a, b], i) => {
          const pa = vertProj[a], pb = vertProj[b];
          if (pa.ndcZ > 1 || pb.ndcZ > 1 || !segmentIntersectsRect(pa.sx, pa.sy, pb.sx, pb.sy, minX, maxX, minY, maxY)) return;
          if (!xray) {
            const midW = vertWorldPos[a].clone().add(vertWorldPos[b]).multiplyScalar(0.5);
            if ((!vertFrontFacing[a] && !vertFrontFacing[b]) || !isPointVisibleFromCamera(cam, targetMesh, midW)) return;
          }
          matched.push(i);
        });
        md.selectedEdges = additive ? Array.from(new Set([...md.selectedEdges, ...matched])) : matched;
        syncSelectionFromSubMode(md, 'edge');
      } else if (sub === 'face') {
        const matched = [];
        md.faces.forEach((f, i) => {
          if (f.length < 3) return;
          const fcLocal = faceCenter(md.vertices, f), fcWorld = new T.Vector3(fcLocal[0], fcLocal[1], fcLocal[2]).applyMatrix4(modelMat);
          if (!xray) {
            const fnLocal = faceNormal(md.vertices, f), fnWorld = new T.Vector3(fnLocal[0], fnLocal[1], fnLocal[2]).applyQuaternion(rotQuat).normalize();
            if (fnWorld.dot(cam.position.clone().sub(fcWorld).normalize()) <= 0) return;
            if (!isPointVisibleFromCamera(cam, targetMesh, fcWorld)) return;
          }
          const fcP = projectWorld(fcWorld);
          if (ptInBox(fcP.sx, fcP.sy, fcP.ndcZ)) { matched.push(i); return; }
          for (let k = 0; k < f.length; k += 1) {
            const pa = vertProj[f[k]], pb = vertProj[f[(k + 1) % f.length]];
            if (pa.ndcZ <= 1 && pb.ndcZ <= 1 && segmentIntersectsRect(pa.sx, pa.sy, pb.sx, pb.sy, minX, maxX, minY, maxY)) { matched.push(i); break; }
          }
        });
        md.selectedFaces = additive ? Array.from(new Set([...md.selectedFaces, ...matched])) : matched;
        syncSelectionFromSubMode(md, 'face');
      }
      rebuildEditOverlay();
    },

    clearElementSelection() {
      const active = getActiveMesh(); if (!active) return;
      active.md.selectedVerts = []; active.md.selectedEdges = []; active.md.selectedFaces = [];
      rebuildEditOverlay();
    },

    getSelectionPivotAndNormal(obj) {
      const md = obj?.data?.meshData; if (!md) return null;
      ensureSelectionArrays(md);
      const selVerts = md.selectedVerts.length ? md.selectedVerts : md.vertices.map((_, i) => i);
      if (!selVerts.length) return null;
      let px = 0, py = 0, pz = 0;
      selVerts.forEach((vi) => { const v = md.vertices[vi]; if (v) { px += v[0]; py += v[1]; pz += v[2]; } });
      px /= selVerts.length; py /= selVerts.length; pz /= selVerts.length;
      let nx = 0, ny = 0, nz = 0;
      const targetFaces = md.selectedFaces.length ? md.selectedFaces : md.faces.map((_, i) => i);
      targetFaces.forEach((fi) => { const f = md.faces[fi]; if (f) { const n = faceNormal(md.vertices, f); nx += n[0]; ny += n[1]; nz += n[2]; } });
      const len = Math.hypot(nx, ny, nz);
      return { pivotLocal: [px, py, pz], normalLocal: len > 1e-4 ? [nx / len, ny / len, nz / len] : [0, 0, 1], hasExplicitSelection: md.selectedVerts.length > 0 || md.selectedFaces.length > 0 };
    },

    applyInteractiveToolPreview(obj, baseMd, toolId, amount) {
      const md = Utils.deepClone(baseMd); ensureSelectionArrays(md);
      const selSet = md.selectedVerts.length ? new Set(md.selectedVerts) : null;
      if (toolId === 'shrink_fatten' || toolId === 'push_pull') {
        const vNorms = md.vertices.map(() => [0, 0, 0]);
        for (const f of md.faces) { const n = faceNormal(md.vertices, f); for (const vi of f) { vNorms[vi][0] += n[0]; vNorms[vi][1] += n[1]; vNorms[vi][2] += n[2]; } }
        md.vertices.forEach((v, i) => { if (selSet && !selSet.has(i)) return; const vn = vNorms[i], len = Math.hypot(vn[0], vn[1], vn[2]) || 1; v[0] += (vn[0]/len)*amount; v[1] += (vn[1]/len)*amount; v[2] += (vn[2]/len)*amount; });
      } else if (toolId === 'shear') {
        md.vertices.forEach((v, i) => { if (!selSet || selSet.has(i)) v[0] += v[2] * amount; });
      } else if (toolId === 'to_sphere') {
        const fac = Utils.clamp(Math.abs(amount), 0, 1); let cx=0, cy=0, cz=0, cnt=0, avgR=0;
        md.vertices.forEach((v, i) => { if (!selSet || selSet.has(i)) { cx += v[0]; cy += v[1]; cz += v[2]; cnt += 1; } });
        if (cnt > 0) {
          cx /= cnt; cy /= cnt; cz /= cnt;
          md.vertices.forEach((v, i) => { if (!selSet || selSet.has(i)) avgR += Math.hypot(v[0]-cx, v[1]-cy, v[2]-cz); });
          avgR = (avgR / cnt) || 1;
          md.vertices.forEach((v, i) => { if (selSet && !selSet.has(i)) return; const dx=v[0]-cx, dy=v[1]-cy, dz=v[2]-cz, d=Math.hypot(dx,dy,dz)||1; v[0]=Utils.lerp(v[0],cx+(dx/d)*avgR,fac); v[1]=Utils.lerp(v[1],cy+(dy/d)*avgR,fac); v[2]=Utils.lerp(v[2],cz+(dz/d)*avgR,fac); });
        }
      } else if (toolId === 'smooth') {
        const fac = Utils.clamp(Math.abs(amount), 0, 1), adj = md.vertices.map(() => new Set());
        for (const f of md.faces) for (let i=0;i<f.length;i+=1) { adj[f[i]].add(f[(i+1)%f.length]); adj[f[(i+1)%f.length]].add(f[i]); }
        const next = md.vertices.map((v) => [...v]);
        md.vertices.forEach((v, i) => { if ((selSet && !selSet.has(i)) || !adj[i].size) return; let ax=0,ay=0,az=0; adj[i].forEach((ni)=>{ax+=md.vertices[ni][0];ay+=md.vertices[ni][1];az+=md.vertices[ni][2];}); const c=adj[i].size; next[i]=[Utils.lerp(v[0],ax/c,fac),Utils.lerp(v[1],ay/c,fac),Utils.lerp(v[2],az/c,fac)]; });
        md.vertices = next;
      } else if (toolId === 'randomize') {
        const amp = Math.abs(amount) * 0.5;
        md.vertices.forEach((v, i) => { if (selSet && !selSet.has(i)) return; const h1=Math.sin(i*12.9898)*43758.5453, h2=Math.sin(i*78.233)*43758.5453, h3=Math.sin(i*45.164)*43758.5453; v[0]+=((h1-Math.floor(h1))-0.5)*amp; v[1]+=((h2-Math.floor(h2))-0.5)*amp; v[2]+=((h3-Math.floor(h3))-0.5)*amp; });
      } else if (toolId === 'spin') {
        const targetFaces = md.selectedFaces.length ? [...md.selectedFaces] : (md.faces[0] ? [0] : []), steps = 6, angStep = Utils.degToRad((amount * 90) / steps);
        for (const fi of targetFaces) {
          let curFace = md.faces[fi];
          for (let s = 1; s <= steps; s += 1) {
            const a = angStep * s, cos = Math.cos(a), sin = Math.sin(a);
            const nextRing = curFace.map((vi) => { const v = md.vertices[vi], idx = md.vertices.length; md.vertices.push([v[0]*cos-v[1]*sin, v[0]*sin+v[1]*cos, v[2]]); return idx; });
            for (let i = 0; i < curFace.length; i += 1) { const nx = (i + 1) % curFace.length; md.faces.push([curFace[i], curFace[nx], nextRing[nx], nextRing[i]]); }
            curFace = nextRing;
          }
        }
      } else if (toolId === 'rip') {
        for (const fi of (md.selectedFaces.length ? md.selectedFaces : [])) {
          const f = md.faces[fi]; if (!f) continue;
          md.faces[fi] = f.map((vi) => { const v = md.vertices[vi], idx = md.vertices.length; md.vertices.push([v[0], v[1], v[2] + amount]); return idx; });
        }
      }
      obj.data.meshData = md; Events.emit('object:rebuilt', { id: obj.id });
    },

    showPreviewLines(obj, localSegmentPairs, colorHex = 0xffa62b) {
      clearToolPreview();
      const scene = E3D.Viewport3D?.getScene();
      if (!scene || !obj || !localSegmentPairs.length || typeof window.THREE === 'undefined') return;
      const T = window.THREE; toolPreviewGroup = new T.Group();
      toolPreviewGroup.position.set(obj.location[0], obj.location[1], obj.location[2]);
      toolPreviewGroup.rotation.set(Utils.degToRad(obj.rotation[0]), Utils.degToRad(obj.rotation[1]), Utils.degToRad(obj.rotation[2]));
      toolPreviewGroup.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]); toolPreviewGroup.renderOrder = 995;
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(localSegmentPairs, 3));
      toolPreviewGroup.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: colorHex, depthTest: false })));
      scene.add(toolPreviewGroup);
    },

    buildLoopCutPreviewSegments(md, axisIdx, cuts, slide) {
      const { min, max } = computeMeshAxisBounds(md, axisIdx), span = max - min;
      if (span < 1e-4) return { segs: [] };
      const segs = [];
      for (let c = 1; c <= cuts; c += 1) {
        const planeVal = min + span * Utils.clamp(c / (cuts + 1) + slide * (0.45 / (cuts + 1)), 0.02, 0.98);
        for (const f of md.faces) {
          const hitPts = [];
          for (let i = 0; i < f.length; i += 1) {
            const va = md.vertices[f[i]], vb = md.vertices[f[(i + 1) % f.length]], da = va[axisIdx] - planeVal, db = vb[axisIdx] - planeVal;
            if ((da > 1e-5 && db < -1e-5) || (da < -1e-5 && db > 1e-5)) {
              const frac = da / (da - db); hitPts.push([Utils.lerp(va[0], vb[0], frac), Utils.lerp(va[1], vb[1], frac), Utils.lerp(va[2], vb[2], frac)]);
            }
          }
          if (hitPts.length >= 2) segs.push(hitPts[0][0], hitPts[0][1], hitPts[0][2], hitPts[1][0], hitPts[1][1], hitPts[1][2]);
        }
      }
      return { segs };
    },

    applyLoopCut(axisIdx = 0, cuts = 1, slide = 0) {
      const a = getActiveMesh(); if (!a) return;
      const { min, max } = computeMeshAxisBounds(a.md, axisIdx), span = max - min; if (span < 1e-4) return;
      State.pushUndo('Loop Cut and Slide');
      const norm = [axisIdx === 0 ? 1 : 0, axisIdx === 1 ? 1 : 0, axisIdx === 2 ? 1 : 0];
      let lastCutVerts = [];
      for (let c = 1; c <= cuts; c += 1) {
        const pt = [0, 0, 0]; pt[axisIdx] = min + span * Utils.clamp(c / (cuts + 1) + slide * (0.45 / (cuts + 1)), 0.02, 0.98);
        lastCutVerts = sliceMeshByLocalPlane(a.md, pt, norm);
      }
      a.md.selectedVerts = lastCutVerts; clearToolPreview(); finishEditOp(a.obj, 'Loop Cut', { cuts, slide: Utils.formatNumber(slide, 2) });
    },

    applyKnifeCut(localP1, localP2, localViewDir) {
      const a = getActiveMesh(); if (!a) return;
      const T = window.THREE, edgeDir = new T.Vector3(localP2[0]-localP1[0], localP2[1]-localP1[1], localP2[2]-localP1[2]);
      if (edgeDir.length() < 1e-4) return;
      const normal = new T.Vector3().crossVectors(edgeDir, new T.Vector3(...localViewDir).normalize()).normalize();
      if (normal.length() < 1e-4) return;
      State.pushUndo('Knife Cut'); a.md.selectedVerts = sliceMeshByLocalPlane(a.md, localP1, [normal.x, normal.y, normal.z]);
      clearToolPreview(); finishEditOp(a.obj, 'Knife Cut');
    },

    selectAll(toggle = true) {
      const a = getActiveMesh(); if (!a) return;
      const { md } = a; ensureSelectionArrays(md); const edges = collectEdges(md);
      if (toggle && md.selectedVerts.length === md.vertices.length && md.vertices.length > 0) { md.selectedVerts = []; md.selectedEdges = []; md.selectedFaces = []; }
      else { md.selectedVerts = md.vertices.map((_, i) => i); md.selectedEdges = edges.map((_, i) => i); md.selectedFaces = md.faces.map((_, i) => i); }
      rebuildEditOverlay();
    },

    invertSelection() {
      const a = getActiveMesh(); if (!a) return;
      const { md } = a; ensureSelectionArrays(md); const sub = State.get().meshSubMode;
      if (sub === 'face') { const s = new Set(md.selectedFaces); md.selectedFaces = md.faces.map((_, i) => i).filter((i) => !s.has(i)); }
      else if (sub === 'edge') { const edges = collectEdges(md), s = new Set(md.selectedEdges); md.selectedEdges = edges.map((_, i) => i).filter((i) => !s.has(i)); }
      else { const s = new Set(md.selectedVerts); md.selectedVerts = md.vertices.map((_, i) => i).filter((i) => !s.has(i)); }
      syncSelectionFromSubMode(md, sub); rebuildEditOverlay();
    },

    selectElementByRay(clientX, clientY, additive = false) {
      const active = getActiveMesh(), cam = E3D.Viewport3D?.getCamera(), cvs = document.getElementById('e3d-canvas');
      if (!active || !cam || !cvs || typeof window.THREE === 'undefined') return false;
      const { obj, md } = active; ensureSelectionArrays(md);
      const rect = cvs.getBoundingClientRect(), mx = clientX - rect.left, my = clientY - rect.top, T = window.THREE;
      const modelMat = buildObjectModelMatrix(obj), xray = Boolean(State.get().viewport.xray);
      const targetMesh = xray ? null : getActiveThreeMesh(obj.id);
      const sub = State.get().meshSubMode;

      const projectPt = (pt) => {
        const wPt = new T.Vector3(pt[0], pt[1], pt[2]).applyMatrix4(modelMat);
        const v = wPt.clone().project(cam);
        return { sx: (v.x * 0.5 + 0.5) * rect.width, sy: (-v.y * 0.5 + 0.5) * rect.height, z: v.z, wPt };
      };

      if (sub === 'vertex') {
        let bestIdx = -1, bestDist = 20;
        md.vertices.forEach((v, idx) => {
          const p = projectPt(v), d = Math.hypot(p.sx - mx, p.sy - my);
          if (d < bestDist && (xray || isPointVisibleFromCamera(cam, targetMesh, p.wPt))) { bestDist = d; bestIdx = idx; }
        });
        if (bestIdx >= 0) {
          md.selectedVerts = additive ? (md.selectedVerts.includes(bestIdx) ? md.selectedVerts.filter((x) => x !== bestIdx) : [...md.selectedVerts, bestIdx]) : [bestIdx];
          rebuildEditOverlay(); return true;
        }
      } else if (sub === 'edge') {
        const edges = collectEdges(md); let bestIdx = -1, bestDist = 22;
        edges.forEach(([a, b], idx) => {
          const va = md.vertices[a], vb = md.vertices[b], p = projectPt([(va[0]+vb[0])*0.5, (va[1]+vb[1])*0.5, (va[2]+vb[2])*0.5]);
          const d = Math.hypot(p.sx - mx, p.sy - my);
          if (d < bestDist && (xray || isPointVisibleFromCamera(cam, targetMesh, p.wPt))) { bestDist = d; bestIdx = idx; }
        });
        if (bestIdx >= 0) {
          md.selectedEdges = additive ? (md.selectedEdges.includes(bestIdx) ? md.selectedEdges.filter((x) => x !== bestIdx) : [...md.selectedEdges, bestIdx]) : [bestIdx];
          syncSelectionFromSubMode(md, 'edge'); rebuildEditOverlay(); return true;
        }
      } else if (sub === 'face') {
        const ndc = new T.Vector2((mx / rect.width) * 2 - 1, -(my / rect.height) * 2 + 1), rc = new T.Raycaster();
        rc.setFromCamera(ndc, cam); rc.ray.applyMatrix4(modelMat.clone().invert());
        let bestIdx = -1, bestRayDist = Infinity;
        md.faces.forEach((f, idx) => {
          if (f.length < 3) return;
          for (let i = 1; i < f.length - 1; i += 1) {
            const hitPt = new T.Vector3();
            if (rc.ray.intersectTriangle(new T.Vector3(...md.vertices[f[0]]), new T.Vector3(...md.vertices[f[i]]), new T.Vector3(...md.vertices[f[i + 1]]), false, hitPt)) {
              const d = rc.ray.origin.distanceTo(hitPt); if (d < bestRayDist) { bestRayDist = d; bestIdx = idx; }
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
        if (selSet.has(vi)) return 1.0; if (!s.proportional.enabled) return 0;
        const bv = baseVerts[vi]; let minDist = Infinity;
        for (const si of selVerts) { const sv = baseVerts[si]; const d = Math.hypot(bv[0]-sv[0], bv[1]-sv[1], bv[2]-sv[2]); if (d < minDist) minDist = d; }
        if (minDist >= radius) return 0; const t = 1 - minDist / radius;
        return s.proportional.falloff === 'linear' ? t : t * t * (3 - 2 * t);
      };
      for (let i = 0; i < baseVerts.length; i += 1) {
        const w = getWeight(i), bv = baseVerts[i];
        if (w <= 0) { md.vertices[i] = [bv[0], bv[1], bv[2]]; continue; }
        if (type === 'move') md.vertices[i] = [bv[0] + payload[0] * w, bv[1] + payload[1] * w, bv[2] + payload[2] * w];
        else if (type === 'rotate') {
          const ang = Utils.degToRad(payload.deg * w), cos = Math.cos(ang), sin = Math.sin(ang);
          const px = bv[0]-pivotLocal[0], py = bv[1]-pivotLocal[1], pz = bv[2]-pivotLocal[2];
          let rx = px, ry = py, rz = pz;
          if (payload.axis === 'x') { ry = py*cos - pz*sin; rz = py*sin + pz*cos; }
          else if (payload.axis === 'y') { rx = px*cos + pz*sin; rz = -px*sin + pz*cos; }
          else { rx = px*cos - py*sin; ry = px*sin + py*cos; }
          md.vertices[i] = [pivotLocal[0] + rx, pivotLocal[1] + ry, pivotLocal[2] + rz];
        } else if (type === 'scale') {
          const f = Utils.lerp(1, payload.factor, w), ax = payload.axis;
          const sx = (!ax || ax.includes('x')) ? f : 1, sy = (!ax || ax.includes('y')) ? f : 1, sz = (!ax || ax.includes('z')) ? f : 1;
          md.vertices[i] = [pivotLocal[0] + (bv[0]-pivotLocal[0])*sx, pivotLocal[1] + (bv[1]-pivotLocal[1])*sy, pivotLocal[2] + (bv[2]-pivotLocal[2])*sz];
        }
      }
      Events.emit('object:rebuilt', { id: obj.id });
    },

    prepareExtrudeZero() {
      const a = getActiveMesh(); if (!a) return null;
      const { obj, md } = a; ensureSelectionArrays(md);
      const targetFaces = md.selectedFaces.length ? [...md.selectedFaces] : md.faces.map((_, i) => i);
      if (!targetFaces.length) return null;
      State.pushUndo('Extrude Region');
      const newSelectedFaces = [], newSelectedVerts = []; let avgNx = 0, avgNy = 0, avgNz = 0;
      for (const fi of targetFaces) {
        const face = md.faces[fi]; if (!face || face.length < 3) continue;
        const n = faceNormal(md.vertices, face); avgNx += n[0]; avgNy += n[1]; avgNz += n[2];
        const newRing = face.map((vi) => { const v = md.vertices[vi], idx = md.vertices.length; md.vertices.push([v[0], v[1], v[2]]); newSelectedVerts.push(idx); return idx; });
        for (let i = 0; i < face.length; i += 1) { const nx = (i + 1) % face.length; md.faces.push([face[i], face[nx], newRing[nx], newRing[i]]); }
        md.faces[fi] = newRing; newSelectedFaces.push(fi);
      }
      const len = Math.hypot(avgNx, avgNy, avgNz) || 1;
      md.selectedFaces = newSelectedFaces; md.selectedVerts = newSelectedVerts;
      Events.emit('object:rebuilt', { id: obj.id }); rebuildEditOverlay();
      return [avgNx / len, avgNy / len, avgNz / len];
    },

    beginModalExtrude() { const n = MeshEdit.prepareExtrudeZero(); if (n) E3D.Viewport3D?.startModalTransform('extrude', { normal: n }); },
    beginModalInset() { const a = getActiveMesh(); if (a && a.md.faces.length) { ensureSelectionArrays(a.md); State.pushUndo('Inset Faces'); E3D.Viewport3D?.startModalTransform('inset', { baseMeshData: Utils.deepClone(a.md) }); } },
    beginModalBevel() { const a = getActiveMesh(); if (a && a.md.faces.length) { ensureSelectionArrays(a.md); State.pushUndo('Bevel'); E3D.Viewport3D?.startModalTransform('bevel', { baseMeshData: Utils.deepClone(a.md) }); } },

    applyInsetPreview(obj, baseMd, thickness = 0.2, depth = 0) {
      const md = Utils.deepClone(baseMd); ensureSelectionArrays(md);
      const targetFaces = md.selectedFaces.length ? [...md.selectedFaces] : md.faces.map((_, i) => i), t = Utils.clamp(thickness, 0.01, 0.95), newSel = [];
      for (const fi of targetFaces) {
        const f = md.faces[fi]; if (!f || f.length < 3) continue;
        const c = faceCenter(md.vertices, f), n = faceNormal(md.vertices, f);
        const inner = f.map((vi) => { const v = md.vertices[vi], idx = md.vertices.length; md.vertices.push([Utils.lerp(v[0],c[0],t)+n[0]*depth, Utils.lerp(v[1],c[1],t)+n[1]*depth, Utils.lerp(v[2],c[2],t)+n[2]*depth]); return idx; });
        for (let i = 0; i < f.length; i += 1) { const nx = (i + 1) % f.length; md.faces.push([f[i], f[nx], inner[nx], inner[i]]); }
        md.faces[fi] = inner; newSel.push(fi);
      }
      md.selectedFaces = newSel; syncSelectionFromSubMode(md, 'face'); obj.data.meshData = md; Events.emit('object:rebuilt', { id: obj.id });
    },

    applyBevelPreview(obj, baseMd, amount = 0.12) {
      const md = Utils.deepClone(baseMd); ensureSelectionArrays(md);
      const targetSet = new Set(md.selectedFaces.length ? md.selectedFaces : md.faces.map((_, i) => i)), newFaces = [], t = Utils.clamp(amount, 0.01, 0.45);
      md.faces.forEach((f, fi) => {
        if (!targetSet.has(fi) || f.length < 3) { newFaces.push(f); return; }
        const c = faceCenter(md.vertices, f), n = faceNormal(md.vertices, f);
        const inner = f.map((vi) => { const v = md.vertices[vi], idx = md.vertices.length; md.vertices.push([Utils.lerp(v[0],c[0],t)+n[0]*t*0.5, Utils.lerp(v[1],c[1],t)+n[1]*t*0.5, Utils.lerp(v[2],c[2],t)+n[2]*t*0.5]); return idx; });
        for (let i = 0; i < f.length; i += 1) { const nx = (i + 1) % f.length; newFaces.push([f[i], f[nx], inner[nx], inner[i]]); }
        newFaces.push(inner);
      });
      md.faces = newFaces; obj.data.meshData = md; Events.emit('object:rebuilt', { id: obj.id });
    },

    subdivide(cuts = 1) {
      const a = getActiveMesh(); if (!a) return; State.pushUndo('Subdivide');
      for (let iter = 0; iter < Math.max(1, cuts); iter += 1) {
        const edgeMid = new Map();
        const getMid = (x, y) => { const k = x<y?`${x}_${y}`:`${y}_${x}`; if (edgeMid.has(k)) return edgeMid.get(k); const va=a.md.vertices[x], vb=a.md.vertices[y], idx=a.md.vertices.length; a.md.vertices.push([(va[0]+vb[0])*0.5,(va[1]+vb[1])*0.5,(va[2]+vb[2])*0.5]); edgeMid.set(k,idx); return idx; };
        const nextF = [];
        for (const f of a.md.faces) {
          if (f.length === 4) { const m0=getMid(f[0],f[1]),m1=getMid(f[1],f[2]),m2=getMid(f[2],f[3]),m3=getMid(f[3],f[0]),ci=a.md.vertices.length; a.md.vertices.push(faceCenter(a.md.vertices,f)); nextF.push([f[0],m0,ci,m3],[m0,f[1],m1,ci],[ci,m1,f[2],m2],[m3,ci,m2,f[3]]); }
          else { const m0=getMid(f[0],f[1]),m1=getMid(f[1],f[2]),m2=getMid(f[2],f[0]); nextF.push([f[0],m0,m2],[m0,f[1],m1],[m2,m1,f[2]],[m0,m1,m2]); }
        }
        a.md.faces = nextF;
      }
      a.md.selectedFaces = []; a.md.selectedVerts = []; finishEditOp(a.obj, 'Subdivide', { cuts });
    },

    triangulate() { const a = getActiveMesh(); if (!a) return; State.pushUndo('Triangulate Faces'); const t=[]; for (const f of a.md.faces) for (let i=1;i<f.length-1;i+=1) t.push([f[0],f[i],f[i+1]]); a.md.faces = t; finishEditOp(a.obj, 'Triangulate'); },
    flipNormals() { const a = getActiveMesh(); if (!a) return; State.pushUndo('Flip Normals'); const t = a.md.selectedFaces.length ? new Set(a.md.selectedFaces) : null; a.md.faces = a.md.faces.map((f, i) => (!t || t.has(i) ? [...f].reverse() : f)); finishEditOp(a.obj, 'Flip Normals'); },
    recalculateNormals() {
      const a = getActiveMesh(); if (!a) return; State.pushUndo('Recalculate Normals');
      let cx=0,cy=0,cz=0; a.md.vertices.forEach((v)=>{cx+=v[0];cy+=v[1];cz+=v[2];}); const n=a.md.vertices.length||1; cx/=n;cy/=n;cz/=n;
      a.md.faces = a.md.faces.map((f) => { const fc=faceCenter(a.md.vertices,f), fn=faceNormal(a.md.vertices,f); return ((fc[0]-cx)*fn[0]+(fc[1]-cy)*fn[1]+(fc[2]-cz)*fn[2]) < 0 ? [...f].reverse() : f; });
      finishEditOp(a.obj, 'Recalculate Normals');
    },
    mergeByDistance(thr = 0.001) {
      const a = getActiveMesh(); if (!a) return; State.pushUndo('Merge by Distance');
      const nv = [], rm = new Array(a.md.vertices.length); let rem = 0;
      for (let i=0;i<a.md.vertices.length;i+=1) { const v=a.md.vertices[i]; let fd=-1; for (let j=0;j<nv.length;j+=1) if (Math.hypot(v[0]-nv[j][0],v[1]-nv[j][1],v[2]-nv[j][2])<=thr) { fd=j; break; } if (fd>=0){rm[i]=fd;rem+=1;}else{rm[i]=nv.length;nv.push([...v]);} }
      a.md.vertices = nv; a.md.faces = a.md.faces.map((f) => { const m=f.map((vi)=>rm[vi]); return m.filter((vi,idx)=>vi!==m[(idx+1)%m.length]); }).filter((f)=>f.length>=3);
      a.md.selectedVerts = []; a.md.selectedFaces = []; finishEditOp(a.obj, `Merge by Distance (${rem})`, { threshold: thr });
    },
    mergeAtCenter() {
      const a = getActiveMesh(); if (!a) return; ensureSelectionArrays(a.md); if (a.md.selectedVerts.length < 2) return;
      State.pushUndo('Merge at Center'); let cx=0,cy=0,cz=0; for (const vi of a.md.selectedVerts) { cx+=a.md.vertices[vi][0];cy+=a.md.vertices[vi][1];cz+=a.md.vertices[vi][2]; }
      const len=a.md.selectedVerts.length, cIdx=a.md.selectedVerts[0]; a.md.vertices[cIdx]=[cx/len,cy/len,cz/len];
      const k = new Set(a.md.selectedVerts.slice(1)); a.md.faces = a.md.faces.map((f)=>f.map((vi)=>k.has(vi)?cIdx:vi)).map((f)=>f.filter((vi,i)=>vi!==f[(i+1)%f.length])).filter((f)=>f.length>=3);
      a.md.selectedVerts = [cIdx]; finishEditOp(a.obj, 'Merge at Center');
    },
    deleteSelectedElements(kind = 'faces') {
      const a = getActiveMesh(); if (!a) return; ensureSelectionArrays(a.md); State.pushUndo(`Delete ${kind}`);
      if (kind === 'faces' && a.md.selectedFaces.length) { const k = new Set(a.md.selectedFaces); a.md.faces = a.md.faces.filter((_, i) => !k.has(i)); a.md.selectedFaces = []; }
      else if (a.md.selectedVerts.length) { const k = new Set(a.md.selectedVerts); a.md.faces = a.md.faces.filter((f) => !f.some((vi) => k.has(vi))); a.md.selectedVerts = []; a.md.selectedFaces = []; }
      finishEditOp(a.obj, `Delete ${kind}`);
    },
    smoothSelected(factor = 0.5, repeat = 1) { const a = getActiveMesh(); if (!a) return; State.pushUndo('Smooth Vertices'); for (let r=0;r<repeat;r+=1) MeshEdit.applyInteractiveToolPreview(a.obj, a.md, 'smooth', factor); finishEditOp(a.obj, 'Smooth Vertices', { factor, repeat }); },
    separateSelection() {
      const a = getActiveMesh(); if (!a) return; ensureSelectionArrays(a.md); if (!a.md.selectedFaces.length) return;
      State.pushUndo('Separate Selection'); const selSet=new Set(a.md.selectedFaces), keep=[], sepRaw=[];
      a.md.faces.forEach((f,i)=>(selSet.has(i)?sepRaw.push(f):keep.push(f))); if (!sepRaw.length) return;
      const vMap=new Map(), sepV=[]; const sepF=sepRaw.map((f)=>f.map((vi)=>{if(!vMap.has(vi)){vMap.set(vi,sepV.length);sepV.push([...a.md.vertices[vi]]);}return vMap.get(vi);}));
      a.md.faces = keep; a.md.selectedFaces = [];
      const s = State.get(), newObj = State.createObjectRecord({ name: State.uniqueName(`${a.obj.name}_Part`), type: 'mesh', location: [...a.obj.location], rotation: [...a.obj.rotation], scale: [...a.obj.scale], materialId: a.obj.materialId, data: { meshData: { vertices: sepV, faces: sepF, uvs: [], selectedVerts: [], selectedEdges: [], selectedFaces: [] } } });
      s.objects[newObj.id] = newObj; s.objectOrder.push(newObj.id); Events.emit('scene:changed');
    }
  };

  E3D.MeshEdit = MeshEdit;
})(window.Editor3D);
// editor-3d/js/engine/viewport3d.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;

  let renderer = null;
  let scene = null;
  let camera = null;
  let perspCam = null;
  let orthoCam = null;
  let canvas = null;
  let boxSelectEl = null;

  let userRoot = null;
  let helperRoot = null;
  let gizmoRoot = null;
  let cursorMesh = null;
  let axisGuideGroup = null;
  const axisLines = {};

  const objectMap = new Map();

  const orbit = {
    target: { x: 0, y: 0, z: 0 },
    radius: 7.5,
    theta: 0.78,
    phi: 1.05,
    isDragging: false,
    dragMode: null,
    lastX: 0,
    lastY: 0,
    downX: 0,
    downY: 0
  };

  const modalTransform = {
    active: false,
    type: null,
    contextMode: 'object',
    axisLock: null,
    localSpace: false,
    numericBuffer: '',
    startX: 0,
    startY: 0,
    originWorld: [0, 0, 0],
    extrudeNormal: [0, 0, 1],
    snapshots: [],
    editSnapshot: null
  };

  const gizmoDrag = {
    axis: null,
    mode: null,
    startX: 0,
    startY: 0,
    originWorld: [0, 0, 0],
    snapshots: []
  };

  const walkKeys = new Set();
  let walkActive = false;

  function hasThree() {
    return typeof window.THREE !== 'undefined';
  }

  function updateCameraTransform() {
    if (!hasThree() || !perspCam || !orthoCam) return;
    const sinP = Math.sin(orbit.phi);
    const cosP = Math.cos(orbit.phi);
    const cosT = Math.cos(orbit.theta);
    const sinT = Math.sin(orbit.theta);

    const cx = orbit.target.x + orbit.radius * sinP * cosT;
    const cy = orbit.target.y + orbit.radius * sinP * sinT;
    const cz = orbit.target.z + orbit.radius * cosP;

    const s = State.get();
    const aspect = canvas ? Math.max(0.1, canvas.clientWidth / Math.max(1, canvas.clientHeight)) : 1.77;

    perspCam.fov = 2 * Utils.radToDeg(Math.atan(18 / Math.max(5, s.viewport.focalLength)));
    perspCam.aspect = aspect;
    perspCam.near = s.viewport.clipStart;
    perspCam.far = s.viewport.clipEnd;
    perspCam.position.set(cx, cy, cz);
    perspCam.up.set(0, 0, 1);
    perspCam.lookAt(orbit.target.x, orbit.target.y, orbit.target.z);
    perspCam.updateProjectionMatrix();

    const halfH = orbit.radius * 0.42;
    const halfW = halfH * aspect;
    orthoCam.left = -halfW;
    orthoCam.right = halfW;
    orthoCam.top = halfH;
    orthoCam.bottom = -halfH;
    orthoCam.near = -s.viewport.clipEnd;
    orthoCam.far = s.viewport.clipEnd;
    orthoCam.position.set(cx, cy, cz);
    orthoCam.up.set(0, 0, 1);
    orthoCam.lookAt(orbit.target.x, orbit.target.y, orbit.target.z);
    orthoCam.updateProjectionMatrix();

    camera = s.viewport.ortho ? orthoCam : perspCam;
  }

  function createAxisGuides() {
    const T = window.THREE;
    const grp = new T.Group();
    grp.renderOrder = 997;

    const makeAxis = (dir, hex) => {
      const holder = new T.Group();
      const mat = new T.MeshBasicMaterial({
        color: hex,
        depthTest: false,
        transparent: true,
        opacity: 0.95
      });
      const cyl = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 500, 6), mat);
      if (dir === 'x') cyl.rotation.z = Math.PI / 2;
      if (dir === 'z') cyl.rotation.x = Math.PI / 2;
      cyl.raycast = () => {};
      holder.add(cyl);
      holder.visible = false;
      return holder;
    };

    axisLines.x = makeAxis('x', 0xd94c4c);
    axisLines.y = makeAxis('y', 0x5ca642);
    axisLines.z = makeAxis('z', 0x4180d6);
    grp.add(axisLines.x, axisLines.y, axisLines.z);
    return grp;
  }

  function updateAxisGuidesVisual() {
    if (!axisGuideGroup) return;
    const locking = Boolean(modalTransform.active && modalTransform.axisLock);
    // Hide base 3-axis lines while axis-locking so only the active axis line(s) remain visible
    if (E3D.Shading && E3D.Shading.setAxesTempHidden) {
      E3D.Shading.setAxesTempHidden(locking);
    }
    if (!locking) {
      axisGuideGroup.visible = false;
      return;
    }
    axisGuideGroup.visible = true;
    const o = modalTransform.originWorld;
    axisGuideGroup.position.set(o[0], o[1], o[2]);

    const activeObj = State.getActiveObject();
    if (modalTransform.localSpace && activeObj) {
      axisGuideGroup.rotation.set(
        Utils.degToRad(activeObj.rotation[0]),
        Utils.degToRad(activeObj.rotation[1]),
        Utils.degToRad(activeObj.rotation[2])
      );
    } else {
      axisGuideGroup.rotation.set(0, 0, 0);
    }

    const lock = modalTransform.axisLock;
    axisLines.x.visible = lock.includes('x');
    axisLines.y.visible = lock.includes('y');
    axisLines.z.visible = lock.includes('z');

    const dist = camera ? camera.position.distanceTo(axisGuideGroup.position) : 6;
    const thicknessScale = Math.max(0.4, dist * 0.14);
    ['x', 'y', 'z'].forEach((k) => {
      if (k === 'x') axisLines[k].scale.set(1, thicknessScale, thicknessScale);
      if (k === 'y') axisLines[k].scale.set(thicknessScale, 1, thicknessScale);
      if (k === 'z') axisLines[k].scale.set(thicknessScale, thicknessScale, 1);
    });
  }

  function createCursorGizmo() {
    const T = window.THREE;
    const group = new T.Group();
    const ring = new T.Mesh(
      new T.RingGeometry(0.16, 0.19, 24),
      new T.MeshBasicMaterial({ color: 0xe84848, side: T.DoubleSide, depthTest: false })
    );
    ring.raycast = () => {};
    group.add(ring);
    const pts = [
      new T.Vector3(-0.28, 0, 0), new T.Vector3(0.28, 0, 0),
      new T.Vector3(0, -0.28, 0), new T.Vector3(0, 0.28, 0),
      new T.Vector3(0, 0, -0.28), new T.Vector3(0, 0, 0.28)
    ];
    const lines = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(pts),
      new T.LineBasicMaterial({ color: 0xffffff, depthTest: false })
    );
    lines.raycast = () => {};
    group.add(lines);
    group.renderOrder = 999;
    return group;
  }

  function createTransformGizmo() {
    const T = window.THREE;
    const g = new T.Group();
    g.renderOrder = 998;
    const axes = [
      { id: 'x', color: 0xd94c4c, dir: new T.Vector3(1, 0, 0), rot: [0, 0, -Math.PI / 2] },
      { id: 'y', color: 0x5ca642, dir: new T.Vector3(0, 1, 0), rot: [0, 0, 0] },
      { id: 'z', color: 0x4180d6, dir: new T.Vector3(0, 0, 1), rot: [Math.PI / 2, 0, 0] }
    ];
    axes.forEach((ax) => {
      const mat = new T.MeshBasicMaterial({ color: ax.color, depthTest: false, transparent: true, opacity: 0.92 });
      const shaft = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.85, 8), mat);
      shaft.position.copy(ax.dir).multiplyScalar(0.425);
      shaft.rotation.set(ax.rot[0], ax.rot[1], ax.rot[2]);
      shaft.userData.gizmoAxis = ax.id;

      const cone = new T.Mesh(new T.ConeGeometry(0.075, 0.22, 10), mat);
      cone.position.copy(ax.dir).multiplyScalar(0.95);
      cone.rotation.set(ax.rot[0], ax.rot[1], ax.rot[2]);
      cone.userData.gizmoAxis = ax.id;
      g.add(shaft, cone);
    });
    return g;
  }

  function updateGizmoPosition() {
    if (!gizmoRoot) return;
    const s = State.get();
    const active = State.getActiveObject();
    const show = s.viewport.overlays && active && ['move', 'rotate', 'scale', 'transform'].includes(s.activeTool);
    gizmoRoot.visible = Boolean(show);
    if (!show || !active) return;

    gizmoRoot.position.set(active.location[0], active.location[1], active.location[2]);
    if (s.orientation === 'local') {
      gizmoRoot.rotation.set(
        Utils.degToRad(active.rotation[0]),
        Utils.degToRad(active.rotation[1]),
        Utils.degToRad(active.rotation[2])
      );
    } else {
      gizmoRoot.rotation.set(0, 0, 0);
    }
    const dist = camera ? camera.position.distanceTo(gizmoRoot.position) : 6;
    gizmoRoot.scale.setScalar(Math.max(0.4, dist * 0.14));
  }

  function drawNavGizmo() {
    const gc = document.getElementById('e3d-nav-gizmo');
    if (!gc || !camera) return;
    const ctx = gc.getContext('2d');
    const w = gc.width, h = gc.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2, cy = h / 2, r = 28;
    ctx.beginPath();
    ctx.arc(cx, cy, 36, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 28, 28, 0.55)';
    ctx.fill();

    const T = window.THREE;
    const invQuat = camera.quaternion.clone().invert();
    const axes = [
      { label: 'X', vec: new T.Vector3(1, 0, 0), color: '#d94c4c', view: 'right' },
      { label: '-X', vec: new T.Vector3(-1, 0, 0), color: '#7a3131', view: 'left' },
      { label: 'Y', vec: new T.Vector3(0, 1, 0), color: '#5ca642', view: 'back' },
      { label: '-Y', vec: new T.Vector3(0, -1, 0), color: '#39612b', view: 'front' },
      { label: 'Z', vec: new T.Vector3(0, 0, 1), color: '#4180d6', view: 'top' },
      { label: '-Z', vec: new T.Vector3(0, 0, -1), color: '#2b4b78', view: 'bottom' }
    ];

    const projected = axes.map((a) => {
      const v = a.vec.clone().applyQuaternion(invQuat);
      return { ...a, px: cx + v.x * r, py: cy - v.y * r, pz: v.z };
    }).sort((a, b) => a.pz - b.pz);

    gc._hitPoints = projected;
    for (const p of projected) {
      if (!p.label.startsWith('-')) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p.px, p.py);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(p.px, p.py, p.label.startsWith('-') ? 6 : 8.5, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      if (!p.label.startsWith('-')) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px Consolas, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.label, p.px, p.py + 0.5);
      }
    }
  }

  function projectMouseAlongWorldAxis(originArr, axisVec3, mouseDx, mouseDy) {
    if (!camera || !canvas || typeof window.THREE === 'undefined') return mouseDx * 0.01;
    const T = window.THREE;
    const origin = new T.Vector3(originArr[0], originArr[1], originArr[2]);
    const tip = origin.clone().add(axisVec3);
    const p0 = origin.clone().project(camera);
    const p1 = tip.clone().project(camera);

    const hw = (canvas.clientWidth || 800) * 0.5;
    const hh = (canvas.clientHeight || 600) * 0.5;
    const sx = (p1.x - p0.x) * hw;
    const sy = -(p1.y - p0.y) * hh;
    const pxPerMeter = Math.hypot(sx, sy);

    if (pxPerMeter < 2) {
      const dist = camera.position.distanceTo(origin);
      return (mouseDx - mouseDy) * dist * 0.002;
    }
    const ux = sx / pxPerMeter;
    const uy = sy / pxPerMeter;
    const dotPx = mouseDx * ux + mouseDy * uy;
    return dotPx / Math.max(pxPerMeter, 28);
  }

  function getWorldAxisVector(axisChar, localSpace, obj) {
    const T = window.THREE;
    const v = new T.Vector3(
      axisChar === 'x' ? 1 : 0,
      axisChar === 'y' ? 1 : 0,
      axisChar === 'z' ? 1 : 0
    );
    if (localSpace && obj) {
      v.applyEuler(new T.Euler(
        Utils.degToRad(obj.rotation[0]),
        Utils.degToRad(obj.rotation[1]),
        Utils.degToRad(obj.rotation[2])
      )).normalize();
    }
    return v;
  }

  function updateStatsHud() {
    const s = State.get();
    let totalVerts = 0, totalTris = 0, totalFaces = 0, totalEdges = 0, visibleCount = 0;

    for (const id of s.objectOrder) {
      const obj = s.objects[id];
      if (!obj || !obj.visible) continue;
      visibleCount += 1;
      const threeObj = objectMap.get(id);
      if (threeObj && obj.type === 'mesh') {
        const mesh = threeObj.isMesh ? threeObj : threeObj.getObjectByProperty('isMesh', true);
        if (mesh && mesh.geometry) {
          const pos = mesh.geometry.attributes.position;
          const idx = mesh.geometry.index;
          const vCount = pos ? pos.count : 0;
          const tCount = idx ? Math.floor(idx.count / 3) : Math.floor(vCount / 3);
          totalVerts += vCount;
          totalTris += tCount;
          totalFaces += obj.data && obj.data.meshData ? obj.data.meshData.faces.length : tCount;
          totalEdges += Math.floor(tCount * 1.5);
        }
      }
    }

    const active = State.getActiveObject();
    const infoEl = document.getElementById('e3d-vp-textinfo');
    if (infoEl) {
      const isJa = I18n.getLang() === 'ja';
      const viewLabel = s.viewport.ortho ? (isJa ? '平行投影' : 'Orthographic') : (isJa ? '透視投影' : 'Perspective');
      const activeName = active ? active.name : (isJa ? 'なし' : 'None');
      let modeTag = '';
      if (modalTransform.active) {
        const spaceTag = modalTransform.axisLock
          ? `[${modalTransform.axisLock.toUpperCase()}${modalTransform.localSpace ? ' Local' : ''}]`
          : '';
        modeTag = ` | ${modalTransform.type.toUpperCase()} ${spaceTag} ${modalTransform.numericBuffer} (${isJa ? '左クリック確定 / 右クリック取消' : 'LMB Confirm / RMB Cancel'})`;
      }
      infoEl.textContent = `(${s.timeline.currentFrame}) ${viewLabel} | ${I18n.t('mode.' + s.mode)} | ${activeName}${modeTag}`;
    }

    const vpStats = document.getElementById('e3d-vp-stats');
    const stStats = document.getElementById('e3d-status-stats');
    const text = `Objects: ${s.selectedIds.length}/${visibleCount} | Verts: ${totalVerts} | Edges: ${totalEdges} | Faces: ${totalFaces} | Tris: ${totalTris}`;
    if (vpStats) vpStats.textContent = text;
    if (stStats) stStats.textContent = `Verts: ${totalVerts} | Faces: ${totalFaces} | Objects: ${visibleCount}`;
  }

  function applyTransformToThree(id) {
    const obj = State.get().objects[id];
    const tObj = objectMap.get(id);
    if (!obj || !tObj) return;
    tObj.position.set(obj.location[0], obj.location[1], obj.location[2]);
    tObj.rotation.set(
      Utils.degToRad(obj.rotation[0]),
      Utils.degToRad(obj.rotation[1]),
      Utils.degToRad(obj.rotation[2]),
      obj.rotationMode || 'XYZ'
    );
    tObj.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
    tObj.visible = Boolean(obj.visible);
  }

  function rebuildSingleObject(id) {
    if (!hasThree() || !userRoot) return;
    const obj = State.get().objects[id];
    const old = objectMap.get(id);
    if (old) {
      userRoot.remove(old);
      objectMap.delete(id);
    }
    if (!obj) return;

    const threeObj = E3D.Primitives && E3D.Primitives.createThreeObject
      ? E3D.Primitives.createThreeObject(obj)
      : null;
    if (!threeObj) return;
    threeObj.userData.e3dId = id;
    threeObj.traverse((child) => { child.userData.e3dId = id; });
    userRoot.add(threeObj);
    objectMap.set(id, threeObj);
    applyTransformToThree(id);
    if (E3D.Shading) E3D.Shading.applySceneShading();
  }

  function syncAllObjects() {
    if (!hasThree() || !userRoot) return;
    const s = State.get();
    if (s.activeTool === 'cursor') s.activeTool = 'select_box';
    for (const id of Array.from(objectMap.keys())) {
      if (!s.objects[id]) {
        userRoot.remove(objectMap.get(id));
        objectMap.delete(id);
      }
    }
    for (const id of s.objectOrder) {
      rebuildSingleObject(id);
    }
    if (E3D.Shading) E3D.Shading.applySceneShading();
    updateStatsHud();
  }

  function startModalTransform(type, opts = {}) {
    const s = State.get();
    const active = State.getActiveObject();

    if (s.mode === 'edit' && active && active.type === 'mesh' && active.data.meshData) {
      const md = active.data.meshData;
      if (type === 'move' || type === 'rotate' || type === 'scale') {
        if (!md.selectedVerts || !md.selectedVerts.length) return;
        State.pushUndo(`Edit ${type}`);
      }
      const selVerts = md.selectedVerts || [];
      let px = 0, py = 0, pz = 0;
      if (selVerts.length) {
        selVerts.forEach((vi) => {
          const v = md.vertices[vi];
          if (v) { px += v[0]; py += v[1]; pz += v[2]; }
        });
        px /= selVerts.length; py /= selVerts.length; pz /= selVerts.length;
      }

      const T = window.THREE;
      const worldPivot = new T.Vector3(px, py, pz).applyMatrix4(new T.Matrix4().compose(
        new T.Vector3(...active.location),
        new T.Quaternion().setFromEuler(new T.Euler(
          Utils.degToRad(active.rotation[0]),
          Utils.degToRad(active.rotation[1]),
          Utils.degToRad(active.rotation[2])
        )),
        new T.Vector3(...active.scale)
      ));

      modalTransform.active = true;
      modalTransform.type = type;
      modalTransform.contextMode = 'edit';
      modalTransform.axisLock = null;
      modalTransform.localSpace = s.orientation === 'local';
      modalTransform.numericBuffer = '';
      modalTransform.startX = orbit.lastX;
      modalTransform.startY = orbit.lastY;
      modalTransform.originWorld = [worldPivot.x, worldPivot.y, worldPivot.z];
      modalTransform.extrudeNormal = opts.normal || [0, 0, 1];
      modalTransform.editSnapshot = {
        objId: active.id,
        baseVerts: md.vertices.map((v) => [v[0], v[1], v[2]]),
        selVerts: [...selVerts],
        pivotLocal: [px, py, pz],
        baseMeshData: opts.baseMeshData || null
      };
      updateAxisGuidesVisual();
      updateStatsHud();
      return;
    }

    const selected = State.getSelectedObjects();
    if (!selected.length) return;
    State.pushUndo(`Transform ${type}`);
    modalTransform.active = true;
    modalTransform.type = type;
    modalTransform.contextMode = 'object';
    modalTransform.axisLock = null;
    modalTransform.localSpace = s.orientation === 'local';
    modalTransform.numericBuffer = '';
    modalTransform.startX = orbit.lastX;
    modalTransform.startY = orbit.lastY;
    modalTransform.originWorld = active ? [...active.location] : [...selected[0].location];
    modalTransform.snapshots = selected.map((o) => ({
      id: o.id,
      loc: [...o.location],
      rot: [...o.rotation],
      scale: [...o.scale]
    }));
    updateAxisGuidesVisual();
    updateStatsHud();
  }

  function applyModalDelta(clientX, clientY, numericOverride = null) {
    if (!modalTransform.active) return;
    const s = State.get();
    const T = window.THREE;
    const mdx = clientX - modalTransform.startX;
    const mdy = clientY - modalTransform.startY;
    const active = State.getActiveObject();
    const snapStep = s.snap.enabled && s.snap.target === 'increment' ? s.snap.gridStep : 0;

    if (modalTransform.contextMode === 'edit' && modalTransform.editSnapshot) {
      const es = modalTransform.editSnapshot;
      const obj = s.objects[es.objId];
      if (!obj || !E3D.MeshEdit) return;

      if (modalTransform.type === 'inset') {
        const val = numericOverride !== null
          ? numericOverride
          : Utils.clamp(Math.hypot(mdx, mdy) * 0.004, 0.01, 0.92);
        E3D.MeshEdit.applyInsetPreview(obj, es.baseMeshData, val);
        return;
      }
      if (modalTransform.type === 'bevel') {
        const val = numericOverride !== null
          ? numericOverride
          : Utils.clamp(Math.hypot(mdx, mdy) * 0.003, 0.01, 0.45);
        E3D.MeshEdit.applyBevelPreview(obj, es.baseMeshData, val);
        return;
      }

      if (modalTransform.type === 'extrude' && !modalTransform.axisLock) {
        const normWorld = new T.Vector3(...modalTransform.extrudeNormal).applyEuler(new T.Euler(
          Utils.degToRad(obj.rotation[0]),
          Utils.degToRad(obj.rotation[1]),
          Utils.degToRad(obj.rotation[2])
        )).normalize();
        const dist = numericOverride !== null
          ? numericOverride
          : projectMouseAlongWorldAxis(modalTransform.originWorld, normWorld, mdx, mdy);
        const n = modalTransform.extrudeNormal;
        E3D.MeshEdit.applyModalVertexTransform(obj, es, 'move', [n[0] * dist, n[1] * dist, n[2] * dist]);
        return;
      }

      if (modalTransform.type === 'move' || modalTransform.type === 'extrude') {
        let deltaWorld = new T.Vector3();
        if (modalTransform.axisLock && modalTransform.axisLock.length === 1) {
          const wAxis = getWorldAxisVector(modalTransform.axisLock, modalTransform.localSpace, obj);
          const dist = numericOverride !== null
            ? numericOverride
            : projectMouseAlongWorldAxis(modalTransform.originWorld, wAxis, mdx, mdy);
          deltaWorld = wAxis.clone().multiplyScalar(dist);
        } else {
          const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
          const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
          const scale = camera.position.distanceTo(new T.Vector3(...modalTransform.originWorld)) * 0.0016;
          deltaWorld.addScaledVector(right, mdx * scale).addScaledVector(up, -mdy * scale);
          if (modalTransform.axisLock === 'xy') deltaWorld.z = 0;
          if (modalTransform.axisLock === 'xz') deltaWorld.y = 0;
          if (modalTransform.axisLock === 'yz') deltaWorld.x = 0;
        }
        const invRotScale = new T.Matrix4().compose(
          new T.Vector3(0, 0, 0),
          new T.Quaternion().setFromEuler(new T.Euler(
            Utils.degToRad(obj.rotation[0]),
            Utils.degToRad(obj.rotation[1]),
            Utils.degToRad(obj.rotation[2])
          )),
          new T.Vector3(...obj.scale)
        ).invert();
        const localDelta = deltaWorld.applyMatrix4(invRotScale);
        E3D.MeshEdit.applyModalVertexTransform(obj, es, 'move', [localDelta.x, localDelta.y, localDelta.z]);
      } else if (modalTransform.type === 'rotate') {
        const deg = numericOverride !== null ? numericOverride : (mdx - mdy) * 0.6;
        E3D.MeshEdit.applyModalVertexTransform(obj, es, 'rotate', { axis: modalTransform.axisLock || 'z', deg });
      } else if (modalTransform.type === 'scale') {
        const fac = numericOverride !== null ? numericOverride : Math.max(0.02, 1 + (mdx - mdy) * 0.008);
        E3D.MeshEdit.applyModalVertexTransform(obj, es, 'scale', { axis: modalTransform.axisLock, factor: fac });
      }
      return;
    }

    for (const snap of modalTransform.snapshots) {
      const obj = s.objects[snap.id];
      if (!obj) continue;

      if (modalTransform.type === 'move') {
        let delta = new T.Vector3();
        if (modalTransform.axisLock && modalTransform.axisLock.length === 1) {
          const axisVec = getWorldAxisVector(modalTransform.axisLock, modalTransform.localSpace, obj);
          const amt = numericOverride !== null
            ? numericOverride
            : projectMouseAlongWorldAxis(modalTransform.originWorld, axisVec, mdx, mdy);
          delta = axisVec.clone().multiplyScalar(amt);
        } else {
          const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
          const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
          const factor = camera.position.distanceTo(new T.Vector3(...modalTransform.originWorld)) * 0.0016;
          delta.addScaledVector(right, mdx * factor).addScaledVector(up, -mdy * factor);
          if (modalTransform.axisLock === 'xy') delta.z = 0;
          if (modalTransform.axisLock === 'xz') delta.y = 0;
          if (modalTransform.axisLock === 'yz') delta.x = 0;
        }
        const nx = snap.loc[0] + delta.x;
        const ny = snap.loc[1] + delta.y;
        const nz = snap.loc[2] + delta.z;
        obj.location = [
          snapStep ? Math.round(nx / snapStep) * snapStep : nx,
          snapStep ? Math.round(ny / snapStep) * snapStep : ny,
          snapStep ? Math.round(nz / snapStep) * snapStep : nz
        ];
      } else if (modalTransform.type === 'rotate') {
        const deg = numericOverride !== null ? numericOverride : (mdx - mdy) * 0.6;
        const ax = modalTransform.axisLock || 'z';
        obj.rotation = [...snap.rot];
        if (ax === 'x') obj.rotation[0] += deg;
        if (ax === 'y') obj.rotation[1] += deg;
        if (ax === 'z') obj.rotation[2] += deg;
      } else if (modalTransform.type === 'scale') {
        const fac = numericOverride !== null ? numericOverride : Math.max(0.01, 1 + (mdx - mdy) * 0.008);
        obj.scale = [...snap.scale];
        if (!modalTransform.axisLock || modalTransform.axisLock.includes('x')) obj.scale[0] *= fac;
        if (!modalTransform.axisLock || modalTransform.axisLock.includes('y')) obj.scale[1] *= fac;
        if (!modalTransform.axisLock || modalTransform.axisLock.includes('z')) obj.scale[2] *= fac;
      }
      applyTransformToThree(obj.id);
    }
    if (active && modalTransform.type === 'move') {
      modalTransform.originWorld = [...active.location];
      updateAxisGuidesVisual();
    }
    Events.emit('object:changed', { ids: s.selectedIds, live: true });
    updateStatsHud();
  }

  function applyModalNumeric() {
    if (!modalTransform.active) return;
    if (!modalTransform.numericBuffer) {
      applyModalDelta(orbit.lastX, orbit.lastY, 0);
      return;
    }
    const val = Utils.parseExpression(modalTransform.numericBuffer, 0);
    applyModalDelta(orbit.lastX, orbit.lastY, val);
    updateStatsHud();
  }

  function finishModalTransform(cancel = false) {
    if (!modalTransform.active) return;
    const s = State.get();
    if (cancel) {
      State.undo();
    } else {
      if (modalTransform.contextMode === 'edit' && modalTransform.editSnapshot) {
        Events.emit('object:rebuilt', { id: modalTransform.editSnapshot.objId });
      } else {
        Events.emit('object:changed', { ids: s.selectedIds });
      }
      State.setLastOperation({ title: `${modalTransform.type.toUpperCase()}`, params: { axis: modalTransform.axisLock || 'Free' } });
    }
    modalTransform.active = false;
    modalTransform.editSnapshot = null;
    updateAxisGuidesVisual();
    updateStatsHud();
  }

  function pickAtClientPos(clientX, clientY) {
    if (!hasThree() || !canvas || !camera) return null;
    const rect = canvas.getBoundingClientRect();
    const ndc = new window.THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new window.THREE.Raycaster();
    raycaster.params.Line.threshold = 0.05;
    raycaster.params.Points.threshold = 0.05;
    raycaster.setFromCamera(ndc, camera);

    if (gizmoRoot && gizmoRoot.visible) {
      const gHits = raycaster.intersectObjects(gizmoRoot.children, true);
      if (gHits.length > 0 && gHits[0].object.userData.gizmoAxis) {
        return { gizmoAxis: gHits[0].object.userData.gizmoAxis, point: gHits[0].point };
      }
    }

    const hits = raycaster.intersectObjects(userRoot.children, true);
    for (const h of hits) {
      if (h.object.userData.isNonPickableOverlay) continue;
      const id = h.object.userData.e3dId;
      if (id && State.get().objects[id] && State.get().objects[id].selectable && State.get().objects[id].visible) {
        return { objectId: id, point: h.point };
      }
    }
    return { ray: raycaster.ray };
  }

  function ensureBoxSelectEl() {
    if (!boxSelectEl) {
      boxSelectEl = document.createElement('div');
      boxSelectEl.style.cssText = 'position:fixed;border:1px dashed #e2e2e2;background:rgba(53,116,184,0.18);pointer-events:none;z-index:2000;display:none;';
      document.body.appendChild(boxSelectEl);
    }
    return boxSelectEl;
  }

  function finishBoxSelect(x1, y1, x2, y2, additive) {
    if (!camera || !canvas || typeof window.THREE === 'undefined') return;
    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
    const rect = canvas.getBoundingClientRect();
    const s = State.get();
    const matched = [];
    for (const id of s.objectOrder) {
      const obj = s.objects[id];
      if (!obj || !obj.visible || !obj.selectable) continue;
      const v = new window.THREE.Vector3(obj.location[0], obj.location[1], obj.location[2]).project(camera);
      const sx = rect.left + (v.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-v.y * 0.5 + 0.5) * rect.height;
      if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) matched.push(id);
    }
    if (additive) {
      State.setSelection([...s.selectedIds, ...matched], matched[matched.length - 1] || s.activeId);
    } else {
      State.setSelection(matched, matched[matched.length - 1] || null);
    }
  }

  function bindCanvasInput() {
    if (!canvas) return;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('mousedown', (e) => {
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.downX = e.clientX;
      orbit.downY = e.clientY;

      if (modalTransform.active) {
        if (e.button === 0) finishModalTransform(false);
        else if (e.button === 2) finishModalTransform(true);
        return;
      }

      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        orbit.isDragging = true;
        orbit.dragMode = e.shiftKey ? 'pan' : 'orbit';
        return;
      }

      if (e.button === 2 && e.shiftKey) {
        const hit = pickAtClientPos(e.clientX, e.clientY);
        const s = State.get();
        if (hit && hit.point) {
          s.cursor.location = [hit.point.x, hit.point.y, hit.point.z];
        } else if (hit && hit.ray) {
          const plane = new window.THREE.Plane(new window.THREE.Vector3(0, 0, 1), 0);
          const pt = new window.THREE.Vector3();
          if (hit.ray.intersectPlane(plane, pt)) s.cursor.location = [pt.x, pt.y, pt.z];
        }
        if (cursorMesh) cursorMesh.position.set(s.cursor.location[0], s.cursor.location[1], s.cursor.location[2]);
        Events.emit('cursor:changed', s.cursor);
        return;
      }

      if (e.button === 2 && !e.shiftKey) {
        E3D.Controls?.openContextMenu(e.clientX, e.clientY);
        return;
      }

      if (e.button === 0) {
        const hit = pickAtClientPos(e.clientX, e.clientY);
        if (hit && hit.gizmoAxis) {
          const active = State.getActiveObject();
          if (active) {
            State.pushUndo('Gizmo Transform');
            orbit.isDragging = true;
            orbit.dragMode = 'gizmo';
            gizmoDrag.axis = hit.gizmoAxis;
            gizmoDrag.mode = State.get().activeTool === 'rotate' ? 'rotate' : (State.get().activeTool === 'scale' ? 'scale' : 'move');
            gizmoDrag.startX = e.clientX;
            gizmoDrag.startY = e.clientY;
            gizmoDrag.originWorld = [...active.location];
            gizmoDrag.snapshots = State.getSelectedObjects().map((o) => ({
              id: o.id, loc: [...o.location], rot: [...o.rotation], scale: [...o.scale]
            }));
          }
          return;
        }

        if (hit && hit.objectId) {
          State.selectObject(hit.objectId, e.shiftKey);
        } else if (State.get().mode === 'object') {
          orbit.isDragging = true;
          orbit.dragMode = 'box_select';
        }
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (modalTransform.active) {
        if (!modalTransform.numericBuffer) applyModalDelta(e.clientX, e.clientY, null);
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;
        return;
      }

      if (!orbit.isDragging) return;
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;

      if (orbit.dragMode === 'orbit') {
        orbit.theta -= dx * 0.008;
        orbit.phi = Utils.clamp(orbit.phi - dy * 0.008, 0.05, Math.PI - 0.05);
        updateCameraTransform();
      } else if (orbit.dragMode === 'pan' && camera) {
        const factor = orbit.radius * 0.0014;
        const right = new window.THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const up = new window.THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
        orbit.target.x -= right.x * dx * factor - up.x * dy * factor;
        orbit.target.y -= right.y * dx * factor - up.y * dy * factor;
        orbit.target.z -= right.z * dx * factor - up.z * dy * factor;
        updateCameraTransform();
      } else if (orbit.dragMode === 'box_select') {
        const dist = Math.hypot(e.clientX - orbit.downX, e.clientY - orbit.downY);
        if (dist > 5) {
          const el = ensureBoxSelectEl();
          el.style.display = 'block';
          el.style.left = `${Math.min(orbit.downX, e.clientX)}px`;
          el.style.top = `${Math.min(orbit.downY, e.clientY)}px`;
          el.style.width = `${Math.abs(e.clientX - orbit.downX)}px`;
          el.style.height = `${Math.abs(e.clientY - orbit.downY)}px`;
        }
      } else if (orbit.dragMode === 'gizmo') {
        const s = State.get();
        const active = State.getActiveObject();
        const mdx = e.clientX - gizmoDrag.startX;
        const mdy = e.clientY - gizmoDrag.startY;
        const local = s.orientation === 'local';
        const axisVec = getWorldAxisVector(gizmoDrag.axis, local, active);
        const amt = projectMouseAlongWorldAxis(gizmoDrag.originWorld, axisVec, mdx, mdy);
        const axIdx = gizmoDrag.axis === 'x' ? 0 : (gizmoDrag.axis === 'y' ? 1 : 2);

        for (const snap of gizmoDrag.snapshots) {
          const obj = s.objects[snap.id];
          if (!obj) continue;
          if (gizmoDrag.mode === 'move') {
            obj.location = [
              snap.loc[0] + axisVec.x * amt,
              snap.loc[1] + axisVec.y * amt,
              snap.loc[2] + axisVec.z * amt
            ];
          } else if (gizmoDrag.mode === 'rotate') {
            obj.rotation = [...snap.rot];
            obj.rotation[axIdx] += (mdx - mdy) * 0.6;
          } else if (gizmoDrag.mode === 'scale') {
            obj.scale = [...snap.scale];
            obj.scale[axIdx] = Math.max(0.01, snap.scale[axIdx] + amt);
          }
          applyTransformToThree(obj.id);
        }
        Events.emit('object:changed', { ids: s.selectedIds, live: true });
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (orbit.isDragging && orbit.dragMode === 'gizmo') {
        Events.emit('object:changed', { ids: State.get().selectedIds });
      } else if (orbit.isDragging && orbit.dragMode === 'box_select') {
        if (boxSelectEl) boxSelectEl.style.display = 'none';
        const dist = Math.hypot(e.clientX - orbit.downX, e.clientY - orbit.downY);
        if (dist > 5) {
          finishBoxSelect(orbit.downX, orbit.downY, e.clientX, e.clientY, e.shiftKey);
        } else if (!e.shiftKey) {
          State.setSelection([], null);
        }
      }
      orbit.isDragging = false;
      orbit.dragMode = null;
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      orbit.radius = Utils.clamp(orbit.radius * (e.deltaY > 0 ? 1.1 : 0.9), 0.2, 500);
      updateCameraTransform();
    }, { passive: false });

    const navCanvas = document.getElementById('e3d-nav-gizmo');
    if (navCanvas) {
      navCanvas.addEventListener('click', (e) => {
        const rect = navCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left, y = e.clientY - rect.top;
        let best = null, minDist = 14;
        for (const p of navCanvas._hitPoints || []) {
          const d = Math.hypot(p.px - x, p.py - y);
          if (d < minDist) { minDist = d; best = p; }
        }
        if (best) Viewport3D.setPresetView(best.view);
      });
    }
  }

  function renderFrame() {
    requestAnimationFrame(renderFrame);
    if (!renderer || !scene || !camera) return;

    if (walkActive && walkKeys.size > 0) {
      const speed = 0.08;
      const forward = new window.THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const right = new window.THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      if (walkKeys.has('KeyW')) { orbit.target.x += forward.x * speed; orbit.target.y += forward.y * speed; orbit.target.z += forward.z * speed; }
      if (walkKeys.has('KeyS')) { orbit.target.x -= forward.x * speed; orbit.target.y -= forward.y * speed; orbit.target.z -= forward.z * speed; }
      if (walkKeys.has('KeyD')) { orbit.target.x += right.x * speed; orbit.target.y += right.y * speed; }
      if (walkKeys.has('KeyA')) { orbit.target.x -= right.x * speed; orbit.target.y -= right.y * speed; }
      if (walkKeys.has('KeyE')) orbit.target.z += speed;
      if (walkKeys.has('KeyQ')) orbit.target.z -= speed;
      updateCameraTransform();
    }

    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w > 0 && h > 0) {
      if (canvas.width !== w || canvas.height !== h) {
        renderer.setSize(w, h, false);
        updateCameraTransform();
      }
      updateGizmoPosition();
      updateAxisGuidesVisual();
      const s = State.get();
      if (s.viewport.quadView) {
        const hw = Math.floor(w / 2), hh = Math.floor(h / 2);
        renderer.setScissorTest(true);
        const quads = [
          { x: 0, y: 0, cam: perspCam },
          { x: 0, y: hh, theta: -Math.PI / 2, phi: 0.01 },
          { x: hw, y: hh, theta: -Math.PI / 2, phi: Math.PI / 2 },
          { x: hw, y: 0, theta: 0, phi: Math.PI / 2 }
        ];
        const saved = { theta: orbit.theta, phi: orbit.phi };
        quads.forEach((q) => {
          renderer.setViewport(q.x, q.y, hw, hh);
          renderer.setScissor(q.x, q.y, hw, hh);
          if (q.cam) renderer.render(scene, q.cam);
          else { orbit.theta = q.theta; orbit.phi = q.phi; updateCameraTransform(); renderer.render(scene, orthoCam); }
        });
        orbit.theta = saved.theta; orbit.phi = saved.phi;
        updateCameraTransform();
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, w, h);
      } else {
        renderer.render(scene, camera);
      }
      drawNavGizmo();
    }
  }

  const Viewport3D = {
    init() {
      canvas = document.getElementById('e3d-canvas');
      if (!hasThree() || !canvas) return;
      const T = window.THREE;
      T.Object3D.DefaultUp.set(0, 0, 1);

      renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;

      scene = new T.Scene();
      userRoot = new T.Group();
      helperRoot = new T.Group();
      gizmoRoot = createTransformGizmo();
      cursorMesh = createCursorGizmo();
      axisGuideGroup = createAxisGuides();
      axisGuideGroup.visible = false;

      scene.add(userRoot, helperRoot, gizmoRoot, cursorMesh, axisGuideGroup);

      perspCam = new T.PerspectiveCamera(40, 1.77, 0.1, 1000);
      orthoCam = new T.OrthographicCamera(-5, 5, 5, -5, -1000, 1000);
      updateCameraTransform();

      if (E3D.Shading) E3D.Shading.init(scene, renderer, helperRoot);
      syncAllObjects();
      bindCanvasInput();

      Events.on('state:restored', syncAllObjects);
      Events.on('scene:changed', syncAllObjects);
      Events.on('object:rebuilt', ({ id }) => { rebuildSingleObject(id); updateStatsHud(); });
      Events.on('object:changed', ({ ids }) => {
        (ids || State.get().selectedIds).forEach(applyTransformToThree);
        updateStatsHud();
      });
      Events.on('selection:changed', () => {
        if (E3D.Shading) E3D.Shading.updateSelectionVisuals();
        updateStatsHud();
      });
      Events.on('viewport:changed', () => {
        updateCameraTransform();
        if (E3D.Shading) E3D.Shading.applySceneShading();
        updateStatsHud();
      });
      Events.on('cursor:changed', (c) => {
        if (cursorMesh) cursorMesh.position.set(c.location[0], c.location[1], c.location[2]);
      });

      renderFrame();
    },

    getScene: () => scene,
    getCamera: () => camera,
    getRenderer: () => renderer,
    getObjectMap: () => objectMap,
    getModalTransform: () => modalTransform,

    startModalTransform,
    finishModalTransform,
    applyModalNumeric,
    updateAxisGuidesVisual,
    updateStatsHud,

    setPresetView(viewName) {
      const presets = {
        front:  { theta: -Math.PI / 2, phi: Math.PI / 2 },
        back:   { theta: Math.PI / 2,  phi: Math.PI / 2 },
        right:  { theta: 0,            phi: Math.PI / 2 },
        left:   { theta: Math.PI,      phi: Math.PI / 2 },
        top:    { theta: -Math.PI / 2, phi: 0.01 },
        bottom: { theta: -Math.PI / 2, phi: Math.PI - 0.01 }
      };
      if (presets[viewName]) {
        orbit.theta = presets[viewName].theta;
        orbit.phi = presets[viewName].phi;
        updateCameraTransform();
      } else if (viewName === 'camera') {
        const camObj = State.get().objects[State.get().viewport.activeCameraId];
        if (camObj) {
          orbit.target = { x: 0, y: 0, z: 0 };
          const v = new window.THREE.Vector3(camObj.location[0], camObj.location[1], camObj.location[2]);
          orbit.radius = Math.max(1, v.length());
          orbit.theta = Math.atan2(v.y, v.x);
          orbit.phi = Math.acos(Utils.clamp(v.z / orbit.radius, -1, 1));
          updateCameraTransform();
        }
      }
    },

    frameSelected() {
      const active = State.getActiveObject();
      if (!active) return;
      orbit.target = { x: active.location[0], y: active.location[1], z: active.location[2] };
      orbit.radius = Math.max(2.5, Math.max(...active.scale) * 3.5);
      updateCameraTransform();
    },

    frameAll() {
      orbit.target = { x: 0, y: 0, z: 0 };
      orbit.radius = 8.5;
      updateCameraTransform();
    },

    toggleWalk(enable) {
      walkActive = enable !== undefined ? enable : !walkActive;
      return walkActive;
    },
    setWalkKey(code, pressed) {
      if (pressed) walkKeys.add(code);
      else walkKeys.delete(code);
    },

    captureImageDataUrl() {
      if (!renderer || !scene || !camera) return '';
      renderer.render(scene, camera);
      return canvas.toDataURL('image/png');
    }
  };

  E3D.Viewport3D = Viewport3D;
})(window.Editor3D);
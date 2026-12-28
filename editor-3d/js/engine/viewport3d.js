// editor-3d/js/engine/viewport3d.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  let renderer = null;
  let scene = null;
  let camera = null;
  let perspCam = null;
  let orthoCam = null;
  let canvas = null;

  // Groups inside Three.js Scene (Z-Up)
  let userRoot = null;
  let helperRoot = null;
  let gizmoRoot = null;
  let cursorMesh = null;

  // Maps: objId -> THREE.Object3D
  const objectMap = new Map();

  // Orbit Camera Controller State (Z-Up Spherical)
  const orbit = {
    target: { x: 0, y: 0, z: 0 },
    radius: 7.5,
    theta: 0.78, // azimuth around Z
    phi: 1.05,   // polar angle from +Z
    isDragging: false,
    dragMode: null, // 'orbit' | 'pan' | 'gizmo' | 'modal_transform' | 'box_select'
    lastX: 0,
    lastY: 0,
    downX: 0,
    downY: 0
  };

  // Interactive Modal Transform (G / R / S)
  const modalTransform = {
    active: false,
    type: null, // 'move' | 'rotate' | 'scale'
    axisLock: null, // null | 'x' | 'y' | 'z' | 'xy' | 'yz' | 'xz'
    localSpace: false,
    numericBuffer: '',
    startX: 0,
    startY: 0,
    snapshots: [] // { id, loc, rot, scale }
  };

  // Active 3D Transform Gizmo Drag
  const gizmoDrag = {
    axis: null, // 'x'|'y'|'z'
    mode: null, // 'move'|'rotate'|'scale'
    startMouse: { x: 0, y: 0 },
    snapshots: []
  };

  // Walk Navigation Keys
  const walkKeys = new Set();
  let walkActive = false;

  function hasThree() {
    return typeof window.THREE !== 'undefined';
  }

  function updateCameraTransform() {
    if (!hasThree() || !perspCam || !orthoCam) return;
    const T = window.THREE;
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

  function createCursorGizmo() {
    const T = window.THREE;
    const group = new T.Group();
    const ringGeo = new T.RingGeometry(0.18, 0.21, 24);
    const ringMat = new T.MeshBasicMaterial({ color: 0xe84848, side: T.DoubleSide, depthTest: false });
    const ring = new T.Mesh(ringGeo, ringMat);
    group.add(ring);

    const pts = [
      new T.Vector3(-0.32, 0, 0), new T.Vector3(0.32, 0, 0),
      new T.Vector3(0, -0.32, 0), new T.Vector3(0, 0.32, 0),
      new T.Vector3(0, 0, -0.32), new T.Vector3(0, 0, 0.32)
    ];
    const lineGeo = new T.BufferGeometry().setFromPoints(pts);
    const lineMat = new T.LineBasicMaterial({ color: 0xffffff, depthTest: false });
    group.add(new T.LineSegments(lineGeo, lineMat));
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
    const scaleFactor = Math.max(0.4, dist * 0.14);
    gizmoRoot.scale.setScalar(scaleFactor);
  }

  function drawNavGizmo() {
    const gc = document.getElementById('e3d-nav-gizmo');
    if (!gc || !camera) return;
    const ctx = gc.getContext('2d');
    const w = gc.width;
    const h = gc.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const r = 28;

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

  function updateStatsHud() {
    const s = State.get();
    let totalVerts = 0;
    let totalTris = 0;
    let totalFaces = 0;
    let totalEdges = 0;
    let visibleCount = 0;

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
          totalEdges += obj.data && obj.data.meshData ? Math.floor(tCount * 1.5) : Math.floor(tCount * 1.5);
        }
      }
    }

    const active = State.getActiveObject();
    const infoEl = document.getElementById('e3d-vp-textinfo');
    if (infoEl) {
      const viewLabel = s.viewport.ortho ? 'Orthographic' : 'Perspective';
      const activeName = active ? active.name : 'None';
      const modeTag = modalTransform.active
        ? ` | ${modalTransform.type.toUpperCase()} ${modalTransform.axisLock ? '[' + modalTransform.axisLock.toUpperCase() + ']' : ''} ${modalTransform.numericBuffer}`
        : '';
      infoEl.textContent = `(${s.timeline.currentFrame}) ${viewLabel} | ${s.mode} | ${activeName}${modeTag}`;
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

    let threeObj = null;
    if (E3D.Primitives && E3D.Primitives.createThreeObject) {
      threeObj = E3D.Primitives.createThreeObject(obj);
    }
    if (!threeObj) return;
    threeObj.userData.e3dId = id;
    threeObj.traverse((child) => { child.userData.e3dId = id; });
    userRoot.add(threeObj);
    objectMap.set(id, threeObj);
    applyTransformToThree(id);
  }

  function syncAllObjects() {
    if (!hasThree() || !userRoot) return;
    const s = State.get();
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

  function startModalTransform(type) {
    const selected = State.getSelectedObjects();
    if (!selected.length) return;
    State.pushUndo(`Transform ${type}`);
    modalTransform.active = true;
    modalTransform.type = type;
    modalTransform.axisLock = null;
    modalTransform.localSpace = State.get().orientation === 'local';
    modalTransform.numericBuffer = '';
    modalTransform.startX = orbit.lastX;
    modalTransform.startY = orbit.lastY;
    modalTransform.snapshots = selected.map((o) => ({
      id: o.id,
      loc: [...o.location],
      rot: [...o.rotation],
      scale: [...o.scale]
    }));
    updateStatsHud();
  }

  function updateModalTransformFromMouse(clientX, clientY) {
    if (!modalTransform.active) return;
    if (modalTransform.numericBuffer) return; // numeric input overrides pointer delta
    const dx = (clientX - modalTransform.startX) * 0.012;
    const dy = (modalTransform.startY - clientY) * 0.012;
    const s = State.get();
    const snapStep = s.snap.enabled && s.snap.target === 'increment' ? s.snap.gridStep : 0;

    for (const snap of modalTransform.snapshots) {
      const obj = s.objects[snap.id];
      if (!obj) continue;
      if (modalTransform.type === 'move') {
        let vx = dx;
        let vy = 0;
        let vz = dy;
        if (modalTransform.axisLock === 'x') { vx = dx; vy = 0; vz = 0; }
        else if (modalTransform.axisLock === 'y') { vx = 0; vy = dx; vz = 0; }
        else if (modalTransform.axisLock === 'z') { vx = 0; vy = 0; vz = dy; }
        else {
          // View-aligned horizontal & vertical
          const right = new window.THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
          const up = new window.THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
          const delta = right.multiplyScalar(dx).add(up.multiplyScalar(dy));
          vx = delta.x; vy = delta.y; vz = delta.z;
          if (modalTransform.axisLock === 'xy') vz = 0;
          if (modalTransform.axisLock === 'xz') vy = 0;
          if (modalTransform.axisLock === 'yz') vx = 0;
        }
        const nx = snap.loc[0] + vx;
        const ny = snap.loc[1] + vy;
        const nz = snap.loc[2] + vz;
        obj.location = [
          snapStep ? Math.round(nx / snapStep) * snapStep : nx,
          snapStep ? Math.round(ny / snapStep) * snapStep : ny,
          snapStep ? Math.round(nz / snapStep) * snapStep : nz
        ];
      } else if (modalTransform.type === 'rotate') {
        const deg = (dx + dy) * 45;
        const axis = modalTransform.axisLock || 'z';
        obj.rotation = [...snap.rot];
        if (axis === 'x') obj.rotation[0] += deg;
        if (axis === 'y') obj.rotation[1] += deg;
        if (axis === 'z') obj.rotation[2] += deg;
      } else if (modalTransform.type === 'scale') {
        const factor = Math.max(0.01, 1 + dx + dy);
        obj.scale = [...snap.scale];
        if (!modalTransform.axisLock || modalTransform.axisLock === 'x') obj.scale[0] *= factor;
        if (!modalTransform.axisLock || modalTransform.axisLock === 'y') obj.scale[1] *= factor;
        if (!modalTransform.axisLock || modalTransform.axisLock === 'z') obj.scale[2] *= factor;
      }
      applyTransformToThree(obj.id);
    }
    Events.emit('object:changed', { ids: State.get().selectedIds, live: true });
    updateStatsHud();
  }

  function applyModalNumeric() {
    if (!modalTransform.active || !modalTransform.numericBuffer) return;
    const val = Utils.parseExpression(modalTransform.numericBuffer, 0);
    const s = State.get();
    for (const snap of modalTransform.snapshots) {
      const obj = s.objects[snap.id];
      if (!obj) continue;
      const ax = modalTransform.axisLock || (modalTransform.type === 'rotate' ? 'z' : 'x');
      if (modalTransform.type === 'move') {
        obj.location = [...snap.loc];
        if (ax === 'x') obj.location[0] += val;
        if (ax === 'y') obj.location[1] += val;
        if (ax === 'z') obj.location[2] += val;
      } else if (modalTransform.type === 'rotate') {
        obj.rotation = [...snap.rot];
        if (ax === 'x') obj.rotation[0] += val;
        if (ax === 'y') obj.rotation[1] += val;
        if (ax === 'z') obj.rotation[2] += val;
      } else if (modalTransform.type === 'scale') {
        obj.scale = [...snap.scale];
        if (!modalTransform.axisLock || ax === 'x') obj.scale[0] *= val;
        if (!modalTransform.axisLock || ax === 'y') obj.scale[1] *= val;
        if (!modalTransform.axisLock || ax === 'z') obj.scale[2] *= val;
      }
      applyTransformToThree(obj.id);
    }
    Events.emit('object:changed', { ids: State.get().selectedIds, live: true });
    updateStatsHud();
  }

  function finishModalTransform(cancel = false) {
    if (!modalTransform.active) return;
    const s = State.get();
    if (cancel) {
      for (const snap of modalTransform.snapshots) {
        const obj = s.objects[snap.id];
        if (!obj) continue;
        obj.location = [...snap.loc];
        obj.rotation = [...snap.rot];
        obj.scale = [...snap.scale];
        applyTransformToThree(obj.id);
      }
      State.undo();
    } else {
      Events.emit('object:changed', { ids: s.selectedIds });
    }
    modalTransform.active = false;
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
    raycaster.setFromCamera(ndc, camera);

    // Check transform gizmo first
    if (gizmoRoot && gizmoRoot.visible) {
      const gHits = raycaster.intersectObjects(gizmoRoot.children, true);
      if (gHits.length > 0 && gHits[0].object.userData.gizmoAxis) {
        return { gizmoAxis: gHits[0].object.userData.gizmoAxis, point: gHits[0].point };
      }
    }

    const hits = raycaster.intersectObjects(userRoot.children, true);
    for (const h of hits) {
      const id = h.object.userData.e3dId;
      if (id && State.get().objects[id] && State.get().objects[id].selectable) {
        return { objectId: id, point: h.point };
      }
    }
    return { ray: raycaster.ray };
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

      // Middle click or Alt+Left click -> Orbit / Pan
      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        orbit.isDragging = true;
        orbit.dragMode = e.shiftKey ? 'pan' : 'orbit';
        return;
      }

      // Shift+RightClick -> Place 3D Cursor
      if (e.button === 2 && e.shiftKey) {
        const hit = pickAtClientPos(e.clientX, e.clientY);
        const s = State.get();
        if (hit && hit.point) {
          s.cursor.location = [hit.point.x, hit.point.y, hit.point.z];
        } else if (hit && hit.ray) {
          const plane = new window.THREE.Plane(new window.THREE.Vector3(0, 0, 1), 0);
          const pt = new window.THREE.Vector3();
          if (hit.ray.intersectPlane(plane, pt)) {
            s.cursor.location = [pt.x, pt.y, pt.z];
          }
        }
        if (cursorMesh) cursorMesh.position.set(s.cursor.location[0], s.cursor.location[1], s.cursor.location[2]);
        Events.emit('cursor:changed', s.cursor);
        return;
      }

      // Right Click -> Context Menu
      if (e.button === 2 && !e.shiftKey) {
        if (E3D.Controls && E3D.Controls.openContextMenu) {
          E3D.Controls.openContextMenu(e.clientX, e.clientY);
        }
        return;
      }

      // Left Click -> Gizmo or Object Pick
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
            gizmoDrag.startMouse = { x: e.clientX, y: e.clientY };
            gizmoDrag.snapshots = State.getSelectedObjects().map((o) => ({
              id: o.id, loc: [...o.location], rot: [...o.rotation], scale: [...o.scale]
            }));
          }
          return;
        }

        if (State.get().activeTool === 'cursor') {
          if (hit && hit.point) {
            State.get().cursor.location = [hit.point.x, hit.point.y, hit.point.z];
            if (cursorMesh) cursorMesh.position.copy(hit.point);
            Events.emit('cursor:changed', State.get().cursor);
          }
          return;
        }

        if (hit && hit.objectId) {
          State.selectObject(hit.objectId, e.shiftKey);
        } else if (!e.shiftKey) {
          State.setSelection([], null);
        }
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (modalTransform.active) {
        updateModalTransformFromMouse(e.clientX, e.clientY);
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
      } else if (orbit.dragMode === 'gizmo') {
        const totalDx = (e.clientX - gizmoDrag.startMouse.x) * 0.015;
        const totalDy = (gizmoDrag.startMouse.y - e.clientY) * 0.015;
        const delta = totalDx + totalDy;
        const axIdx = gizmoDrag.axis === 'x' ? 0 : (gizmoDrag.axis === 'y' ? 1 : 2);
        const s = State.get();
        for (const snap of gizmoDrag.snapshots) {
          const obj = s.objects[snap.id];
          if (!obj) continue;
          if (gizmoDrag.mode === 'move') {
            obj.location = [...snap.loc];
            obj.location[axIdx] += delta;
          } else if (gizmoDrag.mode === 'rotate') {
            obj.rotation = [...snap.rot];
            obj.rotation[axIdx] += delta * 45;
          } else if (gizmoDrag.mode === 'scale') {
            obj.scale = [...snap.scale];
            obj.scale[axIdx] = Math.max(0.01, snap.scale[axIdx] + delta * 0.5);
          }
          applyTransformToThree(obj.id);
        }
        Events.emit('object:changed', { ids: s.selectedIds, live: true });
      }
    });

    window.addEventListener('mouseup', () => {
      if (orbit.isDragging && orbit.dragMode === 'gizmo') {
        Events.emit('object:changed', { ids: State.get().selectedIds });
      }
      orbit.isDragging = false;
      orbit.dragMode = null;
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.1 : 0.9;
      orbit.radius = Utils.clamp(orbit.radius * factor, 0.2, 500);
      updateCameraTransform();
    }, { passive: false });

    // Nav Gizmo Click
    const navCanvas = document.getElementById('e3d-nav-gizmo');
    if (navCanvas) {
      navCanvas.addEventListener('click', (e) => {
        const rect = navCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const pts = navCanvas._hitPoints || [];
        let best = null;
        let minDist = 14;
        for (const p of pts) {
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

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w > 0 && h > 0) {
      if (canvas.width !== w || canvas.height !== h) {
        renderer.setSize(w, h, false);
        updateCameraTransform();
      }
      updateGizmoPosition();
      const s = State.get();
      if (s.viewport.quadView) {
        const hw = Math.floor(w / 2);
        const hh = Math.floor(h / 2);
        renderer.setScissorTest(true);
        // Bottom-Left: Persp, Top-Left: Top, Top-Right: Front, Bottom-Right: Right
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
          if (q.cam) {
            renderer.render(scene, q.cam);
          } else {
            orbit.theta = q.theta; orbit.phi = q.phi;
            updateCameraTransform();
            renderer.render(scene, orthoCam);
          }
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
      if (!hasThree() || !canvas) {
        console.warn('[Viewport3D] Three.js not loaded yet or canvas missing.');
        return;
      }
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

      scene.add(userRoot, helperRoot, gizmoRoot, cursorMesh);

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
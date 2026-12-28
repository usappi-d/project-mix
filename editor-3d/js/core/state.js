// editor-3d/js/core/state.js
(function (E3D) {
  'use strict';

  const { Utils, Events } = E3D;

  function createDefaultMaterial(id = 'mat_default', name = 'Material') {
    return {
      id,
      name,
      baseColor: '#cccccc',
      metallic: 0.0,
      roughness: 0.5,
      ior: 1.45,
      alpha: 1.0,
      specular: 0.5,
      transmission: 0.0,
      coatWeight: 0.0,
      coatRoughness: 0.03,
      sheenWeight: 0.0,
      emissionColor: '#000000',
      emissionStrength: 0.0,
      wireframe: false,
      doubleSided: false,
      mapAssetId: null,
      normalAssetId: null,
      roughnessAssetId: null,
      nodes: [
        { id: 'n_bsdf', type: 'Principled BSDF', x: 160, y: 120, params: {} },
        { id: 'n_out', type: 'Material Output', x: 420, y: 140, params: {} }
      ],
      links: [
        { from: 'n_bsdf', fromSocket: 'BSDF', to: 'n_out', toSocket: 'Surface' }
      ]
    };
  }

  function createObjectRecord(opts = {}) {
    const type = opts.type || 'mesh';
    const id = opts.id || Utils.uid('obj');
    return {
      id,
      name: opts.name || 'Object',
      type, // mesh | light | camera | curve | text | empty | armature | lattice
      primitive: opts.primitive || null,
      collectionId: opts.collectionId || 'col_default',
      parentId: opts.parentId || null,
      visible: opts.visible !== undefined ? opts.visible : true,
      renderable: opts.renderable !== undefined ? opts.renderable : true,
      selectable: opts.selectable !== undefined ? opts.selectable : true,
      location: opts.location ? [...opts.location] : [0, 0, 0],
      rotation: opts.rotation ? [...opts.rotation] : [0, 0, 0], // degrees XYZ
      scale: opts.scale ? [...opts.scale] : [1, 1, 1],
      rotationMode: opts.rotationMode || 'XYZ',
      lockLocation: [false, false, false],
      lockRotation: [false, false, false],
      lockScale: [false, false, false],
      displayColor: opts.displayColor || '#b8b8b8',
      shadeSmooth: opts.shadeSmooth || false,
      autoSmoothAngle: 30,
      materialId: opts.materialId || (type === 'mesh' ? 'mat_default' : null),
      modifiers: opts.modifiers ? Utils.deepClone(opts.modifiers) : [],
      constraints: opts.constraints ? Utils.deepClone(opts.constraints) : [],
      shapeKeys: opts.shapeKeys ? Utils.deepClone(opts.shapeKeys) : [{ name: 'Basis', value: 0 }],
      physics: opts.physics || { rigidBody: false, rbType: 'active', mass: 1.0, cloth: false, collision: false },
      data: opts.data || {},
      keyframes: opts.keyframes || {} // e.g. { "location.0": [{ frame: 1, value: 0, interp: "bezier" }] }
    };
  }

  function createInitialState() {
    const state = {
      projectName: 'Untitled.pm3d',
      workspace: 'layout',
      mode: 'object',
      meshSubMode: 'vertex',
      activeTool: 'select_box',
      orientation: 'global',
      pivot: 'median',
      snap: { enabled: false, target: 'increment', gridStep: 0.25 },
      proportional: { enabled: false, falloff: 'smooth', radius: 1.0, connectedOnly: false },
      cursor: { location: [0, 0, 0], rotation: [0, 0, 0] },
      viewport: {
        shading: 'solid',
        xray: false,
        xrayAlpha: 0.5,
        overlays: true,
        showGrid: true,
        showAxes: true,
        showOrigins: true,
        showWireframe: false,
        faceOrientation: false,
        showNormals: false,
        ortho: false,
        quadView: false,
        focalLength: 50,
        clipStart: 0.1,
        clipEnd: 1000,
        activeCameraId: 'obj_camera',
        matcap: 'clay'
      },
      units: {
        system: 'metric',
        scale: 1.0,
        length: 'm',
        rotation: 'deg'
      },
      render: {
        engine: 'eevee',
        samples: 32,
        resolutionX: 1920,
        resolutionY: 1080,
        resolutionPct: 100,
        transparentFilm: false,
        viewTransform: 'AgX',
        look: 'None',
        exposure: 0.0,
        gamma: 1.0,
        bloom: false,
        ao: true
      },
      world: {
        bgColor: '#2c2c2c',
        bgStrength: 1.0,
        hdriAssetId: null,
        fogEnabled: false,
        fogDensity: 0.02
      },
      timeline: {
        currentFrame: 1,
        startFrame: 1,
        endFrame: 250,
        fps: 24,
        playing: false,
        autoKey: false,
        syncMode: 'play_every'
      },
      collections: [
        { id: 'col_scene', name: 'Scene Collection', parentId: null, visible: true, color: 'none' },
        { id: 'col_default', name: 'Collection', parentId: 'col_scene', visible: true, color: 'none' }
      ],
      materials: {
        mat_default: createDefaultMaterial('mat_default', 'Material')
      },
      objects: {},
      objectOrder: [],
      selectedIds: ['obj_cube'],
      activeId: 'obj_cube',
      activePropTab: 'object',
      lastOperation: null,
      preferences: {
        undoSteps: 64,
        orbitMethod: 'turntable',
        autoSaveMinutes: 1,
        themeAccent: '#3574b8'
      }
    };

    const cube = createObjectRecord({
      id: 'obj_cube',
      name: 'Cube',
      type: 'mesh',
      primitive: 'cube',
      location: [0, 0, 0],
      data: { size: 2, segments: 1 }
    });
    const light = createObjectRecord({
      id: 'obj_light',
      name: 'Light',
      type: 'light',
      location: [4, -3, 5],
      data: { lightType: 'point', color: '#ffffff', power: 1000, radius: 0.25, spotSize: 45, spotBlend: 0.15, castShadow: true }
    });
    const camera = createObjectRecord({
      id: 'obj_camera',
      name: 'Camera',
      type: 'camera',
      location: [7.35, -6.92, 4.95],
      rotation: [63.5, 0, 46.7],
      data: { camType: 'perspective', focalLength: 50, orthoScale: 6, clipStart: 0.1, clipEnd: 100, dof: false, fstop: 2.8, focusDist: 10 }
    });

    state.objects[cube.id] = cube;
    state.objects[light.id] = light;
    state.objects[camera.id] = camera;
    state.objectOrder = [cube.id, light.id, camera.id];

    return state;
  }

  let data = createInitialState();
  const undoStack = [];
  const redoStack = [];

  const State = {
    get() {
      return data;
    },
    getActiveObject() {
      return data.activeId ? data.objects[data.activeId] || null : null;
    },
    getSelectedObjects() {
      return data.selectedIds.map((id) => data.objects[id]).filter(Boolean);
    },
    getMaterial(matId) {
      return data.materials[matId] || data.materials.mat_default;
    },
    createObjectRecord,
    createDefaultMaterial,

    pushUndo(label = 'Action') {
      const maxSteps = (data.preferences && data.preferences.undoSteps) || 64;
      undoStack.push({
        label,
        time: Date.now(),
        snapshot: Utils.deepClone(data)
      });
      if (undoStack.length > maxSteps) undoStack.shift();
      redoStack.length = 0;
      Events.emit('history:changed', { canUndo: undoStack.length > 0, canRedo: false, label });
    },

    undo() {
      if (!undoStack.length) return false;
      const entry = undoStack.pop();
      redoStack.push({
        label: entry.label,
        time: Date.now(),
        snapshot: Utils.deepClone(data)
      });
      data = entry.snapshot;
      Events.emit('state:restored', { reason: 'undo', label: entry.label });
      Events.emit('history:changed', { canUndo: undoStack.length > 0, canRedo: redoStack.length > 0 });
      return true;
    },

    redo() {
      if (!redoStack.length) return false;
      const entry = redoStack.pop();
      undoStack.push({
        label: entry.label,
        time: Date.now(),
        snapshot: Utils.deepClone(data)
      });
      data = entry.snapshot;
      Events.emit('state:restored', { reason: 'redo', label: entry.label });
      Events.emit('history:changed', { canUndo: undoStack.length > 0, canRedo: redoStack.length > 0 });
      return true;
    },

    getUndoHistory() {
      return undoStack.map((item, idx) => ({ index: idx, label: item.label, time: item.time }));
    },

    restoreSnapshot(snapshot, reason = 'load') {
      if (!snapshot || !snapshot.objects) return;
      data = snapshot;
      undoStack.length = 0;
      redoStack.length = 0;
      Events.emit('state:restored', { reason });
      Events.emit('history:changed', { canUndo: false, canRedo: false });
    },

    resetNew() {
      State.pushUndo('New Scene');
      data = createInitialState();
      Events.emit('state:restored', { reason: 'new' });
    },

    setSelection(ids, activeId = null) {
      const valid = ids.filter((id) => Boolean(data.objects[id]));
      data.selectedIds = Array.from(new Set(valid));
      if (activeId && data.objects[activeId]) {
        data.activeId = activeId;
      } else if (data.selectedIds.length > 0) {
        data.activeId = data.selectedIds[data.selectedIds.length - 1];
      } else {
        data.activeId = null;
      }
      Events.emit('selection:changed', { selectedIds: data.selectedIds, activeId: data.activeId });
    },

    selectObject(id, additive = false) {
      const obj = data.objects[id];
      if (!obj || !obj.selectable) return;
      if (additive) {
        const exists = data.selectedIds.includes(id);
        const next = exists ? data.selectedIds.filter((x) => x !== id) : [...data.selectedIds, id];
        State.setSelection(next, exists ? next[next.length - 1] || null : id);
      } else {
        State.setSelection([id], id);
      }
    },

    setMode(mode) {
      if (!E3D.CONST.MODES.includes(mode)) return;
      const active = State.getActiveObject();
      if (mode === 'edit' && active && active.type !== 'mesh' && active.type !== 'curve' && active.type !== 'lattice') {
        mode = 'object';
      }
      data.mode = mode;
      Events.emit('mode:changed', { mode });
    },

    setMeshSubMode(sub) {
      if (!E3D.CONST.MESH_SUBMODES.includes(sub)) return;
      data.meshSubMode = sub;
      Events.emit('meshSubMode:changed', { meshSubMode: sub });
    },

    setTool(toolId) {
      data.activeTool = toolId;
      Events.emit('tool:changed', { tool: toolId });
    },

    setLastOperation(op) {
      data.lastOperation = op;
      Events.emit('lastop:changed', op);
    },

    uniqueName(base) {
      const existing = new Set(Object.values(data.objects).map((o) => o.name));
      if (!existing.has(base)) return base;
      let idx = 1;
      while (existing.has(`${base}.${String(idx).padStart(3, '0')}`)) idx += 1;
      return `${base}.${String(idx).padStart(3, '0')}`;
    }
  };

  E3D.State = State;
})(window.Editor3D);
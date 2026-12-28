// editor-3d/js/editors/rigging.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  function evaluateConstraints() {
    const s = State.get();
    for (const id of s.objectOrder) {
      const obj = s.objects[id];
      if (!obj || !obj.constraints || !obj.constraints.length) continue;
      for (const c of obj.constraints) {
        if (c.enabled === false) continue;
        const target = s.objects[c.targetId];
        if (c.type === 'copy_location' && target) {
          obj.location = [...target.location];
        } else if (c.type === 'copy_rotation' && target) {
          obj.rotation = [...target.rotation];
        } else if (c.type === 'limit_location') {
          obj.location[2] = Math.max(0, obj.location[2]);
        } else if (c.type === 'track_to' && target) {
          const dx = target.location[0] - obj.location[0];
          const dy = target.location[1] - obj.location[1];
          obj.rotation[2] = Utils.radToDeg(Math.atan2(dy, dx));
        }
      }
    }
  }

  const Rigging = {
    addConstraint(objId, type) {
      const s = State.get();
      const obj = s.objects[objId];
      if (!obj) return;
      State.pushUndo(`Add Constraint ${type}`);
      const firstOther = s.objectOrder.find((id) => id !== objId) || '';
      if (!obj.constraints) obj.constraints = [];
      obj.constraints.push({
        id: Utils.uid('con'),
        type,
        targetId: firstOther,
        influence: 1.0,
        enabled: true
      });
      evaluateConstraints();
      Events.emit('object:changed', { ids: [objId] });
    },

    removeConstraint(objId, conId) {
      const obj = State.get().objects[objId];
      if (!obj || !obj.constraints) return;
      State.pushUndo('Remove Constraint');
      obj.constraints = obj.constraints.filter((c) => c.id !== conId);
    },

    addShapeKey(objId) {
      const obj = State.get().objects[objId];
      if (!obj || obj.type !== 'mesh' || !obj.data.meshData) return;
      State.pushUndo('Add Shape Key');
      if (!obj.shapeKeys) obj.shapeKeys = [{ name: 'Basis', value: 0 }];
      const md = obj.data.meshData;
      // Store current vertex snapshot or a subtle upward morph offset for quick blendshape demo
      if (!obj.shapeKeys[0].verts) {
        obj.shapeKeys[0].verts = md.vertices.map((v) => [...v]);
      }
      const keyVerts = md.vertices.map((v) => [v[0] * 1.15, v[1] * 1.15, v[2] + 0.35]);
      obj.shapeKeys.push({
        name: `Key ${obj.shapeKeys.length}`,
        value: 0,
        verts: keyVerts
      });
    },

    setShapeKeyValue(objId, index, value) {
      const obj = State.get().objects[objId];
      if (!obj || !obj.shapeKeys || !obj.shapeKeys[index] || !obj.data.meshData) return;
      obj.shapeKeys[index].value = Utils.clamp(value, 0, 1);
      const basis = obj.shapeKeys[0].verts || obj.data.meshData.vertices;
      const result = basis.map((v) => [v[0], v[1], v[2]]);
      for (let k = 1; k < obj.shapeKeys.length; k += 1) {
        const sk = obj.shapeKeys[k];
        if (!sk.verts || !sk.value) continue;
        for (let i = 0; i < result.length; i += 1) {
          if (!sk.verts[i]) continue;
          result[i][0] += (sk.verts[i][0] - basis[i][0]) * sk.value;
          result[i][1] += (sk.verts[i][1] - basis[i][1]) * sk.value;
          result[i][2] += (sk.verts[i][2] - basis[i][2]) * sk.value;
        }
      }
      obj.data.meshData.vertices = result;
      Events.emit('object:rebuilt', { id: objId });
    },

    init() {
      Events.on('object:changed', ({ live }) => {
        if (!live) evaluateConstraints();
      });
    }
  };

  E3D.Rigging = Rigging;
})(window.Editor3D);
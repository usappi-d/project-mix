// editor-3d/js/engine/primitives.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  // Build editable MeshData { vertices: [[x,y,z]...], faces: [[i0,i1,i2...]], uvs: [[u,v]...] }
  function buildEditableMeshData(primitive, params = {}) {
    if (typeof window.THREE === 'undefined') {
      return { vertices: [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]], faces: [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]], selectedVerts: [], selectedEdges: [], selectedFaces: [] };
    }
    const T = window.THREE;
    let geo = null;
    const size = params.size || 2;
    const radius = params.radius || 1;
    const segs = params.segments || 16;

    switch (primitive) {
      case 'plane':
        geo = new T.PlaneGeometry(size, size, 1, 1);
        break;
      case 'circle':
        geo = new T.CircleGeometry(radius, params.vertices || 24);
        break;
      case 'uv_sphere':
        geo = new T.SphereGeometry(radius, segs, Math.max(6, Math.floor(segs / 2)));
        geo.rotateX(Math.PI / 2);
        break;
      case 'ico_sphere':
        geo = new T.IcosahedronGeometry(radius, params.subdivisions || 1);
        break;
      case 'cylinder':
        geo = new T.CylinderGeometry(radius, radius, params.depth || 2, params.vertices || 24);
        geo.rotateX(Math.PI / 2);
        break;
      case 'cone':
        geo = new T.ConeGeometry(radius, params.depth || 2, params.vertices || 24);
        geo.rotateX(Math.PI / 2);
        break;
      case 'torus':
        geo = new T.TorusGeometry(params.majorRadius || 1, params.minorRadius || 0.25, 12, 28);
        break;
      case 'grid':
        geo = new T.PlaneGeometry(size, size, params.xSub || 8, params.ySub || 8);
        break;
      case 'monkey': {
        // Stylized low-poly Suzanne proxy (head + 2 ears) merged
        geo = new T.DodecahedronGeometry(0.85, 1);
        break;
      }
      case 'cube':
      default: {
        const s = size / 2;
        return {
          vertices: [
            [-s, -s, -s], [ s, -s, -s], [ s,  s, -s], [-s,  s, -s],
            [-s, -s,  s], [ s, -s,  s], [ s,  s,  s], [-s,  s,  s]
          ],
          faces: [
            [0, 3, 2, 1], [4, 5, 6, 7],
            [0, 1, 5, 4], [1, 2, 6, 5],
            [2, 3, 7, 6], [3, 0, 4, 7]
          ],
          uvs: [],
          selectedVerts: [],
          selectedEdges: [],
          selectedFaces: []
        };
      }
    }

    // Extract vertices & indexed triangles from Three.js BufferGeometry
    const pos = geo.attributes.position;
    const uvAttr = geo.attributes.uv;
    const vertices = [];
    const uvs = [];
    for (let i = 0; i < pos.count; i += 1) {
      vertices.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
      if (uvAttr) uvs.push([uvAttr.getX(i), uvAttr.getY(i)]);
    }
    const faces = [];
    if (geo.index) {
      const idx = geo.index;
      for (let i = 0; i < idx.count; i += 3) {
        faces.push([idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]);
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        faces.push([i, i + 1, i + 2]);
      }
    }
    geo.dispose();
    return { vertices, faces, uvs, selectedVerts: [], selectedEdges: [], selectedFaces: [] };
  }

  // Compile editable MeshData (supporting quads/ngons) into Three.js BufferGeometry
  function compileMeshDataToBufferGeometry(meshData) {
    const T = window.THREE;
    const positions = [];
    const uvs = [];
    const verts = meshData.vertices || [];
    const faces = meshData.faces || [];
    const srcUvs = meshData.uvs || [];

    for (const face of faces) {
      if (face.length < 3) continue;
      // Fan triangulation for quads and N-gons
      for (let i = 1; i < face.length - 1; i += 1) {
        const tri = [face[0], face[i], face[i + 1]];
        for (const vi of tri) {
          const v = verts[vi] || [0, 0, 0];
          positions.push(v[0], v[1], v[2]);
          const uv = srcUvs[vi] || [v[0] * 0.5 + 0.5, v[1] * 0.5 + 0.5];
          uvs.push(uv[0], uv[1]);
        }
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }

  function createThreeObject(obj) {
    const T = window.THREE;
    const group = new T.Group();

    if (obj.type === 'mesh') {
      if (!obj.data.meshData) {
        obj.data.meshData = buildEditableMeshData(obj.primitive || 'cube', obj.data);
      }
      // Apply Non-Destructive Modifier Stack if available
      let evaluated = obj.data.meshData;
      if (E3D.Modifiers && obj.modifiers && obj.modifiers.length > 0) {
        evaluated = E3D.Modifiers.evaluateStack(evaluated, obj.modifiers, obj);
      }
      const geo = compileMeshDataToBufferGeometry(evaluated);
      const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xb8b8b8 }));
      group.add(mesh);

      // Wireframe Overlay
      const wireGeo = new T.WireframeGeometry(geo);
      const wire = new T.LineSegments(wireGeo, new T.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.45 }));
      wire.userData.isWireOverlay = true;
      wire.userData.isOverlay = true;
      wire.visible = false;
      group.add(wire);

      // Selection Outline Box
      if (geo.boundingBox) {
        const box = new T.Box3Helper(geo.boundingBox, 0xe87d0d);
        box.userData.isOutlineBox = true;
        box.userData.isOverlay = true;
        box.visible = false;
        group.add(box);
      }
    } else if (obj.type === 'light') {
      const d = obj.data || {};
      const col = new T.Color(d.color || '#ffffff');
      const intensity = (d.power || 1000) / 350;
      let light = null;
      if (d.lightType === 'sun') {
        light = new T.DirectionalLight(col, intensity);
      } else if (d.lightType === 'spot') {
        light = new T.SpotLight(col, intensity, 40, Utils.degToRad(d.spotSize || 45), d.spotBlend || 0.2);
      } else {
        light = new T.PointLight(col, intensity, 40);
      }
      light.castShadow = d.castShadow !== false;
      group.add(light);

      // Light Helper Icon
      const bulb = new T.Mesh(
        new T.OctahedronGeometry(0.22, 0),
        new T.MeshBasicMaterial({ color: 0xffdd66, wireframe: true })
      );
      bulb.userData.isOverlay = true;
      group.add(bulb);
    } else if (obj.type === 'camera') {
      const cone = new T.Mesh(
        new T.ConeGeometry(0.38, 0.7, 4),
        new T.MeshBasicMaterial({ color: 0xaaaaaa, wireframe: true })
      );
      cone.rotation.x = Math.PI / 2;
      cone.userData.isOverlay = true;
      group.add(cone);
    } else if (obj.type === 'empty') {
      const ax = new T.AxesHelper(0.8);
      ax.userData.isOverlay = true;
      group.add(ax);
    } else if (obj.type === 'curve') {
      const pts = (obj.data.points || [[-1, 0, 0], [0, 1, 0], [1, 0, 0]]).map((p) => new T.Vector3(...p));
      const curve = new T.CatmullRomCurve3(pts, Boolean(obj.data.cyclic));
      const tubeGeo = new T.TubeGeometry(curve, 32, obj.data.bevelDepth || 0.05, 8, Boolean(obj.data.cyclic));
      const mesh = new T.Mesh(tubeGeo, new T.MeshStandardMaterial({ color: 0x8cc8ff }));
      group.add(mesh);
    } else if (obj.type === 'text') {
      // Lightweight plane text canvas proxy
      const c = document.createElement('canvas');
      c.width = 512; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 64px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(obj.data.text || 'Text', 256, 64);
      const tex = new T.CanvasTexture(c);
      const mesh = new T.Mesh(
        new T.PlaneGeometry(3, 0.75),
        new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide })
      );
      group.add(mesh);
    }

    // Origin Dot
    const dot = new T.Mesh(
      new T.SphereGeometry(0.05, 8, 8),
      new T.MeshBasicMaterial({ color: 0xffb833, depthTest: false })
    );
    dot.userData.isOriginDot = true;
    dot.userData.isOverlay = true;
    dot.visible = false;
    group.add(dot);

    return group;
  }

  const Primitives = {
    buildEditableMeshData,
    compileMeshDataToBufferGeometry,
    createThreeObject,

    addPrimitive(kind, subType = null) {
      const s = State.get();
      State.pushUndo(`Add ${subType || kind}`);
      const loc = [...s.cursor.location];
      let obj = null;

      if (kind === 'mesh') {
        const label = subType.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
        obj = State.createObjectRecord({
          name: State.uniqueName(label),
          type: 'mesh',
          primitive: subType,
          location: loc,
          data: { size: 2, radius: 1, segments: 16, meshData: buildEditableMeshData(subType, { size: 2, radius: 1 }) }
        });
      } else if (kind === 'light') {
        const label = (subType || 'Point').replace(/\b\w/g, (m) => m.toUpperCase());
        obj = State.createObjectRecord({
          name: State.uniqueName(label),
          type: 'light',
          location: loc,
          data: { lightType: subType || 'point', color: '#ffffff', power: 1000, spotSize: 45, spotBlend: 0.15, castShadow: true }
        });
      } else if (kind === 'camera') {
        obj = State.createObjectRecord({
          name: State.uniqueName('Camera'),
          type: 'camera',
          location: loc,
          data: { camType: 'perspective', focalLength: 50, orthoScale: 6 }
        });
      } else if (kind === 'empty') {
        obj = State.createObjectRecord({
          name: State.uniqueName('Empty'),
          type: 'empty',
          location: loc,
          data: { shape: subType || 'plain_axes' }
        });
      } else if (kind === 'curve') {
        obj = State.createObjectRecord({
          name: State.uniqueName('BezierCurve'),
          type: 'curve',
          location: loc,
          data: { points: [[-1, 0, 0], [0, 0.6, 0.5], [1, 0, 0]], cyclic: false, bevelDepth: 0.05 }
        });
      } else if (kind === 'text') {
        obj = State.createObjectRecord({
          name: State.uniqueName('Text'),
          type: 'text',
          location: loc,
          data: { text: 'Project-Mix' }
        });
      }

      if (!obj) return null;
      s.objects[obj.id] = obj;
      s.objectOrder.push(obj.id);
      State.setSelection([obj.id], obj.id);
      State.setLastOperation({ title: `Add ${obj.name}`, params: { location: obj.location } });
      Events.emit('scene:changed');
      return obj;
    },

    duplicateSelected(linked = false) {
      const s = State.get();
      const sel = State.getSelectedObjects();
      if (!sel.length) return;
      State.pushUndo(linked ? 'Duplicate Linked' : 'Duplicate');
      const newIds = [];
      for (const src of sel) {
        const clone = Utils.deepClone(src);
        clone.id = Utils.uid('obj');
        clone.name = State.uniqueName(src.name);
        clone.location[0] += 0.5;
        if (linked && src.type === 'mesh') {
          clone.data = src.data; // shared meshData reference
        }
        s.objects[clone.id] = clone;
        s.objectOrder.push(clone.id);
        newIds.push(clone.id);
      }
      State.setSelection(newIds, newIds[newIds.length - 1]);
      Events.emit('scene:changed');
    },

    deleteSelected() {
      const s = State.get();
      if (!s.selectedIds.length) return;
      State.pushUndo('Delete Selected');
      for (const id of s.selectedIds) {
        delete s.objects[id];
      }
      s.objectOrder = s.objectOrder.filter((id) => Boolean(s.objects[id]));
      State.setSelection([], null);
      Events.emit('scene:changed');
    },

    setShadeSmooth(smooth, autoAngle = null) {
      const sel = State.getSelectedObjects().filter((o) => o.type === 'mesh');
      if (!sel.length) return;
      State.pushUndo(smooth ? 'Shade Smooth' : 'Shade Flat');
      for (const o of sel) {
        o.shadeSmooth = smooth;
        if (autoAngle !== null) o.autoSmoothAngle = autoAngle;
        Events.emit('object:rebuilt', { id: o.id });
      }
    },

    clearTransform(kind) {
      const sel = State.getSelectedObjects();
      if (!sel.length) return;
      State.pushUndo(`Clear ${kind}`);
      for (const o of sel) {
        if (kind === 'location' || kind === 'all') o.location = [0, 0, 0];
        if (kind === 'rotation' || kind === 'all') o.rotation = [0, 0, 0];
        if (kind === 'scale' || kind === 'all') o.scale = [1, 1, 1];
      }
      Events.emit('object:changed', { ids: State.get().selectedIds });
    },

    applyTransforms(what = 'all') {
      const sel = State.getSelectedObjects().filter((o) => o.type === 'mesh' && o.data.meshData);
      if (!sel.length) return;
      State.pushUndo(`Apply ${what}`);
      for (const o of sel) {
        const md = o.data.meshData;
        const T = window.THREE;
        const mat = new T.Matrix4();
        const pos = new T.Vector3(...(what === 'location' || what === 'all' ? o.location : [0, 0, 0]));
        const rot = new T.Euler(
          what === 'rotation' || what === 'all' ? Utils.degToRad(o.rotation[0]) : 0,
          what === 'rotation' || what === 'all' ? Utils.degToRad(o.rotation[1]) : 0,
          what === 'rotation' || what === 'all' ? Utils.degToRad(o.rotation[2]) : 0
        );
        const scl = new T.Vector3(...(what === 'scale' || what === 'all' ? o.scale : [1, 1, 1]));
        mat.compose(pos, new T.Quaternion().setFromEuler(rot), scl);

        md.vertices = md.vertices.map((v) => {
          const p = new T.Vector3(v[0], v[1], v[2]).applyMatrix4(mat);
          return [p.x, p.y, p.z];
        });
        if (what === 'location' || what === 'all') o.location = [0, 0, 0];
        if (what === 'rotation' || what === 'all') o.rotation = [0, 0, 0];
        if (what === 'scale' || what === 'all') o.scale = [1, 1, 1];
        Events.emit('object:rebuilt', { id: o.id });
      }
      Events.emit('object:changed', { ids: State.get().selectedIds });
    },

    setOrigin(mode) {
      const sel = State.getSelectedObjects().filter((o) => o.type === 'mesh' && o.data.meshData);
      if (!sel.length) return;
      State.pushUndo(`Set Origin: ${mode}`);
      const cursor = State.get().cursor.location;
      for (const o of sel) {
        const verts = o.data.meshData.vertices;
        if (!verts.length) continue;
        if (mode === 'origin_to_geometry') {
          let cx = 0, cy = 0, cz = 0;
          verts.forEach((v) => { cx += v[0]; cy += v[1]; cz += v[2]; });
          cx /= verts.length; cy /= verts.length; cz /= verts.length;
          o.data.meshData.vertices = verts.map((v) => [v[0] - cx, v[1] - cy, v[2] - cz]);
          o.location = [o.location[0] + cx, o.location[1] + cy, o.location[2] + cz];
        } else if (mode === 'geometry_to_origin') {
          let cx = 0, cy = 0, cz = 0;
          verts.forEach((v) => { cx += v[0]; cy += v[1]; cz += v[2]; });
          cx /= verts.length; cy /= verts.length; cz /= verts.length;
          o.data.meshData.vertices = verts.map((v) => [v[0] - cx, v[1] - cy, v[2] - cz]);
        } else if (mode === 'origin_to_cursor') {
          const dx = cursor[0] - o.location[0];
          const dy = cursor[1] - o.location[1];
          const dz = cursor[2] - o.location[2];
          o.data.meshData.vertices = verts.map((v) => [v[0] - dx, v[1] - dy, v[2] - dz]);
          o.location = [...cursor];
        }
        Events.emit('object:rebuilt', { id: o.id });
      }
      Events.emit('object:changed', { ids: State.get().selectedIds });
    },

    joinSelected() {
      const s = State.get();
      const active = State.getActiveObject();
      const meshes = State.getSelectedObjects().filter((o) => o.type === 'mesh' && o.id !== active?.id);
      if (!active || active.type !== 'mesh' || !meshes.length) return;
      State.pushUndo('Join Objects');
      const targetMd = active.data.meshData;
      for (const m of meshes) {
        const offset = targetMd.vertices.length;
        const dx = m.location[0] - active.location[0];
        const dy = m.location[1] - active.location[1];
        const dz = m.location[2] - active.location[2];
        for (const v of m.data.meshData.vertices) {
          targetMd.vertices.push([v[0] + dx, v[1] + dy, v[2] + dz]);
        }
        for (const f of m.data.meshData.faces) {
          targetMd.faces.push(f.map((idx) => idx + offset));
        }
        delete s.objects[m.id];
      }
      s.objectOrder = s.objectOrder.filter((id) => Boolean(s.objects[id]));
      State.setSelection([active.id], active.id);
      Events.emit('scene:changed');
    }
  };

  E3D.Primitives = Primitives;
})(window.Editor3D);
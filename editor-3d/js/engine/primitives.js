// editor-3d/js/engine/primitives.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  // Build clean shared-vertex Quad topology matching Blender primitives
  function buildEditableMeshData(primitive, params = {}) {
    const size = params.size || 2;
    const radius = params.radius || 1;
    const h = size / 2;

    if (primitive === 'plane') {
      return {
        vertices: [[-h, -h, 0], [h, -h, 0], [h, h, 0], [-h, h, 0]],
        faces: [[0, 1, 2, 3]],
        uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
        selectedVerts: [], selectedEdges: [], selectedFaces: []
      };
    }

    if (primitive === 'grid') {
      const nx = Math.max(1, params.xSub || 8), ny = Math.max(1, params.ySub || 8);
      const vertices = [], faces = [], uvs = [];
      for (let y = 0; y <= ny; y += 1) {
        for (let x = 0; x <= nx; x += 1) {
          const u = x / nx, v = y / ny;
          vertices.push([(u - 0.5) * size, (v - 0.5) * size, 0]);
          uvs.push([u, v]);
        }
      }
      for (let y = 0; y < ny; y += 1) {
        for (let x = 0; x < nx; x += 1) {
          const i0 = y * (nx + 1) + x, i1 = i0 + 1, i2 = i0 + (nx + 1) + 1, i3 = i0 + (nx + 1);
          faces.push([i0, i1, i2, i3]);
        }
      }
      return { vertices, faces, uvs, selectedVerts: [], selectedEdges: [], selectedFaces: [] };
    }

    if (primitive === 'circle') {
      const segs = Math.max(3, params.vertices || 24);
      const vertices = [], faces = [], uvs = [], ring = [];
      for (let i = 0; i < segs; i += 1) {
        const a = (i / segs) * Math.PI * 2;
        vertices.push([Math.cos(a) * radius, Math.sin(a) * radius, 0]);
        uvs.push([0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5]);
        ring.push(i);
      }
      faces.push(ring);
      return { vertices, faces, uvs, selectedVerts: [], selectedEdges: [], selectedFaces: [] };
    }

    if (primitive === 'uv_sphere') {
      const segs = Math.max(6, params.segments || 24);
      const rings = Math.max(4, params.rings || 12);
      const vertices = [[0, 0, radius]], uvs = [[0.5, 1]], faces = [];
      for (let r = 1; r < rings; r += 1) {
        const phi = (r / rings) * Math.PI;
        const sinP = Math.sin(phi), cosP = Math.cos(phi);
        for (let s = 0; s < segs; s += 1) {
          const theta = (s / segs) * Math.PI * 2;
          vertices.push([radius * sinP * Math.cos(theta), radius * sinP * Math.sin(theta), radius * cosP]);
          uvs.push([s / segs, 1 - r / rings]);
        }
      }
      const bottomIdx = vertices.length;
      vertices.push([0, 0, -radius]);
      uvs.push([0.5, 0]);

      // Top cap triangles
      for (let s = 0; s < segs; s += 1) {
        const next = (s + 1) % segs;
        faces.push([0, 1 + s, 1 + next]);
      }
      // Middle quad bands
      for (let r = 0; r < rings - 2; r += 1) {
        const row0 = 1 + r * segs, row1 = 1 + (r + 1) * segs;
        for (let s = 0; s < segs; s += 1) {
          const next = (s + 1) % segs;
          faces.push([row0 + s, row1 + s, row1 + next, row0 + next]);
        }
      }
      // Bottom cap triangles
      const lastRow = 1 + (rings - 2) * segs;
      for (let s = 0; s < segs; s += 1) {
        const next = (s + 1) % segs;
        faces.push([lastRow + s, bottomIdx, lastRow + next]);
      }
      return { vertices, faces, uvs, selectedVerts: [], selectedEdges: [], selectedFaces: [] };
    }

    if (primitive === 'cylinder') {
      const segs = Math.max(3, params.vertices || 24), halfD = (params.depth || 2) / 2;
      const vertices = [], faces = [], uvs = [], topCap = [], botCap = [];
      for (let s = 0; s < segs; s += 1) {
        const a = (s / segs) * Math.PI * 2, x = Math.cos(a) * radius, y = Math.sin(a) * radius;
        vertices.push([x, y, halfD]);
        uvs.push([s / segs, 1]);
        topCap.push(s);
      }
      for (let s = 0; s < segs; s += 1) {
        const a = (s / segs) * Math.PI * 2, x = Math.cos(a) * radius, y = Math.sin(a) * radius;
        vertices.push([x, y, -halfD]);
        uvs.push([s / segs, 0]);
        botCap.unshift(segs + s);
      }
      for (let s = 0; s < segs; s += 1) {
        const nx = (s + 1) % segs;
        faces.push([s, segs + s, segs + nx, nx]);
      }
      faces.push(topCap, botCap);
      return { vertices, faces, uvs, selectedVerts: [], selectedEdges: [], selectedFaces: [] };
    }

    if (primitive === 'cone') {
      const segs = Math.max(3, params.vertices || 24), halfD = (params.depth || 2) / 2;
      const vertices = [[0, 0, halfD]], uvs = [[0.5, 1]], faces = [], botCap = [];
      for (let s = 0; s < segs; s += 1) {
        const a = (s / segs) * Math.PI * 2;
        vertices.push([Math.cos(a) * radius, Math.sin(a) * radius, -halfD]);
        uvs.push([s / segs, 0]);
        botCap.unshift(1 + s);
      }
      for (let s = 0; s < segs; s += 1) {
        const nx = (s + 1) % segs;
        faces.push([0, 1 + s, 1 + nx]);
      }
      faces.push(botCap);
      return { vertices, faces, uvs, selectedVerts: [], selectedEdges: [], selectedFaces: [] };
    }

    if (primitive === 'torus') {
      const majSeg = params.majorSegments || 24, minSeg = params.minorSegments || 12;
      const majR = params.majorRadius || 1, minR = params.minorRadius || 0.25;
      const vertices = [], faces = [], uvs = [];
      for (let i = 0; i < majSeg; i += 1) {
        const u = (i / majSeg) * Math.PI * 2, cosU = Math.cos(u), sinU = Math.sin(u);
        for (let j = 0; j < minSeg; j += 1) {
          const v = (j / minSeg) * Math.PI * 2, r = majR + minR * Math.cos(v);
          vertices.push([r * cosU, r * sinU, minR * Math.sin(v)]);
          uvs.push([i / majSeg, j / minSeg]);
        }
      }
      for (let i = 0; i < majSeg; i += 1) {
        const ni = (i + 1) % majSeg;
        for (let j = 0; j < minSeg; j += 1) {
          const nj = (j + 1) % minSeg;
          faces.push([i * minSeg + j, ni * minSeg + j, ni * minSeg + nj, i * minSeg + nj]);
        }
      }
      return { vertices, faces, uvs, selectedVerts: [], selectedEdges: [], selectedFaces: [] };
    }

    if ((primitive === 'ico_sphere' || primitive === 'monkey') && typeof window.THREE !== 'undefined') {
      const T = window.THREE;
      const geo = primitive === 'ico_sphere'
        ? new T.IcosahedronGeometry(radius, params.subdivisions || 1)
        : new T.DodecahedronGeometry(0.85, 1);
      const pos = geo.attributes.position, vertices = [], faces = [], vMap = new Map();
      const addV = (x, y, z) => {
        const key = `${x.toFixed(4)}_${y.toFixed(4)}_${z.toFixed(4)}`;
        if (vMap.has(key)) return vMap.get(key);
        const idx = vertices.length; vertices.push([x, y, z]); vMap.set(key, idx); return idx;
      };
      if (geo.index) {
        for (let i = 0; i < geo.index.count; i += 3) {
          const a = geo.index.getX(i), b = geo.index.getX(i + 1), c = geo.index.getX(i + 2);
          faces.push([addV(pos.getX(a), pos.getY(a), pos.getZ(a)), addV(pos.getX(b), pos.getY(b), pos.getZ(b)), addV(pos.getX(c), pos.getY(c), pos.getZ(c))]);
        }
      } else {
        for (let i = 0; i < pos.count; i += 3) {
          faces.push([addV(pos.getX(i), pos.getY(i), pos.getZ(i)), addV(pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)), addV(pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2))]);
        }
      }
      geo.dispose();
      return { vertices, faces, uvs: [], selectedVerts: [], selectedEdges: [], selectedFaces: [] };
    }

    // Default Cube
    return {
      vertices: [
        [-h, -h, -h], [ h, -h, -h], [ h,  h, -h], [-h,  h, -h],
        [-h, -h,  h], [ h, -h,  h], [ h,  h,  h], [-h,  h,  h]
      ],
      faces: [
        [0, 3, 2, 1], [4, 5, 6, 7],
        [0, 1, 5, 4], [1, 2, 6, 5],
        [2, 3, 7, 6], [3, 0, 4, 7]
      ],
      uvs: [], selectedVerts: [], selectedEdges: [], selectedFaces: []
    };
  }

  function compileMeshDataToBufferGeometry(meshData) {
    const T = window.THREE;
    const positions = [], uvs = [], triVertIndices = [];
    const verts = meshData.vertices || [];
    const faces = meshData.faces || [];
    const srcUvs = meshData.uvs || [];

    const smoothSums = verts.map(() => [0, 0, 0]);
    for (const face of faces) {
      if (face.length < 3) continue;
      const a = verts[face[0]] || [0,0,0], b = verts[face[1]] || [0,0,0], c = verts[face[2]] || [0,0,0];
      const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
      const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
      const nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      for (const vi of face) {
        if (smoothSums[vi]) {
          smoothSums[vi][0] += nx / len;
          smoothSums[vi][1] += ny / len;
          smoothSums[vi][2] += nz / len;
        }
      }
      for (let i = 1; i < face.length - 1; i += 1) {
        const tri = [face[0], face[i], face[i + 1]];
        for (const vi of tri) {
          const v = verts[vi] || [0, 0, 0];
          positions.push(v[0], v[1], v[2]);
          const uv = srcUvs[vi] || [v[0] * 0.5 + 0.5, v[1] * 0.5 + 0.5];
          uvs.push(uv[0], uv[1]);
          triVertIndices.push(vi);
        }
      }
    }

    const smoothNormals = [];
    for (const vi of triVertIndices) {
      const s = smoothSums[vi] || [0, 0, 1];
      const len = Math.hypot(s[0], s[1], s[2]);
      if (len > 1e-4) smoothNormals.push(s[0] / len, s[1] / len, s[2] / len);
      else smoothNormals.push(0, 0, 1);
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('aSmoothNormal', new T.Float32BufferAttribute(smoothNormals, 3));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }

  function createSilhouetteOutlineMesh(geo) {
    const T = window.THREE;
    const mat = new T.ShaderMaterial({
      uniforms: {
        uColor: { value: new T.Color(0xe87d0d) },
        uThickness: { value: 0.0042 }
      },
      vertexShader: [
        'attribute vec3 aSmoothNormal;',
        'uniform float uThickness;',
        'void main() {',
        '  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);',
        '  float dist = max(1.0, length(mvPos.xyz));',
        '  vec3 n = length(aSmoothNormal) > 0.001 ? normalize(aSmoothNormal) : normal;',
        '  vec3 displaced = position + n * (dist * uThickness);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uColor;',
        'void main() {',
        '  gl_FragColor = vec4(uColor, 1.0);',
        '}'
      ].join('\n'),
      side: T.BackSide,
      depthTest: true,
      depthWrite: true
    });
    const outline = new T.Mesh(geo, mat);
    outline.userData.isOutlineMesh = true;
    outline.userData.isOverlay = true;
    outline.visible = false;
    outline.raycast = () => {};
    return outline;
  }

  function disableRaycast(obj3d) {
    obj3d.userData.isNonPickableOverlay = true;
    obj3d.raycast = () => {};
  }

  function createThreeObject(obj) {
    const T = window.THREE;
    const group = new T.Group();

    if (obj.type === 'mesh') {
      if (!obj.data.meshData) {
        obj.data.meshData = buildEditableMeshData(obj.primitive || 'cube', obj.data);
      }
      let evaluated = obj.data.meshData;
      if (E3D.Modifiers && obj.modifiers && obj.modifiers.length > 0) {
        evaluated = E3D.Modifiers.evaluateStack(evaluated, obj.modifiers, obj);
      }
      const geo = compileMeshDataToBufferGeometry(evaluated);
      const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xb8b8b8 }));
      group.add(mesh);
      group.add(createSilhouetteOutlineMesh(geo));

      const wireGeo = new T.WireframeGeometry(geo);
      const wire = new T.LineSegments(wireGeo, new T.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.45 }));
      wire.userData.isWireOverlay = true;
      wire.userData.isOverlay = true;
      wire.visible = false;
      disableRaycast(wire);
      group.add(wire);
    } else if (obj.type === 'light') {
      const d = obj.data || {}, col = new T.Color(d.color || '#ffffff'), intensity = (d.power || 1000) / 380;
      let light = null;
      if (d.lightType === 'sun') light = new T.DirectionalLight(col, intensity);
      else if (d.lightType === 'spot') light = new T.SpotLight(col, intensity, 40, Utils.degToRad(d.spotSize || 45), d.spotBlend || 0.25);
      else light = new T.PointLight(col, intensity, 40);
      light.castShadow = d.castShadow !== false;
      if (light.shadow) { light.shadow.radius = 4; light.shadow.bias = -0.0005; light.shadow.mapSize.set(1024, 1024); }
      group.add(light);
      const bulb = new T.Mesh(new T.OctahedronGeometry(0.24, 0), new T.MeshBasicMaterial({ color: 0xffdd66, wireframe: true }));
      bulb.userData.isOverlay = true; group.add(bulb);
    } else if (obj.type === 'camera') {
      const cone = new T.Mesh(new T.ConeGeometry(0.38, 0.7, 4), new T.MeshBasicMaterial({ color: 0xaaaaaa, wireframe: true }));
      cone.rotation.x = Math.PI / 2; cone.userData.isOverlay = true; group.add(cone);
    } else if (obj.type === 'empty') {
      const ax = new T.AxesHelper(0.8); ax.userData.isOverlay = true; group.add(ax);
    } else if (obj.type === 'curve') {
      const pts = (obj.data.points || [[-1,0,0],[0,1,0],[1,0,0]]).map((p) => new T.Vector3(...p));
      const curve = new T.CatmullRomCurve3(pts, Boolean(obj.data.cyclic));
      group.add(new T.Mesh(new T.TubeGeometry(curve, 32, obj.data.bevelDepth || 0.05, 8, Boolean(obj.data.cyclic)), new T.MeshStandardMaterial({ color: 0x8cc8ff })));
    } else if (obj.type === 'text') {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.font = 'bold 64px Segoe UI, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(obj.data.text || 'Text', 256, 64);
      group.add(new T.Mesh(new T.PlaneGeometry(3, 0.75), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, side: T.DoubleSide })));
    }

    const dot = new T.Mesh(new T.SphereGeometry(0.05, 8, 8), new T.MeshBasicMaterial({ color: 0xffb833, depthTest: false }));
    dot.userData.isOriginDot = true; dot.userData.isOverlay = true; dot.visible = false;
    disableRaycast(dot); group.add(dot);
    return group;
  }

  const Primitives = {
    buildEditableMeshData, compileMeshDataToBufferGeometry, createThreeObject,

    addPrimitive(kind, subType = null, customLocation = null) {
      const s = State.get(); State.pushUndo(`Add ${subType || kind}`);
      const loc = Array.isArray(customLocation) ? [...customLocation] : [0, 0, 0];
      let obj = null;

      if (kind === 'mesh') {
        const label = subType.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
        obj = State.createObjectRecord({
          name: State.uniqueName(label), type: 'mesh', primitive: subType, location: loc,
          data: { size: 2, radius: 1, segments: 24, meshData: buildEditableMeshData(subType, { size: 2, radius: 1 }) }
        });
      } else if (kind === 'light') {
        const label = (subType || 'Point').replace(/\b\w/g, (m) => m.toUpperCase());
        obj = State.createObjectRecord({ name: State.uniqueName(label), type: 'light', location: loc, data: { lightType: subType || 'point', color: '#ffffff', power: 1000, spotSize: 45, spotBlend: 0.15, castShadow: true } });
      } else if (kind === 'camera') {
        obj = State.createObjectRecord({ name: State.uniqueName('Camera'), type: 'camera', location: loc, data: { camType: 'perspective', focalLength: 50, orthoScale: 6 } });
      } else if (kind === 'empty') {
        obj = State.createObjectRecord({ name: State.uniqueName('Empty'), type: 'empty', location: loc, data: { shape: subType || 'plain_axes' } });
      } else if (kind === 'curve') {
        obj = State.createObjectRecord({ name: State.uniqueName('BezierCurve'), type: 'curve', location: loc, data: { points: [[-1,0,0],[0,0.6,0.5],[1,0,0]], cyclic: false, bevelDepth: 0.05 } });
      } else if (kind === 'text') {
        obj = State.createObjectRecord({ name: State.uniqueName('Text'), type: 'text', location: loc, data: { text: 'Project-Mix' } });
      }

      if (!obj) return null;
      s.objects[obj.id] = obj; s.objectOrder.push(obj.id);
      State.setSelection([obj.id], obj.id);
      State.setLastOperation({ title: `Add ${obj.name}`, params: { location: obj.location } });
      Events.emit('scene:changed');
      return obj;
    },

    duplicateSelected(linked = false) {
      const s = State.get(), sel = State.getSelectedObjects(); if (!sel.length) return;
      State.pushUndo(linked ? 'Duplicate Linked' : 'Duplicate');
      const newIds = [];
      for (const src of sel) {
        const clone = Utils.deepClone(src); clone.id = Utils.uid('obj'); clone.name = State.uniqueName(src.name); clone.location[0] += 0.5;
        if (linked && src.type === 'mesh') clone.data = src.data;
        s.objects[clone.id] = clone; s.objectOrder.push(clone.id); newIds.push(clone.id);
      }
      State.setSelection(newIds, newIds[newIds.length - 1]); Events.emit('scene:changed');
    },

    deleteSelected() {
      const s = State.get(); if (!s.selectedIds.length) return;
      State.pushUndo('Delete Selected');
      for (const id of s.selectedIds) delete s.objects[id];
      s.objectOrder = s.objectOrder.filter((id) => Boolean(s.objects[id]));
      State.setSelection([], null); Events.emit('scene:changed');
    },

    setShadeSmooth(smooth, autoAngle = null) {
      const sel = State.getSelectedObjects().filter((o) => o.type === 'mesh'); if (!sel.length) return;
      State.pushUndo(smooth ? 'Shade Smooth' : 'Shade Flat');
      for (const o of sel) { o.shadeSmooth = smooth; if (autoAngle !== null) o.autoSmoothAngle = autoAngle; Events.emit('object:rebuilt', { id: o.id }); }
    },

    clearTransform(kind) {
      const sel = State.getSelectedObjects(); if (!sel.length) return;
      State.pushUndo(`Clear ${kind}`);
      for (const o of sel) {
        if (kind === 'location' || kind === 'all') o.location = [0, 0, 0];
        if (kind === 'rotation' || kind === 'all') o.rotation = [0, 0, 0];
        if (kind === 'scale' || kind === 'all') o.scale = [1, 1, 1];
      }
      Events.emit('object:changed', { ids: State.get().selectedIds });
    },

    applyTransforms(what = 'all') {
      const sel = State.getSelectedObjects().filter((o) => o.type === 'mesh' && o.data.meshData); if (!sel.length) return;
      State.pushUndo(`Apply ${what}`);
      for (const o of sel) {
        const md = o.data.meshData, T = window.THREE, mat = new T.Matrix4();
        const pos = new T.Vector3(...(what === 'location' || what === 'all' ? o.location : [0, 0, 0]));
        const rot = new T.Euler(what==='rotation'||what==='all'?Utils.degToRad(o.rotation[0]):0, what==='rotation'||what==='all'?Utils.degToRad(o.rotation[1]):0, what==='rotation'||what==='all'?Utils.degToRad(o.rotation[2]):0);
        const scl = new T.Vector3(...(what === 'scale' || what === 'all' ? o.scale : [1, 1, 1]));
        mat.compose(pos, new T.Quaternion().setFromEuler(rot), scl);
        md.vertices = md.vertices.map((v) => { const p = new T.Vector3(v[0], v[1], v[2]).applyMatrix4(mat); return [p.x, p.y, p.z]; });
        if (what === 'location' || what === 'all') o.location = [0, 0, 0];
        if (what === 'rotation' || what === 'all') o.rotation = [0, 0, 0];
        if (what === 'scale' || what === 'all') o.scale = [1, 1, 1];
        Events.emit('object:rebuilt', { id: o.id });
      }
      Events.emit('object:changed', { ids: State.get().selectedIds });
    },

    setOrigin(mode) {
      const sel = State.getSelectedObjects().filter((o) => o.type === 'mesh' && o.data.meshData); if (!sel.length) return;
      State.pushUndo(`Set Origin: ${mode}`); const cursor = State.get().cursor.location;
      for (const o of sel) {
        const verts = o.data.meshData.vertices; if (!verts.length) continue;
        if (mode === 'origin_to_geometry' || mode === 'geometry_to_origin') {
          let cx = 0, cy = 0, cz = 0; verts.forEach((v) => { cx += v[0]; cy += v[1]; cz += v[2]; });
          cx /= verts.length; cy /= verts.length; cz /= verts.length;
          o.data.meshData.vertices = verts.map((v) => [v[0] - cx, v[1] - cy, v[2] - cz]);
          if (mode === 'origin_to_geometry') o.location = [o.location[0] + cx, o.location[1] + cy, o.location[2] + cz];
        } else if (mode === 'origin_to_cursor') {
          const dx = cursor[0] - o.location[0], dy = cursor[1] - o.location[1], dz = cursor[2] - o.location[2];
          o.data.meshData.vertices = verts.map((v) => [v[0] - dx, v[1] - dy, v[2] - dz]);
          o.location = [...cursor];
        }
        Events.emit('object:rebuilt', { id: o.id });
      }
      Events.emit('object:changed', { ids: State.get().selectedIds });
    },

    joinSelected() {
      const s = State.get(), active = State.getActiveObject();
      const meshes = State.getSelectedObjects().filter((o) => o.type === 'mesh' && o.id !== active?.id);
      if (!active || active.type !== 'mesh' || !meshes.length) return;
      State.pushUndo('Join Objects'); const targetMd = active.data.meshData;
      for (const m of meshes) {
        const offset = targetMd.vertices.length, dx = m.location[0] - active.location[0], dy = m.location[1] - active.location[1], dz = m.location[2] - active.location[2];
        for (const v of m.data.meshData.vertices) targetMd.vertices.push([v[0] + dx, v[1] + dy, v[2] + dz]);
        for (const f of m.data.meshData.faces) targetMd.faces.push(f.map((idx) => idx + offset));
        delete s.objects[m.id];
      }
      s.objectOrder = s.objectOrder.filter((id) => Boolean(s.objects[id]));
      State.setSelection([active.id], active.id); Events.emit('scene:changed');
    }
  };

  E3D.Primitives = Primitives;
})(window.Editor3D);
// editor-3d/js/engine/modifiers.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  const MODIFIER_CATALOG = [
    { type: 'array',       category: 'Generate', labelJa: '配列 (Array)',          labelEn: 'Array' },
    { type: 'mirror',      category: 'Generate', labelJa: 'ミラー (Mirror)',       labelEn: 'Mirror' },
    { type: 'solidify',    category: 'Generate', labelJa: 'ソリッド化 (Solidify)', labelEn: 'Solidify' },
    { type: 'subdivision', category: 'Generate', labelJa: 'サブディビジョン (Subdiv)', labelEn: 'Subdivision Surface' },
    { type: 'bevel',       category: 'Generate', labelJa: 'ベベル (Bevel)',        labelEn: 'Bevel' },
    { type: 'wireframe',   category: 'Generate', labelJa: 'ワイヤーフレーム',      labelEn: 'Wireframe' },
    { type: 'triangulate', category: 'Generate', labelJa: '三角面化',              labelEn: 'Triangulate' },
    { type: 'weld',        category: 'Generate', labelJa: '溶接 (Weld)',           labelEn: 'Weld' },
    { type: 'decimate',    category: 'Generate', labelJa: 'デシメート (削減)',     labelEn: 'Decimate' },
    { type: 'boolean',     category: 'Generate', labelJa: 'ブーリアン (Boolean)',  labelEn: 'Boolean' },
    { type: 'simple_deform', category: 'Deform', labelJa: 'シンプル変形',          labelEn: 'Simple Deform' },
    { type: 'smooth',      category: 'Deform',   labelJa: 'スムーズ',              labelEn: 'Smooth' },
    { type: 'displace',    category: 'Deform',   labelJa: 'ディスプレイス',        labelEn: 'Displace' },
    { type: 'wave',        category: 'Deform',   labelJa: 'ウェーブ (波紋)',       labelEn: 'Wave' },
    { type: 'cast',        category: 'Deform',   labelJa: 'キャスト (球/円柱投影)', labelEn: 'Cast' }
  ];

  function createModifierParams(type) {
    switch (type) {
      case 'array':
        return { count: 3, relativeOffset: [1.1, 0, 0], constantOffset: [0, 0, 0] };
      case 'mirror':
        return { axisX: true, axisY: false, axisZ: false, mergeDistance: 0.001 };
      case 'solidify':
        return { thickness: 0.12, offset: -1.0, fillRim: true };
      case 'subdivision':
        return { levels: 1, mode: 'catmull' };
      case 'bevel':
        return { amount: 0.1, segments: 1 };
      case 'wireframe':
        return { thickness: 0.04 };
      case 'weld':
        return { distance: 0.01 };
      case 'decimate':
        return { ratio: 0.5 };
      case 'boolean':
        return { operation: 'difference', targetId: '', solver: 'fast' };
      case 'simple_deform':
        return { mode: 'twist', axis: 'Z', angle: 45, factor: 0.5 };
      case 'smooth':
        return { factor: 0.5, repeat: 2 };
      case 'displace':
        return { strength: 0.25, scale: 2.0 };
      case 'wave':
        return { height: 0.25, width: 1.5, speed: 0.15 };
      case 'cast':
        return { shape: 'sphere', factor: 0.6, radius: 1.2 };
      default:
        return {};
    }
  }

  function cloneMesh(md) {
    return {
      vertices: (md.vertices || []).map((v) => [v[0], v[1], v[2]]),
      faces: (md.faces || []).map((f) => [...f]),
      uvs: (md.uvs || []).map((u) => [...u])
    };
  }

  function computeFaceNormal(verts, f) {
    const a = verts[f[0]], b = verts[f[1]], c = verts[f[2]];
    if (!a || !b || !c) return [0, 0, 1];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  function evalArray(md, p) {
    const count = Math.max(1, Math.min(50, Math.round(p.count || 2)));
    if (count <= 1 || !md.vertices.length) return md;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const v of md.vertices) {
      if (v[0] < minX) minX = v[0]; if (v[0] > maxX) maxX = v[0];
      if (v[1] < minY) minY = v[1]; if (v[1] > maxY) maxY = v[1];
      if (v[2] < minZ) minZ = v[2]; if (v[2] > maxZ) maxZ = v[2];
    }
    const sx = maxX - minX, sy = maxY - minY, sz = maxZ - minZ;
    const rel = p.relativeOffset || [1, 0, 0];
    const con = p.constantOffset || [0, 0, 0];
    const dx = sx * rel[0] + con[0];
    const dy = sy * rel[1] + con[1];
    const dz = sz * rel[2] + con[2];

    const out = cloneMesh(md);
    const baseVCount = md.vertices.length;
    for (let k = 1; k < count; k += 1) {
      const vOffset = out.vertices.length;
      for (let i = 0; i < baseVCount; i += 1) {
        const v = md.vertices[i];
        out.vertices.push([v[0] + dx * k, v[1] + dy * k, v[2] + dz * k]);
      }
      for (const f of md.faces) {
        out.faces.push(f.map((vi) => vi + vOffset));
      }
    }
    return out;
  }

  function evalMirror(md, p) {
    let cur = cloneMesh(md);
    const axes = [];
    if (p.axisX) axes.push(0);
    if (p.axisY) axes.push(1);
    if (p.axisZ) axes.push(2);
    for (const ax of axes) {
      const baseCount = cur.vertices.length;
      const baseFaces = cur.faces.length;
      for (let i = 0; i < baseCount; i += 1) {
        const nv = [...cur.vertices[i]];
        nv[ax] = -nv[ax];
        cur.vertices.push(nv);
      }
      for (let i = 0; i < baseFaces; i += 1) {
        const nf = cur.faces[i].map((vi) => vi + baseCount).reverse();
        cur.faces.push(nf);
      }
    }
    return cur;
  }

  function evalSolidify(md, p) {
    const thick = p.thickness !== undefined ? p.thickness : 0.1;
    const offset = p.offset !== undefined ? p.offset : -1;
    const out = cloneMesh(md);
    const vCount = md.vertices.length;
    const vNorms = md.vertices.map(() => [0, 0, 0]);

    for (const f of md.faces) {
      const n = computeFaceNormal(md.vertices, f);
      for (const vi of f) {
        vNorms[vi][0] += n[0];
        vNorms[vi][1] += n[1];
        vNorms[vi][2] += n[2];
      }
    }
    const innerShift = ((offset - 1) * 0.5) * thick;
    const outerShift = ((offset + 1) * 0.5) * thick;
    for (let i = 0; i < vCount; i += 1) {
      const vn = vNorms[i];
      const len = Math.hypot(vn[0], vn[1], vn[2]) || 1;
      const nx = vn[0] / len, ny = vn[1] / len, nz = vn[2] / len;
      const orig = md.vertices[i];
      out.vertices[i] = [orig[0] + nx * outerShift, orig[1] + ny * outerShift, orig[2] + nz * outerShift];
      out.vertices.push([orig[0] + nx * innerShift, orig[1] + ny * innerShift, orig[2] + nz * innerShift]);
    }
    const baseFaces = md.faces.length;
    for (let i = 0; i < baseFaces; i += 1) {
      const f = md.faces[i];
      out.faces.push(f.map((vi) => vi + vCount).reverse());
    }
    if (p.fillRim !== false) {
      // Detect boundary edges (shared by 1 face)
      const edgeCount = new Map();
      for (const f of md.faces) {
        for (let i = 0; i < f.length; i += 1) {
          const a = f[i], b = f[(i + 1) % f.length];
          const key = a < b ? `${a}_${b}` : `${b}_${a}`;
          const prev = edgeCount.get(key) || { count: 0, a, b };
          prev.count += 1;
          edgeCount.set(key, prev);
        }
      }
      for (const e of edgeCount.values()) {
        if (e.count === 1) {
          out.faces.push([e.a, e.b, e.b + vCount, e.a + vCount]);
        }
      }
    }
    return out;
  }

  function evalSubdivision(md, p) {
    const levels = Math.max(0, Math.min(3, Math.round(p.levels || 1)));
    let cur = cloneMesh(md);
    for (let lv = 0; lv < levels; lv += 1) {
      const edgeMid = new Map();
      const getMid = (a, b) => {
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (edgeMid.has(key)) return edgeMid.get(key);
        const va = cur.vertices[a], vb = cur.vertices[b];
        const idx = cur.vertices.length;
        cur.vertices.push([(va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5]);
        edgeMid.set(key, idx);
        return idx;
      };
      const nextFaces = [];
      for (const f of cur.faces) {
        if (f.length === 4) {
          const m0 = getMid(f[0], f[1]);
          const m1 = getMid(f[1], f[2]);
          const m2 = getMid(f[2], f[3]);
          const m3 = getMid(f[3], f[0]);
          let cx = 0, cy = 0, cz = 0;
          f.forEach((vi) => { cx += cur.vertices[vi][0]; cy += cur.vertices[vi][1]; cz += cur.vertices[vi][2]; });
          const ci = cur.vertices.length;
          cur.vertices.push([cx / 4, cy / 4, cz / 4]);
          nextFaces.push([f[0], m0, ci, m3], [m0, f[1], m1, ci], [ci, m1, f[2], m2], [m3, ci, m2, f[3]]);
        } else {
          const m0 = getMid(f[0], f[1]);
          const m1 = getMid(f[1], f[2]);
          const m2 = getMid(f[2], f[0]);
          nextFaces.push([f[0], m0, m2], [m0, f[1], m1], [m2, m1, f[2]], [m0, m1, m2]);
        }
      }
      cur.faces = nextFaces;

      if (p.mode !== 'simple') {
        // Smoothing pass approximating Catmull-Clark
        const adj = cur.vertices.map(() => []);
        for (const f of cur.faces) {
          for (let i = 0; i < f.length; i += 1) {
            adj[f[i]].push(f[(i + 1) % f.length]);
          }
        }
        cur.vertices = cur.vertices.map((v, i) => {
          const nb = adj[i];
          if (!nb.length) return v;
          let ax = 0, ay = 0, az = 0;
          nb.forEach((ni) => { ax += cur.vertices[ni][0]; ay += cur.vertices[ni][1]; az += cur.vertices[ni][2]; });
          const c = nb.length;
          return [Utils.lerp(v[0], ax / c, 0.45), Utils.lerp(v[1], ay / c, 0.45), Utils.lerp(v[2], az / c, 0.45)];
        });
      }
    }
    return cur;
  }

  function evalBevel(md, p) {
    const out = cloneMesh(md);
    const t = Utils.clamp(p.amount || 0.1, 0.01, 0.45);
    const nextFaces = [];
    for (const f of md.faces) {
      if (f.length < 3) continue;
      let cx = 0, cy = 0, cz = 0;
      f.forEach((vi) => { cx += out.vertices[vi][0]; cy += out.vertices[vi][1]; cz += out.vertices[vi][2]; });
      cx /= f.length; cy /= f.length; cz /= f.length;
      const n = computeFaceNormal(out.vertices, f);
      const inner = f.map((vi) => {
        const v = out.vertices[vi];
        const idx = out.vertices.length;
        out.vertices.push([
          Utils.lerp(v[0], cx, t) + n[0] * t * 0.4,
          Utils.lerp(v[1], cy, t) + n[1] * t * 0.4,
          Utils.lerp(v[2], cz, t) + n[2] * t * 0.4
        ]);
        return idx;
      });
      for (let i = 0; i < f.length; i += 1) {
        const nx = (i + 1) % f.length;
        nextFaces.push([f[i], f[nx], inner[nx], inner[i]]);
      }
      nextFaces.push(inner);
    }
    out.faces = nextFaces;
    return out;
  }

  function evalSimpleDeform(md, p) {
    const out = cloneMesh(md);
    const mode = p.mode || 'twist';
    const axis = (p.axis || 'Z').toUpperCase();
    const ang = Utils.degToRad(p.angle || 45);
    const fac = p.factor || 0.5;
    const axIdx = axis === 'X' ? 0 : (axis === 'Y' ? 1 : 2);
    const uIdx = (axIdx + 1) % 3;
    const vIdx = (axIdx + 2) % 3;

    out.vertices = out.vertices.map((v) => {
      const nv = [...v];
      const t = nv[axIdx];
      if (mode === 'twist') {
        const a = t * ang;
        const c = Math.cos(a), s = Math.sin(a);
        const u = nv[uIdx], w = nv[vIdx];
        nv[uIdx] = u * c - w * s;
        nv[vIdx] = u * s + w * c;
      } else if (mode === 'bend') {
        const a = nv[uIdx] * ang * 0.5;
        const r = nv[vIdx] + 2.0;
        nv[uIdx] = Math.sin(a) * r;
        nv[vIdx] = Math.cos(a) * r - 2.0;
      } else if (mode === 'taper') {
        const s = Math.max(0.05, 1 + t * fac);
        nv[uIdx] *= s;
        nv[vIdx] *= s;
      } else if (mode === 'stretch') {
        nv[axIdx] *= (1 + fac);
        const inv = 1 / Math.sqrt(Math.max(0.1, 1 + fac));
        nv[uIdx] *= inv;
        nv[vIdx] *= inv;
      }
      return nv;
    });
    return out;
  }

  function evalWave(md, p) {
    const out = cloneMesh(md);
    const frame = State.get().timeline.currentFrame || 1;
    const h = p.height || 0.25;
    const w = Math.max(0.1, p.width || 1.5);
    const spd = p.speed || 0.15;
    out.vertices = out.vertices.map((v) => {
      const r = Math.hypot(v[0], v[1]);
      return [v[0], v[1], v[2] + Math.sin(r / w * Math.PI * 2 - frame * spd) * h];
    });
    return out;
  }

  function evalDisplace(md, p) {
    const out = cloneMesh(md);
    const str = p.strength || 0.25;
    const scl = p.scale || 2.0;
    out.vertices = out.vertices.map((v) => {
      const n = Math.sin(v[0] * scl) * Math.cos(v[1] * scl) * Math.sin(v[2] * scl + 0.7);
      const len = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] + (v[0] / len) * n * str, v[1] + (v[1] / len) * n * str, v[2] + (v[2] / len) * n * str];
    });
    return out;
  }

  function evalCast(md, p) {
    const out = cloneMesh(md);
    const fac = Utils.clamp(p.factor || 0.5, 0, 1);
    const rad = p.radius || 1.2;
    out.vertices = out.vertices.map((v) => {
      const len = Math.hypot(v[0], v[1], v[2]) || 1;
      const tx = (v[0] / len) * rad;
      const ty = (v[1] / len) * rad;
      const tz = (v[2] / len) * rad;
      return [Utils.lerp(v[0], tx, fac), Utils.lerp(v[1], ty, fac), Utils.lerp(v[2], tz, fac)];
    });
    return out;
  }

  function evalWeld(md, p) {
    const thr = p.distance || 0.01;
    const newVerts = [];
    const remap = new Array(md.vertices.length);
    for (let i = 0; i < md.vertices.length; i += 1) {
      const v = md.vertices[i];
      let found = -1;
      for (let j = 0; j < newVerts.length; j += 1) {
        const u = newVerts[j];
        if (Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]) <= thr) { found = j; break; }
      }
      if (found >= 0) remap[i] = found;
      else { remap[i] = newVerts.length; newVerts.push([...v]); }
    }
    return {
      vertices: newVerts,
      faces: md.faces.map((f) => f.map((vi) => remap[vi])).filter((f) => new Set(f).size >= 3),
      uvs: []
    };
  }

  const Modifiers = {
    CATALOG: MODIFIER_CATALOG,

    evaluateStack(baseMeshData, modifiers) {
      let cur = cloneMesh(baseMeshData);
      if (!Array.isArray(modifiers)) return cur;

      for (const mod of modifiers) {
        if (!mod || mod.enabled === false) continue;
        const p = mod.params || {};
        switch (mod.type) {
          case 'array': cur = evalArray(cur, p); break;
          case 'mirror': cur = evalMirror(cur, p); break;
          case 'solidify': cur = evalSolidify(cur, p); break;
          case 'subdivision': cur = evalSubdivision(cur, p); break;
          case 'bevel': cur = evalBevel(cur, p); break;
          case 'weld': cur = evalWeld(cur, p); break;
          case 'triangulate': {
            const tris = [];
            for (const f of cur.faces) {
              for (let i = 1; i < f.length - 1; i += 1) tris.push([f[0], f[i], f[i + 1]]);
            }
            cur.faces = tris;
            break;
          }
          case 'wireframe': {
            // Inset-cut faces to visualize structural wireframe ribs
            const t = Utils.clamp((p.thickness || 0.04) * 5, 0.05, 0.45);
            const next = [];
            for (const f of cur.faces) {
              if (f.length < 3) continue;
              let cx = 0, cy = 0, cz = 0;
              f.forEach((vi) => { cx += cur.vertices[vi][0]; cy += cur.vertices[vi][1]; cz += cur.vertices[vi][2]; });
              cx /= f.length; cy /= f.length; cz /= f.length;
              const inner = f.map((vi) => {
                const v = cur.vertices[vi];
                const idx = cur.vertices.length;
                cur.vertices.push([Utils.lerp(v[0], cx, t), Utils.lerp(v[1], cy, t), Utils.lerp(v[2], cz, t)]);
                return idx;
              });
              for (let i = 0; i < f.length; i += 1) {
                const nx = (i + 1) % f.length;
                next.push([f[i], f[nx], inner[nx], inner[i]]);
              }
            }
            cur.faces = next;
            break;
          }
          case 'decimate': {
            const grid = Math.max(0.05, (1 - Utils.clamp(p.ratio || 0.5, 0.05, 0.99)) * 0.5);
            cur = evalWeld(cur, { distance: grid });
            break;
          }
          case 'simple_deform': cur = evalSimpleDeform(cur, p); break;
          case 'wave': cur = evalWave(cur, p); break;
          case 'displace': cur = evalDisplace(cur, p); break;
          case 'cast': cur = evalCast(cur, p); break;
          case 'smooth': {
            const rep = Math.min(8, Math.round(p.repeat || 2));
            const fac = p.factor || 0.5;
            const adj = cur.vertices.map(() => new Set());
            for (const f of cur.faces) {
              for (let i = 0; i < f.length; i += 1) {
                adj[f[i]].add(f[(i + 1) % f.length]);
                adj[f[(i + 1) % f.length]].add(f[i]);
              }
            }
            for (let r = 0; r < rep; r += 1) {
              cur.vertices = cur.vertices.map((v, i) => {
                if (!adj[i].size) return v;
                let ax = 0, ay = 0, az = 0;
                adj[i].forEach((ni) => { ax += cur.vertices[ni][0]; ay += cur.vertices[ni][1]; az += cur.vertices[ni][2]; });
                const c = adj[i].size;
                return [Utils.lerp(v[0], ax / c, fac), Utils.lerp(v[1], ay / c, fac), Utils.lerp(v[2], az / c, fac)];
              });
            }
            break;
          }
          case 'boolean': {
            // Lightweight union/merge preview; exact heavy CSG routes to [Extension]
            const target = State.get().objects[p.targetId];
            if (target && target.type === 'mesh' && target.data.meshData && p.operation === 'union') {
              const offset = cur.vertices.length;
              target.data.meshData.vertices.forEach((v) => cur.vertices.push([...v]));
              target.data.meshData.faces.forEach((f) => cur.faces.push(f.map((vi) => vi + offset)));
            }
            break;
          }
          default:
            break;
        }
      }
      return cur;
    },

    addModifier(objId, type) {
      const obj = State.get().objects[objId];
      if (!obj || obj.type !== 'mesh') return null;
      State.pushUndo(`Add Modifier ${type}`);
      const meta = MODIFIER_CATALOG.find((m) => m.type === type) || { labelEn: type };
      const mod = {
        id: Utils.uid('mod'),
        type,
        name: meta.labelEn,
        enabled: true,
        expanded: true,
        params: createModifierParams(type)
      };
      obj.modifiers.push(mod);
      Events.emit('object:rebuilt', { id: objId });
      Events.emit('properties:refresh');
      return mod;
    },

    removeModifier(objId, modId) {
      const obj = State.get().objects[objId];
      if (!obj) return;
      State.pushUndo('Remove Modifier');
      obj.modifiers = obj.modifiers.filter((m) => m.id !== modId);
      Events.emit('object:rebuilt', { id: objId });
      Events.emit('properties:refresh');
    },

    moveModifier(objId, modId, dir) {
      const obj = State.get().objects[objId];
      if (!obj) return;
      const idx = obj.modifiers.findIndex((m) => m.id === modId);
      const next = idx + dir;
      if (idx < 0 || next < 0 || next >= obj.modifiers.length) return;
      State.pushUndo('Reorder Modifier');
      const [item] = obj.modifiers.splice(idx, 1);
      obj.modifiers.splice(next, 0, item);
      Events.emit('object:rebuilt', { id: objId });
      Events.emit('properties:refresh');
    },

    applyModifier(objId, modId) {
      const obj = State.get().objects[objId];
      if (!obj || !obj.data.meshData) return;
      const mod = obj.modifiers.find((m) => m.id === modId);
      if (!mod) return;
      State.pushUndo(`Apply Modifier ${mod.name}`);
      obj.data.meshData = Modifiers.evaluateStack(obj.data.meshData, [mod]);
      obj.modifiers = obj.modifiers.filter((m) => m.id !== modId);
      Events.emit('object:rebuilt', { id: objId });
      Events.emit('properties:refresh');
    }
  };

  E3D.Modifiers = Modifiers;
})(window.Editor3D);
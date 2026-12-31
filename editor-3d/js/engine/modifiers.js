// editor-3d/js/engine/modifiers.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  const MODIFIER_CATALOG = [
    { type: 'array',          category: 'Generate', labelJa: '配列 (Array)',             labelEn: 'Array' },
    { type: 'bevel',          category: 'Generate', labelJa: 'ベベル (Bevel)',           labelEn: 'Bevel' },
    { type: 'boolean',        category: 'Generate', labelJa: 'ブーリアン (和/差/積)',    labelEn: 'Boolean' },
    { type: 'build',          category: 'Generate', labelJa: 'ビルド (面出現アニメ)',    labelEn: 'Build' },
    { type: 'decimate',       category: 'Generate', labelJa: 'デシメート (ポリゴン削減)', labelEn: 'Decimate' },
    { type: 'edge_split',     category: 'Generate', labelJa: 'エッジ分離 (Edge Split)',  labelEn: 'Edge Split' },
    { type: 'mask',           category: 'Generate', labelJa: 'マスク (部分非表示)',      labelEn: 'Mask' },
    { type: 'mirror',         category: 'Generate', labelJa: 'ミラー (鏡像)',            labelEn: 'Mirror' },
    { type: 'remesh_voxel',   category: 'Generate', labelJa: 'リメッシュ (Voxel/Block)', labelEn: 'Remesh' },
    { type: 'screw',          category: 'Generate', labelJa: 'スクリュー (旋盤/螺旋)',   labelEn: 'Screw' },
    { type: 'skin',           category: 'Generate', labelJa: 'スキン (肉付け)',          labelEn: 'Skin' },
    { type: 'solidify',       category: 'Generate', labelJa: 'ソリッド化 (厚み付け)',    labelEn: 'Solidify' },
    { type: 'subdivision',    category: 'Generate', labelJa: 'サブディビジョン (細分化)', labelEn: 'Subdivision Surface' },
    { type: 'triangulate',    category: 'Generate', labelJa: '三角面化 (Triangulate)',   labelEn: 'Triangulate' },
    { type: 'weld',           category: 'Generate', labelJa: '溶接 (Weld)',              labelEn: 'Weld' },
    { type: 'wireframe',      category: 'Generate', labelJa: 'ワイヤーフレーム化',       labelEn: 'Wireframe' },
    { type: 'cast',           category: 'Deform',   labelJa: 'キャスト (球/箱投影)',     labelEn: 'Cast' },
    { type: 'curve',          category: 'Deform',   labelJa: 'カーブ変形 (Curve)',       labelEn: 'Curve' },
    { type: 'displace',       category: 'Deform',   labelJa: 'ディスプレイス (凹凸)',    labelEn: 'Displace' },
    { type: 'hook',           category: 'Deform',   labelJa: 'フック (引き寄せ)',        labelEn: 'Hook' },
    { type: 'lattice',        category: 'Deform',   labelJa: 'ラティス (格子変形)',      labelEn: 'Lattice' },
    { type: 'shrinkwrap',     category: 'Deform',   labelJa: 'シュリンクラップ (吸着)',  labelEn: 'Shrinkwrap' },
    { type: 'simple_deform',  category: 'Deform',   labelJa: 'シンプル変形 (Twist/Bend)', labelEn: 'Simple Deform' },
    { type: 'smooth',         category: 'Deform',   labelJa: 'スムーズ (平滑化)',        labelEn: 'Smooth' },
    { type: 'laplacian_smooth', category: 'Deform', labelJa: 'ラプラシアンスムーズ',     labelEn: 'Laplacian Smooth' },
    { type: 'wave',           category: 'Deform',   labelJa: 'ウェーブ (波紋)',          labelEn: 'Wave' },
    { type: 'ocean',          category: 'Physics',  labelJa: 'オーシャン (海洋波)',      labelEn: 'Ocean' },
    { type: 'explode',        category: 'Physics',  labelJa: 'エクスプロード (破片飛散)', labelEn: 'Explode' }
  ];

  function createModifierParams(type) {
    switch (type) {
      case 'array':         return { count: 3, relativeOffset: [1.1, 0, 0], constantOffset: [0, 0, 0] };
      case 'mirror':        return { axisX: true, axisY: false, axisZ: false };
      case 'solidify':      return { thickness: 0.12, offset: -1.0, fillRim: true };
      case 'subdivision':   return { levels: 1, mode: 'catmull' };
      case 'bevel':         return { amount: 0.1, segments: 1 };
      case 'wireframe':     return { thickness: 0.04 };
      case 'weld':          return { distance: 0.01 };
      case 'decimate':      return { ratio: 0.5 };
      case 'boolean':       return { operation: 'difference', targetId: '' };
      case 'build':         return { startFrame: 1, length: 50, reversed: false };
      case 'edge_split':    return { angle: 30 };
      case 'mask':          return { threshold: 0.0, invert: false };
      case 'remesh_voxel':  return { voxelSize: 0.25 };
      case 'screw':         return { angle: 360, screw: 0.0, steps: 12, axis: 'Z' };
      case 'skin':          return { radius: 0.15 };
      case 'simple_deform': return { mode: 'twist', axis: 'Z', angle: 45, factor: 0.5 };
      case 'smooth':        return { factor: 0.5, repeat: 2 };
      case 'laplacian_smooth': return { lambda: 0.4, repeat: 2 };
      case 'displace':      return { strength: 0.25, scale: 2.0 };
      case 'wave':          return { height: 0.25, width: 1.5, speed: 0.15 };
      case 'cast':          return { shape: 'sphere', factor: 0.6, radius: 1.2 };
      case 'curve':         return { targetId: '', axis: 'X', strength: 0.6 };
      case 'lattice':       return { taperX: 1.0, taperY: 1.0, skewZ: 0.0 };
      case 'shrinkwrap':    return { targetId: '', offset: 0.02 };
      case 'hook':          return { targetId: '', strength: 0.5, radius: 1.5 };
      case 'ocean':         return { choppiness: 0.4, scale: 1.2, speed: 0.12 };
      case 'explode':       return { progress: 0.35, spread: 1.5 };
      default:              return {};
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
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  // --- Lightweight BSP-Tree CSG Engine for Realtime Boolean (Union / Difference / Intersect) ---
  const CSG_EPS = 1e-5;
  const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const vLerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const vNorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  function makePlane(a, b, c) {
    const n = vNorm(vCross(vSub(b, a), vSub(c, a)));
    return { normal: n, w: vDot(n, a) };
  }

  function splitPolygon(plane, poly, coplanarFront, coplanarBack, front, back) {
    const COPLANAR = 0, FRONT = 1, BACK = 2, SPANNING = 3;
    let polygonType = 0;
    const types = [];
    for (let i = 0; i < poly.verts.length; i += 1) {
      const t = vDot(plane.normal, poly.verts[i]) - plane.w;
      const type = t < -CSG_EPS ? BACK : (t > CSG_EPS ? FRONT : COPLANAR);
      polygonType |= type;
      types.push(type);
    }
    if (polygonType === COPLANAR) {
      (vDot(plane.normal, poly.plane.normal) > 0 ? coplanarFront : coplanarBack).push(poly);
    } else if (polygonType === FRONT) {
      front.push(poly);
    } else if (polygonType === BACK) {
      back.push(poly);
    } else if (polygonType === SPANNING) {
      const f = [], b = [];
      for (let i = 0; i < poly.verts.length; i += 1) {
        const j = (i + 1) % poly.verts.length;
        const ti = types[i], tj = types[j];
        const vi = poly.verts[i], vj = poly.verts[j];
        if (ti !== BACK) f.push(vi);
        if (ti !== FRONT) b.push(vi);
        if ((ti | tj) === SPANNING) {
          const t = (plane.w - vDot(plane.normal, vi)) / vDot(plane.normal, vSub(vj, vi));
          const v = vLerp(vi, vj, t);
          f.push(v); b.push(v);
        }
      }
      if (f.length >= 3) front.push({ verts: f, plane: poly.plane });
      if (b.length >= 3) back.push({ verts: b, plane: poly.plane });
    }
  }

  class BSPNode {
    constructor(polygons) {
      this.plane = null;
      this.front = null;
      this.back = null;
      this.polygons = [];
      if (polygons) this.build(polygons, 0);
    }
    invert() {
      for (const p of this.polygons) {
        p.verts.reverse();
        p.plane = { normal: vScale(p.plane.normal, -1), w: -p.plane.w };
      }
      if (this.plane) this.plane = { normal: vScale(this.plane.normal, -1), w: -this.plane.w };
      if (this.front) this.front.invert();
      if (this.back) this.back.invert();
      const tmp = this.front; this.front = this.back; this.back = tmp;
    }
    clipPolygons(polygons) {
      if (!this.plane) return polygons.slice();
      let front = [], back = [];
      for (const p of polygons) splitPolygon(this.plane, p, front, back, front, back);
      if (this.front) front = this.front.clipPolygons(front);
      back = this.back ? this.back.clipPolygons(back) : [];
      return front.concat(back);
    }
    clipTo(bsp) {
      this.polygons = bsp.clipPolygons(this.polygons);
      if (this.front) this.front.clipTo(bsp);
      if (this.back) this.back.clipTo(bsp);
    }
    allPolygons() {
      let polys = this.polygons.slice();
      if (this.front) polys = polys.concat(this.front.allPolygons());
      if (this.back) polys = polys.concat(this.back.allPolygons());
      return polys;
    }
    build(polygons, depth = 0) {
      if (!polygons.length) return;
      if (!this.plane) this.plane = polygons[0].plane;
      const front = [], back = [];
      for (const p of polygons) splitPolygon(this.plane, p, this.polygons, this.polygons, front, back);
      if (depth > 38) return;
      if (front.length) {
        if (!this.front) this.front = new BSPNode();
        this.front.build(front, depth + 1);
      }
      if (back.length) {
        if (!this.back) this.back = new BSPNode();
        this.back.build(back, depth + 1);
      }
    }
  }

  function meshDataToPolys(md) {
    const polys = [];
    for (const f of md.faces) {
      if (f.length < 3) continue;
      // Split quads/ngons into planar triangles for rock-solid CSG
      for (let i = 1; i < f.length - 1; i += 1) {
        const a = md.vertices[f[0]], b = md.vertices[f[i]], c = md.vertices[f[i + 1]];
        if (!a || !b || !c) continue;
        const n = vCross(vSub(b, a), vSub(c, a));
        if (Math.hypot(n[0], n[1], n[2]) < 1e-7) continue;
        polys.push({ verts: [[...a], [...b], [...c]], plane: makePlane(a, b, c) });
      }
    }
    return polys;
  }

  function polysToMeshData(polys) {
    const vertices = [], faces = [], vMap = new Map();
    const addV = (p) => {
      const key = `${p[0].toFixed(4)}_${p[1].toFixed(4)}_${p[2].toFixed(4)}`;
      if (vMap.has(key)) return vMap.get(key);
      const idx = vertices.length;
      vertices.push([p[0], p[1], p[2]]);
      vMap.set(key, idx);
      return idx;
    };
    for (const poly of polys) {
      if (poly.verts.length < 3) continue;
      const f = [];
      for (const v of poly.verts) {
        const idx = addV(v);
        if (f[f.length - 1] !== idx) f.push(idx);
      }
      if (f.length >= 3 && f[0] !== f[f.length - 1]) faces.push(f);
      else if (f.length >= 4 && f[0] === f[f.length - 1]) { f.pop(); if (f.length >= 3) faces.push(f); }
    }
    return { vertices, faces, uvs: [] };
  }

  function buildObjectMatrix4(obj) {
    const T = window.THREE;
    return new T.Matrix4().compose(
      new T.Vector3(...obj.location),
      new T.Quaternion().setFromEuler(new T.Euler(Utils.degToRad(obj.rotation[0]), Utils.degToRad(obj.rotation[1]), Utils.degToRad(obj.rotation[2]))),
      new T.Vector3(...obj.scale)
    );
  }

  function evalBooleanCSG(curMd, p, ownerObj) {
    const target = State.get().objects[p.targetId];
    if (!target || target.type !== 'mesh' || !target.data.meshData) return curMd;
    if (curMd.faces.length > 750 || target.data.meshData.faces.length > 750) return curMd;

    const targetMd = cloneMesh(target.data.meshData);
    if (ownerObj && typeof window.THREE !== 'undefined') {
      const T = window.THREE;
      const relMat = buildObjectMatrix4(ownerObj).invert().multiply(buildObjectMatrix4(target));
      const tv = new T.Vector3();
      targetMd.vertices = targetMd.vertices.map((v) => {
        tv.set(v[0], v[1], v[2]).applyMatrix4(relMat);
        return [tv.x, tv.y, tv.z];
      });
    }

    const a = new BSPNode(meshDataToPolys(curMd));
    const b = new BSPNode(meshDataToPolys(targetMd));
    const op = p.operation || 'difference';

    if (op === 'union') {
      a.clipTo(b);
      b.clipTo(a);
      b.invert();
      b.clipTo(a);
      b.invert();
      a.build(b.allPolygons(), 0);
    } else if (op === 'difference') {
      a.invert();
      a.clipTo(b);
      b.clipTo(a);
      b.invert();
      b.clipTo(a);
      b.invert();
      a.build(b.allPolygons(), 0);
      a.invert();
    } else if (op === 'intersect') {
      a.invert();
      b.clipTo(a);
      b.invert();
      a.clipTo(b);
      b.clipTo(a);
      a.build(b.allPolygons(), 0);
      a.invert();
    }
    return polysToMeshData(a.allPolygons());
  }

  function evalArray(md, p) {
    const count = Math.max(1, Math.min(50, Math.round(p.count || 2)));
    if (count <= 1 || !md.vertices.length) return md;
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const v of md.vertices) {
      if (v[0] < minX) minX = v[0]; if (v[0] > maxX) maxX = v[0];
      if (v[1] < minY) minY = v[1]; if (v[1] > maxY) maxY = v[1];
      if (v[2] < minZ) minZ = v[2]; if (v[2] > maxZ) maxZ = v[2];
    }
    const rel = p.relativeOffset || [1, 0, 0], con = p.constantOffset || [0, 0, 0];
    const dx = (maxX - minX) * rel[0] + con[0], dy = (maxY - minY) * rel[1] + con[1], dz = (maxZ - minZ) * rel[2] + con[2];
    const out = cloneMesh(md), baseV = md.vertices.length;
    for (let k = 1; k < count; k += 1) {
      const vOff = out.vertices.length;
      for (let i = 0; i < baseV; i += 1) { const v = md.vertices[i]; out.vertices.push([v[0] + dx * k, v[1] + dy * k, v[2] + dz * k]); }
      for (const f of md.faces) out.faces.push(f.map((vi) => vi + vOff));
    }
    return out;
  }

  function evalMirror(md, p) {
    const cur = cloneMesh(md), axes = [];
    if (p.axisX) axes.push(0); if (p.axisY) axes.push(1); if (p.axisZ) axes.push(2);
    for (const ax of axes) {
      const baseV = cur.vertices.length, baseF = cur.faces.length;
      for (let i = 0; i < baseV; i += 1) { const nv = [...cur.vertices[i]]; nv[ax] = -nv[ax]; cur.vertices.push(nv); }
      for (let i = 0; i < baseF; i += 1) cur.faces.push(cur.faces[i].map((vi) => vi + baseV).reverse());
    }
    return cur;
  }

  function evalSolidify(md, p) {
    const thick = p.thickness !== undefined ? p.thickness : 0.12, offset = p.offset !== undefined ? p.offset : -1;
    const out = cloneMesh(md), vCount = md.vertices.length, vNorms = md.vertices.map(() => [0, 0, 0]);
    for (const f of md.faces) {
      const n = computeFaceNormal(md.vertices, f);
      for (const vi of f) { vNorms[vi][0] += n[0]; vNorms[vi][1] += n[1]; vNorms[vi][2] += n[2]; }
    }
    const inS = ((offset - 1) * 0.5) * thick, outS = ((offset + 1) * 0.5) * thick;
    for (let i = 0; i < vCount; i += 1) {
      const vn = vNorms[i], len = Math.hypot(vn[0], vn[1], vn[2]) || 1;
      const nx = vn[0] / len, ny = vn[1] / len, nz = vn[2] / len, orig = md.vertices[i];
      out.vertices[i] = [orig[0] + nx * outS, orig[1] + ny * outS, orig[2] + nz * outS];
      out.vertices.push([orig[0] + nx * inS, orig[1] + ny * inS, orig[2] + nz * inS]);
    }
    for (let i = 0; i < md.faces.length; i += 1) out.faces.push(md.faces[i].map((vi) => vi + vCount).reverse());
    if (p.fillRim !== false) {
      const edgeCount = new Map();
      for (const f of md.faces) for (let i = 0; i < f.length; i += 1) {
        const a = f[i], b = f[(i + 1) % f.length], key = a < b ? `${a}_${b}` : `${b}_${a}`;
        const prev = edgeCount.get(key) || { count: 0, a, b }; prev.count += 1; edgeCount.set(key, prev);
      }
      for (const e of edgeCount.values()) if (e.count === 1) out.faces.push([e.a, e.b, e.b + vCount, e.a + vCount]);
    }
    return out;
  }

  function evalSubdivision(md, p) {
    const levels = Math.max(0, Math.min(3, Math.round(p.levels || 1))), cur = cloneMesh(md);
    for (let lv = 0; lv < levels; lv += 1) {
      const edgeMid = new Map();
      const getMid = (a, b) => {
        const key = a < b ? `${a}_${b}` : `${b}_${a}`; if (edgeMid.has(key)) return edgeMid.get(key);
        const va = cur.vertices[a], vb = cur.vertices[b], idx = cur.vertices.length;
        cur.vertices.push([(va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5]);
        edgeMid.set(key, idx); return idx;
      };
      const nextFaces = [];
      for (const f of cur.faces) {
        if (f.length === 4) {
          const m0 = getMid(f[0], f[1]), m1 = getMid(f[1], f[2]), m2 = getMid(f[2], f[3]), m3 = getMid(f[3], f[0]);
          let cx = 0, cy = 0, cz = 0; f.forEach((vi) => { cx += cur.vertices[vi][0]; cy += cur.vertices[vi][1]; cz += cur.vertices[vi][2]; });
          const ci = cur.vertices.length; cur.vertices.push([cx / 4, cy / 4, cz / 4]);
          nextFaces.push([f[0], m0, ci, m3], [m0, f[1], m1, ci], [ci, m1, f[2], m2], [m3, ci, m2, f[3]]);
        } else {
          const m0 = getMid(f[0], f[1]), m1 = getMid(f[1], f[2]), m2 = getMid(f[2], f[0]);
          nextFaces.push([f[0], m0, m2], [m0, f[1], m1], [m2, m1, f[2]], [m0, m1, m2]);
        }
      }
      cur.faces = nextFaces;
      if (p.mode !== 'simple') {
        const adj = cur.vertices.map(() => []);
        for (const f of cur.faces) for (let i = 0; i < f.length; i += 1) adj[f[i]].push(f[(i + 1) % f.length]);
        cur.vertices = cur.vertices.map((v, i) => {
          const nb = adj[i]; if (!nb.length) return v;
          let ax = 0, ay = 0, az = 0; nb.forEach((ni) => { ax += cur.vertices[ni][0]; ay += cur.vertices[ni][1]; az += cur.vertices[ni][2]; });
          const c = nb.length; return [Utils.lerp(v[0], ax / c, 0.45), Utils.lerp(v[1], ay / c, 0.45), Utils.lerp(v[2], az / c, 0.45)];
        });
      }
    }
    return cur;
  }

  function evalScrew(md, p) {
    const steps = Math.max(3, Math.min(48, Math.round(p.steps || 12))), totalAng = Utils.degToRad(p.angle !== undefined ? p.angle : 360), screwDist = p.screw || 0;
    const out = { vertices: [], faces: [], uvs: [] }, baseV = md.vertices.length;
    if (!baseV) return cloneMesh(md);
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps, a = totalAng * t, cos = Math.cos(a), sin = Math.sin(a);
      for (const v of md.vertices) {
        if (p.axis === 'X') out.vertices.push([v[0] + screwDist * t, v[1] * cos - v[2] * sin, v[1] * sin + v[2] * cos]);
        else if (p.axis === 'Y') out.vertices.push([v[0] * cos + v[2] * sin, v[1] + screwDist * t, -v[0] * sin + v[2] * cos]);
        else out.vertices.push([v[0] * cos - v[1] * sin, v[0] * sin + v[1] * cos, v[2] + screwDist * t]);
      }
      if (s > 0) {
        const prevOff = (s - 1) * baseV, curOff = s * baseV;
        for (let i = 0; i < baseV; i += 1) { const nx = (i + 1) % baseV; out.faces.push([prevOff + i, prevOff + nx, curOff + nx, curOff + i]); }
      }
    }
    return out;
  }

  function evalSkin(md, p) {
    const r = Math.max(0.02, p.radius || 0.15), out = { vertices: [], faces: [], uvs: [] }, edges = new Set();
    for (const f of md.faces) for (let i = 0; i < f.length; i += 1) {
      const a = f[i], b = f[(i + 1) % f.length], key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (edges.has(key)) continue; edges.add(key);
      const va = md.vertices[a], vb = md.vertices[b]; if (!va || !vb) continue;
      const base = out.vertices.length;
      out.vertices.push([va[0]-r,va[1]-r,va[2]],[va[0]+r,va[1]-r,va[2]],[va[0]+r,va[1]+r,va[2]],[va[0]-r,va[1]+r,va[2]],[vb[0]-r,vb[1]-r,vb[2]],[vb[0]+r,vb[1]-r,vb[2]],[vb[0]+r,vb[1]+r,vb[2]],[vb[0]-r,vb[1]+r,vb[2]]);
      out.faces.push([base,base+1,base+5,base+4],[base+1,base+2,base+6,base+5],[base+2,base+3,base+7,base+6],[base+3,base,base+4,base+7]);
    }
    return out.faces.length ? out : cloneMesh(md);
  }

  function evalSimpleDeform(md, p) {
    const out = cloneMesh(md), mode = p.mode || 'twist', axis = (p.axis || 'Z').toUpperCase();
    const ang = Utils.degToRad(p.angle || 45), fac = p.factor || 0.5;
    const axIdx = axis === 'X' ? 0 : (axis === 'Y' ? 1 : 2), uIdx = (axIdx + 1) % 3, vIdx = (axIdx + 2) % 3;
    out.vertices = out.vertices.map((v) => {
      const nv = [...v], t = nv[axIdx];
      if (mode === 'twist') { const a=t*ang,c=Math.cos(a),s=Math.sin(a),u=nv[uIdx],w=nv[vIdx]; nv[uIdx]=u*c-w*s; nv[vIdx]=u*s+w*c; }
      else if (mode === 'bend') { const a=nv[uIdx]*ang*0.5,r=nv[vIdx]+2.0; nv[uIdx]=Math.sin(a)*r; nv[vIdx]=Math.cos(a)*r-2.0; }
      else if (mode === 'taper') { const s=Math.max(0.05,1+t*fac); nv[uIdx]*=s; nv[vIdx]*=s; }
      else if (mode === 'stretch') { nv[axIdx]*=(1+fac); const inv=1/Math.sqrt(Math.max(0.1,1+fac)); nv[uIdx]*=inv; nv[vIdx]*=inv; }
      return nv;
    });
    return out;
  }

  function evalWeld(md, thr) {
    const newVerts = [], remap = new Array(md.vertices.length);
    for (let i = 0; i < md.vertices.length; i += 1) {
      const v = md.vertices[i]; let found = -1;
      for (let j = 0; j < newVerts.length; j += 1) if (Math.hypot(v[0]-newVerts[j][0],v[1]-newVerts[j][1],v[2]-newVerts[j][2])<=thr) { found=j; break; }
      if (found >= 0) remap[i] = found; else { remap[i] = newVerts.length; newVerts.push([...v]); }
    }
    return { vertices: newVerts, faces: md.faces.map((f) => f.map((vi) => remap[vi])).filter((f) => new Set(f).size >= 3), uvs: [] };
  }

  const Modifiers = {
    CATALOG: MODIFIER_CATALOG,

    evaluateStack(baseMeshData, modifiers, ownerObj = null) {
      let cur = cloneMesh(baseMeshData);
      if (!Array.isArray(modifiers)) return cur;
      const frame = State.get().timeline.currentFrame || 1;

      for (const mod of modifiers) {
        if (!mod || mod.enabled === false) continue;
        const p = mod.params || {};
        switch (mod.type) {
          case 'array': cur = evalArray(cur, p); break;
          case 'mirror': cur = evalMirror(cur, p); break;
          case 'solidify': cur = evalSolidify(cur, p); break;
          case 'subdivision': cur = evalSubdivision(cur, p); break;
          case 'screw': cur = evalScrew(cur, p); break;
          case 'skin': cur = evalSkin(cur, p); break;
          case 'weld': cur = evalWeld(cur, p.distance || 0.01); break;
          case 'decimate': cur = evalWeld(cur, Math.max(0.05, (1 - Utils.clamp(p.ratio || 0.5, 0.05, 0.99)) * 0.5)); break;
          case 'simple_deform': cur = evalSimpleDeform(cur, p); break;
          case 'boolean': cur = evalBooleanCSG(cur, p, ownerObj); break;
          case 'remesh_voxel': { const vs = Math.max(0.05, p.voxelSize || 0.25); cur.vertices = cur.vertices.map((v) => [Math.round(v[0]/vs)*vs, Math.round(v[1]/vs)*vs, Math.round(v[2]/vs)*vs]); break; }
          case 'bevel': {
            const t = Utils.clamp(p.amount || 0.1, 0.01, 0.45), nextFaces = [];
            for (const f of cur.faces) {
              if (f.length < 3) continue;
              let cx=0,cy=0,cz=0; f.forEach((vi)=>{cx+=cur.vertices[vi][0];cy+=cur.vertices[vi][1];cz+=cur.vertices[vi][2];}); cx/=f.length;cy/=f.length;cz/=f.length;
              const n = computeFaceNormal(cur.vertices, f), inner = f.map((vi) => { const v=cur.vertices[vi],idx=cur.vertices.length; cur.vertices.push([Utils.lerp(v[0],cx,t)+n[0]*t*0.4,Utils.lerp(v[1],cy,t)+n[1]*t*0.4,Utils.lerp(v[2],cz,t)+n[2]*t*0.4]); return idx; });
              for (let i=0;i<f.length;i+=1) { const nx=(i+1)%f.length; nextFaces.push([f[i],f[nx],inner[nx],inner[i]]); } nextFaces.push(inner);
            } cur.faces = nextFaces; break;
          }
          case 'edge_split': { const sv=[],sf=[]; for (const f of cur.faces) { const nf=[]; for (const vi of f) { nf.push(sv.length); sv.push([...cur.vertices[vi]]); } sf.push(nf); } cur.vertices=sv; cur.faces=sf; break; }
          case 'build': { const sF=p.startFrame||1,len=Math.max(1,p.length||50),prog=Utils.clamp((frame-sF)/len,0,1); cur.faces=cur.faces.slice(0,Math.floor(cur.faces.length*(p.reversed?1-prog:prog))); break; }
          case 'mask': { const thr=p.threshold||0; cur.faces=cur.faces.filter((f)=>{const z=f.reduce((a,vi)=>a+cur.vertices[vi][2],0)/f.length; return p.invert?z<thr:z>=thr;}); break; }
          case 'triangulate': { const tris=[]; for (const f of cur.faces) for (let i=1;i<f.length-1;i+=1) tris.push([f[0],f[i],f[i+1]]); cur.faces=tris; break; }
          case 'wireframe': {
            const t = Utils.clamp((p.thickness || 0.04) * 5, 0.05, 0.45), next = [];
            for (const f of cur.faces) {
              if (f.length < 3) continue;
              let cx=0,cy=0,cz=0; f.forEach((vi)=>{cx+=cur.vertices[vi][0];cy+=cur.vertices[vi][1];cz+=cur.vertices[vi][2];}); cx/=f.length;cy/=f.length;cz/=f.length;
              const inner = f.map((vi)=>{const v=cur.vertices[vi],idx=cur.vertices.length;cur.vertices.push([Utils.lerp(v[0],cx,t),Utils.lerp(v[1],cy,t),Utils.lerp(v[2],cz,t)]);return idx;});
              for (let i=0;i<f.length;i+=1) { const nx=(i+1)%f.length; next.push([f[i],f[nx],inner[nx],inner[i]]); }
            } cur.faces = next; break;
          }
          case 'smooth':
          case 'laplacian_smooth': {
            const rep = Math.min(8, Math.round(p.repeat || 2)), fac = p.factor || p.lambda || 0.5, adj = cur.vertices.map(() => new Set());
            for (const f of cur.faces) for (let i=0;i<f.length;i+=1) { adj[f[i]].add(f[(i+1)%f.length]); adj[f[(i+1)%f.length]].add(f[i]); }
            for (let r=0;r<rep;r+=1) cur.vertices = cur.vertices.map((v,i)=>{ if(!adj[i].size)return v; let ax=0,ay=0,az=0; adj[i].forEach((ni)=>{ax+=cur.vertices[ni][0];ay+=cur.vertices[ni][1];az+=cur.vertices[ni][2];}); const c=adj[i].size; return [Utils.lerp(v[0],ax/c,fac),Utils.lerp(v[1],ay/c,fac),Utils.lerp(v[2],az/c,fac)]; });
            break;
          }
          case 'wave': { const h=p.height||0.25,w=Math.max(0.1,p.width||1.5),spd=p.speed||0.15; cur.vertices=cur.vertices.map((v)=>[v[0],v[1],v[2]+Math.sin(Math.hypot(v[0],v[1])/w*Math.PI*2-frame*spd)*h]); break; }
          case 'ocean': { const ch=p.choppiness||0.4,sc=p.scale||1.2,spd=p.speed||0.12; cur.vertices=cur.vertices.map((v)=>[v[0],v[1],v[2]+Math.sin(v[0]*sc+frame*spd)*ch+Math.cos(v[1]*sc*1.4-frame*spd*0.8)*ch*0.7]); break; }
          case 'displace': { const str=p.strength||0.25,scl=p.scale||2.0; cur.vertices=cur.vertices.map((v)=>{const n=Math.sin(v[0]*scl)*Math.cos(v[1]*scl)*Math.sin(v[2]*scl+0.7),l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]+(v[0]/l)*n*str,v[1]+(v[1]/l)*n*str,v[2]+(v[2]/l)*n*str];}); break; }
          case 'cast': { const fac=Utils.clamp(p.factor||0.6,0,1),rad=p.radius||1.2; cur.vertices=cur.vertices.map((v)=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [Utils.lerp(v[0],(v[0]/l)*rad,fac),Utils.lerp(v[1],(v[1]/l)*rad,fac),Utils.lerp(v[2],(v[2]/l)*rad,fac)];}); break; }
          case 'lattice': { const tx=p.taperX||1,ty=p.taperY||1,sk=p.skewZ||0; cur.vertices=cur.vertices.map((v)=>[v[0]*(1+v[2]*(tx-1))+v[2]*sk,v[1]*(1+v[2]*(ty-1)),v[2]]); break; }
          case 'curve': { const str=p.strength||0.5; cur.vertices=cur.vertices.map((v)=>[v[0],v[1]+Math.sin(v[0]*1.2)*str,v[2]+Math.cos(v[0]*1.2)*str*0.3]); break; }
          case 'shrinkwrap': {
            const target = State.get().objects[p.targetId];
            if (target?.type === 'mesh' && target.data.meshData) {
              const tVerts = target.data.meshData.vertices, off = p.offset || 0.02;
              cur.vertices = cur.vertices.map((v) => { let best=v,bestD=Infinity; for (const tv of tVerts) { const wx=tv[0]+target.location[0],wy=tv[1]+target.location[1],wz=tv[2]+target.location[2],d=Math.hypot(wx-v[0],wy-v[1],wz-v[2]); if(d<bestD){bestD=d;best=[wx,wy,wz+off];} } return best; });
            } break;
          }
          case 'hook': {
            const target = State.get().objects[p.targetId];
            if (target) { const str=Utils.clamp(p.strength||0.5,0,1),rad=Math.max(0.1,p.radius||1.5); cur.vertices=cur.vertices.map((v)=>{const d=Math.hypot(target.location[0]-v[0],target.location[1]-v[1],target.location[2]-v[2]); if(d>rad)return v; const w=(1-d/rad)*str; return [Utils.lerp(v[0],target.location[0],w),Utils.lerp(v[1],target.location[1],w),Utils.lerp(v[2],target.location[2],w)];}); }
            break;
          }
          case 'explode': {
            const prog=Utils.clamp(p.progress||0.35,0,2),spr=p.spread||1.5,ev=[],ef=[];
            cur.faces.forEach((f)=>{const n=computeFaceNormal(cur.vertices,f),nf=[];f.forEach((vi)=>{const v=cur.vertices[vi];nf.push(ev.length);ev.push([v[0]+n[0]*prog*spr,v[1]+n[1]*prog*spr,v[2]+n[2]*prog*spr]);});ef.push(nf);});
            cur.vertices=ev; cur.faces=ef; break;
          }
          default: break;
        }
      }
      return cur;
    },

    addModifier(objId, type) {
      const obj = State.get().objects[objId]; if (!obj || obj.type !== 'mesh') return null;
      State.pushUndo(`Add Modifier ${type}`);
      const meta = MODIFIER_CATALOG.find((m) => m.type === type) || { labelJa: type, labelEn: type };
      const mod = { id: Utils.uid('mod'), type, name: E3D.I18n.getLang() === 'ja' ? meta.labelJa : meta.labelEn, enabled: true, expanded: true, params: createModifierParams(type) };
      obj.modifiers.push(mod);
      Events.emit('object:rebuilt', { id: objId }); Events.emit('properties:refresh');
      return mod;
    },

    removeModifier(objId, modId) {
      const obj = State.get().objects[objId]; if (!obj) return;
      State.pushUndo('Remove Modifier'); obj.modifiers = obj.modifiers.filter((m) => m.id !== modId);
      Events.emit('object:rebuilt', { id: objId }); Events.emit('properties:refresh');
    },

    moveModifier(objId, modId, dir) {
      const obj = State.get().objects[objId]; if (!obj) return;
      const idx = obj.modifiers.findIndex((m) => m.id === modId), next = idx + dir;
      if (idx < 0 || next < 0 || next >= obj.modifiers.length) return;
      State.pushUndo('Reorder Modifier'); const [item] = obj.modifiers.splice(idx, 1); obj.modifiers.splice(next, 0, item);
      Events.emit('object:rebuilt', { id: objId }); Events.emit('properties:refresh');
    },

    applyModifier(objId, modId) {
      const obj = State.get().objects[objId]; if (!obj || !obj.data.meshData) return;
      const mod = obj.modifiers.find((m) => m.id === modId); if (!mod) return;
      State.pushUndo(`Apply Modifier ${mod.name}`);
      obj.data.meshData = Modifiers.evaluateStack(obj.data.meshData, [mod], obj);
      obj.modifiers = obj.modifiers.filter((m) => m.id !== modId);
      Events.emit('object:rebuilt', { id: objId }); Events.emit('properties:refresh');
    }
  };

  Events.on('object:changed', ({ ids }) => {
    // Re-evaluate objects that have Boolean/Shrinkwrap/Hook modifiers pointing to moved targets
    const s = State.get(), movedSet = new Set(ids || []);
    for (const id of s.objectOrder) {
      const o = s.objects[id];
      if (!o || !o.modifiers?.length) continue;
      if (o.modifiers.some((m) => m.enabled !== false && m.params && movedSet.has(m.params.targetId))) {
        Events.emit('object:rebuilt', { id });
      }
    }
  });

  E3D.Modifiers = Modifiers;
})(window.Editor3D);
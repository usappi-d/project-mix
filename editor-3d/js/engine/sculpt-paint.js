// editor-3d/js/engine/sculpt-paint.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  const BRUSHES = [
    { id: 'draw',     label: 'Draw' },
    { id: 'clay',     label: 'Clay Strips' },
    { id: 'inflate',  label: 'Inflate' },
    { id: 'smooth',   label: 'Smooth' },
    { id: 'flatten',  label: 'Flatten' },
    { id: 'pinch',    label: 'Pinch' },
    { id: 'grab',     label: 'Grab' },
    { id: 'mask',     label: 'Mask' }
  ];

  const brushSettings = {
    activeBrush: 'draw',
    radius: 0.65,
    strength: 0.35,
    invert: false,
    mirrorX: false,
    mirrorY: false,
    mirrorZ: false,
    paintColor: '#e85d35',
    paintWeight: 1.0
  };

  let isStroking = false;
  let lastHitLocal = null;
  let texPaintCanvas = null;

  function ensurePaintCanvas() {
    if (!texPaintCanvas) {
      texPaintCanvas = document.createElement('canvas');
      texPaintCanvas.width = 512;
      texPaintCanvas.height = 512;
      const ctx = texPaintCanvas.getContext('2d');
      ctx.fillStyle = '#cccccc';
      ctx.fillRect(0, 0, 512, 512);
    }
    return texPaintCanvas;
  }

  function applySculptBrush(obj, hitLocal, hitNormal, deltaMove = [0, 0, 0]) {
    const md = obj.data.meshData;
    if (!md) return;
    const verts = md.vertices;
    if (!md.mask) md.mask = new Array(verts.length).fill(0);

    const r = Math.max(0.05, brushSettings.radius);
    const str = brushSettings.strength * (brushSettings.invert ? -1 : 1) * 0.12;

    const centers = [hitLocal];
    if (brushSettings.mirrorX) centers.push([-hitLocal[0], hitLocal[1], hitLocal[2]]);
    if (brushSettings.mirrorY) centers.push([hitLocal[0], -hitLocal[1], hitLocal[2]]);
    if (brushSettings.mirrorZ) centers.push([hitLocal[0], hitLocal[1], -hitLocal[2]]);

    // Precompute adjacency for Smooth
    let adj = null;
    if (brushSettings.activeBrush === 'smooth') {
      adj = verts.map(() => new Set());
      for (const f of md.faces) {
        for (let i = 0; i < f.length; i += 1) {
          adj[f[i]].add(f[(i + 1) % f.length]);
          adj[f[(i + 1) % f.length]].add(f[i]);
        }
      }
    }

    for (const c of centers) {
      for (let i = 0; i < verts.length; i += 1) {
        const v = verts[i];
        const dist = Math.hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2]);
        if (dist > r) continue;
        const t = 1 - dist / r;
        const falloff = t * t * (3 - 2 * t);
        const maskProtect = 1 - (md.mask[i] || 0);
        const w = falloff * maskProtect;

        if (brushSettings.activeBrush === 'mask') {
          md.mask[i] = Utils.clamp((md.mask[i] || 0) + falloff * (brushSettings.invert ? -0.4 : 0.4), 0, 1);
        } else if (brushSettings.activeBrush === 'draw' || brushSettings.activeBrush === 'clay') {
          v[0] += hitNormal[0] * str * w;
          v[1] += hitNormal[1] * str * w;
          v[2] += hitNormal[2] * str * w;
        } else if (brushSettings.activeBrush === 'inflate') {
          const len = Math.hypot(v[0], v[1], v[2]) || 1;
          v[0] += (v[0] / len) * str * w;
          v[1] += (v[1] / len) * str * w;
          v[2] += (v[2] / len) * str * w;
        } else if (brushSettings.activeBrush === 'pinch') {
          v[0] = Utils.lerp(v[0], c[0], Math.abs(str) * w * 1.5);
          v[1] = Utils.lerp(v[1], c[1], Math.abs(str) * w * 1.5);
          v[2] = Utils.lerp(v[2], c[2], Math.abs(str) * w * 1.5);
        } else if (brushSettings.activeBrush === 'flatten') {
          const d = (v[0] - c[0]) * hitNormal[0] + (v[1] - c[1]) * hitNormal[1] + (v[2] - c[2]) * hitNormal[2];
          v[0] -= hitNormal[0] * d * Math.abs(str) * w * 2;
          v[1] -= hitNormal[1] * d * Math.abs(str) * w * 2;
          v[2] -= hitNormal[2] * d * Math.abs(str) * w * 2;
        } else if (brushSettings.activeBrush === 'grab') {
          v[0] += deltaMove[0] * w;
          v[1] += deltaMove[1] * w;
          v[2] += deltaMove[2] * w;
        } else if (brushSettings.activeBrush === 'smooth' && adj && adj[i].size) {
          let ax = 0, ay = 0, az = 0;
          adj[i].forEach((ni) => { ax += verts[ni][0]; ay += verts[ni][1]; az += verts[ni][2]; });
          const cnt = adj[i].size;
          v[0] = Utils.lerp(v[0], ax / cnt, Math.abs(str) * w * 3);
          v[1] = Utils.lerp(v[1], ay / c, Math.abs(str) * w * 3);
          v[2] = Utils.lerp(v[2], az / cnt, Math.abs(str) * w * 3);
        }
      }
    }
    Events.emit('object:rebuilt', { id: obj.id });
  }

  function applyTexturePaintAtUV(uv) {
    if (!uv) return;
    const c = ensurePaintCanvas();
    const ctx = c.getContext('2d');
    const px = uv.x * c.width;
    const py = (1 - uv.y) * c.height;
    const rad = Math.max(4, brushSettings.radius * 28);
    ctx.save();
    ctx.globalAlpha = Utils.clamp(brushSettings.strength, 0.05, 1);
    ctx.fillStyle = brushSettings.paintColor;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const active = State.getActiveObject();
    if (active && active.materialId && E3D.Persistence) {
      const mat = State.getMaterial(active.materialId);
      const asset = E3D.Persistence.registerImageAsset(`${mat.name}_Painted.png`, c.toDataURL('image/png'), {
        id: mat.mapAssetId || `tex_${mat.id}`,
        kind: 'texture'
      });
      mat.mapAssetId = asset.id;
      if (E3D.Shading) E3D.Shading.invalidateTextures();
      Events.emit('material:changed', { materialId: mat.id });
    }
  }

  function raycastActiveMesh(clientX, clientY) {
    const active = State.getActiveObject();
    const cam = E3D.Viewport3D && E3D.Viewport3D.getCamera();
    const objMap = E3D.Viewport3D && E3D.Viewport3D.getObjectMap();
    const cvs = document.getElementById('e3d-canvas');
    if (!active || !cam || !objMap || !cvs || typeof window.THREE === 'undefined') return null;

    const threeObj = objMap.get(active.id);
    if (!threeObj) return null;
    const mesh = threeObj.isMesh ? threeObj : threeObj.getObjectByProperty('isMesh', true);
    if (!mesh) return null;

    const rect = cvs.getBoundingClientRect();
    const ndc = new window.THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const rc = new window.THREE.Raycaster();
    rc.setFromCamera(ndc, cam);
    const hits = rc.intersectObject(mesh, false);
    if (!hits.length) return null;

    const h = hits[0];
    const inv = mesh.matrixWorld.clone().invert();
    const localPt = h.point.clone().applyMatrix4(inv);
    const norm = h.face ? h.face.normal : new window.THREE.Vector3(0, 0, 1);
    return {
      obj: active,
      local: [localPt.x, localPt.y, localPt.z],
      normal: [norm.x, norm.y, norm.z],
      uv: h.uv
    };
  }

  const SculptPaint = {
    BRUSHES,
    getSettings: () => brushSettings,

    init() {
      const cvs = document.getElementById('e3d-canvas');
      if (!cvs) return;

      cvs.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || e.altKey) return;
        const mode = State.get().mode;
        if (!['sculpt', 'vertex_paint', 'weight_paint', 'texture_paint'].includes(mode)) return;

        const hit = raycastActiveMesh(e.clientX, e.clientY);
        if (!hit) return;
        State.pushUndo(`${mode} Stroke`);
        isStroking = true;
        brushSettings.invert = e.ctrlKey;
        lastHitLocal = hit.local;

        if (mode === 'sculpt') {
          applySculptBrush(hit.obj, hit.local, hit.normal, [0, 0, 0]);
        } else if (mode === 'texture_paint') {
          applyTexturePaintAtUV(hit.uv);
        }
      });

      window.addEventListener('mousemove', (e) => {
        if (!isStroking) return;
        const mode = State.get().mode;
        const hit = raycastActiveMesh(e.clientX, e.clientY);
        if (!hit) return;
        const delta = lastHitLocal
          ? [hit.local[0] - lastHitLocal[0], hit.local[1] - lastHitLocal[1], hit.local[2] - lastHitLocal[2]]
          : [0, 0, 0];
        lastHitLocal = hit.local;

        if (mode === 'sculpt') {
          applySculptBrush(hit.obj, hit.local, hit.normal, delta);
        } else if (mode === 'texture_paint') {
          applyTexturePaintAtUV(hit.uv);
        }
      });

      window.addEventListener('mouseup', () => {
        isStroking = false;
        lastHitLocal = null;
      });
    },

    clearMask() {
      const active = State.getActiveObject();
      if (active && active.data && active.data.meshData) {
        State.pushUndo('Clear Sculpt Mask');
        active.data.meshData.mask = [];
        Events.emit('object:rebuilt', { id: active.id });
      }
    },

    voxelRemesh(iterations = 1) {
      if (E3D.MeshEdit) E3D.MeshEdit.subdivide(iterations);
    },

    sendToExternalImageEditor() {
      const c = ensurePaintCanvas();
      if (E3D.Persistence) {
        E3D.Persistence.registerImageAsset(`TexPaint_Send_${Date.now()}.png`, c.toDataURL('image/png'), {
          kind: 'external_paint'
        });
        E3D.Persistence.openAssetsModal();
      }
    }
  };

  E3D.SculptPaint = SculptPaint;
})(window.Editor3D);
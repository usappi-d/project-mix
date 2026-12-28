// editor-3d/js/editors/uv-editor.js
(function (E3D) {
  'use strict';

  const { Events, State, I18n } = E3D;

  let canvas = null;
  let container = null;

  function ensureUVs(md) {
    if (!md) return;
    if (!Array.isArray(md.uvs) || md.uvs.length !== md.vertices.length) {
      md.uvs = md.vertices.map((v) => [v[0] * 0.25 + 0.5, v[1] * 0.25 + 0.5]);
    }
  }

  function unwrap(method = 'smart') {
    const active = State.getActiveObject();
    if (!active || active.type !== 'mesh' || !active.data.meshData) return;
    const md = active.data.meshData;
    State.pushUndo(`UV Unwrap (${method})`);

    if (method === 'box') {
      // Tri-planar box projection
      md.uvs = md.vertices.map((v) => {
        const ax = Math.abs(v[0]), ay = Math.abs(v[1]), az = Math.abs(v[2]);
        if (az >= ax && az >= ay) return [v[0] * 0.25 + 0.5, v[1] * 0.25 + 0.5];
        if (ax >= ay && ax >= az) return [v[1] * 0.25 + 0.5, v[2] * 0.25 + 0.5];
        return [v[0] * 0.25 + 0.5, v[2] * 0.25 + 0.5];
      });
    } else if (method === 'sphere') {
      md.uvs = md.vertices.map((v) => {
        const len = Math.hypot(v[0], v[1], v[2]) || 1;
        const u = 0.5 + Math.atan2(v[1], v[0]) / (Math.PI * 2);
        const w = 0.5 + Math.asin(Math.max(-1, Math.min(1, v[2] / len))) / Math.PI;
        return [u, w];
      });
    } else if (method === 'cylinder') {
      md.uvs = md.vertices.map((v) => [
        0.5 + Math.atan2(v[1], v[0]) / (Math.PI * 2),
        v[2] * 0.25 + 0.5
      ]);
    } else if (method === 'reset') {
      md.uvs = md.vertices.map((_, i) => {
        const corner = i % 4;
        return corner === 0 ? [0, 0] : (corner === 1 ? [1, 0] : (corner === 2 ? [1, 1] : [0, 1]));
      });
    } else {
      // Smart UV Project normalized bounds
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      md.vertices.forEach((v) => {
        const u = v[0] + v[2] * 0.35;
        const w = v[1] + v[2] * 0.35;
        if (u < minX) minX = u; if (u > maxX) maxX = u;
        if (w < minY) minY = w; if (w > maxY) maxY = w;
      });
      const dx = Math.max(0.001, maxX - minX);
      const dy = Math.max(0.001, maxY - minY);
      md.uvs = md.vertices.map((v) => [
        0.08 + ((v[0] + v[2] * 0.35 - minX) / dx) * 0.84,
        0.08 + ((v[1] + v[2] * 0.35 - minY) / dy) * 0.84
      ]);
    }
    Events.emit('object:rebuilt', { id: active.id });
    draw();
  }

  function draw() {
    if (!canvas) return;
    const w = canvas.clientWidth || 400;
    const h = canvas.clientHeight || 300;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(0, 0, w, h);

    const size = Math.min(w, h) - 48;
    const ox = (w - size) * 0.5;
    const oy = (h - size) * 0.5;

    // 0..1 UV Grid
    ctx.fillStyle = '#262626';
    ctx.fillRect(ox, oy, size, size);
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i += 1) {
      const p = (i / 8) * size;
      ctx.beginPath(); ctx.moveTo(ox + p, oy); ctx.lineTo(ox + p, oy + size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ox, oy + p); ctx.lineTo(ox + size, oy + p); ctx.stroke();
    }
    ctx.strokeStyle = '#555555';
    ctx.strokeRect(ox, oy, size, size);

    const active = State.getActiveObject();
    if (!active || active.type !== 'mesh' || !active.data.meshData) return;
    const md = active.data.meshData;
    ensureUVs(md);

    ctx.strokeStyle = '#e89030';
    ctx.fillStyle = 'rgba(232, 144, 48, 0.14)';
    ctx.lineWidth = 1.2;

    for (const f of md.faces) {
      if (f.length < 3) continue;
      ctx.beginPath();
      f.forEach((vi, idx) => {
        const uv = md.uvs[vi] || [0, 0];
        const px = ox + uv[0] * size;
        const py = oy + (1 - uv[1]) * size;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#ffb833';
    for (const uv of md.uvs) {
      ctx.fillRect(ox + uv[0] * size - 2, oy + (1 - uv[1]) * size - 2, 4, 4);
    }
  }

  function exportLayoutToDataUrl(res = 512) {
    const c = document.createElement('canvas');
    c.width = res; c.height = res;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, res, res);
    const active = State.getActiveObject();
    if (active && active.type === 'mesh' && active.data.meshData) {
      const md = active.data.meshData;
      ensureUVs(md);
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5;
      for (const f of md.faces) {
        if (f.length < 3) continue;
        ctx.beginPath();
        f.forEach((vi, idx) => {
          const uv = md.uvs[vi] || [0, 0];
          const px = uv[0] * res, py = (1 - uv[1]) * res;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    return c.toDataURL('image/png');
  }

  const UVEditor = {
    mount(targetEl) {
      container = targetEl;
      if (!container) return;
      const isJa = I18n.getLang() === 'ja';
      container.innerHTML = `
        <div style="display:flex;flex-direction:column;height:100%;">
          <div style="display:flex;gap:4px;padding:4px 6px;background:var(--e3d-bg-header);border-bottom:1px solid var(--e3d-border);flex-wrap:wrap;">
            <button type="button" class="e3d-btn e3d-btn-compact" data-uv="smart">Smart UV</button>
            <button type="button" class="e3d-btn e3d-btn-compact" data-uv="box">Box</button>
            <button type="button" class="e3d-btn e3d-btn-compact" data-uv="cylinder">Cylinder</button>
            <button type="button" class="e3d-btn e3d-btn-compact" data-uv="sphere">Sphere</button>
            <button type="button" class="e3d-btn e3d-btn-compact" data-uv="reset">Reset</button>
            <button type="button" class="e3d-btn e3d-btn-compact e3d-btn-primary" id="e3d-uv-export-pa">${isJa ? 'AssetsへUV書出' : 'Export UV to Assets'}</button>
          </div>
          <canvas id="e3d-uv-canvas" class="e3d-canvas" style="flex:1;"></canvas>
        </div>`;
      canvas = container.querySelector('#e3d-uv-canvas');
      container.querySelectorAll('[data-uv]').forEach((b) => {
        b.addEventListener('click', () => unwrap(b.getAttribute('data-uv')));
      });
      container.querySelector('#e3d-uv-export-pa')?.addEventListener('click', () => {
        if (E3D.Persistence) {
          E3D.Persistence.registerImageAsset(`UV_Layout_${Date.now()}.png`, exportLayoutToDataUrl(1024), { kind: 'uv_layout' });
          E3D.Persistence.openAssetsModal();
        }
      });
      draw();
    },
    unwrap,
    draw,
    exportLayoutToDataUrl,
    init() {
      Events.on('selection:changed', draw);
      Events.on('object:rebuilt', draw);
      window.addEventListener('resize', draw);
    }
  };

  E3D.UVEditor = UVEditor;
})(window.Editor3D);
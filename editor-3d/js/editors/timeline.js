// editor-3d/js/editors/timeline.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  let canvas = null;
  let lastTick = 0;
  let viewMode = 'timeline'; // 'timeline' | 'dopesheet' | 'graph'
  let scrubbing = false;

  function evaluateChannel(keys, frame) {
    if (!keys || !keys.length) return null;
    const sorted = [...keys].sort((a, b) => a.frame - b.frame);
    if (frame <= sorted[0].frame) return sorted[0].value;
    if (frame >= sorted[sorted.length - 1].frame) return sorted[sorted.length - 1].value;

    for (let i = 0; i < sorted.length - 1; i += 1) {
      const k0 = sorted[i];
      const k1 = sorted[i + 1];
      if (frame >= k0.frame && frame <= k1.frame) {
        if (k0.interp === 'constant') return k0.value;
        const t = (frame - k0.frame) / Math.max(1e-5, k1.frame - k0.frame);
        if (k0.interp === 'linear') return Utils.lerp(k0.value, k1.value, t);
        // Smooth Bezier ease-in-out
        const smooth = t * t * (3 - 2 * t);
        return Utils.lerp(k0.value, k1.value, smooth);
      }
    }
    return null;
  }

  function applyFrameToScene(frame) {
    const s = State.get();
    const changed = [];
    for (const id of s.objectOrder) {
      const obj = s.objects[id];
      if (!obj || !obj.keyframes) continue;
      let dirty = false;
      for (const [path, keys] of Object.entries(obj.keyframes)) {
        const val = evaluateChannel(keys, frame);
        if (val === null) continue;
        const [prop, idx] = path.split('.');
        if (obj[prop] && idx !== undefined) {
          obj[prop][Number(idx)] = val;
          dirty = true;
        }
      }
      if (dirty) changed.push(id);
    }
    if (changed.length) Events.emit('object:changed', { ids: changed, live: true });
    // Re-evaluate Wave modifiers animated by frame
    for (const id of s.objectOrder) {
      const obj = s.objects[id];
      if (obj && obj.modifiers && obj.modifiers.some((m) => m.type === 'wave' && m.enabled !== false)) {
        Events.emit('object:rebuilt', { id });
      }
    }
  }

  function draw() {
    if (!canvas) return;
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 130;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#202020';
    ctx.fillRect(0, 0, w, h);

    const tl = State.get().timeline;
    const start = tl.startFrame || 1;
    const end = Math.max(start + 10, tl.endFrame || 250);
    const padL = 24;
    const usableW = Math.max(40, w - padL - 16);
    const frameToX = (f) => padL + ((f - start) / (end - start)) * usableW;

    // Active frame range background
    ctx.fillStyle = '#282828';
    ctx.fillRect(frameToX(start), 22, frameToX(end) - frameToX(start), h - 22);

    // Frame ruler ticks
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(0, 0, w, 22);
    ctx.strokeStyle = '#3c3c3c';
    ctx.fillStyle = '#9e9e9e';
    ctx.font = '10px Consolas, monospace';
    const step = Math.max(5, Math.round((end - start) / 14 / 5) * 5);
    for (let f = 0; f <= end + step; f += step) {
      if (f < start) continue;
      const x = frameToX(f);
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      ctx.fillText(String(f), x + 3, 14);
    }

    const active = State.getActiveObject();
    if (active && active.keyframes) {
      const entries = Object.entries(active.keyframes);
      if (viewMode === 'graph') {
        const colors = ['#d94c4c', '#5ca642', '#4180d6', '#e8a838'];
        entries.forEach(([_, keys], idx) => {
          ctx.strokeStyle = colors[idx % colors.length];
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let f = start; f <= end; f += 2) {
            const v = evaluateChannel(keys, f);
            if (v === null) continue;
            const x = frameToX(f);
            const y = h * 0.55 - v * 12;
            if (f === start) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        });
      } else {
        // Timeline / Dope Sheet keyframe diamonds
        entries.forEach(([path, keys], rowIdx) => {
          const y = viewMode === 'dopesheet' ? 36 + rowIdx * 18 : 42;
          if (viewMode === 'dopesheet') {
            ctx.fillStyle = '#b0b0b0';
            ctx.fillText(path, 6, y + 3);
          }
          ctx.fillStyle = '#e8a838';
          for (const k of keys) {
            const x = frameToX(k.frame);
            ctx.beginPath();
            ctx.moveTo(x, y - 5);
            ctx.lineTo(x + 5, y);
            ctx.lineTo(x, y + 5);
            ctx.lineTo(x - 5, y);
            ctx.closePath();
            ctx.fill();
          }
        });
      }
    }

    // Playhead
    const px = frameToX(tl.currentFrame);
    ctx.strokeStyle = '#3574b8';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    ctx.fillStyle = '#3574b8';
    ctx.fillRect(px - 14, 1, 28, 15);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(tl.currentFrame), px, 12);
    ctx.textAlign = 'left';
  }

  function setFrame(f) {
    const tl = State.get().timeline;
    const clamped = Math.max(tl.startFrame, Math.min(tl.endFrame, Math.round(f)));
    tl.currentFrame = clamped;
    const curIn = document.getElementById('e3d-tl-current');
    if (curIn) curIn.value = String(clamped);
    applyFrameToScene(clamped);
    if (E3D.Viewport3D) E3D.Viewport3D.updateStatsHud();
    draw();
  }

  function tick(ts) {
    requestAnimationFrame(tick);
    const tl = State.get().timeline;
    if (!tl.playing) return;
    const interval = 1000 / Math.max(1, tl.fps || 24);
    if (ts - lastTick >= interval) {
      lastTick = ts;
      const next = tl.currentFrame + 1 > tl.endFrame ? tl.startFrame : tl.currentFrame + 1;
      setFrame(next);
    }
  }

  const Timeline = {
    setViewMode(m) {
      viewMode = m;
      draw();
    },

    mount(targetEl, mode = 'timeline') {
      viewMode = mode;
      targetEl.innerHTML = `<canvas id="e3d-timeline-canvas" class="e3d-canvas"></canvas>`;
      canvas = targetEl.querySelector('#e3d-timeline-canvas');
      bindCanvasEvents();
      draw();
    },

    insertKeyframes(kind = 'locrotscale') {
      const sel = State.getSelectedObjects();
      if (!sel.length) return;
      const frame = State.get().timeline.currentFrame;
      State.pushUndo(`Insert Keyframe (${frame})`);

      for (const obj of sel) {
        if (!obj.keyframes) obj.keyframes = {};
        const channels = [];
        if (kind.includes('loc')) channels.push('location.0', 'location.1', 'location.2');
        if (kind.includes('rot')) channels.push('rotation.0', 'rotation.1', 'rotation.2');
        if (kind.includes('scale')) channels.push('scale.0', 'scale.1', 'scale.2');

        for (const ch of channels) {
          const [prop, idx] = ch.split('.');
          const val = obj[prop][Number(idx)];
          if (!obj.keyframes[ch]) obj.keyframes[ch] = [];
          const existing = obj.keyframes[ch].find((k) => k.frame === frame);
          if (existing) existing.value = val;
          else obj.keyframes[ch].push({ frame, value: val, interp: 'bezier' });
        }
      }
      draw();
    },

    togglePlay() {
      const tl = State.get().timeline;
      tl.playing = !tl.playing;
      const btn = document.getElementById('e3d-btn-play');
      if (btn) btn.textContent = tl.playing ? '||' : '>';
    },

    setFrame,
    draw,

    init() {
      canvas = document.getElementById('e3d-timeline-canvas');
      bindCanvasEvents();

      document.querySelectorAll('[data-play]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-play');
          const tl = State.get().timeline;
          if (act === 'toggle') Timeline.togglePlay();
          if (act === 'start') setFrame(tl.startFrame);
          if (act === 'end') setFrame(tl.endFrame);
          if (act === 'prev_key') setFrame(Math.max(tl.startFrame, tl.currentFrame - 10));
          if (act === 'next_key') setFrame(Math.min(tl.endFrame, tl.currentFrame + 10));
        });
      });

      document.getElementById('e3d-btn-autokey')?.addEventListener('click', (e) => {
        const tl = State.get().timeline;
        tl.autoKey = !tl.autoKey;
        e.currentTarget.classList.toggle('is-active', tl.autoKey);
      });

      const curIn = document.getElementById('e3d-tl-current');
      const startIn = document.getElementById('e3d-tl-start');
      const endIn = document.getElementById('e3d-tl-end');
      curIn?.addEventListener('change', () => setFrame(Number(curIn.value)));
      startIn?.addEventListener('change', () => { State.get().timeline.startFrame = Number(startIn.value) || 1; draw(); });
      endIn?.addEventListener('change', () => { State.get().timeline.endFrame = Number(endIn.value) || 250; draw(); });

      Events.on('object:changed', ({ live }) => {
        if (!live && State.get().timeline.autoKey) {
          Timeline.insertKeyframes('locrotscale');
        }
      });
      Events.on('selection:changed', draw);
      Events.on('state:restored', () => {
        const tl = State.get().timeline;
        if (curIn) curIn.value = String(tl.currentFrame);
        if (startIn) startIn.value = String(tl.startFrame);
        if (endIn) endIn.value = String(tl.endFrame);
        draw();
      });

      window.addEventListener('resize', draw);
      requestAnimationFrame(tick);
      draw();
    }
  };

  function bindCanvasEvents() {
    if (!canvas) return;
    const scrubAt = (clientX) => {
      const rect = canvas.getBoundingClientRect();
      const tl = State.get().timeline;
      const start = tl.startFrame || 1;
      const end = Math.max(start + 10, tl.endFrame || 250);
      const padL = 24;
      const usableW = Math.max(40, rect.width - padL - 16);
      const t = Utils.clamp((clientX - rect.left - padL) / usableW, 0, 1);
      setFrame(start + t * (end - start));
    };
    canvas.addEventListener('mousedown', (e) => { scrubbing = true; scrubAt(e.clientX); });
    window.addEventListener('mousemove', (e) => { if (scrubbing) scrubAt(e.clientX); });
    window.addEventListener('mouseup', () => { scrubbing = false; });
  }

  E3D.Timeline = Timeline;
})(window.Editor3D);
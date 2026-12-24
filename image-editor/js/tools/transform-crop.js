// image-editor/js/tools/transform-crop.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils, Constants } = PE;

  /**
   * 自由変形 (Ctrl+T) エンジン
   */
  class TransformManager {
    constructor() {
      this.session = null;
      this.drag = null;
    }

    isActive(doc = PE.State.getActiveDocument()) {
      return !!(this.session && doc && this.session.docId === doc.id);
    }

    start(doc = PE.State.getActiveDocument()) {
      if (!doc) return false;
      if (this.isActive(doc)) return true;

      const layer = PE.State.getActiveLayer(doc);
      if (!layer || layer.type === 'group') {
        Events.emit('status:notice', { message: '変形対象のラスタレイヤーを選択してください。' });
        return false;
      }
      if (layer.locked?.all || layer.locked?.position || layer.locked?.pixels) {
        Events.emit('status:notice', { message: 'レイヤーがロックされているため変形できません。' });
        return false;
      }

      const origCanvas = document.createElement('canvas');
      origCanvas.width = layer.canvas.width;
      origCanvas.height = layer.canvas.height;
      origCanvas.getContext('2d').drawImage(layer.canvas, 0, 0);

      let origMask = null;
      if (layer.maskCanvas) {
        origMask = document.createElement('canvas');
        origMask.width = layer.maskCanvas.width;
        origMask.height = layer.maskCanvas.height;
        origMask.getContext('2d').drawImage(layer.maskCanvas, 0, 0);
      }

      this.session = {
        active: true,
        docId: doc.id,
        layerId: layer.id,
        origCanvas,
        origMask,
        origX: layer.x,
        origY: layer.y,
        origW: layer.width,
        origH: layer.height,
        cx: layer.x + layer.width / 2,
        cy: layer.y + layer.height / 2,
        w: layer.width,
        h: layer.height,
        rotation: 0,
        flipH: false,
        flipV: false,
        keepAspect: true
      };

      Events.emit('transform:changed', { active: true, session: this.session });
      PE.Renderer.requestRender();
      return true;
    }

    getHandles() {
      const s = this.session;
      if (!s) return [];
      const hw = s.w / 2, hh = s.h / 2, rad = Utils.degToRad(s.rotation);
      const cos = Math.cos(rad), sin = Math.sin(rad);
      const toWorld = (lx, ly) => ({ x: s.cx + lx * cos - ly * sin, y: s.cy + lx * sin + ly * cos });
      return [
        { id: 'tl', lx: -hw, ly: -hh }, { id: 'tc', lx: 0, ly: -hh }, { id: 'tr', lx: hw, ly: -hh },
        { id: 'mr', lx: hw, ly: 0 }, { id: 'br', lx: hw, ly: hh }, { id: 'bc', lx: 0, ly: hh },
        { id: 'bl', lx: -hw, ly: hh }, { id: 'ml', lx: -hw, ly: 0 }
      ].map((d) => ({ id: d.id, ...toWorld(d.lx, d.ly) }));
    }

    hitTest(docPt, zoom) {
      const s = this.session;
      if (!s) return null;
      const hitR = 10 / zoom;
      for (const h of this.getHandles()) {
        if (Math.hypot(docPt.x - h.x, docPt.y - h.y) <= hitR) return h.id;
      }
      const rad = -Utils.degToRad(s.rotation);
      const dx = docPt.x - s.cx, dy = docPt.y - s.cy;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      if (Math.abs(lx) <= Math.abs(s.w) / 2 && Math.abs(ly) <= Math.abs(s.h) / 2) return 'move';
      return 'rotate';
    }

    beginDrag(docPt, zoom) {
      const hit = this.hitTest(docPt, zoom);
      if (!hit || !this.session) return false;
      const s = this.session;
      this.drag = {
        mode: hit, startPt: { ...docPt },
        origCx: s.cx, origCy: s.cy, origW: s.w, origH: s.h, origRot: s.rotation,
        startAngle: Math.atan2(docPt.y - s.cy, docPt.x - s.cx)
      };
      return true;
    }

    moveDrag(docPt, e = {}) {
      const s = this.session, d = this.drag;
      if (!s || !d) return;

      if (d.mode === 'move') {
        let dx = docPt.x - d.startPt.x, dy = docPt.y - d.startPt.y;
        if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        s.cx = Math.round(d.origCx + dx); s.cy = Math.round(d.origCy + dy);
      } else if (d.mode === 'rotate') {
        const ang = Math.atan2(docPt.y - s.cy, docPt.x - s.cx);
        let deg = d.origRot + Utils.radToDeg(ang - d.startAngle);
        if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        s.rotation = Utils.normalizeAngle(deg);
      } else {
        const rad = -Utils.degToRad(s.rotation), cos = Math.cos(rad), sin = Math.sin(rad);
        const toLocal = (px, py) => { const vx = px - d.origCx, vy = py - d.origCy; return { x: vx * cos - vy * sin, y: vx * sin + vy * cos }; };
        const lp = toLocal(docPt.x, docPt.y), ls = toLocal(d.startPt.x, d.startPt.y);
        const dlx = lp.x - ls.x, dly = lp.y - ls.y;
        const isCorner = d.mode === 'tl' || d.mode === 'tr' || d.mode === 'bl' || d.mode === 'br';
        const sxSign = d.mode.includes('l') ? -1 : d.mode.includes('r') ? 1 : 0;
        const sySign = d.mode.includes('t') ? -1 : d.mode.includes('b') ? 1 : 0;
        const mult = e.altKey ? 2 : 1;
        let nw = Math.max(4, d.origW + dlx * sxSign * mult), nh = Math.max(4, d.origH + dly * sySign * mult);
        const keepRatio = isCorner && (e.shiftKey ? !s.keepAspect : s.keepAspect);
        if (keepRatio) {
          const ratio = d.origW / Math.max(1, d.origH);
          if (Math.abs(nw - d.origW) > Math.abs(nh - d.origH)) nh = Math.max(4, nw / ratio);
          else nw = Math.max(4, nh * ratio);
        }
        if (!e.altKey) {
          const shiftLx = ((nw - d.origW) * sxSign) / 2, shiftLy = ((nh - d.origH) * sySign) / 2;
          const wrad = Utils.degToRad(s.rotation);
          s.cx = d.origCx + shiftLx * Math.cos(wrad) - shiftLy * Math.sin(wrad);
          s.cy = d.origCy + shiftLx * Math.sin(wrad) + shiftLy * Math.cos(wrad);
        } else { s.cx = d.origCx; s.cy = d.origCy; }
        s.w = Math.round(nw); s.h = Math.round(nh);
      }

      Events.emit('transform:changed', { active: true, session: s });
      PE.Renderer.requestRender();
    }

    endDrag() { this.drag = null; }

    flip(horizontal) {
      if (!this.session) return;
      if (horizontal) this.session.flipH = !this.session.flipH;
      else this.session.flipV = !this.session.flipV;
      PE.Renderer.requestRender();
    }

    renderPreviewLayer(targetCtx, layer) {
      const s = this.session;
      if (!s || s.layerId !== layer.id) return false;
      targetCtx.save();
      targetCtx.translate(s.cx, s.cy);
      targetCtx.rotate(Utils.degToRad(s.rotation));
      targetCtx.scale(s.flipH ? -1 : 1, s.flipV ? -1 : 1);
      targetCtx.drawImage(s.origCanvas, -s.w / 2, -s.h / 2, s.w, s.h);
      targetCtx.restore();
      return true;
    }

    renderOverlay(ctx, doc, zoom) {
      const s = this.session;
      if (!s || s.docId !== doc.id) return;
      ctx.save();
      ctx.translate(s.cx, s.cy);
      ctx.rotate(Utils.degToRad(s.rotation));
      ctx.strokeStyle = '#3b78bd'; ctx.lineWidth = 1.4 / zoom;
      ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);

      const pr = 5 / zoom;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.moveTo(-pr * 1.4, 0); ctx.lineTo(pr * 1.4, 0);
      ctx.moveTo(0, -pr * 1.4); ctx.lineTo(0, pr * 1.4);
      ctx.stroke();

      const hs = 7 / zoom, hw = s.w / 2, hh = s.h / 2;
      ctx.fillStyle = '#ffffff';
      for (const [hx, hy] of [[-hw, -hh], [0, -hh], [hw, -hh], [hw, 0], [hw, hh], [0, hh], [-hw, hh], [-hw, 0]]) {
        ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
        ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
      }
      ctx.restore();
    }

    commit() {
      const s = this.session;
      if (!s) return false;
      const doc = PE.State.documents.find((d) => d.id === s.docId);
      const layer = doc?.layers.find((l) => l.id === s.layerId);
      this.session = null; this.drag = null;
      if (!doc || !layer) return false;

      const rad = Utils.degToRad(s.rotation), cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
      const outW = Math.max(1, Math.ceil(s.w * cos + s.h * sin));
      const outH = Math.max(1, Math.ceil(s.w * sin + s.h * cos));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW; outCanvas.height = outH;
      const ctx = outCanvas.getContext('2d');
      ctx.translate(outW / 2, outH / 2); ctx.rotate(rad); ctx.scale(s.flipH ? -1 : 1, s.flipV ? -1 : 1);
      ctx.drawImage(s.origCanvas, -s.w / 2, -s.h / 2, s.w, s.h);

      layer.canvas = outCanvas; layer.width = outW; layer.height = outH;
      layer.x = Math.round(s.cx - outW / 2); layer.y = Math.round(s.cy - outH / 2);

      if (s.origMask && layer.maskLinked !== false) {
        const outMask = document.createElement('canvas');
        outMask.width = outW; outMask.height = outH;
        const mCtx = outMask.getContext('2d');
        mCtx.translate(outW / 2, outH / 2); mCtx.rotate(rad); mCtx.scale(s.flipH ? -1 : 1, s.flipV ? -1 : 1);
        mCtx.drawImage(s.origMask, -s.w / 2, -s.h / 2, s.w, s.h);
        layer.maskCanvas = outMask;
      }

      doc.dirty = true;
      if (PE.History) PE.History.push(doc, '自由変形');
      Events.emit('transform:changed', { active: false, session: null });
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    cancel() {
      if (!this.session) return;
      this.session = null; this.drag = null;
      Events.emit('transform:changed', { active: false, session: null });
      PE.Renderer.requestRender();
    }
  }

  /**
   * 切り抜きツール (C) エンジン
   */
  class CropManager {
    constructor() { this.session = null; this.drag = null; }

    ensureOptions() {
      const opts = PE.State.toolOptions;
      if (!opts.crop) opts.crop = { ratioPreset: 'free', deleteCropped: false, overlay: 'thirds' };
      return opts.crop;
    }

    start(doc = PE.State.getActiveDocument()) {
      if (!doc) return false;
      this.ensureOptions();
      if (this.session && this.session.docId === doc.id) return true;
      this.session = { active: true, docId: doc.id, x: 0, y: 0, w: doc.width, h: doc.height };
      this.applyRatioPreset();
      Events.emit('crop:changed', { active: true, session: this.session });
      PE.Renderer.requestRender();
      return true;
    }

    applyRatioPreset() {
      const s = this.session; if (!s) return;
      const doc = PE.State.documents.find((d) => d.id === s.docId), opts = this.ensureOptions();
      if (!doc || opts.ratioPreset === 'free') return;
      let ratio = doc.width / doc.height;
      if (opts.ratioPreset === '1:1') ratio = 1;
      else if (opts.ratioPreset === '4:5') ratio = 4 / 5;
      else if (opts.ratioPreset === '5:7') ratio = 5 / 7;
      else if (opts.ratioPreset === '2:3') ratio = 2 / 3;
      else if (opts.ratioPreset === '16:9') ratio = 16 / 9;

      const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
      if (s.w / s.h > ratio) s.w = Math.round(s.h * ratio); else s.h = Math.round(s.w / ratio);
      s.x = Math.round(cx - s.w / 2); s.y = Math.round(cy - s.h / 2);
      PE.Renderer.requestRender();
    }

    hitTest(docPt, zoom) {
      const s = this.session; if (!s) return null;
      const r = 12 / zoom;
      for (const h of [
        { id: 'tl', x: s.x, y: s.y }, { id: 'tc', x: s.x + s.w / 2, y: s.y }, { id: 'tr', x: s.x + s.w, y: s.y },
        { id: 'mr', x: s.x + s.w, y: s.y + s.h / 2 }, { id: 'br', x: s.x + s.w, y: s.y + s.h }, { id: 'bc', x: s.x + s.w / 2, y: s.y + s.h },
        { id: 'bl', x: s.x, y: s.y + s.h }, { id: 'ml', x: s.x, y: s.y + s.h / 2 }
      ]) {
        if (Math.hypot(docPt.x - h.x, docPt.y - h.y) <= r) return h.id;
      }
      if (docPt.x >= s.x && docPt.x <= s.x + s.w && docPt.y >= s.y && docPt.y <= s.y + s.h) return 'move';
      return 'new-box';
    }

    beginDrag(docPt, zoom) {
      if (!this.session) return false;
      const hit = this.hitTest(docPt, zoom); if (!hit) return false;
      this.drag = { mode: hit, startPt: { ...docPt }, orig: { ...this.session } };
      return true;
    }

    moveDrag(docPt, e = {}) {
      const s = this.session, d = this.drag; if (!s || !d) return;
      const dx = Math.round(docPt.x - d.startPt.x), dy = Math.round(docPt.y - d.startPt.y);

      if (d.mode === 'move') { s.x = d.orig.x + dx; s.y = d.orig.y + dy; }
      else if (d.mode === 'new-box') {
        s.x = Math.round(Math.min(d.startPt.x, docPt.x)); s.y = Math.round(Math.min(d.startPt.y, docPt.y));
        s.w = Math.max(8, Math.round(Math.abs(docPt.x - d.startPt.x))); s.h = Math.max(8, Math.round(Math.abs(docPt.y - d.startPt.y)));
      } else {
        let nx = d.orig.x, ny = d.orig.y, nw = d.orig.w, nh = d.orig.h;
        if (d.mode.includes('l')) { nx += dx; nw -= dx; }
        if (d.mode.includes('r')) { nw += dx; }
        if (d.mode.includes('t')) { ny += dy; nh -= dy; }
        if (d.mode.includes('b')) { nh += dy; }
        if (nw < 8) { if (d.mode.includes('l')) nx = d.orig.x + d.orig.w - 8; nw = 8; }
        if (nh < 8) { if (d.mode.includes('t')) ny = d.orig.y + d.orig.h - 8; nh = 8; }
        s.x = nx; s.y = ny; s.w = nw; s.h = nh;
        const opts = this.ensureOptions();
        if (opts.ratioPreset !== 'free' || e.shiftKey) { this.applyRatioPreset(); return; }
      }
      Events.emit('crop:changed', { active: true, session: s });
      PE.Renderer.requestRender();
    }

    endDrag() { this.drag = null; }

    commit() {
      const s = this.session; if (!s) return false;
      const doc = PE.State.documents.find((d) => d.id === s.docId), opts = this.ensureOptions();
      this.session = null; this.drag = null;
      if (!doc || s.w < 1 || s.h < 1) return false;

      const cx = Math.round(s.x), cy = Math.round(s.y), cw = Math.round(s.w), ch = Math.round(s.h);
      doc.width = cw; doc.height = ch;

      for (const layer of doc.layers) {
        if (layer.type === 'group') continue;
        if (opts.deleteCropped) {
          const out = document.createElement('canvas'); out.width = cw; out.height = ch;
          out.getContext('2d').drawImage(layer.canvas, layer.x - cx, layer.y - cy);
          layer.canvas = out; layer.width = cw; layer.height = ch;
          if (layer.maskCanvas) {
            const outM = document.createElement('canvas'); outM.width = cw; outM.height = ch;
            outM.getContext('2d').drawImage(layer.maskCanvas, layer.x - cx, layer.y - cy);
            layer.maskCanvas = outM;
          }
          layer.x = 0; layer.y = 0;
        } else {
          layer.x -= cx; layer.y -= cy;
        }
      }
      if (doc.selection?.active) PE.Selection?.deselect(doc);
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, '切り抜き');
      Events.emit('crop:changed', { active: false, session: null });
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    cancel() {
      if (!this.session) return;
      this.session = null; this.drag = null;
      Events.emit('crop:changed', { active: false, session: null });
      PE.Renderer.requestRender();
    }

    renderOverlay(ctx, doc, zoom) {
      const s = this.session; if (!s || s.docId !== doc.id) return;
      const opts = this.ensureOptions();
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.beginPath(); ctx.rect(-50000, -50000, 100000, 100000); ctx.rect(s.x, s.y, s.w, s.h); ctx.fill('evenodd');

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'; ctx.lineWidth = 1 / zoom;
      if (opts.overlay === 'thirds') {
        ctx.beginPath();
        ctx.moveTo(s.x + s.w / 3, s.y); ctx.lineTo(s.x + s.w / 3, s.y + s.h);
        ctx.moveTo(s.x + (s.w * 2) / 3, s.y); ctx.lineTo(s.x + (s.w * 2) / 3, s.y + s.h);
        ctx.moveTo(s.x, s.y + s.h / 3); ctx.lineTo(s.x + s.w, s.y + s.h / 3);
        ctx.moveTo(s.x, s.y + (s.h * 2) / 3); ctx.lineTo(s.x + s.w, s.y + (s.h * 2) / 3);
        ctx.stroke();
      } else if (opts.overlay === 'grid') {
        ctx.beginPath();
        for (let i = 1; i < 6; i++) {
          ctx.moveTo(s.x + (s.w * i) / 6, s.y); ctx.lineTo(s.x + (s.w * i) / 6, s.y + s.h);
          ctx.moveTo(s.x, s.y + (s.h * i) / 6); ctx.lineTo(s.x + s.w, s.y + (s.h * i) / 6);
        }
        ctx.stroke();
      } else if (opts.overlay === 'diagonal') {
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.w, s.y + s.h); ctx.moveTo(s.x + s.w, s.y); ctx.lineTo(s.x, s.y + s.h); ctx.stroke();
      } else if (opts.overlay === 'golden') {
        ctx.beginPath();
        ctx.moveTo(s.x + s.w * 0.382, s.y); ctx.lineTo(s.x + s.w * 0.382, s.y + s.h);
        ctx.moveTo(s.x + s.w * 0.618, s.y); ctx.lineTo(s.x + s.w * 0.618, s.y + s.h);
        ctx.moveTo(s.x, s.y + s.h * 0.382); ctx.lineTo(s.x + s.w, s.y + s.h * 0.382);
        ctx.moveTo(s.x, s.y + s.h * 0.618); ctx.lineTo(s.x + s.w, s.y + s.h * 0.618);
        ctx.stroke();
      }

      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4 / zoom; ctx.strokeRect(s.x, s.y, s.w, s.h);
      const arm = Math.min(18 / zoom, s.w / 3, s.h / 3);
      ctx.lineWidth = 3 / zoom;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y + arm); ctx.lineTo(s.x, s.y); ctx.lineTo(s.x + arm, s.y);
      ctx.moveTo(s.x + s.w - arm, s.y); ctx.lineTo(s.x + s.w, s.y); ctx.lineTo(s.x + s.w, s.y + arm);
      ctx.moveTo(s.x + s.w, s.y + s.h - arm); ctx.lineTo(s.x + s.w, s.y + s.h); ctx.lineTo(s.x + s.w - arm, s.y + s.h);
      ctx.moveTo(s.x + arm, s.y + s.h); ctx.lineTo(s.x, s.y + s.h); ctx.lineTo(s.x, s.y + s.h - arm);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * キャンバス・マスク・クリップボード・塗りつぶし・境界線・画像演算統合
   */
  class CanvasAndMaskOps {
    constructor() {
      this._clipboard = null;
    }

    hasClipboard() { return !!this._clipboard; }

    clipboardCopy(doc = PE.State.getActiveDocument(), merged = false) {
      if (!doc) return false;
      const bounds = doc.selection?.active && PE.Selection ? PE.Selection.getSelectionBounds(doc) : null;
      let srcCanvas = null, sx = 0, sy = 0, sw = doc.width, sh = doc.height;

      if (merged) {
        srcCanvas = PE.Renderer.renderDocumentToCanvas(doc, document.createElement('canvas'), { includeInteractivePreviews: false });
      } else {
        const layer = PE.State.getActiveLayer(doc);
        if (!layer || layer.type === 'group' || layer.type === 'adjustment') return false;
        const tmp = document.createElement('canvas'); tmp.width = doc.width; tmp.height = doc.height;
        tmp.getContext('2d').drawImage(layer.canvas, layer.x, layer.y);
        srcCanvas = tmp;
      }
      if (!srcCanvas) return false;

      if (bounds) { sx = bounds.x; sy = bounds.y; sw = bounds.w; sh = bounds.h; }
      const out = document.createElement('canvas'); out.width = sw; out.height = sh;
      const oCtx = out.getContext('2d');
      oCtx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
      if (bounds && doc.selection?.maskCanvas) {
        oCtx.globalCompositeOperation = 'destination-in';
        oCtx.drawImage(doc.selection.maskCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
      }

      this._clipboard = { canvas: out, x: sx, y: sy, w: sw, h: sh };
      Events.emit('status:notice', { message: merged ? '結合部分をコピーしました' : 'コピーしました' });
      return true;
    }

    clipboardCut(doc = PE.State.getActiveDocument()) {
      if (!doc) return false;
      const layer = PE.State.getActiveLayer(doc);
      if (!layer || layer.type === 'group' || layer.locked?.all || layer.locked?.pixels) return false;
      if (!this.clipboardCopy(doc, false)) return false;
      this.clearSelection(doc);
      return true;
    }

    clipboardPaste(doc = PE.State.getActiveDocument(), mode = 'normal') {
      if (!doc || !this._clipboard) return null;
      const cb = this._clipboard;
      let px = Math.round((doc.width - cb.w) / 2), py = Math.round((doc.height - cb.h) / 2);
      if (mode === 'in-place' || mode === 'into') { px = cb.x; py = cb.y; }

      const layer = PE.State.addLayer(doc, {
        name: 'ペーストされたレイヤー',
        width: cb.w, height: cb.h, x: px, y: py,
        skipHistory: true,
        drawCallback: (ctx) => ctx.drawImage(cb.canvas, 0, 0)
      });

      if (mode === 'into' && doc.selection?.active && doc.selection.maskCanvas) {
        const mask = document.createElement('canvas'); mask.width = cb.w; mask.height = cb.h;
        mask.getContext('2d').drawImage(doc.selection.maskCanvas, -px, -py);
        layer.maskCanvas = mask;
        layer.maskEnabled = true;
        layer.maskLinked = false;
      }

      doc.dirty = true;
      if (PE.History) PE.History.push(doc, mode === 'into' ? '選択範囲内へペースト' : 'ペースト');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return layer;
    }

    clearSelection(doc = PE.State.getActiveDocument()) {
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group' || layer.locked?.all || layer.locked?.pixels) return false;
      const target = doc.editingMask && layer.maskCanvas ? layer.maskCanvas : layer.canvas;
      const ctx = target.getContext('2d');
      if (doc.selection?.active && doc.selection.maskCanvas) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y);
        ctx.restore();
      } else {
        ctx.clearRect(0, 0, target.width, target.height);
      }
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, '消去');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    fillWithOptions(doc, opts = {}) {
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group' || layer.locked?.all || layer.locked?.pixels) return false;
      const color =
        opts.content === 'bg' ? (PE.State.bgColor || '#ffffff') :
        opts.content === 'black' ? '#000000' :
        opts.content === 'gray50' ? '#808080' :
        opts.content === 'white' ? '#ffffff' :
        opts.content === 'custom' ? (opts.customColor || '#3574b8') :
        (PE.State.fgColor || '#000000');

      const w = layer.canvas.width, h = layer.canvas.height;
      const fillCanvas = document.createElement('canvas'); fillCanvas.width = w; fillCanvas.height = h;
      const fCtx = fillCanvas.getContext('2d');
      fCtx.fillStyle = color;
      fCtx.fillRect(0, 0, w, h);

      if (doc.selection?.active && doc.selection.maskCanvas) {
        fCtx.globalCompositeOperation = 'destination-in';
        fCtx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y);
      }

      const opacity = Utils.clamp((opts.opacity ?? 100) / 100, 0, 1);
      const lCtx = layer.canvas.getContext('2d');
      if (opts.preserveTransparent || layer.locked?.transparent) {
        fCtx.globalCompositeOperation = 'destination-in';
        fCtx.drawImage(layer.canvas, 0, 0);
      }

      if (PE.Renderer?._compositeWithBlendMode) {
        PE.Renderer._compositeWithBlendMode(lCtx, layer.canvas, opts.blendMode || 'source-over', opacity, (c) => c.drawImage(fillCanvas, 0, 0));
      } else {
        lCtx.save(); lCtx.globalAlpha = opacity; lCtx.drawImage(fillCanvas, 0, 0); lCtx.restore();
      }

      doc.dirty = true;
      if (PE.History) PE.History.push(doc, '塗りつぶし');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    strokeSelectionOrLayer(doc, opts = {}) {
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group' || layer.locked?.all || layer.locked?.pixels) return false;
      const width = Math.max(1, Math.min(100, Math.round(opts.width || 4)));
      const color = opts.color || PE.State.fgColor || '#000000';
      const pos = opts.position || 'center';
      const opacity = Utils.clamp((opts.opacity ?? 100) / 100, 0, 1);

      const hasSel = !!(doc.selection?.active && doc.selection.maskCanvas);
      const srcMask = document.createElement('canvas');
      srcMask.width = doc.width; srcMask.height = doc.height;
      srcMask.getContext('2d').drawImage(hasSel ? doc.selection.maskCanvas : layer.canvas, hasSel ? 0 : layer.x, hasSel ? 0 : layer.y);

      const tint = document.createElement('canvas');
      tint.width = doc.width; tint.height = doc.height;
      const tCtx = tint.getContext('2d');
      tCtx.drawImage(srcMask, 0, 0);
      tCtx.globalCompositeOperation = 'source-in';
      tCtx.fillStyle = color;
      tCtx.fillRect(0, 0, doc.width, doc.height);

      const strokeDocCanvas = document.createElement('canvas');
      strokeDocCanvas.width = doc.width; strokeDocCanvas.height = doc.height;
      const sCtx = strokeDocCanvas.getContext('2d');
      const r = pos === 'center' ? Math.max(1, width / 2) : width;
      const steps = 20;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        sCtx.drawImage(tint, Math.cos(ang) * r, Math.sin(ang) * r);
      }

      if (pos === 'outside') {
        sCtx.globalCompositeOperation = 'destination-out';
        sCtx.drawImage(srcMask, 0, 0);
      } else if (pos === 'inside') {
        // 内側境界線：元マスク境界の逆を拡張して差し引く
        const inv = document.createElement('canvas'); inv.width = doc.width; inv.height = doc.height;
        const iCtx = inv.getContext('2d');
        iCtx.fillStyle = color; iCtx.fillRect(0, 0, doc.width, doc.height);
        iCtx.globalCompositeOperation = 'destination-out';
        iCtx.drawImage(srcMask, 0, 0);

        sCtx.clearRect(0, 0, doc.width, doc.height);
        for (let i = 0; i < steps; i++) {
          const ang = (i / steps) * Math.PI * 2;
          sCtx.drawImage(inv, Math.cos(ang) * width, Math.sin(ang) * width);
        }
        sCtx.globalCompositeOperation = 'destination-in';
        sCtx.drawImage(srcMask, 0, 0);
      }

      const lCtx = layer.canvas.getContext('2d');
      if (PE.Renderer?._compositeWithBlendMode) {
        PE.Renderer._compositeWithBlendMode(lCtx, layer.canvas, opts.blendMode || 'source-over', opacity, (c) => c.drawImage(strokeDocCanvas, -layer.x, -layer.y));
      } else {
        lCtx.save(); lCtx.globalAlpha = opacity; lCtx.drawImage(strokeDocCanvas, -layer.x, -layer.y); lCtx.restore();
      }

      doc.dirty = true;
      if (PE.History) PE.History.push(doc, `境界線を描く (${width}px)`);
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    trimDocument(doc, mode = 'transparent') {
      if (!doc || !PE.Renderer) return false;
      const comp = PE.Renderer.renderDocumentToCanvas(doc, document.createElement('canvas'), { includeInteractivePreviews: false });
      const w = comp.width, h = comp.height, d = comp.getContext('2d').getImageData(0, 0, w, h).data;
      const refIdx = mode === 'bottom-right' ? ((h - 1) * w + (w - 1)) * 4 : 0;
      const rr = d[refIdx], rg = d[refIdx + 1], rb = d[refIdx + 2], ra = d[refIdx + 3];
      const isBg = (i4) => mode === 'transparent'
        ? d[i4 + 3] < 8
        : (Math.abs(d[i4] - rr) + Math.abs(d[i4 + 1] - rg) + Math.abs(d[i4 + 2] - rb) + Math.abs(d[i4 + 3] - ra)) <= 12;

      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!isBg((y * w + x) * 4)) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
      if (maxX < minX) return false;
      const nw = maxX - minX + 1, nh = maxY - minY + 1;
      doc.width = nw; doc.height = nh;
      for (const layer of doc.layers) { if (layer.type !== 'group') { layer.x -= minX; layer.y -= minY; } }
      if (doc.selection?.active) PE.Selection?.deselect(doc);
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, 'トリミング');
      Events.emit('layers:changed', { doc });
      PE.Renderer.fitToScreen(doc);
      return true;
    }

    cropToSelection(doc) {
      if (!doc || !doc.selection?.active || !PE.Selection) return false;
      const b = PE.Selection.getSelectionBounds(doc);
      if (!b || b.w < 1 || b.h < 1) return false;
      doc.width = b.w; doc.height = b.h;
      for (const layer of doc.layers) { if (layer.type !== 'group') { layer.x -= b.x; layer.y -= b.y; } }
      PE.Selection.deselect(doc);
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, '選択範囲で切り抜き');
      Events.emit('layers:changed', { doc });
      PE.Renderer.fitToScreen(doc);
      return true;
    }

    applyImage(doc, opts = {}) {
      const target = PE.State.getActiveLayer(doc);
      if (!doc || !target || target.type === 'group' || target.locked?.all || target.locked?.pixels) return false;
      let srcCanvas = null;
      if (opts.sourceLayerId === 'merged') {
        srcCanvas = PE.Renderer.renderDocumentToCanvas(doc, document.createElement('canvas'), { includeInteractivePreviews: false });
      } else {
        const sl = doc.layers.find((l) => l.id === opts.sourceLayerId);
        if (!sl || sl.type === 'group') return false;
        const tmp = document.createElement('canvas'); tmp.width = doc.width; tmp.height = doc.height;
        tmp.getContext('2d').drawImage(sl.canvas, sl.x, sl.y);
        srcCanvas = tmp;
      }

      if (opts.invert) {
        const sCtx = srcCanvas.getContext('2d'), img = sCtx.getImageData(0, 0, doc.width, doc.height), dd = img.data;
        for (let i = 0; i < dd.length; i += 4) { dd[i] = 255 - dd[i]; dd[i + 1] = 255 - dd[i + 1]; dd[i + 2] = 255 - dd[i + 2]; }
        sCtx.putImageData(img, 0, 0);
      }

      const opacity = Utils.clamp((opts.opacity ?? 100) / 100, 0, 1);
      const lCtx = target.canvas.getContext('2d');
      PE.Renderer._compositeWithBlendMode(lCtx, target.canvas, opts.blendMode || 'source-over', opacity, (c) => c.drawImage(srcCanvas, -target.x, -target.y));
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, '画像を適用');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    fadeLastOperation(doc, opacityPct, blendMode) {
      const layer = PE.State.getActiveLayer(doc);
      const prevSnap = PE.History?.getPreviousSnapshot(doc);
      const prevLayer = prevSnap?.layers?.find((l) => l.id === layer?.id);
      if (!doc || !layer || !prevLayer || !prevLayer.canvas) return false;

      const afterCanvas = document.createElement('canvas');
      afterCanvas.width = layer.canvas.width; afterCanvas.height = layer.canvas.height;
      afterCanvas.getContext('2d').drawImage(layer.canvas, 0, 0);

      const lCtx = layer.canvas.getContext('2d');
      lCtx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
      lCtx.drawImage(prevLayer.canvas, 0, 0);
      PE.Renderer._compositeWithBlendMode(lCtx, layer.canvas, blendMode || 'source-over', Utils.clamp(opacityPct / 100, 0, 1), (c) => c.drawImage(afterCanvas, 0, 0));
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, `フェード (${opacityPct}%)`);
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    resizeImage(doc, newW, newH, interpolation = 'smooth') {
      if (!doc || newW < 1 || newH < 1) return false;
      const sx = newW / doc.width, sy = newH / doc.height, smooth = interpolation !== 'nearest';
      for (const layer of doc.layers) {
        if (layer.type === 'group') continue;
        const lw = Math.max(1, Math.round(layer.width * sx)), lh = Math.max(1, Math.round(layer.height * sy));
        const out = document.createElement('canvas'); out.width = lw; out.height = lh;
        const ctx = out.getContext('2d'); ctx.imageSmoothingEnabled = smooth; ctx.imageSmoothingQuality = smooth ? 'high' : 'low';
        ctx.drawImage(layer.canvas, 0, 0, lw, lh);
        layer.canvas = out; layer.width = lw; layer.height = lh;
        layer.x = Math.round(layer.x * sx); layer.y = Math.round(layer.y * sy);
        if (layer.maskCanvas) {
          const mw = Math.max(1, Math.round(layer.maskCanvas.width * sx)), mh = Math.max(1, Math.round(layer.maskCanvas.height * sy));
          const outM = document.createElement('canvas'); outM.width = mw; outM.height = mh;
          const mCtx = outM.getContext('2d'); mCtx.imageSmoothingEnabled = smooth;
          mCtx.drawImage(layer.maskCanvas, 0, 0, mw, mh);
          layer.maskCanvas = outM;
        }
      }
      doc.width = newW; doc.height = newH; doc.dirty = true;
      if (PE.History) PE.History.push(doc, `画像解像度 (${newW}x${newH})`);
      Events.emit('layers:changed', { doc });
      PE.Renderer.fitToScreen(doc);
      return true;
    }

    resizeCanvas(doc, newW, newH, anchor = 'mc', fillType = 'transparent') {
      if (!doc || newW < 1 || newH < 1) return false;
      const dw = newW - doc.width, dh = newH - doc.height;
      const ax = anchor.includes('l') ? 0 : anchor.includes('r') ? 1 : 0.5;
      const ay = anchor.includes('t') ? 0 : anchor.includes('b') ? 1 : 0.5;
      const offX = Math.round(dw * ax), offY = Math.round(dh * ay);
      for (const layer of doc.layers) { if (layer.type !== 'group') { layer.x += offX; layer.y += offY; } }
      doc.width = newW; doc.height = newH;
      if (fillType !== 'transparent' && (dw > 0 || dh > 0)) {
        const bgColor = fillType === 'white' ? '#ffffff' : fillType === 'black' ? '#000000' : fillType === 'fg' ? (PE.State.fgColor || '#000000') : (PE.State.bgColor || '#ffffff');
        const bgLayer = PE.State._createRasterLayer({ name: '拡張背景', width: newW, height: newH });
        const bCtx = bgLayer.canvas.getContext('2d'); bCtx.fillStyle = bgColor; bCtx.fillRect(0, 0, newW, newH);
        doc.layers.unshift(bgLayer);
      }
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, `キャンバスサイズ (${newW}x${newH})`);
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    fitLayerToCanvas(doc, layer) {
      if (!doc || !layer || layer.type === 'group') return false;
      const out = document.createElement('canvas'); out.width = doc.width; out.height = doc.height;
      out.getContext('2d').drawImage(layer.canvas, layer.x, layer.y);
      layer.canvas = out; layer.width = doc.width; layer.height = doc.height; layer.x = 0; layer.y = 0;
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, `レイヤーをキャンバスに合わせる (${layer.name})`);
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
      return true;
    }

    addLayerMask(doc, layer, mode = 'reveal') {
      if (!doc || !layer || layer.type === 'group') return false;
      const mask = document.createElement('canvas'); mask.width = layer.width; mask.height = layer.height;
      const ctx = mask.getContext('2d');
      if (mode === 'reveal') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, mask.width, mask.height); }
      else if (mode === 'hide') { ctx.clearRect(0, 0, mask.width, mask.height); }
      else if (mode === 'from-selection' && doc.selection?.active && doc.selection.maskCanvas) { ctx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y); }
      layer.maskCanvas = mask; layer.maskEnabled = true; layer.maskLinked = true; doc.editingMask = true; doc.dirty = true;
      if (PE.History) PE.History.push(doc, `レイヤーマスクを追加 (${layer.name})`);
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
      return true;
    }

    invertLayerMask(doc, layer) {
      if (!doc || !layer || !layer.maskCanvas) return false;
      const ctx = layer.maskCanvas.getContext('2d'), img = ctx.getImageData(0, 0, layer.maskCanvas.width, layer.maskCanvas.height), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const na = 255 - d[i + 3]; d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = na; }
      ctx.putImageData(img, 0, 0); doc.dirty = true;
      if (PE.History) PE.History.push(doc, `マスクを反転 (${layer.name})`);
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
      return true;
    }

    applyLayerMask(doc, layer) {
      if (!doc || !layer || !layer.maskCanvas) return false;
      const ctx = layer.canvas.getContext('2d');
      ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(layer.maskCanvas, 0, 0); ctx.restore();
      layer.maskCanvas = null; doc.editingMask = false; doc.dirty = true;
      if (PE.History) PE.History.push(doc, `レイヤーマスクを適用 (${layer.name})`);
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
      return true;
    }

    deleteLayerMask(doc, layer) {
      if (!doc || !layer || !layer.maskCanvas) return false;
      layer.maskCanvas = null; doc.editingMask = false; doc.dirty = true;
      if (PE.History) PE.History.push(doc, `レイヤーマスクを削除 (${layer.name})`);
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
      return true;
    }

    toggleClippingMask(doc, layer) {
      if (!doc || !layer || layer.type === 'group') return false;
      const idx = doc.layers.indexOf(layer);
      if (idx <= 0 && !layer.clipped) { Events.emit('status:notice', { message: '最背面レイヤーにはクリッピングマスクを作成できません。' }); return false; }
      layer.clipped = !layer.clipped; doc.dirty = true;
      if (PE.History) PE.History.push(doc, layer.clipped ? 'クリッピングマスクを作成' : 'クリッピングマスクを解除');
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
      return true;
    }
  }

  PE.Transform = new TransformManager();
  PE.Crop = new CropManager();
  PE.CanvasOps = new CanvasAndMaskOps();
})(window);
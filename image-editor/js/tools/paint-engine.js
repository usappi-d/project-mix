// js/tools/paint-engine.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils, Constants } = PE;

  class PaintEngine {
    constructor() {
      this.activeStroke = null;
      this._tipCacheKey = '';
      this._tipCacheCanvas = document.createElement('canvas');
      this._workCanvas = document.createElement('canvas');
      this._workCtx = this._workCanvas.getContext('2d');
      this._composeRafId = null;
    }

    ensureDefaults() {
      const opts = PE.State.toolOptions;
      if (!opts.brush) {
        opts.brush = { size: 20, hardness: 80, opacity: 100, flow: 100, spacing: 15, blendMode: 'source-over', smoothing: 25 };
      }
      if (!opts.pencil) {
        opts.pencil = { size: 4, opacity: 100, blendMode: 'source-over', autoErase: false };
      }
      if (!opts.eraser) {
        opts.eraser = { mode: 'brush', size: 24, hardness: 80, opacity: 100, flow: 100, spacing: 15 };
      }
      if (!opts.magicEraser) {
        opts.magicEraser = { tolerance: 32, antiAlias: true, contiguous: true, sampleAllLayers: false, opacity: 100 };
      }
      if (!opts.eyedropper) {
        opts.eyedropper = { sampleSize: 'point', sampleTarget: 'all' };
      }
      if (!opts.gradient) {
        opts.gradient = { type: 'linear', preset: 'fg-bg', blendMode: 'source-over', opacity: 100, reverse: false, transparency: true };
      }
      if (!opts.paintBucket) {
        opts.paintBucket = { blendMode: 'source-over', opacity: 100, tolerance: 32, antiAlias: true, contiguous: true, sampleAllLayers: false };
      }
      if (!opts.symmetry) {
        opts.symmetry = { mode: 'none', segments: 6 };
      }
    }

    _getTargetCanvas(doc, layer) {
      if (doc && doc.editingMask && layer && layer.maskCanvas) {
        return { canvas: layer.maskCanvas, isMask: true };
      }
      return { canvas: layer.canvas, isMask: false };
    }

    beginStroke(doc, toolId, docPt, options = {}) {
      this.ensureDefaults();
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group') return false;
      if (layer.locked?.all || layer.locked?.pixels) {
        Events.emit('status:notice', { message: 'レイヤーがロックされているため描画できません。' });
        return false;
      }

      const targetInfo = this._getTargetCanvas(doc, layer);
      const targetCanvas = targetInfo.canvas;
      const isMaskMode = targetInfo.isMask;
      const w = targetCanvas.width;
      const h = targetCanvas.height;

      const backupCanvas = document.createElement('canvas');
      backupCanvas.width = w;
      backupCanvas.height = h;
      backupCanvas.getContext('2d').drawImage(targetCanvas, 0, 0);

      const strokeCanvas = document.createElement('canvas');
      strokeCanvas.width = w;
      strokeCanvas.height = h;

      const isEraser = toolId === 'eraser';
      const isPencil = toolId === 'pencil' || (isEraser && PE.State.toolOptions.eraser.mode !== 'brush');
      const toolCfg = isEraser
        ? PE.State.toolOptions.eraser
        : toolId === 'pencil'
        ? PE.State.toolOptions.pencil
        : PE.State.toolOptions.brush;

      let drawColor = PE.State.fgColor || '#000000';
      if (toolId === 'pencil' && toolCfg.autoErase && !isMaskMode) {
        const lx = Math.floor(docPt.x - layer.x);
        const ly = Math.floor(docPt.y - layer.y);
        if (lx >= 0 && ly >= 0 && lx < w && ly < h) {
          const px = backupCanvas.getContext('2d').getImageData(lx, ly, 1, 1).data;
          const fg = this._hexToRgb(drawColor);
          if (px[3] > 200 && Math.abs(px[0] - fg.r) < 6 && Math.abs(px[1] - fg.g) < 6 && Math.abs(px[2] - fg.b) < 6) {
            drawColor = PE.State.bgColor || '#ffffff';
          }
        }
      }

      let maskEraseMode = isEraser;
      let maskStrength = 1;
      let tipColor = isEraser ? '#000000' : drawColor;

      if (isMaskMode) {
        if (isEraser) {
          maskEraseMode = true;
          tipColor = '#000000';
        } else {
          const rgb = this._hexToRgb(drawColor);
          const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
          if (lum < 0.5) {
            maskEraseMode = true;
            maskStrength = 1 - lum * 2;
            tipColor = '#000000';
          } else {
            maskEraseMode = false;
            maskStrength = (lum - 0.5) * 2;
            tipColor = '#ffffff';
          }
        }
      }

      const localPt = { x: docPt.x - layer.x, y: docPt.y - layer.y };
      const size = Math.max(1, Number(toolCfg.size) || 10);
      const hardness = isPencil ? 100 : (Number(toolCfg.hardness) ?? 80);
      const opacity = Utils.clamp(((Number(toolCfg.opacity) ?? 100) / 100) * maskStrength, 0, 1);
      const flow = isPencil ? 1 : Utils.clamp((Number(toolCfg.flow) ?? 100) / 100, 0.01, 1);
      const spacingPct = isPencil ? 12 : Math.max(8, Number(toolCfg.spacing) || 15);
      const stepDist = Math.max(1.0, size * (spacingPct / 100));
      const smoothing = toolId === 'brush' ? Utils.clamp((Number(toolCfg.smoothing) || 0) / 100, 0, 0.92) : 0;
      const blendMode = (isEraser || maskEraseMode) ? 'destination-out' : (isMaskMode ? 'source-over' : (toolCfg.blendMode || 'source-over'));
      const shape = isEraser && toolCfg.mode === 'block' ? 'square' : 'circle';

      const tipCanvas = this._buildBrushTip(size, hardness, tipColor, shape, isPencil);

      if (this._workCanvas.width !== w || this._workCanvas.height !== h) {
        this._workCanvas.width = w;
        this._workCanvas.height = h;
      }

      this.activeStroke = {
        doc,
        layer,
        targetCanvas,
        targetCtx: targetCanvas.getContext('2d'),
        isMaskMode,
        toolId,
        isEraser: isEraser || maskEraseMode,
        isPencil,
        backupCanvas,
        strokeCanvas,
        strokeCtx: strokeCanvas.getContext('2d'),
        tipCanvas,
        w,
        h,
        size,
        opacity,
        flow,
        stepDist,
        smoothing,
        blendMode,
        lastPt: { ...localPt },
        smoothPt: { ...localPt },
        rawLastPt: { ...localPt },
        carryDist: 0,
        dirty: { minX: w, minY: h, maxX: 0, maxY: 0, hasDirty: false },
        altLineStart: options.shiftLineFrom ? { x: options.shiftLineFrom.x - layer.x, y: options.shiftLineFrom.y - layer.y } : null
      };

      if (this.activeStroke.altLineStart) {
        this._stampLine(this.activeStroke.altLineStart, localPt);
      } else {
        this._stampAt(localPt.x, localPt.y);
      }

      this._flushDirtyCompose();
      PE.Renderer.requestRender();
      return true;
    }

    moveStroke(docPt) {
      const st = this.activeStroke;
      if (!st) return;

      const targetX = docPt.x - st.layer.x;
      const targetY = docPt.y - st.layer.y;

      const alpha = 1 - st.smoothing * 0.85;
      const nx = st.smoothPt.x + (targetX - st.smoothPt.x) * alpha;
      const ny = st.smoothPt.y + (targetY - st.smoothPt.y) * alpha;
      st.smoothPt = { x: nx, y: ny };
      st.rawLastPt = { x: targetX, y: targetY };

      this._stampLine(st.lastPt, st.smoothPt);
      st.lastPt = { x: st.smoothPt.x, y: st.smoothPt.y };

      // 1フレームに1回だけ部分矩形合成を実行してラグを根絶
      if (this._composeRafId === null) {
        this._composeRafId = global.requestAnimationFrame(() => {
          this._composeRafId = null;
          if (this.activeStroke) {
            this._flushDirtyCompose();
            PE.Renderer.requestRender();
          }
        });
      }
    }

    endStroke() {
      const st = this.activeStroke;
      if (!st) return null;

      if (this._composeRafId !== null) {
        global.cancelAnimationFrame(this._composeRafId);
        this._composeRafId = null;
      }

      if (st.smoothing > 0) {
        this._stampLine(st.lastPt, st.rawLastPt);
      }
      this._flushDirtyCompose();

      const { doc, layer, toolId, isMaskMode } = st;
      const finalDocPt = { x: st.rawLastPt.x + layer.x, y: st.rawLastPt.y + layer.y };
      this.activeStroke = null;

      doc.dirty = true;
      const baseLabel = toolId === 'eraser' ? '消しゴム' : toolId === 'pencil' ? '鉛筆' : 'ブラシツール';
      const label = isMaskMode ? `マスク描画 (${baseLabel})` : baseLabel;
      if (PE.History) {
        PE.History.push(doc, label);
      }
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return finalDocPt;
    }

    cancelStroke() {
      const st = this.activeStroke;
      if (!st) return;
      if (this._composeRafId !== null) {
        global.cancelAnimationFrame(this._composeRafId);
        this._composeRafId = null;
      }
      st.targetCtx.clearRect(0, 0, st.w, st.h);
      st.targetCtx.drawImage(st.backupCanvas, 0, 0);
      this.activeStroke = null;
      PE.Renderer.requestRender();
    }

    _stampLine(p0, p1) {
      const st = this.activeStroke;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.01) return;

      const step = st.stepDist;
      let d = step - st.carryDist;
      while (d <= dist) {
        const t = d / dist;
        this._stampAt(p0.x + dx * t, p0.y + dy * t);
        d += step;
      }
      st.carryDist = dist - (d - step);
    }

    _stampAt(x, y) {
      const st = this.activeStroke;
      const sym = PE.State.toolOptions.symmetry || { mode: 'none', segments: 6 };
      const points = this._getSymmetryPoints(st.doc, st.layer, x, y, sym);
      for (const pt of points) {
        this._drawSingleTip(pt.x, pt.y);
      }
    }

    _getSymmetryPoints(doc, layer, lx, ly, sym) {
      if (!sym || sym.mode === 'none') return [{ x: lx, y: ly }];
      const cx = doc.width / 2 - layer.x;
      const cy = doc.height / 2 - layer.y;

      if (sym.mode === 'vertical') return [{ x: lx, y: ly }, { x: 2 * cx - lx, y: ly }];
      if (sym.mode === 'horizontal') return [{ x: lx, y: ly }, { x: lx, y: 2 * cy - ly }];
      if (sym.mode === 'dual') {
        return [
          { x: lx, y: ly }, { x: 2 * cx - lx, y: ly },
          { x: lx, y: 2 * cy - ly }, { x: 2 * cx - lx, y: 2 * cy - ly }
        ];
      }
      if (sym.mode === 'mandala') {
        const segs = Math.max(3, Math.min(16, sym.segments || 6));
        const vx = lx - cx;
        const vy = ly - cy;
        const pts = [];
        for (let i = 0; i < segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          pts.push({ x: cx + vx * cos - vy * sin, y: cy + vx * sin + vy * cos });
        }
        return pts;
      }
      return [{ x: lx, y: ly }];
    }

    _drawSingleTip(x, y) {
      const st = this.activeStroke;
      const ctx = st.strokeCtx;
      const tipW = st.tipCanvas.width;
      const half = tipW / 2;
      const dx = st.isPencil ? Math.round(x - half) : x - half;
      const dy = st.isPencil ? Math.round(y - half) : y - half;

      ctx.save();
      ctx.globalAlpha = st.flow;
      if (st.isPencil) ctx.imageSmoothingEnabled = false;
      ctx.drawImage(st.tipCanvas, dx, dy);
      ctx.restore();

      // 変更された矩形領域だけを記録
      const pad = 2;
      const bx0 = Math.max(0, Math.floor(dx - pad));
      const by0 = Math.max(0, Math.floor(dy - pad));
      const bx1 = Math.min(st.w, Math.ceil(dx + tipW + pad));
      const by1 = Math.min(st.h, Math.ceil(dy + tipW + pad));
      if (bx1 > bx0 && by1 > by0) {
        if (bx0 < st.dirty.minX) st.dirty.minX = bx0;
        if (by0 < st.dirty.minY) st.dirty.minY = by0;
        if (bx1 > st.dirty.maxX) st.dirty.maxX = bx1;
        if (by1 > st.dirty.maxY) st.dirty.maxY = by1;
        st.dirty.hasDirty = true;
      }
    }

    /**
     * ダーティ矩形（触れた部分だけ）を高速合成
     */
    _flushDirtyCompose() {
      const st = this.activeStroke;
      if (!st || !st.dirty.hasDirty) return;

      const rx = st.dirty.minX;
      const ry = st.dirty.minY;
      const rw = st.dirty.maxX - rx;
      const rh = st.dirty.maxY - ry;
      st.dirty.minX = st.w;
      st.dirty.minY = st.h;
      st.dirty.maxX = 0;
      st.dirty.maxY = 0;
      st.dirty.hasDirty = false;
      if (rw <= 0 || rh <= 0) return;

      const { doc, layer, targetCtx, isMaskMode, backupCanvas, strokeCanvas, opacity, blendMode, isEraser } = st;
      const wCtx = this._workCtx;

      wCtx.clearRect(rx, ry, rw, rh);
      wCtx.drawImage(strokeCanvas, rx, ry, rw, rh, rx, ry, rw, rh);

      if (doc.selection && doc.selection.active && doc.selection.maskCanvas) {
        wCtx.save();
        wCtx.beginPath();
        wCtx.rect(rx, ry, rw, rh);
        wCtx.clip();
        wCtx.globalCompositeOperation = 'destination-in';
        wCtx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y);
        wCtx.restore();
      }

      targetCtx.clearRect(rx, ry, rw, rh);
      targetCtx.drawImage(backupCanvas, rx, ry, rw, rh, rx, ry, rw, rh);

      targetCtx.save();
      targetCtx.globalAlpha = opacity;
      if (isEraser) {
        targetCtx.globalCompositeOperation = 'destination-out';
        targetCtx.drawImage(this._workCanvas, rx, ry, rw, rh, rx, ry, rw, rh);
      } else {
        if (!isMaskMode && layer.locked?.transparent) {
          targetCtx.globalCompositeOperation = 'source-atop';
        } else {
          const modeDef = Constants.BLEND_MODES.find((m) => m.id === blendMode);
          targetCtx.globalCompositeOperation = modeDef && modeDef.supported ? blendMode : 'source-over';
        }
        targetCtx.drawImage(this._workCanvas, rx, ry, rw, rh, rx, ry, rw, rh);
      }
      targetCtx.restore();
    }

    _buildBrushTip(size, hardness, color, shape, crisp) {
      const pxSize = Math.max(1, Math.ceil(size));
      const key = `${pxSize}_${hardness}_${color}_${shape}_${crisp}`;
      if (this._tipCacheKey === key) return this._tipCacheCanvas;

      const pad = crisp ? 0 : 2;
      const dim = pxSize + pad * 2;
      const c = this._tipCacheCanvas;
      c.width = dim;
      c.height = dim;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, dim, dim);

      const cx = dim / 2;
      const cy = dim / 2;
      const r = pxSize / 2;

      if (shape === 'square') {
        ctx.fillStyle = color;
        ctx.fillRect(pad, pad, pxSize, pxSize);
      } else if (crisp || hardness >= 98) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(0.5, r), 0, Math.PI * 2);
        ctx.fill();
      } else {
        const rgb = this._hexToRgb(color);
        const innerR = r * (hardness / 100);
        const grad = ctx.createRadialGradient(cx, cy, innerR * 0.85, cx, cy, Math.max(1, r));
        grad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 1)`);
        grad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1, r), 0, Math.PI * 2);
        ctx.fill();
      }

      this._tipCacheKey = key;
      return c;
    }

    pickColor(doc, docPt, setAsBg = false) {
      this.ensureDefaults();
      if (!doc) return null;

      const cfg = PE.State.toolOptions.eyedropper;
      const x = Utils.clamp(Math.floor(docPt.x), 0, doc.width - 1);
      const y = Utils.clamp(Math.floor(docPt.y), 0, doc.height - 1);

      let srcCanvas = null;
      if (cfg.sampleTarget === 'current') {
        const layer = PE.State.getActiveLayer(doc);
        if (!layer || layer.type === 'group') return null;
        const tmp = document.createElement('canvas');
        tmp.width = doc.width;
        tmp.height = doc.height;
        tmp.getContext('2d').drawImage(layer.canvas, layer.x, layer.y);
        srcCanvas = tmp;
      } else {
        srcCanvas = PE.Renderer.composeDocument(doc);
      }

      if (!srcCanvas) return null;
      const radius = cfg.sampleSize === 'point'
        ? 0
        : Math.floor((parseInt(cfg.sampleSize, 10) || 1) / 2);

      const x0 = Math.max(0, x - radius);
      const y0 = Math.max(0, y - radius);
      const sw = Math.min(doc.width - x0, radius * 2 + 1);
      const sh = Math.min(doc.height - y0, radius * 2 + 1);
      const data = srcCanvas.getContext('2d').getImageData(x0, y0, sw, sh).data;

      let r = 0, g = 0, b = 0, cnt = 0;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        cnt++;
      }
      if (cnt === 0) return null;

      const hex = this._rgbToHex(Math.round(r / cnt), Math.round(g / cnt), Math.round(b / cnt));
      if (setAsBg) PE.State.setBgColor(hex);
      else PE.State.setFgColor(hex);

      Events.emit('status:notice', { message: `カラーを取得しました: ${hex}` });
      return hex;
    }

    paintBucketFill(doc, docPt) {
      this.ensureDefaults();
      return this._floodAction(doc, docPt, { isErase: false, ...PE.State.toolOptions.paintBucket });
    }

    magicErase(doc, docPt) {
      this.ensureDefaults();
      return this._floodAction(doc, docPt, { isErase: true, ...PE.State.toolOptions.magicEraser });
    }

    _floodAction(doc, docPt, cfg) {
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group') return false;
      if (layer.locked?.all || layer.locked?.pixels) {
        Events.emit('status:notice', { message: 'レイヤーがロックされているため実行できません。' });
        return false;
      }

      const targetInfo = this._getTargetCanvas(doc, layer);
      const targetCanvas = targetInfo.canvas;
      const isMaskMode = targetInfo.isMask;

      const w = targetCanvas.width;
      const h = targetCanvas.height;
      const lx = Math.floor(docPt.x - layer.x);
      const ly = Math.floor(docPt.y - layer.y);
      if (lx < 0 || ly < 0 || lx >= w || ly >= h) return false;

      let sampleData;
      if (cfg.sampleAllLayers && !isMaskMode) {
        const composed = PE.Renderer.composeDocument(doc);
        const tmp = document.createElement('canvas');
        tmp.width = w;
        tmp.height = h;
        tmp.getContext('2d').drawImage(composed, -layer.x, -layer.y);
        sampleData = tmp.getContext('2d').getImageData(0, 0, w, h).data;
      } else {
        sampleData = targetCanvas.getContext('2d').getImageData(0, 0, w, h).data;
      }

      const sIdx = (ly * w + lx) * 4;
      const tr = sampleData[sIdx];
      const tg = sampleData[sIdx + 1];
      const tb = sampleData[sIdx + 2];
      const ta = sampleData[sIdx + 3];
      const tol = cfg.tolerance ?? 32;
      const tolSq = tol * tol * 3.2;

      const match = (i4) => {
        const dr = sampleData[i4] - tr;
        const dg = sampleData[i4 + 1] - tg;
        const db = sampleData[i4 + 2] - tb;
        const da = sampleData[i4 + 3] - ta;
        return (dr * dr + dg * dg + db * db + da * da) <= tolSq;
      };

      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = w;
      maskCanvas.height = h;
      const mCtx = maskCanvas.getContext('2d');
      const mImg = mCtx.createImageData(w, h);
      const mData = mImg.data;

      if (cfg.contiguous !== false) {
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0, tail = 0;
        const start = ly * w + lx;
        queue[tail++] = start;
        visited[start] = 1;

        while (head < tail) {
          const p = queue[head++];
          const px = p % w;
          const py = (p / w) | 0;
          const i4 = p * 4;
          if (!match(i4)) continue;

          mData[i4] = 255; mData[i4 + 1] = 255; mData[i4 + 2] = 255; mData[i4 + 3] = 255;

          if (px > 0 && !visited[p - 1]) { visited[p - 1] = 1; queue[tail++] = p - 1; }
          if (px < w - 1 && !visited[p + 1]) { visited[p + 1] = 1; queue[tail++] = p + 1; }
          if (py > 0 && !visited[p - w]) { visited[p - w] = 1; queue[tail++] = p - w; }
          if (py < h - 1 && !visited[p + w]) { visited[p + w] = 1; queue[tail++] = p + w; }
        }
      } else {
        for (let p = 0; p < w * h; p++) {
          const i4 = p * 4;
          if (match(i4)) {
            mData[i4] = 255; mData[i4 + 1] = 255; mData[i4 + 2] = 255; mData[i4 + 3] = 255;
          }
        }
      }

      mCtx.putImageData(mImg, 0, 0);

      if (doc.selection && doc.selection.active && doc.selection.maskCanvas) {
        mCtx.save();
        mCtx.globalCompositeOperation = 'destination-in';
        mCtx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y);
        mCtx.restore();
      }

      const lCtx = targetCanvas.getContext('2d');
      const alpha = Utils.clamp((cfg.opacity ?? 100) / 100, 0, 1);

      let isMaskBlackFill = false;
      if (isMaskMode && !cfg.isErase) {
        const fg = this._hexToRgb(PE.State.fgColor || '#000000');
        const lum = (0.299 * fg.r + 0.587 * fg.g + 0.114 * fg.b) / 255;
        if (lum < 0.5) isMaskBlackFill = true;
      }

      if (cfg.isErase || isMaskBlackFill) {
        lCtx.save();
        lCtx.globalAlpha = alpha;
        lCtx.globalCompositeOperation = 'destination-out';
        lCtx.drawImage(maskCanvas, 0, 0);
        lCtx.restore();
      } else {
        const fillCanvas = document.createElement('canvas');
        fillCanvas.width = w;
        fillCanvas.height = h;
        const fCtx = fillCanvas.getContext('2d');
        fCtx.drawImage(maskCanvas, 0, 0);
        fCtx.globalCompositeOperation = 'source-in';
        fCtx.fillStyle = isMaskMode ? '#ffffff' : (PE.State.fgColor || '#000000');
        fCtx.fillRect(0, 0, w, h);

        lCtx.save();
        lCtx.globalAlpha = alpha;
        if (!isMaskMode && layer.locked?.transparent) {
          lCtx.globalCompositeOperation = 'source-atop';
        } else {
          const modeDef = Constants.BLEND_MODES.find((m) => m.id === cfg.blendMode);
          lCtx.globalCompositeOperation = (!isMaskMode && modeDef && modeDef.supported) ? cfg.blendMode : 'source-over';
        }
        lCtx.drawImage(fillCanvas, 0, 0);
        lCtx.restore();
      }

      doc.dirty = true;
      if (PE.History) PE.History.push(doc, cfg.isErase ? 'マジック消しゴム' : '塗りつぶし');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    applyGradient(doc, startPt, endPt) {
      this.ensureDefaults();
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group') return false;
      if (layer.locked?.all || layer.locked?.pixels) {
        Events.emit('status:notice', { message: 'レイヤーがロックされているため描画できません。' });
        return false;
      }

      const dx = endPt.x - startPt.x;
      const dy = endPt.y - startPt.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2) return false;

      const targetInfo = this._getTargetCanvas(doc, layer);
      const targetCanvas = targetInfo.canvas;
      const isMaskMode = targetInfo.isMask;

      const cfg = PE.State.toolOptions.gradient;
      const w = targetCanvas.width;
      const h = targetCanvas.height;
      const sx = startPt.x - layer.x;
      const sy = startPt.y - layer.y;
      const ex = endPt.x - layer.x;
      const ey = endPt.y - layer.y;

      const fgRgb = this._hexToRgb(PE.State.fgColor || '#000000');
      const bgRgb = this._hexToRgb(PE.State.bgColor || '#ffffff');
      const isFgTrans = cfg.preset === 'fg-trans';

      let cStart, cEnd;
      if (isMaskMode) {
        const fgLum = Math.round(0.299 * fgRgb.r + 0.587 * fgRgb.g + 0.114 * fgRgb.b);
        const bgLum = Math.round(0.299 * bgRgb.r + 0.587 * bgRgb.g + 0.114 * bgRgb.b);
        cStart = { r: 255, g: 255, b: 255, a: fgLum };
        cEnd = isFgTrans ? { r: 255, g: 255, b: 255, a: 0 } : { r: 255, g: 255, b: 255, a: bgLum };
      } else {
        cStart = { r: fgRgb.r, g: fgRgb.g, b: fgRgb.b, a: 255 };
        cEnd = isFgTrans ? { r: fgRgb.r, g: fgRgb.g, b: fgRgb.b, a: 0 } : { r: bgRgb.r, g: bgRgb.g, b: bgRgb.b, a: 255 };
      }

      if (cfg.reverse) {
        const tmp = cStart;
        cStart = cEnd;
        cEnd = tmp;
      }

      const gradCanvas = document.createElement('canvas');
      gradCanvas.width = w;
      gradCanvas.height = h;
      const gCtx = gradCanvas.getContext('2d');

      const cssStart = `rgba(${cStart.r},${cStart.g},${cStart.b},${cStart.a / 255})`;
      const cssEnd = `rgba(${cEnd.r},${cEnd.g},${cEnd.b},${cEnd.a / 255})`;

      if (cfg.type === 'linear') {
        const g = gCtx.createLinearGradient(sx, sy, ex, ey);
        g.addColorStop(0, cssStart);
        g.addColorStop(1, cssEnd);
        gCtx.fillStyle = g;
        gCtx.fillRect(0, 0, w, h);
      } else if (cfg.type === 'radial') {
        const g = gCtx.createRadialGradient(sx, sy, 0, sx, sy, dist);
        g.addColorStop(0, cssStart);
        g.addColorStop(1, cssEnd);
        gCtx.fillStyle = g;
        gCtx.fillRect(0, 0, w, h);
      } else if (cfg.type === 'reflected') {
        const p0x = sx - dx;
        const p0y = sy - dy;
        const g = gCtx.createLinearGradient(p0x, p0y, ex, ey);
        g.addColorStop(0, cssEnd);
        g.addColorStop(0.5, cssStart);
        g.addColorStop(1, cssEnd);
        gCtx.fillStyle = g;
        gCtx.fillRect(0, 0, w, h);
      } else {
        const img = gCtx.createImageData(w, h);
        const data = img.data;
        const baseAng = Math.atan2(dy, dx);
        const cosA = Math.cos(-baseAng);
        const sinA = Math.sin(-baseAng);

        for (let py = 0; py < h; py++) {
          const vy = py - sy;
          for (let px = 0; px < w; px++) {
            const vx = px - sx;
            let t = 0;
            if (cfg.type === 'angle') {
              let a = Math.atan2(vy, vx) - baseAng;
              a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
              t = a / (Math.PI * 2);
            } else {
              const rx = Math.abs(vx * cosA - vy * sinA);
              const ry = Math.abs(vx * sinA + vy * cosA);
              t = Utils.clamp((rx + ry) / dist, 0, 1);
            }
            const off = (py * w + px) * 4;
            data[off] = Math.round(cStart.r + (cEnd.r - cStart.r) * t);
            data[off + 1] = Math.round(cStart.g + (cEnd.g - cStart.g) * t);
            data[off + 2] = Math.round(cStart.b + (cEnd.b - cStart.b) * t);
            data[off + 3] = Math.round(cStart.a + (cEnd.a - cStart.a) * t);
          }
        }
        gCtx.putImageData(img, 0, 0);
      }

      if (doc.selection && doc.selection.active && doc.selection.maskCanvas) {
        gCtx.save();
        gCtx.globalCompositeOperation = 'destination-in';
        gCtx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y);
        gCtx.restore();
      }

      const lCtx = targetCanvas.getContext('2d');
      lCtx.save();
      lCtx.globalAlpha = Utils.clamp((cfg.opacity ?? 100) / 100, 0, 1);
      if (isMaskMode) {
        if (!doc.selection?.active) lCtx.clearRect(0, 0, w, h);
        lCtx.globalCompositeOperation = 'source-over';
      } else if (layer.locked?.transparent) {
        lCtx.globalCompositeOperation = 'source-atop';
      } else {
        const modeDef = Constants.BLEND_MODES.find((m) => m.id === cfg.blendMode);
        lCtx.globalCompositeOperation = modeDef && modeDef.supported ? cfg.blendMode : 'source-over';
      }
      lCtx.drawImage(gradCanvas, 0, 0);
      lCtx.restore();

      doc.dirty = true;
      if (PE.History) PE.History.push(doc, isMaskMode ? 'マスクへグラデーション' : 'グラデーション');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    _hexToRgb(hex) {
      const clean = String(hex).replace('#', '');
      const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16) || 0;
      return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }

    _rgbToHex(r, g, b) {
      const h = (n) => Utils.clamp(n, 0, 255).toString(16).padStart(2, '0').toUpperCase();
      return `#${h(r)}${h(g)}${h(b)}`;
    }
  }

  PE.Paint = new PaintEngine();
})(window);
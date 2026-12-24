// image-editor/js/core/renderer.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils, Constants } = PE;

  class ViewportRenderer {
    constructor() {
      this.mainCanvas = null;
      this.ctx = null;
      this.stageEl = null;

      this.checkerPattern = null;
      this.compositeCanvas = document.createElement('canvas');

      this._maskTempCanvas = document.createElement('canvas');
      this._maskTempCtx = this._maskTempCanvas.getContext('2d');
      this._clipGroupCanvas = document.createElement('canvas');
      this._clipGroupCtx = this._clipGroupCanvas.getContext('2d');
      this._clipMaskCanvas = document.createElement('canvas');
      this._clipMaskCtx = this._clipMaskCanvas.getContext('2d');
      this._adjCanvas = document.createElement('canvas');
      this._adjCtx = this._adjCanvas.getContext('2d');
      this._customBlendCanvas = document.createElement('canvas');
      this._customBlendCtx = this._customBlendCanvas.getContext('2d');

      this._antsContourCanvas = document.createElement('canvas');
      this._antsContourCtx = this._antsContourCanvas.getContext('2d');
      this._antsMaskVersion = -1;
      this._antsMaskDocId = null;
      this._antsEdges = [];
      this._antsPhase = 0;
      this._antsTimer = null;

      this._quickMaskCanvas = document.createElement('canvas');
      this._quickMaskCtx = this._quickMaskCanvas.getContext('2d');

      this._rafId = null;
      this._resizeObserver = null;
      this._lastNavEmitTime = 0;
      this.viewWidth = 1;
      this.viewHeight = 1;
      this.dpr = 1;
    }

    init() {
      this.mainCanvas = document.getElementById('main-canvas');
      this.stageEl = document.getElementById('canvas-stage');
      if (!this.mainCanvas || !this.stageEl) return;

      this.ctx = this.mainCanvas.getContext('2d');
      this._buildCheckerPattern();

      this._resizeObserver = new ResizeObserver(() => {
        this._syncCanvasSize();
        this.requestRender();
      });
      this._resizeObserver.observe(this.stageEl);
      this._syncCanvasSize();

      Events.on('viewport:render-request', () => this.requestRender());
      Events.on('layers:changed', () => this.requestRender());
      Events.on('paths:changed', () => this.requestRender());
      Events.on('document:activated', ({ doc }) => {
        this._antsMaskVersion = -1;
        this._syncAntsAnimation();
        if (PE.Guides) PE.Guides.syncRulerVisibility(doc);
        this.requestRender();
      });
      Events.on('tool:changed', () => this.requestRender());
      Events.on('selection:changed', () => {
        this._antsMaskVersion = -1;
        this._syncAntsAnimation();
        this.requestRender();
      });
      Events.on('quickmask:changed', () => this.requestRender());
      Events.on('cursor:moved', () => {
        const doc = PE.State.getActiveDocument();
        if (doc && doc.showRulers && PE.Guides) {
          PE.Guides.renderRulers(doc);
        }
      });
    }

    _buildCheckerPattern() {
      const size = 16;
      const pCanvas = document.createElement('canvas');
      pCanvas.width = size;
      pCanvas.height = size;
      const pCtx = pCanvas.getContext('2d');
      pCtx.fillStyle = '#ffffff';
      pCtx.fillRect(0, 0, size, size);
      pCtx.fillStyle = '#cbcbcb';
      pCtx.fillRect(0, 0, size / 2, size / 2);
      pCtx.fillRect(size / 2, size / 2, size / 2, size / 2);
      this.checkerPattern = this.ctx.createPattern(pCanvas, 'repeat');
    }

    _syncCanvasSize() {
      if (!this.stageEl || !this.mainCanvas) return;
      const rect = this.stageEl.getBoundingClientRect();
      const dpr = global.devicePixelRatio || 1;
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));

      if (this.mainCanvas.width !== Math.floor(w * dpr) || this.mainCanvas.height !== Math.floor(h * dpr)) {
        this.mainCanvas.width = Math.floor(w * dpr);
        this.mainCanvas.height = Math.floor(h * dpr);
      }
      this.viewWidth = w;
      this.viewHeight = h;
      this.dpr = dpr;
    }

    requestRender() {
      if (this._rafId !== null) return;
      this._rafId = global.requestAnimationFrame(() => {
        this._rafId = null;
        this.render();
      });
    }

    isLayerVisible(doc, layer) {
      if (!layer || !layer.visible || layer.opacity <= 0) return false;
      let curParentId = layer.parentId;
      let guard = 0;
      while (curParentId && guard < 20) {
        const parent = doc.layers.find((l) => l.id === curParentId);
        if (!parent) break;
        if (!parent.visible || parent.opacity <= 0) return false;
        curParentId = parent.parentId;
        guard++;
      }
      return true;
    }

    getEffectiveOpacity(doc, layer) {
      let op = Utils.clamp(layer.opacity / 100, 0, 1);
      let curParentId = layer.parentId;
      let guard = 0;
      while (curParentId && guard < 20) {
        const parent = doc.layers.find((l) => l.id === curParentId);
        if (!parent) break;
        op *= Utils.clamp(parent.opacity / 100, 0, 1);
        curParentId = parent.parentId;
        guard++;
      }
      return op;
    }

    _drawSingleLayer(ctx, doc, layer, useInteractivePreview) {
      const hasMask = !!(layer.maskCanvas && layer.maskEnabled !== false);
      const isTransforming = !!(
        useInteractivePreview &&
        PE.Transform &&
        PE.Transform.isActive(doc) &&
        PE.Transform.session.layerId === layer.id
      );

      if (!hasMask && !isTransforming) {
        if (PE.Styles && PE.Styles.renderLayerWithStyles) {
          PE.Styles.renderLayerWithStyles(ctx, layer);
        } else {
          ctx.drawImage(layer.canvas, layer.x, layer.y);
        }
        return;
      }

      const w = doc.width;
      const h = doc.height;
      if (this._maskTempCanvas.width !== w || this._maskTempCanvas.height !== h) {
        this._maskTempCanvas.width = w;
        this._maskTempCanvas.height = h;
      }
      const mCtx = this._maskTempCtx;
      mCtx.clearRect(0, 0, w, h);

      if (isTransforming) {
        PE.Transform.renderPreviewLayer(mCtx, layer);
      } else if (PE.Styles && PE.Styles.renderLayerWithStyles) {
        PE.Styles.renderLayerWithStyles(mCtx, layer);
      } else {
        mCtx.drawImage(layer.canvas, layer.x, layer.y);
      }

      if (hasMask) {
        mCtx.save();
        mCtx.globalCompositeOperation = 'destination-in';
        if (isTransforming && layer.maskLinked !== false) {
          const s = PE.Transform.session;
          if (s.origMask) {
            mCtx.translate(s.cx, s.cy);
            mCtx.rotate(Utils.degToRad(s.rotation));
            mCtx.scale(s.flipH ? -1 : 1, s.flipV ? -1 : 1);
            mCtx.drawImage(s.origMask, -s.w / 2, -s.h / 2, s.w, s.h);
          }
        } else {
          mCtx.drawImage(layer.maskCanvas, layer.x, layer.y);
        }
        mCtx.restore();
      }

      ctx.drawImage(this._maskTempCanvas, 0, 0);
    }

    /**
     * 全27種の描画モード合成（ネイティブCanvas2D + ピクセル演算モード）
     */
    _compositeWithBlendMode(dstCtx, dstCanvas, blendModeId, opacity, drawSrcFn) {
      const modeDef = Constants.BLEND_MODES.find((m) => m.id === blendModeId);
      if (!modeDef || !modeDef.custom) {
        const nativeOp = modeDef?.nativeOp || (modeDef?.supported ? blendModeId : 'source-over');
        dstCtx.save();
        dstCtx.globalAlpha = opacity;
        dstCtx.globalCompositeOperation = nativeOp;
        drawSrcFn(dstCtx);
        dstCtx.restore();
        return;
      }

      const w = dstCanvas.width, h = dstCanvas.height;
      if (this._customBlendCanvas.width !== w || this._customBlendCanvas.height !== h) {
        this._customBlendCanvas.width = w;
        this._customBlendCanvas.height = h;
      }
      const sCtx = this._customBlendCtx;
      sCtx.clearRect(0, 0, w, h);
      drawSrcFn(sCtx);

      const dstImg = dstCtx.getImageData(0, 0, w, h);
      const srcImg = sCtx.getImageData(0, 0, w, h);
      const bd = dstImg.data, sd = srcImg.data;
      const mode = blendModeId;

      for (let i = 0; i < bd.length; i += 4) {
        const as = (sd[i + 3] / 255) * opacity;
        if (as <= 0) continue;

        const rs = sd[i], gs = sd[i + 1], bs = sd[i + 2];
        if (mode === 'dissolve') {
          const p = i >> 2;
          const x = p % w, y = (p / w) | 0;
          const hash = ((Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0) / 4294967296);
          if (hash < as) {
            bd[i] = rs; bd[i + 1] = gs; bd[i + 2] = bs; bd[i + 3] = 255;
          }
          continue;
        }

        const ab = bd[i + 3] / 255;
        if (ab <= 0) {
          bd[i] = rs; bd[i + 1] = gs; bd[i + 2] = bs; bd[i + 3] = Math.round(as * 255);
          continue;
        }

        const rb = bd[i], gb = bd[i + 1], bb = bd[i + 2];
        let br = rs, bg = gs, bl = bs;

        if (mode === 'linear-burn') {
          br = Math.max(0, rb + rs - 255);
          bg = Math.max(0, gb + gs - 255);
          bl = Math.max(0, bb + bs - 255);
        } else if (mode === 'darker-color') {
          const lb = 0.299 * rb + 0.587 * gb + 0.114 * bb;
          const ls = 0.299 * rs + 0.587 * gs + 0.114 * bs;
          if (lb <= ls) { br = rb; bg = gb; bl = bb; }
        } else if (mode === 'lighter-color') {
          const lb = 0.299 * rb + 0.587 * gb + 0.114 * bb;
          const ls = 0.299 * rs + 0.587 * gs + 0.114 * bs;
          if (lb >= ls) { br = rb; bg = gb; bl = bb; }
        } else if (mode === 'vivid-light') {
          const vl = (cb, cs) => cs <= 128
            ? (cs === 0 ? 0 : Math.max(0, 255 - ((255 - cb) * 255) / (2 * cs)))
            : (cs === 255 ? 255 : Math.min(255, (cb * 255) / (2 * (255 - cs))));
          br = vl(rb, rs); bg = vl(gb, gs); bl = vl(bb, bs);
        } else if (mode === 'linear-light') {
          br = Utils.clamp(rb + 2 * rs - 255, 0, 255);
          bg = Utils.clamp(gb + 2 * gs - 255, 0, 255);
          bl = Utils.clamp(bb + 2 * bs - 255, 0, 255);
        } else if (mode === 'pin-light') {
          const pl = (cb, cs) => (cs <= 128 ? Math.min(cb, 2 * cs) : Math.max(cb, 2 * cs - 255));
          br = pl(rb, rs); bg = pl(gb, gs); bl = pl(bb, bs);
        } else if (mode === 'hard-mix') {
          br = (rb + rs) >= 255 ? 255 : 0;
          bg = (gb + gs) >= 255 ? 255 : 0;
          bl = (bb + bs) >= 255 ? 255 : 0;
        } else if (mode === 'subtract') {
          br = Math.max(0, rb - rs);
          bg = Math.max(0, gb - gs);
          bl = Math.max(0, bb - bs);
        } else if (mode === 'divide') {
          br = rs === 0 ? 255 : Math.min(255, (rb * 255) / rs);
          bg = gs === 0 ? 255 : Math.min(255, (gb * 255) / gs);
          bl = bs === 0 ? 255 : Math.min(255, (bb * 255) / bs);
        }

        const ao = as + ab * (1 - as);
        const wB = (1 - as) * ab, wS = (1 - ab) * as, wM = as * ab;
        bd[i] = Utils.clamp(Math.round((wB * rb + wS * rs + wM * br) / ao), 0, 255);
        bd[i + 1] = Utils.clamp(Math.round((wB * gb + wS * gs + wM * bg) / ao), 0, 255);
        bd[i + 2] = Utils.clamp(Math.round((wB * bb + wS * bs + wM * bl) / ao), 0, 255);
        bd[i + 3] = Utils.clamp(Math.round(ao * 255), 0, 255);
      }
      dstCtx.putImageData(dstImg, 0, 0);
    }

    _applyAdjustmentLayer(outCtx, outCanvas, doc, layer) {
      if (!PE.Adjustments || !layer.adjustment) return;
      const w = doc.width;
      const h = doc.height;
      const imgData = outCtx.getImageData(0, 0, w, h);
      PE.Adjustments.applyToImageData(layer.adjustment.id, layer.adjustment.params, imgData);

      const effOpacity = this.getEffectiveOpacity(doc, layer);
      const hasMask = !!(layer.maskCanvas && layer.maskEnabled !== false);

      if (!hasMask && effOpacity >= 0.999) {
        outCtx.putImageData(imgData, 0, 0);
        return;
      }

      if (this._adjCanvas.width !== w || this._adjCanvas.height !== h) {
        this._adjCanvas.width = w;
        this._adjCanvas.height = h;
      }
      this._adjCtx.putImageData(imgData, 0, 0);

      if (hasMask) {
        this._adjCtx.save();
        this._adjCtx.globalCompositeOperation = 'destination-in';
        this._adjCtx.drawImage(layer.maskCanvas, layer.x, layer.y);
        this._adjCtx.restore();
      }

      outCtx.save();
      outCtx.globalAlpha = effOpacity;
      outCtx.globalCompositeOperation = 'source-over';
      outCtx.drawImage(this._adjCanvas, 0, 0);
      outCtx.restore();
    }

    renderDocumentToCanvas(doc, outCanvas, options = {}) {
      if (!doc || !outCanvas) return null;
      const w = doc.width;
      const h = doc.height;
      if (outCanvas.width !== w || outCanvas.height !== h) {
        outCanvas.width = w;
        outCanvas.height = h;
      }
      const outCtx = outCanvas.getContext('2d');
      outCtx.clearRect(0, 0, w, h);

      const useInteractive = options.includeInteractivePreviews !== false;
      const layers = doc.layers;
      let i = 0;

      while (i < layers.length) {
        const base = layers[i];
        if (base.type === 'group') {
          i++;
          continue;
        }

        if (base.type === 'adjustment') {
          if (this.isLayerVisible(doc, base)) {
            this._applyAdjustmentLayer(outCtx, outCanvas, doc, base);
          }
          i++;
          continue;
        }

        const clippedChildren = [];
        let j = i + 1;
        while (j < layers.length) {
          const next = layers[j];
          if (next.type === 'group') {
            j++;
            continue;
          }
          if (!next.clipped) break;
          clippedChildren.push(next);
          j++;
        }

        if (!this.isLayerVisible(doc, base)) {
          i = j;
          continue;
        }

        if (clippedChildren.length === 0) {
          this._compositeWithBlendMode(
            outCtx, outCanvas, base.blendMode, this.getEffectiveOpacity(doc, base),
            (ctx) => this._drawSingleLayer(ctx, doc, base, useInteractive)
          );
        } else {
          if (this._clipGroupCanvas.width !== w || this._clipGroupCanvas.height !== h) {
            this._clipGroupCanvas.width = w;
            this._clipGroupCanvas.height = h;
            this._clipMaskCanvas.width = w;
            this._clipMaskCanvas.height = h;
          }
          const gCtx = this._clipGroupCtx;
          const bMaskCtx = this._clipMaskCtx;
          gCtx.clearRect(0, 0, w, h);
          bMaskCtx.clearRect(0, 0, w, h);

          this._drawSingleLayer(bMaskCtx, doc, base, useInteractive);
          gCtx.drawImage(this._clipMaskCanvas, 0, 0);

          for (const child of clippedChildren) {
            if (!this.isLayerVisible(doc, child)) continue;
            this._compositeWithBlendMode(
              gCtx, this._clipGroupCanvas, child.blendMode, this.getEffectiveOpacity(doc, child),
              (ctx) => this._drawSingleLayer(ctx, doc, child, useInteractive)
            );
          }

          gCtx.save();
          gCtx.globalCompositeOperation = 'destination-in';
          gCtx.drawImage(this._clipMaskCanvas, 0, 0);
          gCtx.restore();

          this._compositeWithBlendMode(
            outCtx, outCanvas, base.blendMode, this.getEffectiveOpacity(doc, base),
            (ctx) => ctx.drawImage(this._clipGroupCanvas, 0, 0)
          );
        }

        i = j;
      }

      return outCanvas;
    }

    composeDocument(doc) {
      return this.renderDocumentToCanvas(doc, this.compositeCanvas, {
        includeInteractivePreviews: true
      });
    }

    render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const dpr = this.dpr || 1;
      const vw = this.viewWidth || 1;
      const vh = this.viewHeight || 1;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#1e1e1e';
      ctx.fillRect(0, 0, vw, vh);

      const doc = PE.State.getActiveDocument();
      if (!doc) {
        ctx.restore();
        return;
      }

      const composed = this.composeDocument(doc);
      const { zoom, panX, panY, rotation, mirrorX } = doc.viewport;

      ctx.save();
      ctx.translate(vw / 2 + panX, vh / 2 + panY);
      ctx.rotate(Utils.degToRad(rotation));
      ctx.scale(zoom * (mirrorX ? -1 : 1), zoom);
      ctx.translate(-doc.width / 2, -doc.height / 2);

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 14 / zoom;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, doc.width, doc.height);
      ctx.restore();

      if (this.checkerPattern) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, doc.width, doc.height);
        ctx.clip();
        const invScale = 1 / Math.max(0.25, zoom);
        ctx.scale(invScale, invScale);
        ctx.fillStyle = this.checkerPattern;
        ctx.fillRect(0, 0, doc.width / invScale, doc.height / invScale);
        ctx.restore();
      }

      ctx.imageSmoothingEnabled = zoom < 0.99;
      ctx.drawImage(composed, 0, 0);

      if (PE.State.quickMaskMode && doc.selection && doc.selection.active && doc.selection.maskCanvas) {
        this._drawQuickMaskOverlay(ctx, doc);
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1 / zoom;
      ctx.strokeRect(0, 0, doc.width, doc.height);

      if (doc.showExtras) {
        if (doc.showGrid) this._drawGrid(ctx, doc, zoom);
        if (PE.Guides) PE.Guides.renderGuidesAndSnaps(ctx, doc, zoom);
        this._drawSymmetryGuides(ctx, doc, zoom);
        this._drawMoveBoundingBox(ctx, doc, zoom);
        this._drawSelectionAnts(ctx, doc);
        if (PE.Vector && PE.Vector.renderActivePathOverlay) PE.Vector.renderActivePathOverlay(ctx, doc, zoom);
        if (PE.Measure) PE.Measure.renderOverlays(ctx, doc, zoom);
        this._drawCloneSourceMarker(ctx, doc, zoom);
        this._drawDragPreview(ctx, doc, zoom);
      }

      if (PE.Transform && PE.Transform.isActive(doc)) PE.Transform.renderOverlay(ctx, doc, zoom);
      if (PE.Crop && PE.Crop.session && PE.Crop.session.docId === doc.id) PE.Crop.renderOverlay(ctx, doc, zoom);

      this._drawBrushCursor(ctx, doc, zoom);

      ctx.restore();
      ctx.restore();

      if (doc.showRulers && PE.Guides) {
        PE.Guides.renderRulers(doc);
      }

      const now = Date.now();
      const isBusy = !!((PE.Paint && PE.Paint.activeStroke) || (PE.Retouch && PE.Retouch.activeSession));
      if (!isBusy || now - this._lastNavEmitTime > 180) {
        this._lastNavEmitTime = now;
        if (!isBusy && PE.Measure) PE.Measure.refreshSamplers(doc);
        Events.emit('viewport:rendered', { doc });
      }
    }

    _drawCloneSourceMarker(ctx, doc, zoom) {
      if (PE.State.activeTool !== 'clone-stamp' || !PE.Retouch) return;
      const cs = PE.Retouch.cloneSource;
      if (!cs || !cs.valid || cs.docId !== doc.id) return;

      const r = 7 / zoom;
      ctx.save();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.2 / zoom;
      ctx.beginPath();
      ctx.moveTo(cs.x - r, cs.y); ctx.lineTo(cs.x + r, cs.y);
      ctx.moveTo(cs.x, cs.y - r); ctx.lineTo(cs.x, cs.y + r);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.0 / zoom;
      ctx.stroke();
      ctx.restore();
    }

    _drawSymmetryGuides(ctx, doc, zoom) {
      const sym = PE.State.toolOptions?.symmetry;
      if (!sym || !sym.mode || sym.mode === 'none') return;
      const tool = PE.State.activeTool;
      if (tool !== 'brush' && tool !== 'pencil' && tool !== 'eraser') return;

      const cx = doc.width / 2;
      const cy = doc.height / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 154, 240, 0.78)';
      ctx.lineWidth = 1.2 / zoom;
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.beginPath();

      if (sym.mode === 'vertical' || sym.mode === 'dual') {
        ctx.moveTo(cx, 0); ctx.lineTo(cx, doc.height);
      }
      if (sym.mode === 'horizontal' || sym.mode === 'dual') {
        ctx.moveTo(0, cy); ctx.lineTo(doc.width, cy);
      }
      if (sym.mode === 'mandala') {
        const segs = Math.max(3, Math.min(16, sym.segments || 6));
        const r = Math.hypot(doc.width, doc.height);
        for (let i = 0; i < segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawQuickMaskOverlay(ctx, doc) {
      if (this._quickMaskCanvas.width !== doc.width || this._quickMaskCanvas.height !== doc.height) {
        this._quickMaskCanvas.width = doc.width;
        this._quickMaskCanvas.height = doc.height;
      }
      const qCtx = this._quickMaskCtx;
      qCtx.clearRect(0, 0, doc.width, doc.height);
      qCtx.fillStyle = 'rgba(210, 35, 35, 0.45)';
      qCtx.fillRect(0, 0, doc.width, doc.height);
      qCtx.globalCompositeOperation = 'destination-out';
      qCtx.drawImage(doc.selection.maskCanvas, 0, 0);
      qCtx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this._quickMaskCanvas, 0, 0);
    }

    _drawGrid(ctx, doc, zoom) {
      const step = doc.gridSize || 32;
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 180, 255, 0.22)';
      ctx.lineWidth = 1 / zoom;
      ctx.beginPath();
      for (let x = step; x < doc.width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, doc.height); }
      for (let y = step; y < doc.height; y += step) { ctx.moveTo(0, y); ctx.lineTo(doc.width, y); }
      ctx.stroke();
      ctx.restore();
    }

    _drawMoveBoundingBox(ctx, doc, zoom) {
      if (PE.Transform && PE.Transform.isActive(doc)) return;
      if (PE.State.activeTool !== 'move') return;
      if (!PE.State.toolOptions.move?.showTransformControls) return;

      const layer = PE.State.getActiveLayer(doc);
      if (!layer || !this.isLayerVisible(doc, layer)) return;

      let x = layer.x, y = layer.y, w = layer.width, h = layer.height;
      if (layer.type === 'group') {
        const bounds = this._getGroupBounds(doc, layer.id);
        if (!bounds) return;
        x = bounds.x; y = bounds.y; w = bounds.w; h = bounds.h;
      }

      const lw = 1.2 / zoom;
      const hs = 6 / zoom;

      ctx.save();
      ctx.strokeStyle = '#3b78bd';
      ctx.lineWidth = lw;
      ctx.strokeRect(x, y, w, h);

      const handles = [
        [x, y], [x + w / 2, y], [x + w, y],
        [x + w, y + h / 2], [x + w, y + h],
        [x + w / 2, y + h], [x, y + h], [x, y + h / 2]
      ];
      ctx.fillStyle = '#ffffff';
      for (const [hx, hy] of handles) {
        ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
        ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
      }
      ctx.restore();
    }

    _getGroupBounds(doc, groupId) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, count = 0;
      for (const l of doc.layers) {
        if (l.parentId === groupId && l.type !== 'group') {
          minX = Math.min(minX, l.x); minY = Math.min(minY, l.y);
          maxX = Math.max(maxX, l.x + l.width); maxY = Math.max(maxY, l.y + l.height);
          count++;
        }
      }
      return count === 0 ? null : { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    }

    _drawSelectionAnts(ctx, doc) {
      const sel = doc.selection;
      if (!sel || !sel.active || !sel.maskCanvas) return;
      const version = sel.version || 1;
      if (this._antsMaskVersion !== version || this._antsMaskDocId !== doc.id) {
        this._rebuildAntsEdges(doc, sel.maskCanvas);
        this._antsMaskVersion = version;
        this._antsMaskDocId = doc.id;
      }
      if (this._antsEdges.length === 0) return;

      const w = doc.width, h = doc.height;
      if (this._antsContourCanvas.width !== w || this._antsContourCanvas.height !== h) {
        this._antsContourCanvas.width = w; this._antsContourCanvas.height = h;
      }

      const img = this._antsContourCtx.createImageData(w, h);
      const data = img.data;
      const phase = this._antsPhase;
      const edges = this._antsEdges;
      for (let i = 0; i < edges.length; i++) {
        const pIdx = edges[i];
        const y = (pIdx / w) | 0;
        const x = pIdx - y * w;
        const c = ((x + y + phase) & 7) < 4 ? 255 : 0;
        const off = pIdx * 4;
        data[off] = c; data[off + 1] = c; data[off + 2] = c; data[off + 3] = 255;
      }
      this._antsContourCtx.putImageData(img, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this._antsContourCanvas, 0, 0);
      ctx.restore();
    }

    _rebuildAntsEdges(doc, maskCanvas) {
      const w = doc.width, h = doc.height;
      const mData = maskCanvas.getContext('2d').getImageData(0, 0, w, h).data;
      const edges = [];
      for (let y = 0; y < h; y++) {
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          const pIdx = rowOff + x;
          if (mData[pIdx * 4 + 3] < 128) continue;
          if (x === 0 || x === w - 1 || y === 0 || y === h - 1 ||
            mData[(pIdx - 1) * 4 + 3] < 128 || mData[(pIdx + 1) * 4 + 3] < 128 ||
            mData[(pIdx - w) * 4 + 3] < 128 || mData[(pIdx + w) * 4 + 3] < 128) {
            edges.push(pIdx);
          }
        }
      }
      this._antsEdges = edges;
    }

    _syncAntsAnimation() {
      const doc = PE.State.getActiveDocument();
      const needsAnim = !!(doc && doc.selection && doc.selection.active);
      if (needsAnim && !this._antsTimer) {
        this._antsTimer = global.setInterval(() => {
          this._antsPhase = (this._antsPhase + 1) & 7;
          this.requestRender();
        }, 110);
      } else if (!needsAnim && this._antsTimer) {
        global.clearInterval(this._antsTimer);
        this._antsTimer = null;
      }
    }

    _drawDragPreview(ctx, doc, zoom) {
      const prev = doc._dragPreview;
      if (!prev) return;
      ctx.save();
      ctx.lineWidth = 1.2 / zoom;
      if (prev.type === 'line') {
        ctx.beginPath();
        ctx.moveTo(prev.x1, prev.y1); ctx.lineTo(prev.x2, prev.y2);
        ctx.strokeStyle = '#000000'; ctx.lineWidth = 2.2 / zoom; ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.0 / zoom; ctx.stroke();
        const r = 4 / zoom;
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000000'; ctx.lineWidth = 1 / zoom;
        ctx.beginPath(); ctx.arc(prev.x1, prev.y1, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(prev.x2, prev.y2, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
        return;
      }
      ctx.setLineDash([4 / zoom, 4 / zoom]);
      const drawShape = () => {
        ctx.beginPath();
        if (prev.type === 'rect') ctx.rect(prev.x, prev.y, prev.w, prev.h);
        else if (prev.type === 'ellipse') ctx.ellipse(prev.x + prev.w / 2, prev.y + prev.h / 2, Math.abs(prev.w / 2), Math.abs(prev.h / 2), 0, 0, Math.PI * 2);
        else if (prev.type === 'polyline' && prev.points && prev.points.length > 0) {
          ctx.moveTo(prev.points[0].x, prev.points[0].y);
          for (let i = 1; i < prev.points.length; i++) ctx.lineTo(prev.points[i].x, prev.points[i].y);
          if (prev.cursorPt) ctx.lineTo(prev.cursorPt.x, prev.cursorPt.y);
        } else if (prev.type === 'brush-stroke' && prev.points && prev.points.length > 0) {
          const r = prev.radius || 10;
          for (const pt of prev.points) { ctx.moveTo(pt.x + r, pt.y); ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2); }
        }
      };
      drawShape(); ctx.strokeStyle = '#000000'; ctx.stroke();
      ctx.lineDashOffset = 4 / zoom; drawShape(); ctx.strokeStyle = '#ffffff'; ctx.stroke();
      if (prev.type === 'polyline' && prev.nodes && prev.nodes.length > 0) {
        const s = 4 / zoom;
        ctx.setLineDash([]); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#111111';
        for (const n of prev.nodes) { ctx.fillRect(n.x - s / 2, n.y - s / 2, s, s); ctx.strokeRect(n.x - s / 2, n.y - s / 2, s, s); }
      }
      ctx.restore();
    }

    _drawBrushCursor(ctx, doc, zoom) {
      const pt = doc._brushCursorPt;
      if (!pt) return;
      if (PE.Tools && PE.Tools.isSpacePanning) return;

      const tool = PE.State.activeTool;
      const o = PE.State.toolOptions;
      let size = 0;
      let isSquare = false;

      if (tool === 'brush') size = o.brush?.size || 20;
      else if (tool === 'pencil') size = o.pencil?.size || 4;
      else if (tool === 'eraser') { size = o.eraser?.size || 24; isSquare = o.eraser?.mode === 'block'; }
      else if (tool === 'select-quick') size = o.selection?.quickBrushSize || 20;
      else if (tool === 'clone-stamp') size = o.cloneStamp?.size || 28;
      else if (tool === 'spot-healing') size = o.spotHealing?.size || 24;
      else if (tool === 'blur-tool') size = o.blurTool?.size || 26;
      else if (tool === 'sharpen-tool') size = o.sharpenTool?.size || 26;
      else if (tool === 'smudge-tool') size = o.smudgeTool?.size || 26;
      else if (tool === 'dodge' || tool === 'burn') size = o.dodgeBurn?.size || 30;
      else if (tool === 'sponge') size = o.sponge?.size || 30;
      else return;

      const r = Math.max(1, size / 2);
      ctx.save();
      ctx.beginPath();
      if (isSquare) ctx.rect(pt.x - r, pt.y - r, size, size);
      else ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.lineWidth = 2.0 / zoom;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.0 / zoom;
      ctx.stroke();
      ctx.restore();
    }

    screenToDoc(doc, sx, sy) {
      if (!doc) return { x: 0, y: 0 };
      const vw = this.viewWidth || 1, vh = this.viewHeight || 1;
      const { zoom, panX, panY, rotation, mirrorX } = doc.viewport;
      const dx = sx - (vw / 2 + panX), dy = sy - (vh / 2 + panY);
      const rad = -Utils.degToRad(rotation);
      const cos = Math.cos(rad), sin = Math.sin(rad);
      const mx = mirrorX ? -1 : 1;
      return { x: ((dx * cos - dy * sin) / (zoom * mx)) + doc.width / 2, y: ((dx * sin + dy * cos) / zoom) + doc.height / 2 };
    }

    docToScreen(doc, dx, dy) {
      if (!doc) return { x: 0, y: 0 };
      const vw = this.viewWidth || 1, vh = this.viewHeight || 1;
      const { zoom, panX, panY, rotation, mirrorX } = doc.viewport;
      const mx = mirrorX ? -1 : 1;
      const cx = (dx - doc.width / 2) * zoom * mx, cy = (dy - doc.height / 2) * zoom;
      const rad = Utils.degToRad(rotation);
      const cos = Math.cos(rad), sin = Math.sin(rad);
      return { x: cx * cos - cy * sin + vw / 2 + panX, y: cx * sin + cy * cos + vh / 2 + panY };
    }

    zoomAt(doc, targetZoom, screenX = null, screenY = null) {
      if (!doc) return;
      const newZoom = Utils.clamp(targetZoom, Constants.MIN_ZOOM, Constants.MAX_ZOOM);
      const sx = screenX !== null ? screenX : (this.viewWidth || 1) / 2;
      const sy = screenY !== null ? screenY : (this.viewHeight || 1) / 2;
      const docPt = this.screenToDoc(doc, sx, sy);
      doc.viewport.zoom = newZoom;
      const afterScreen = this.docToScreen(doc, docPt.x, docPt.y);
      doc.viewport.panX += sx - afterScreen.x;
      doc.viewport.panY += sy - afterScreen.y;
      Events.emit('viewport:changed', { doc });
      this.requestRender();
    }

    toggleMirrorView(doc = PE.State.getActiveDocument()) {
      if (!doc) return;
      doc.viewport.mirrorX = !doc.viewport.mirrorX;
      Events.emit('viewport:changed', { doc });
      Events.emit('status:notice', { message: doc.viewport.mirrorX ? '表示左右反転: ON (実データは非破壊)' : '表示左右反転: OFF' });
      this.requestRender();
    }

    fitToScreen(doc = PE.State.getActiveDocument()) {
      if (!doc || !this.viewWidth || !this.viewHeight) return;
      const scale = Math.min(Math.max(40, this.viewWidth - 44) / doc.width, Math.max(40, this.viewHeight - 44) / doc.height);
      doc.viewport.zoom = Utils.clamp(scale, Constants.MIN_ZOOM, Constants.MAX_ZOOM);
      doc.viewport.panX = 0; doc.viewport.panY = 0;
      Events.emit('viewport:changed', { doc });
      this.requestRender();
    }

    fillScreen(doc = PE.State.getActiveDocument()) {
      if (!doc || !this.viewWidth || !this.viewHeight) return;
      doc.viewport.zoom = Utils.clamp(Math.max(this.viewWidth / doc.width, this.viewHeight / doc.height), Constants.MIN_ZOOM, Constants.MAX_ZOOM);
      doc.viewport.panX = 0; doc.viewport.panY = 0;
      Events.emit('viewport:changed', { doc });
      this.requestRender();
    }

    actualSize(doc = PE.State.getActiveDocument()) {
      if (!doc) return;
      doc.viewport.zoom = 1; doc.viewport.panX = 0; doc.viewport.panY = 0;
      Events.emit('viewport:changed', { doc });
      this.requestRender();
    }

    resetRotation(doc = PE.State.getActiveDocument()) {
      if (!doc) return;
      doc.viewport.rotation = 0;
      Events.emit('viewport:changed', { doc });
      this.requestRender();
    }
  }

  PE.Renderer = new ViewportRenderer();
})(window);
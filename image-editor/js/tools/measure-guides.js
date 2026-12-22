// js/tools/measure-guides.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  /**
   * 定規（4K HiDPI対応）・ガイド・スナップ管理エンジン
   */
  class GuideAndRulerManager {
    constructor() {
      this.activeSnapLines = [];
    }

    ensureDoc(doc) {
      if (!doc) return;
      if (!doc.guides) doc.guides = [];
      if (doc.showGuides === undefined) doc.showGuides = true;
      if (doc.lockGuides === undefined) doc.lockGuides = false;
      if (doc.snap === undefined) doc.snap = true;
      if (doc.showRulers === undefined) doc.showRulers = false;
    }

    toggleRulers(doc = PE.State.getActiveDocument()) {
      if (!doc) return;
      this.ensureDoc(doc);
      doc.showRulers = !doc.showRulers;
      this.syncRulerVisibility(doc);
      PE.Renderer.requestRender();
    }

    syncRulerVisibility(doc = PE.State.getActiveDocument()) {
      const show = !!(doc && doc.showRulers);
      const corner = document.getElementById('ruler-corner');
      const top = document.getElementById('ruler-top');
      const left = document.getElementById('ruler-left');
      if (corner) corner.classList.toggle('hidden', !show);
      if (top) top.classList.toggle('hidden', !show);
      if (left) left.classList.toggle('hidden', !show);
      if (show && doc) setTimeout(() => this.renderRulers(doc), 0);
    }

    addGuide(doc, orientation, pos) {
      if (!doc) return null;
      this.ensureDoc(doc);
      const g = { id: Utils.uid('guide'), orientation, pos: Math.round(pos) };
      doc.guides.push(g);
      doc.showGuides = true;
      PE.Renderer.requestRender();
      return g;
    }

    clearGuides(doc = PE.State.getActiveDocument()) {
      if (!doc) return;
      doc.guides = [];
      PE.Renderer.requestRender();
    }

    hitTestGuide(doc, docPt, zoom) {
      if (!doc || !doc.guides || !doc.showGuides || doc.lockGuides) return null;
      const th = 7 / zoom;
      for (const g of doc.guides) {
        if (g.orientation === 'v' && Math.abs(docPt.x - g.pos) <= th) return g;
        if (g.orientation === 'h' && Math.abs(docPt.y - g.pos) <= th) return g;
      }
      return null;
    }

    snapRect(doc, x, y, w, h) {
      this.activeSnapLines = [];
      if (!doc || !doc.snap) return { x, y };
      this.ensureDoc(doc);

      const zoom = doc.viewport.zoom || 1;
      const th = 8 / zoom;
      const xTargets = [0, doc.width / 2, doc.width];
      const yTargets = [0, doc.height / 2, doc.height];

      if (doc.showGuides && doc.guides) {
        for (const g of doc.guides) {
          if (g.orientation === 'v') xTargets.push(g.pos);
          else yTargets.push(g.pos);
        }
      }
      if (doc.showGrid && doc.gridSize > 0) {
        const step = doc.gridSize;
        for (let gx = step; gx < doc.width; gx += step) xTargets.push(gx);
        for (let gy = step; gy < doc.height; gy += step) yTargets.push(gy);
      }

      const xEdges = [x, x + w / 2, x + w];
      let bestDx = 0, minDistX = th, snappedXPos = null;
      for (const edge of xEdges) {
        for (const t of xTargets) {
          const d = Math.abs(t - edge);
          if (d < minDistX) { minDistX = d; bestDx = t - edge; snappedXPos = t; }
        }
      }

      const yEdges = [y, y + h / 2, y + h];
      let bestDy = 0, minDistY = th, snappedYPos = null;
      for (const edge of yEdges) {
        for (const t of yTargets) {
          const d = Math.abs(t - edge);
          if (d < minDistY) { minDistY = d; bestDy = t - edge; snappedYPos = t; }
        }
      }

      if (snappedXPos !== null) this.activeSnapLines.push({ orientation: 'v', pos: snappedXPos });
      if (snappedYPos !== null) this.activeSnapLines.push({ orientation: 'h', pos: snappedYPos });
      return { x: Math.round(x + bestDx), y: Math.round(y + bestDy) };
    }

    clearSnapLines() { this.activeSnapLines = []; }

    renderRulers(doc) {
      if (!doc || !doc.showRulers) return;
      const topEl = document.getElementById('ruler-top');
      const leftEl = document.getElementById('ruler-left');
      const stage = document.getElementById('canvas-stage');
      if (!topEl || !leftEl || !stage) return;

      const rect = stage.getBoundingClientRect();
      const dpr = global.devicePixelRatio || 1;
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));

      const topW = Math.floor(w * dpr), topH = Math.floor(20 * dpr);
      const leftW = Math.floor(20 * dpr), leftH = Math.floor(h * dpr);
      if (topEl.width !== topW || topEl.height !== topH) { topEl.width = topW; topEl.height = topH; }
      if (leftEl.width !== leftW || leftEl.height !== leftH) { leftEl.width = leftW; leftEl.height = leftH; }

      const zoom = doc.viewport.zoom || 1;
      const rawStep = 65 / zoom;
      const steps = [5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000];
      const majorStep = steps.find((s) => s >= rawStep) || 2000;
      const minorStep = majorStep / 5;

      const p0 = PE.Renderer.screenToDoc(doc, 0, 0);
      const p1 = PE.Renderer.screenToDoc(doc, w, h);
      const cursor = PE.State.cursorDocPos;

      // 上部水平ルーラー（4K HiDPIシャープ描画）
      const tCtx = topEl.getContext('2d');
      tCtx.save();
      tCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tCtx.fillStyle = '#2b2b2b';
      tCtx.fillRect(0, 0, w, 20);
      tCtx.strokeStyle = '#787878';
      tCtx.fillStyle = '#e0e0e0';
      tCtx.font = '600 10px "Inter", "Segoe UI", Consolas, sans-serif';
      tCtx.lineWidth = 1;

      const minX = Math.floor(Math.min(p0.x, p1.x) / minorStep) * minorStep;
      const maxX = Math.ceil(Math.max(p0.x, p1.x) / minorStep) * minorStep;
      for (let dx = minX; dx <= maxX; dx += minorStep) {
        const sx = Math.round(PE.Renderer.docToScreen(doc, dx, 0).x) + 0.5;
        if (sx < 0 || sx > w) continue;
        const isMajor = Math.abs(Math.round(dx) % majorStep) < 0.01;
        tCtx.beginPath();
        tCtx.moveTo(sx, isMajor ? 2 : 14);
        tCtx.lineTo(sx, 20);
        tCtx.stroke();
        if (isMajor) tCtx.fillText(String(Math.round(dx)), sx + 3, 10);
      }
      if (cursor) {
        const csx = Math.round(PE.Renderer.docToScreen(doc, cursor.x, 0).x) + 0.5;
        tCtx.strokeStyle = '#5ea8f0';
        tCtx.beginPath(); tCtx.moveTo(csx, 0); tCtx.lineTo(csx, 20); tCtx.stroke();
      }
      tCtx.restore();

      // 左側垂直ルーラー（4K HiDPIシャープ描画）
      const lCtx = leftEl.getContext('2d');
      lCtx.save();
      lCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lCtx.fillStyle = '#2b2b2b';
      lCtx.fillRect(0, 0, 20, h);
      lCtx.strokeStyle = '#787878';
      lCtx.fillStyle = '#e0e0e0';
      lCtx.font = '600 10px "Inter", "Segoe UI", Consolas, sans-serif';
      lCtx.lineWidth = 1;

      const minY = Math.floor(Math.min(p0.y, p1.y) / minorStep) * minorStep;
      const maxY = Math.ceil(Math.max(p0.y, p1.y) / minorStep) * minorStep;
      for (let dy = minY; dy <= maxY; dy += minorStep) {
        const sy = Math.round(PE.Renderer.docToScreen(doc, 0, dy).y) + 0.5;
        if (sy < 0 || sy > h) continue;
        const isMajor = Math.abs(Math.round(dy) % majorStep) < 0.01;
        lCtx.beginPath();
        lCtx.moveTo(isMajor ? 2 : 14, sy);
        lCtx.lineTo(20, sy);
        lCtx.stroke();
        if (isMajor) {
          lCtx.save();
          lCtx.translate(10, sy + 3);
          lCtx.rotate(-Math.PI / 2);
          lCtx.textAlign = 'right';
          lCtx.fillText(String(Math.round(dy)), 0, 0);
          lCtx.restore();
        }
      }
      if (cursor) {
        const csy = Math.round(PE.Renderer.docToScreen(doc, 0, cursor.y).y) + 0.5;
        lCtx.strokeStyle = '#5ea8f0';
        lCtx.beginPath(); lCtx.moveTo(0, csy); lCtx.lineTo(20, csy); lCtx.stroke();
      }
      lCtx.restore();
    }

    renderGuidesAndSnaps(ctx, doc, zoom) {
      this.ensureDoc(doc);
      if (doc.showGuides && doc.guides.length > 0) {
        ctx.save();
        ctx.strokeStyle = '#29b6f6';
        ctx.lineWidth = 1 / zoom;
        ctx.beginPath();
        for (const g of doc.guides) {
          if (g.orientation === 'v') { ctx.moveTo(g.pos, -20000); ctx.lineTo(g.pos, 20000); }
          else { ctx.moveTo(-20000, g.pos); ctx.lineTo(20000, g.pos); }
        }
        ctx.stroke();
        ctx.restore();
      }
      if (this.activeSnapLines.length > 0) {
        ctx.save();
        ctx.strokeStyle = '#ff4fa3';
        ctx.lineWidth = 1.2 / zoom;
        ctx.beginPath();
        for (const s of this.activeSnapLines) {
          if (s.orientation === 'v') { ctx.moveTo(s.pos, -20000); ctx.lineTo(s.pos, 20000); }
          else { ctx.moveTo(-20000, s.pos); ctx.lineTo(20000, s.pos); }
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  class MeasureManager {
    constructor() {
      this.ruler = { active: false, docId: null, x1: 0, y1: 0, x2: 0, y2: 0 };
      this.samplers = [];
    }

    setRuler(doc, x1, y1, x2, y2) {
      if (!doc) return;
      this.ruler = { active: true, docId: doc.id, x1, y1, x2, y2 };
      Events.emit('measure:updated', this.getRulerMetrics());
      PE.Renderer.requestRender();
    }

    clearRuler() {
      this.ruler.active = false;
      Events.emit('measure:updated', null);
      PE.Renderer.requestRender();
    }

    getRulerMetrics() {
      if (!this.ruler.active) return null;
      const w = this.ruler.x2 - this.ruler.x1, h = this.ruler.y2 - this.ruler.y1;
      return {
        x: Math.round(this.ruler.x1), y: Math.round(this.ruler.y1),
        w: Math.round(w), h: Math.round(h),
        angle: Number(Utils.radToDeg(Math.atan2(h, w)).toFixed(1)),
        length: Number(Math.hypot(w, h).toFixed(1))
      };
    }

    straightenActiveLayer(doc = PE.State.getActiveDocument()) {
      const m = this.getRulerMetrics(), layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || !m || m.length < 2 || layer.type === 'group') return false;

      let delta = -m.angle;
      if (Math.abs(delta) > 45) {
        delta = delta > 0 ? (90 - m.angle) : (-90 - m.angle);
        if (Math.abs(delta) > 45) delta = 180 - m.angle;
      }
      delta = Utils.normalizeAngle(delta);

      const rad = Utils.degToRad(delta), oldW = layer.canvas.width, oldH = layer.canvas.height;
      const cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
      const newW = Math.max(1, Math.ceil(oldW * cos + oldH * sin));
      const newH = Math.max(1, Math.ceil(oldW * sin + oldH * cos));

      const tmp = document.createElement('canvas'); tmp.width = newW; tmp.height = newH;
      const ctx = tmp.getContext('2d');
      ctx.translate(newW / 2, newH / 2); ctx.rotate(rad); ctx.drawImage(layer.canvas, -oldW / 2, -oldH / 2);

      layer.canvas = tmp;
      layer.x -= Math.round((newW - oldW) / 2); layer.y -= Math.round((newH - oldH) / 2);
      layer.width = newW; layer.height = newH;

      this.clearRuler();
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, `角度補正 (${delta.toFixed(1)}°)`);
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    addSampler(doc, docPt) {
      if (!doc) return null;
      const docSamplers = this.samplers.filter((s) => s.docId === doc.id);
      if (docSamplers.length >= 10) {
        Events.emit('status:notice', { message: 'カラーサンプラーは最大10箇所まで登録できます。' });
        return null;
      }
      const sampler = {
        id: docSamplers.length + 1, docId: doc.id,
        x: Utils.clamp(Math.floor(docPt.x), 0, doc.width - 1),
        y: Utils.clamp(Math.floor(docPt.y), 0, doc.height - 1),
        r: 0, g: 0, b: 0, a: 0
      };
      this.samplers.push(sampler);
      this.refreshSamplers(doc);
      PE.Renderer.requestRender();
      return sampler;
    }

    clearSamplers(doc = PE.State.getActiveDocument()) {
      if (!doc) return;
      this.samplers = this.samplers.filter((s) => s.docId !== doc.id);
      Events.emit('samplers:updated', { samplers: [] });
      PE.Renderer.requestRender();
    }

    refreshSamplers(doc = PE.State.getActiveDocument()) {
      if (!doc || !PE.Renderer.compositeCanvas) return;
      const docSamplers = this.samplers.filter((s) => s.docId === doc.id);
      if (docSamplers.length === 0) return;
      const ctx = PE.Renderer.compositeCanvas.getContext('2d');
      for (const s of docSamplers) {
        if (s.x >= 0 && s.y >= 0 && s.x < doc.width && s.y < doc.height) {
          const d = ctx.getImageData(s.x, s.y, 1, 1).data;
          s.r = d[0]; s.g = d[1]; s.b = d[2]; s.a = d[3];
        }
      }
      Events.emit('samplers:updated', { samplers: docSamplers });
    }

    renderOverlays(ctx, doc, zoom) {
      if (this.ruler.active && this.ruler.docId === doc.id) {
        ctx.save();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5 / zoom;
        ctx.beginPath(); ctx.moveTo(this.ruler.x1, this.ruler.y1); ctx.lineTo(this.ruler.x2, this.ruler.y2); ctx.stroke();
        ctx.strokeStyle = '#000000'; ctx.lineWidth = 1 / zoom; ctx.setLineDash([4 / zoom, 4 / zoom]); ctx.stroke();
        const cs = 5 / zoom; ctx.setLineDash([]); ctx.strokeStyle = '#4a9af0'; ctx.lineWidth = 1.4 / zoom;
        for (const [px, py] of [[this.ruler.x1, this.ruler.y1], [this.ruler.x2, this.ruler.y2]]) {
          ctx.beginPath(); ctx.moveTo(px - cs, py); ctx.lineTo(px + cs, py); ctx.moveTo(px, py - cs); ctx.lineTo(px, py + cs); ctx.stroke();
        }
        ctx.restore();
      }
      const docSamplers = this.samplers.filter((s) => s.docId === doc.id);
      if (docSamplers.length > 0) {
        ctx.save();
        const r = 5 / zoom;
        ctx.font = `700 ${Math.max(9, Math.round(10 / zoom))}px sans-serif`;
        for (const s of docSamplers) {
          ctx.strokeStyle = '#000000'; ctx.lineWidth = 2 / zoom; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1 / zoom; ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000000'; ctx.lineWidth = 2.5 / zoom;
          ctx.strokeText(`#${s.id}`, s.x + r + 2 / zoom, s.y - r);
          ctx.fillText(`#${s.id}`, s.x + r + 2 / zoom, s.y - r);
        }
        ctx.restore();
      }
    }
  }

  PE.Guides = new GuideAndRulerManager();
  PE.Measure = new MeasureManager();
})(window);
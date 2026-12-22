// js/styles/registry.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  const STYLE_DEFS = [
    { id: 'bevelEmboss', label: 'ベベルとエンボス', defaults: { enabled: false, style: 'inner', depth: 100, direction: 'up', size: 6, angle: 120, highlightOpacity: 75, shadowOpacity: 75 } },
    { id: 'stroke', label: '境界線', defaults: { enabled: false, size: 4, position: 'outside', opacity: 100, color: '#ffffff' } },
    { id: 'innerShadow', label: 'シャドウ (内側)', defaults: { enabled: false, color: '#000000', opacity: 60, angle: 120, distance: 6, size: 8 } },
    { id: 'innerGlow', label: '光彩 (内側)', defaults: { enabled: false, color: '#fff3a8', opacity: 70, size: 10 } },
    { id: 'satin', label: 'サテン', defaults: { enabled: false, color: '#000000', opacity: 45, angle: 19, distance: 8, size: 10 } },
    { id: 'colorOverlay', label: 'カラーオーバーレイ', defaults: { enabled: false, blendMode: 'source-over', color: '#e65540', opacity: 100 } },
    { id: 'gradientOverlay', label: 'グラデーションオーバーレイ', defaults: { enabled: false, blendMode: 'source-over', opacity: 100, startColor: '#1f4e78', endColor: '#f0b44c', angle: 90, reverse: false } },
    { id: 'outerGlow', label: '光彩 (外側)', defaults: { enabled: false, color: '#ffe57f', opacity: 85, size: 18 } },
    { id: 'dropShadow', label: 'ドロップシャドウ', defaults: { enabled: false, color: '#000000', opacity: 75, angle: 120, distance: 10, size: 14 } }
  ];

  class LayerStyleRegistry {
    constructor() {
      this._clipboardStyles = null;
      this._workCanvas = document.createElement('canvas');
      this._workCtx = this._workCanvas.getContext('2d');
      this._tintCanvas = document.createElement('canvas');
      this._tintCtx = this._tintCanvas.getContext('2d');
    }

    list() { return STYLE_DEFS.map((s) => ({ ...s, defaults: { ...s.defaults } })); }
    get(styleId) { return STYLE_DEFS.find((s) => s.id === styleId) || null; }

    createDefaultStyles() {
      const obj = {};
      for (const def of STYLE_DEFS) obj[def.id] = { ...def.defaults };
      return obj;
    }

    getLayerStyles(layer) {
      if (!layer) return this.createDefaultStyles();
      if (!layer.styles) layer.styles = this.createDefaultStyles();
      return layer.styles;
    }

    hasActiveStyles(layer) {
      if (!layer || !layer.styles) return false;
      return STYLE_DEFS.some((def) => layer.styles[def.id]?.enabled);
    }

    updateStyle(doc, layerId, styleId, patch, pushHistory = true) {
      if (!doc) return false;
      const layer = doc.layers.find((l) => l.id === layerId);
      if (!layer) return false;
      const styles = this.getLayerStyles(layer);
      if (!styles[styleId]) return false;
      Object.assign(styles[styleId], patch);
      doc.dirty = true;
      if (pushHistory && PE.History) {
        const def = this.get(styleId);
        PE.History.push(doc, `レイヤースタイル: ${def ? def.label : styleId}`);
      }
      Events.emit('layers:changed', { doc });
      Events.emit('viewport:render-request', { doc });
      return true;
    }

    copyStyles(layer) {
      if (!layer) return false;
      this._clipboardStyles = JSON.parse(JSON.stringify(this.getLayerStyles(layer)));
      Events.emit('status:notice', { message: `レイヤースタイルをコピーしました (${layer.name})` });
      return true;
    }

    hasClipboardStyles() { return this._clipboardStyles !== null; }

    pasteStyles(doc, layerId) {
      if (!doc || !this._clipboardStyles) return false;
      const layer = doc.layers.find((l) => l.id === layerId);
      if (!layer) return false;
      layer.styles = JSON.parse(JSON.stringify(this._clipboardStyles));
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, `レイヤースタイルをペースト (${layer.name})`);
      Events.emit('layers:changed', { doc });
      Events.emit('viewport:render-request', { doc });
      return true;
    }

    clearStyles(doc, layerId) {
      if (!doc) return false;
      const layer = doc.layers.find((l) => l.id === layerId);
      if (!layer) return false;
      layer.styles = this.createDefaultStyles();
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, `レイヤースタイルをクリア (${layer.name})`);
      Events.emit('layers:changed', { doc });
      Events.emit('viewport:render-request', { doc });
      return true;
    }

    renderLayerWithStyles(targetCtx, layer) {
      if (!this.hasActiveStyles(layer)) {
        targetCtx.drawImage(layer.canvas, layer.x, layer.y);
        return;
      }

      const styles = layer.styles;
      const w = layer.canvas.width, h = layer.canvas.height, lx = layer.x, ly = layer.y;

      if (styles.dropShadow?.enabled) {
        const ds = styles.dropShadow;
        const rad = Utils.degToRad(ds.angle ?? 120);
        const ox = Math.cos(rad) * (ds.distance ?? 10);
        const oy = Math.sin(rad) * (ds.distance ?? 10);
        const sil = this._makeTintedSilhouette(layer.canvas, ds.color || '#000000');
        targetCtx.save();
        targetCtx.globalAlpha *= Utils.clamp((ds.opacity ?? 75) / 100, 0, 1);
        targetCtx.shadowColor = ds.color || '#000000';
        targetCtx.shadowBlur = ds.size ?? 14;
        targetCtx.shadowOffsetX = 25000 + ox;
        targetCtx.shadowOffsetY = 25000 + oy;
        targetCtx.drawImage(sil, lx - 25000, ly - 25000);
        targetCtx.restore();
      }

      if (styles.outerGlow?.enabled) {
        const og = styles.outerGlow;
        const sil = this._makeTintedSilhouette(layer.canvas, og.color || '#ffe57f');
        targetCtx.save();
        targetCtx.globalAlpha *= Utils.clamp((og.opacity ?? 85) / 100, 0, 1);
        targetCtx.shadowColor = og.color || '#ffe57f';
        targetCtx.shadowBlur = og.size ?? 18;
        targetCtx.shadowOffsetX = 25000;
        targetCtx.shadowOffsetY = 25000;
        targetCtx.drawImage(sil, lx - 25000, ly - 25000);
        targetCtx.restore();
      }

      if (styles.stroke?.enabled && styles.stroke.position === 'outside') {
        this._drawStroke(targetCtx, layer.canvas, lx, ly, styles.stroke);
      }

      if (this._workCanvas.width !== w || this._workCanvas.height !== h) {
        this._workCanvas.width = w; this._workCanvas.height = h;
      }
      const wCtx = this._workCtx;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(layer.canvas, 0, 0);

      if (styles.colorOverlay?.enabled) {
        const co = styles.colorOverlay;
        wCtx.save();
        wCtx.globalCompositeOperation = 'source-atop';
        wCtx.globalAlpha = Utils.clamp((co.opacity ?? 100) / 100, 0, 1);
        wCtx.fillStyle = co.color || '#e65540';
        wCtx.fillRect(0, 0, w, h);
        wCtx.restore();
      }

      if (styles.gradientOverlay?.enabled) {
        const go = styles.gradientOverlay;
        wCtx.save();
        wCtx.globalCompositeOperation = 'source-atop';
        wCtx.globalAlpha = Utils.clamp((go.opacity ?? 100) / 100, 0, 1);
        const rad = Utils.degToRad(go.angle ?? 90), cx = w / 2, cy = h / 2, len = Math.max(w, h) * 0.5;
        const grad = wCtx.createLinearGradient(cx - Math.cos(rad) * len, cy - Math.sin(rad) * len, cx + Math.cos(rad) * len, cy + Math.sin(rad) * len);
        grad.addColorStop(0, go.reverse ? (go.endColor || '#f0b44c') : (go.startColor || '#1f4e78'));
        grad.addColorStop(1, go.reverse ? (go.startColor || '#1f4e78') : (go.endColor || '#f0b44c'));
        wCtx.fillStyle = grad;
        wCtx.fillRect(0, 0, w, h);
        wCtx.restore();
      }

      if (styles.innerShadow?.enabled) {
        const is = styles.innerShadow;
        const rad = Utils.degToRad(is.angle ?? 120);
        wCtx.save();
        wCtx.globalCompositeOperation = 'source-atop';
        wCtx.globalAlpha = Utils.clamp((is.opacity ?? 60) / 100, 0, 1);
        wCtx.shadowColor = is.color || '#000000';
        wCtx.shadowBlur = is.size ?? 8;
        wCtx.shadowOffsetX = Math.cos(rad) * (is.distance ?? 6);
        wCtx.shadowOffsetY = Math.sin(rad) * (is.distance ?? 6);
        wCtx.strokeStyle = is.color || '#000000';
        wCtx.lineWidth = Math.max(3, is.size || 6);
        wCtx.strokeRect(-2, -2, w + 4, h + 4);
        wCtx.restore();
      }

      if (styles.innerGlow?.enabled) {
        const ig = styles.innerGlow;
        wCtx.save();
        wCtx.globalCompositeOperation = 'source-atop';
        wCtx.globalAlpha = Utils.clamp((ig.opacity ?? 70) / 100, 0, 1);
        wCtx.shadowColor = ig.color || '#fff3a8';
        wCtx.shadowBlur = ig.size ?? 10;
        wCtx.strokeStyle = ig.color || '#fff3a8';
        wCtx.lineWidth = 3;
        wCtx.strokeRect(0, 0, w, h);
        wCtx.restore();
      }

      if (styles.bevelEmboss?.enabled) {
        const bv = styles.bevelEmboss;
        const rad = Utils.degToRad(bv.angle ?? 120);
        const sz = Math.max(1, Math.min(12, Math.round(bv.size ?? 6)));
        const dx = Math.cos(rad) * sz * 0.5, dy = Math.sin(rad) * sz * 0.5;
        wCtx.save();
        wCtx.globalCompositeOperation = 'source-atop';
        wCtx.globalAlpha = Utils.clamp((bv.highlightOpacity ?? 75) / 100, 0, 1) * 0.5;
        wCtx.drawImage(this._makeTintedSilhouette(layer.canvas, '#ffffff'), dx, dy);
        wCtx.globalAlpha = Utils.clamp((bv.shadowOpacity ?? 75) / 100, 0, 1) * 0.5;
        wCtx.drawImage(this._makeTintedSilhouette(layer.canvas, '#000000'), -dx, -dy);
        wCtx.restore();
      }

      targetCtx.drawImage(this._workCanvas, lx, ly);

      if (styles.stroke?.enabled && styles.stroke.position !== 'outside') {
        this._drawStroke(targetCtx, layer.canvas, lx, ly, styles.stroke);
      }
    }

    _makeTintedSilhouette(srcCanvas, color) {
      const w = srcCanvas.width, h = srcCanvas.height;
      if (this._tintCanvas.width !== w || this._tintCanvas.height !== h) {
        this._tintCanvas.width = w; this._tintCanvas.height = h;
      }
      const tCtx = this._tintCtx;
      tCtx.clearRect(0, 0, w, h);
      tCtx.drawImage(srcCanvas, 0, 0);
      tCtx.save();
      tCtx.globalCompositeOperation = 'source-in';
      tCtx.fillStyle = color;
      tCtx.fillRect(0, 0, w, h);
      tCtx.restore();
      return this._tintCanvas;
    }

    _drawStroke(targetCtx, srcCanvas, lx, ly, stroke) {
      const sz = Math.max(1, Math.round(stroke.size || 4));
      const silhouette = this._makeTintedSilhouette(srcCanvas, stroke.color || '#ffffff');
      const steps = 16;
      targetCtx.save();
      targetCtx.globalAlpha *= Utils.clamp((stroke.opacity ?? 100) / 100, 0, 1);
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        targetCtx.drawImage(silhouette, lx + Math.cos(ang) * sz, ly + Math.sin(ang) * sz);
      }
      targetCtx.restore();
    }
  }

  PE.Styles = new LayerStyleRegistry();
})(window);
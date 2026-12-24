// image-editor/js/core/state.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils, Constants } = PE;

  /**
   * アプリ全体のドキュメント・ツール・UI状態管理
   */
  class AppState {
    constructor() {
      this.documents = [];
      this.activeDocId = null;

      this.activeTool = 'move';
      this.fgColor = '#000000';
      this.bgColor = '#ffffff';

      this.toolOptions = {
        move: {
          autoSelect: true,
          autoSelectMode: 'layer',
          showTransformControls: true,
          alignTarget: 'canvas'
        },
        hand: {
          scrollAllWindows: false
        },
        zoom: {
          mode: 'in',
          scrubZoom: true
        },
        rotate: {
          angle: 0
        }
      };

      this.statusInfoMode = 'dimensions';
      this.cursorDocPos = { x: 0, y: 0, inside: false };
      this.cursorRgba = null;
    }

    getActiveDocument() {
      if (!this.activeDocId) return null;
      return this.documents.find((d) => d.id === this.activeDocId) || null;
    }

    getActiveLayer(doc = this.getActiveDocument()) {
      if (!doc || !doc.activeLayerId) return null;
      return doc.layers.find((l) => l.id === doc.activeLayerId) || null;
    }

    createDocument(options = {}) {
      const width = Utils.clamp(parseInt(options.width || 1280, 10), 1, 16384);
      const height = Utils.clamp(parseInt(options.height || 720, 10), 1, 16384);
      const resolution = parseInt(options.resolution || 72, 10);
      const name = options.name || `名称未設定-${this.documents.length + 1}`;
      const backgroundType = options.backgroundType || 'white';
      const customBgColor = options.customBgColor || '#ffffff';

      const doc = {
        id: Utils.uid('doc'),
        name,
        width,
        height,
        resolution,
        colorMode: options.colorMode || 'RGB',
        bitDepth: options.bitDepth || 8,
        layers: [],
        activeLayerId: null,
        selectedLayerIds: [],
        viewport: {
          zoom: 1,
          panX: 0,
          panY: 0,
          rotation: 0,
          mirrorX: false
        },
        showGrid: false,
        gridSize: 32,
        showGuides: true,
        lockGuides: false,
        snap: true,
        guides: [],
        paths: [],
        showRulers: false,
        showExtras: true,
        dirty: false,
        history: {
          entries: [],
          index: -1
        }
      };

      if (options.initialImage) {
        const img = options.initialImage;
        const layer = this._createRasterLayer({
          name: '背景',
          width,
          height,
          isBackground: true
        });
        layer.canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        doc.layers.push(layer);
        doc.activeLayerId = layer.id;
        doc.selectedLayerIds = [layer.id];
      } else {
        const isTransparent = backgroundType === 'transparent';
        const layer = this._createRasterLayer({
          name: isTransparent ? 'レイヤー 1' : '背景',
          width,
          height,
          isBackground: !isTransparent
        });
        if (!isTransparent) {
          const ctx = layer.canvas.getContext('2d');
          ctx.fillStyle =
            backgroundType === 'black'
              ? '#000000'
              : backgroundType === 'custom'
              ? customBgColor
              : '#ffffff';
          ctx.fillRect(0, 0, width, height);
        }
        doc.layers.push(layer);
        doc.activeLayerId = layer.id;
        doc.selectedLayerIds = [layer.id];
      }

      this.documents.push(doc);
      this.activeDocId = doc.id;

      if (PE.History) {
        PE.History.initDocument(doc, '開く / 新規作成');
      }

      Events.emit('document:created', { doc });
      Events.emit('document:activated', { doc });
      return doc;
    }

    _createRasterLayer({ name, width, height, isBackground = false, x = 0, y = 0 }) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      return {
        id: Utils.uid('layer'),
        name: name || '新規レイヤー',
        type: 'raster',
        parentId: null,
        expanded: true,
        visible: true,
        opacity: 100,
        blendMode: 'source-over',
        x,
        y,
        width,
        height,
        isBackground,
        clipped: false,
        maskEnabled: true,
        maskLinked: true,
        locked: {
          transparent: false,
          pixels: false,
          position: isBackground,
          all: false
        },
        colorLabel: 'none',
        styles: null,
        maskCanvas: null,
        canvas
      };
    }

    setActiveDocument(docId) {
      const doc = this.documents.find((d) => d.id === docId);
      if (!doc) return;
      this.activeDocId = doc.id;
      Events.emit('document:activated', { doc });
    }

    closeDocument(docId) {
      const idx = this.documents.findIndex((d) => d.id === docId);
      if (idx === -1) return;

      const [removed] = this.documents.splice(idx, 1);
      if (this.activeDocId === removed.id) {
        const nextDoc = this.documents[idx] || this.documents[idx - 1] || null;
        this.activeDocId = nextDoc ? nextDoc.id : null;
      }

      Events.emit('document:closed', { doc: removed });
      Events.emit('document:activated', { doc: this.getActiveDocument() });
    }

    addLayer(doc = this.getActiveDocument(), opts = {}) {
      if (!doc) return null;

      const layer = this._createRasterLayer({
        name: opts.name || `レイヤー ${doc.layers.length + 1}`,
        width: opts.width || doc.width,
        height: opts.height || doc.height,
        x: opts.x || 0,
        y: opts.y || 0,
        isBackground: false
      });

      if (opts.drawCallback) {
        opts.drawCallback(layer.canvas.getContext('2d'), layer);
      }

      const activeIdx = doc.layers.findIndex((l) => l.id === doc.activeLayerId);
      const insertIdx = activeIdx === -1 ? doc.layers.length : activeIdx + 1;
      doc.layers.splice(insertIdx, 0, layer);
      doc.activeLayerId = layer.id;
      doc.selectedLayerIds = [layer.id];
      doc.dirty = true;

      if (!opts.skipHistory && PE.History) {
        PE.History.push(doc, `新規レイヤー (${layer.name})`);
      }

      Events.emit('layers:changed', { doc });
      return layer;
    }

    duplicateLayer(doc = this.getActiveDocument(), layerId = doc?.activeLayerId) {
      if (!doc || !layerId) return null;
      const src = doc.layers.find((l) => l.id === layerId);
      if (!src) return null;

      const copy = this._createRasterLayer({
        name: `${src.name} のコピー`,
        width: src.width,
        height: src.height,
        x: src.x,
        y: src.y,
        isBackground: false
      });
      copy.type = src.type;
      copy.parentId = src.parentId || null;
      copy.expanded = src.expanded !== false;
      copy.opacity = src.opacity;
      copy.blendMode = src.blendMode;
      copy.visible = src.visible;
      copy.clipped = !!src.clipped;
      copy.maskEnabled = src.maskEnabled !== false;
      copy.maskLinked = src.maskLinked !== false;
      copy.colorLabel = src.colorLabel || 'none';
      copy.styles = src.styles ? JSON.parse(JSON.stringify(src.styles)) : null;
      copy.textData = src.textData ? JSON.parse(JSON.stringify(src.textData)) : null;
      copy.adjustment = src.adjustment ? JSON.parse(JSON.stringify(src.adjustment)) : null;
      copy.canvas.getContext('2d').drawImage(src.canvas, 0, 0);

      if (src.maskCanvas) {
        const mc = document.createElement('canvas');
        mc.width = src.maskCanvas.width; mc.height = src.maskCanvas.height;
        mc.getContext('2d').drawImage(src.maskCanvas, 0, 0);
        copy.maskCanvas = mc;
      }

      const idx = doc.layers.indexOf(src);
      doc.layers.splice(idx + 1, 0, copy);
      doc.activeLayerId = copy.id;
      doc.selectedLayerIds = [copy.id];
      doc.dirty = true;

      if (PE.History) {
        PE.History.push(doc, `レイヤーを複製 (${src.name})`);
      }
      Events.emit('layers:changed', { doc });
      return copy;
    }

    duplicateSelectionOrLayer(doc = this.getActiveDocument()) {
      if (!doc) return null;
      const layer = this.getActiveLayer(doc);
      if (!layer) return null;
      if (!doc.selection?.active || !doc.selection.maskCanvas || layer.type === 'group' || layer.type === 'adjustment') {
        return this.duplicateLayer(doc, layer.id);
      }

      const copy = this.addLayer(doc, {
        name: `選択範囲コピー (${layer.name})`,
        width: layer.width,
        height: layer.height,
        x: layer.x,
        y: layer.y,
        skipHistory: true,
        drawCallback: (ctx) => {
          ctx.drawImage(layer.canvas, 0, 0);
          ctx.globalCompositeOperation = 'destination-in';
          ctx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y);
        }
      });
      if (PE.History) PE.History.push(doc, `選択範囲をコピーしたレイヤー (${layer.name})`);
      Events.emit('layers:changed', { doc });
      return copy;
    }

    cutSelectionToLayer(doc = this.getActiveDocument()) {
      if (!doc) return null;
      const layer = this.getActiveLayer(doc);
      if (!layer || !doc.selection?.active || !doc.selection.maskCanvas || layer.type === 'group' || layer.type === 'adjustment') {
        return null;
      }
      if (layer.locked?.all || layer.locked?.pixels) {
        Events.emit('status:notice', { message: 'レイヤーがロックされているためカットできません。' });
        return null;
      }

      const copy = this.addLayer(doc, {
        name: `選択範囲カット (${layer.name})`,
        width: layer.width,
        height: layer.height,
        x: layer.x,
        y: layer.y,
        skipHistory: true,
        drawCallback: (ctx) => {
          ctx.drawImage(layer.canvas, 0, 0);
          ctx.globalCompositeOperation = 'destination-in';
          ctx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y);
        }
      });

      const lCtx = layer.canvas.getContext('2d');
      lCtx.save();
      lCtx.globalCompositeOperation = 'destination-out';
      lCtx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y);
      lCtx.restore();

      if (PE.History) PE.History.push(doc, `選択範囲をカットしたレイヤー (${layer.name})`);
      Events.emit('layers:changed', { doc });
      return copy;
    }

    mergeDown(doc = this.getActiveDocument()) {
      if (!doc) return false;
      const layer = this.getActiveLayer(doc);
      const idx = layer ? doc.layers.indexOf(layer) : -1;
      if (idx <= 0) return false;
      const below = doc.layers[idx - 1];
      if (!below || below.type === 'group' || layer.type === 'group') return false;

      const tmp = document.createElement('canvas');
      tmp.width = doc.width; tmp.height = doc.height;
      const tCtx = tmp.getContext('2d');

      if (below.type !== 'adjustment') {
        tCtx.save();
        tCtx.globalAlpha = Utils.clamp(below.opacity / 100, 0, 1);
        tCtx.drawImage(below.canvas, below.x, below.y);
        tCtx.restore();
      }
      if (layer.type === 'adjustment' && PE.Adjustments) {
        const img = tCtx.getImageData(0, 0, doc.width, doc.height);
        PE.Adjustments.applyToImageData(layer.adjustment.id, layer.adjustment.params, img);
        tCtx.putImageData(img, 0, 0);
      } else if (PE.Renderer?._compositeWithBlendMode) {
        PE.Renderer._compositeWithBlendMode(
          tCtx, tmp, layer.blendMode, Utils.clamp(layer.opacity / 100, 0, 1),
          (ctx) => PE.Renderer._drawSingleLayer(ctx, doc, layer, false)
        );
      } else {
        tCtx.drawImage(layer.canvas, layer.x, layer.y);
      }

      below.canvas = tmp;
      below.width = doc.width; below.height = doc.height;
      below.x = 0; below.y = 0;
      below.opacity = 100;
      below.blendMode = 'source-over';
      doc.layers.splice(idx, 1);
      doc.activeLayerId = below.id;
      doc.selectedLayerIds = [below.id];
      doc.dirty = true;

      if (PE.History) PE.History.push(doc, `下のレイヤーと結合 (${below.name})`);
      Events.emit('layers:changed', { doc });
      return true;
    }

    deleteHiddenLayers(doc = this.getActiveDocument()) {
      if (!doc || doc.layers.length <= 1) return 0;
      const kept = doc.layers.filter((l) => l.visible);
      if (kept.length === 0 || kept.length === doc.layers.length) return 0;
      const removedCount = doc.layers.length - kept.length;
      doc.layers = kept;
      if (!doc.layers.some((l) => l.id === doc.activeLayerId)) {
        doc.activeLayerId = doc.layers[doc.layers.length - 1].id;
      }
      doc.selectedLayerIds = [doc.activeLayerId];
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, '非表示レイヤーを削除');
      Events.emit('layers:changed', { doc });
      return removedCount;
    }

    convertBackgroundToLayer(doc = this.getActiveDocument()) {
      if (!doc) return false;
      const layer = this.getActiveLayer(doc);
      if (!layer || !layer.isBackground) return false;
      layer.isBackground = false;
      layer.name = 'レイヤー 0';
      if (layer.locked) layer.locked.position = false;
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, '背景からレイヤーへ変換');
      Events.emit('layers:changed', { doc });
      return true;
    }

    setLayerColorLabel(doc, layerId, colorLabel) {
      if (!doc || !layerId) return false;
      const layer = doc.layers.find((l) => l.id === layerId);
      if (!layer) return false;
      layer.colorLabel = colorLabel || 'none';
      doc.dirty = true;
      Events.emit('layers:changed', { doc });
      return true;
    }

    async duplicateDocument(doc = this.getActiveDocument()) {
      if (!doc || !PE.FileIO?.serializeDocument) return null;
      const copyData = PE.FileIO.serializeDocument(doc);
      copyData.name = `${doc.name} のコピー`;
      const newDoc = await PE.FileIO.restoreDocumentData(copyData, {
        preserveId: false,
        activate: true,
        keepDirty: true,
        historyLabel: `ドキュメント複製 (${doc.name})`
      });
      return newDoc;
    }

    removeLayer(doc = this.getActiveDocument(), layerId = doc?.activeLayerId) {
      if (!doc || !layerId) return false;
      if (doc.layers.length <= 1) return false;

      const idx = doc.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return false;

      const [removed] = doc.layers.splice(idx, 1);
      if (doc.activeLayerId === removed.id) {
        const next = doc.layers[Math.min(idx, doc.layers.length - 1)];
        doc.activeLayerId = next ? next.id : null;
      }
      doc.selectedLayerIds = (doc.selectedLayerIds || []).filter((id) => id !== removed.id);
      if (doc.selectedLayerIds.length === 0 && doc.activeLayerId) {
        doc.selectedLayerIds = [doc.activeLayerId];
      }
      doc.dirty = true;

      if (PE.History) {
        PE.History.push(doc, `レイヤー削除 (${removed.name})`);
      }
      Events.emit('layers:changed', { doc });
      return true;
    }

    reorderLayer(doc, layerId, delta) {
      if (!doc) return false;
      const idx = doc.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return false;
      const targetIdx = Utils.clamp(idx + delta, 0, doc.layers.length - 1);
      if (idx === targetIdx) return false;

      const [item] = doc.layers.splice(idx, 1);
      doc.layers.splice(targetIdx, 0, item);
      doc.dirty = true;

      if (PE.History) {
        PE.History.push(doc, `レイヤー順序変更 (${item.name})`);
      }
      Events.emit('layers:changed', { doc });
      return true;
    }

    setActiveTool(toolId) {
      if (this.activeTool === toolId) return;
      this.activeTool = toolId;
      Events.emit('tool:changed', { toolId });
    }

    setFgColor(hex) {
      this.fgColor = hex;
      Events.emit('colors:changed', { fgColor: this.fgColor, bgColor: this.bgColor });
    }

    setBgColor(hex) {
      this.bgColor = hex;
      Events.emit('colors:changed', { fgColor: this.fgColor, bgColor: this.bgColor });
    }

    swapColors() {
      const tmp = this.fgColor;
      this.fgColor = this.bgColor;
      this.bgColor = tmp;
      Events.emit('colors:changed', { fgColor: this.fgColor, bgColor: this.bgColor });
    }

    resetColors() {
      this.fgColor = '#000000';
      this.bgColor = '#ffffff';
      Events.emit('colors:changed', { fgColor: this.fgColor, bgColor: this.bgColor });
    }

    estimateDocMemory(doc = this.getActiveDocument()) {
      if (!doc) return 0;
      let total = 0;
      for (const layer of doc.layers) {
        total += layer.width * layer.height * 4;
      }
      return total;
    }
  }

  PE.State = new AppState();
})(window);
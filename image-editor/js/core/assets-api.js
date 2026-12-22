// js/core/assets-api.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  /**
   * 3D編集・動画編集アプリ統合用 共通アセットストア
   * window.projectAssets
   */
  class ProjectAssetsStore {
    constructor() {
      this._items = [];
      this._subscribers = new Set();
    }

    registerAsset(asset) {
      if (!asset || !asset.dataUrl) {
        throw new Error('registerAsset には dataUrl を含むオブジェクトが必要です。');
      }

      const existingIdx = asset.id ? this._items.findIndex((item) => item.id === asset.id) : -1;
      const record = {
        id: asset.id || Utils.uid('asset'),
        type: asset.type || 'image', // 'image' | 'layer' | 'texture' | 'video-frame'
        name: asset.name || 'Untitled Asset',
        dataUrl: asset.dataUrl,
        width: asset.width || 0,
        height: asset.height || 0,
        sourceApp: asset.sourceApp || 'PhotoForgeStudio',
        updatedAt: new Date().toISOString(),
        meta: asset.meta || {}
      };

      if (existingIdx !== -1) this._items[existingIdx] = record;
      else this._items.push(record);

      this._notify('upsert', record);
      return record;
    }

    getAssets(filterType = null) {
      if (!filterType) return [...this._items];
      return this._items.filter((item) => item.type === filterType);
    }

    getAssetById(id) {
      return this._items.find((item) => item.id === id) || null;
    }

    removeAsset(id) {
      const idx = this._items.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      const [removed] = this._items.splice(idx, 1);
      this._notify('remove', removed);
      return true;
    }

    clear() {
      this._items = [];
      this._notify('clear', null);
    }

    subscribe(fn) {
      this._subscribers.add(fn);
      return () => this._subscribers.delete(fn);
    }

    syncActiveDocument() {
      const doc = PE.State.getActiveDocument();
      if (!doc) return null;
      const dataUrl = global.exportMergedImage({ docId: doc.id });
      if (!dataUrl) return null;
      return this.registerAsset({
        id: `doc_asset_${doc.id}`,
        type: 'image',
        name: doc.name,
        dataUrl,
        width: doc.width,
        height: doc.height,
        meta: { docId: doc.id, layerCount: doc.layers.length, resolution: doc.resolution }
      });
    }

    syncActiveLayer() {
      const doc = PE.State.getActiveDocument();
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group' || layer.type === 'adjustment') return null;

      const outCanvas = document.createElement('canvas');
      outCanvas.width = layer.width; outCanvas.height = layer.height;
      const ctx = outCanvas.getContext('2d');
      ctx.drawImage(layer.canvas, 0, 0);
      if (layer.maskCanvas && layer.maskEnabled !== false) {
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(layer.maskCanvas, 0, 0);
      }

      return this.registerAsset({
        id: `layer_asset_${layer.id}`,
        type: 'layer',
        name: `${doc.name} :: ${layer.name}`,
        dataUrl: outCanvas.toDataURL('image/png'),
        width: layer.width,
        height: layer.height,
        meta: { docId: doc.id, layerId: layer.id }
      });
    }

    /**
     * 動画タイムライン・3Dテクスチャ向けに全可視レイヤーを一括登録して返す
     */
    exportAllLayers(docId = null) {
      const doc = docId ? PE.State.documents.find((d) => d.id === docId) : PE.State.getActiveDocument();
      if (!doc) return [];
      const exported = [];
      for (const layer of doc.layers) {
        if (layer.type === 'group' || layer.type === 'adjustment' || !layer.visible) continue;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = doc.width; outCanvas.height = doc.height;
        const ctx = outCanvas.getContext('2d');
        ctx.drawImage(layer.canvas, layer.x, layer.y);
        if (layer.maskCanvas && layer.maskEnabled !== false) {
          ctx.globalCompositeOperation = 'destination-in';
          ctx.drawImage(layer.maskCanvas, layer.x, layer.y);
        }
        exported.push(this.registerAsset({
          id: `layer_asset_${layer.id}`,
          type: 'layer',
          name: `${doc.name} :: ${layer.name}`,
          dataUrl: outCanvas.toDataURL('image/png'),
          width: doc.width,
          height: doc.height,
          meta: { docId: doc.id, layerId: layer.id, x: layer.x, y: layer.y }
        }));
      }
      return exported;
    }

    /**
     * 他アプリ（3D/動画）が登録したアセットを現在のドキュメントの新規レイヤーとして取り込む
     */
    importAsLayer(assetId, doc = PE.State.getActiveDocument()) {
      const asset = this.getAssetById(assetId);
      if (!asset || !asset.dataUrl) return Promise.resolve(null);
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const targetDoc = doc || PE.State.createDocument({ name: asset.name, width: img.naturalWidth || 800, height: img.naturalHeight || 600 });
          const layer = PE.State.addLayer(targetDoc, {
            name: asset.name,
            width: img.naturalWidth,
            height: img.naturalHeight,
            drawCallback: (ctx) => ctx.drawImage(img, 0, 0)
          });
          resolve(layer);
        };
        img.onerror = () => resolve(null);
        img.src = asset.dataUrl;
      });
    }

    _notify(action, item) {
      const count = this._items.length;
      Events.emit('assets:updated', { action, item, count });
      for (const fn of this._subscribers) {
        try { fn({ action, item, items: this.getAssets() }); }
        catch (err) { console.error('[projectAssets.subscribe]', err); }
      }
    }
  }

  /**
   * 現在の合成画像を PNG DataURL または Blob で返す統合API
   */
  global.exportMergedImage = function exportMergedImage(options = {}) {
    const doc = options.docId
      ? PE.State.documents.find((d) => d.id === options.docId)
      : PE.State.getActiveDocument();

    if (!doc) return options.asBlob ? Promise.resolve(null) : null;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = doc.width;
    outCanvas.height = doc.height;

    if (PE.Renderer?.renderDocumentToCanvas) {
      PE.Renderer.renderDocumentToCanvas(doc, outCanvas, { includeInteractivePreviews: false });
    } else {
      const ctx = outCanvas.getContext('2d');
      for (const layer of doc.layers) {
        if (layer.type === 'group' || layer.type === 'adjustment' || !layer.visible || layer.opacity <= 0) continue;
        ctx.save();
        ctx.globalAlpha = Utils.clamp(layer.opacity / 100, 0, 1);
        ctx.drawImage(layer.canvas, layer.x, layer.y);
        ctx.restore();
      }
    }

    let finalCanvas = outCanvas;
    if (options.scale && options.scale !== 1) {
      finalCanvas = document.createElement('canvas');
      finalCanvas.width = Math.max(1, Math.round(doc.width * options.scale));
      finalCanvas.height = Math.max(1, Math.round(doc.height * options.scale));
      finalCanvas.getContext('2d').drawImage(outCanvas, 0, 0, finalCanvas.width, finalCanvas.height);
    }

    const mimeType = options.mimeType || 'image/png';
    const quality = typeof options.quality === 'number' ? options.quality : 0.92;

    if (options.asBlob) {
      return new Promise((resolve) => finalCanvas.toBlob((blob) => resolve(blob), mimeType, quality));
    }
    return finalCanvas.toDataURL(mimeType, quality);
  };

  global.projectAssets = new ProjectAssetsStore();
})(window);
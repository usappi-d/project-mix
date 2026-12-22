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

      // アクティブツール & ツール共通オプション
      this.activeTool = 'move';
      this.fgColor = '#000000';
      this.bgColor = '#ffffff';

      this.toolOptions = {
        move: {
          autoSelect: true,
          autoSelectMode: 'layer', // 'layer' | 'group'
          showTransformControls: true
        },
        hand: {
          scrollAllWindows: false
        },
        zoom: {
          mode: 'in', // 'in' | 'out'
          scrubZoom: true
        },
        rotate: {
          angle: 0
        }
      };

      this.statusInfoMode = 'dimensions'; // 'dimensions' | 'memory' | 'zoom'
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

    /**
     * 新規ドキュメント作成
     */
    createDocument(options = {}) {
      const width = Utils.clamp(parseInt(options.width || 1280, 10), 1, 16384);
      const height = Utils.clamp(parseInt(options.height || 720, 10), 1, 16384);
      const resolution = parseInt(options.resolution || 72, 10);
      const name = options.name || `名称未設定-${this.documents.length + 1}`;
      const backgroundType = options.backgroundType || 'white'; // 'white' | 'black' | 'transparent' | 'custom'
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
        viewport: {
          zoom: 1,
          panX: 0,
          panY: 0,
          rotation: 0
        },
        showGrid: false,
        gridSize: 32,
        showGuides: true,
        guides: [],
        showRulers: false,
        showExtras: true,
        dirty: false,
        history: {
          entries: [],
          index: -1
        }
      };

      // 初期レイヤーの作成
      if (options.initialImage) {
        const img = options.initialImage;
        const layer = this._createRasterLayer({
          name: '背景',
          width,
          height,
          isBackground: true
        });
        const ctx = layer.canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        doc.layers.push(layer);
        doc.activeLayerId = layer.id;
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
      }

      this.documents.push(doc);
      this.activeDocId = doc.id;

      // 初期ヒストリー登録
      if (PE.History) {
        PE.History.initDocument(doc, '開く / 新規作成');
      }

      Events.emit('document:created', { doc });
      Events.emit('document:activated', { doc });
      return doc;
    }

    /**
     * ラスタレイヤーオブジェクト生成
     */
    _createRasterLayer({ name, width, height, isBackground = false, x = 0, y = 0 }) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      return {
        id: Utils.uid('layer'),
        name: name || '新規レイヤー',
        type: 'raster',
        visible: true,
        opacity: 100,
        blendMode: 'source-over',
        x,
        y,
        width,
        height,
        isBackground,
        locked: {
          transparent: false,
          pixels: false,
          position: isBackground,
          all: false
        },
        colorLabel: 'none',
        canvas
      };
    }

    /**
     * ドキュメント切り替え
     */
    setActiveDocument(docId) {
      const doc = this.documents.find((d) => d.id === docId);
      if (!doc) return;
      this.activeDocId = doc.id;
      Events.emit('document:activated', { doc });
    }

    /**
     * ドキュメントを閉じる
     */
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

    /**
     * 新規レイヤー追加
     */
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

      // アクティブレイヤーの直上に挿入（配列上は末尾が最前面）
      const activeIdx = doc.layers.findIndex((l) => l.id === doc.activeLayerId);
      const insertIdx = activeIdx === -1 ? doc.layers.length : activeIdx + 1;
      doc.layers.splice(insertIdx, 0, layer);
      doc.activeLayerId = layer.id;
      doc.dirty = true;

      if (!opts.skipHistory && PE.History) {
        PE.History.push(doc, `新規レイヤー (${layer.name})`);
      }

      Events.emit('layers:changed', { doc });
      return layer;
    }

    /**
     * レイヤー複製
     */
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
      copy.opacity = src.opacity;
      copy.blendMode = src.blendMode;
      copy.visible = src.visible;
      copy.canvas.getContext('2d').drawImage(src.canvas, 0, 0);

      const idx = doc.layers.indexOf(src);
      doc.layers.splice(idx + 1, 0, copy);
      doc.activeLayerId = copy.id;
      doc.dirty = true;

      if (PE.History) {
        PE.History.push(doc, `レイヤーを複製 (${src.name})`);
      }
      Events.emit('layers:changed', { doc });
      return copy;
    }

    /**
     * レイヤー削除
     */
    removeLayer(doc = this.getActiveDocument(), layerId = doc?.activeLayerId) {
      if (!doc || !layerId) return false;
      if (doc.layers.length <= 1) return false; // 最低1レイヤー維持

      const idx = doc.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return false;

      const [removed] = doc.layers.splice(idx, 1);
      if (doc.activeLayerId === removed.id) {
        const next = doc.layers[Math.min(idx, doc.layers.length - 1)];
        doc.activeLayerId = next ? next.id : null;
      }
      doc.dirty = true;

      if (PE.History) {
        PE.History.push(doc, `レイヤー削除 (${removed.name})`);
      }
      Events.emit('layers:changed', { doc });
      return true;
    }

    /**
     * レイヤー重ね順移動（delta: +1 で前面、-1 で背面）
     */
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

    /**
     * アクティブツール設定
     */
    setActiveTool(toolId) {
      if (this.activeTool === toolId) return;
      this.activeTool = toolId;
      Events.emit('tool:changed', { toolId });
    }

    /**
     * 描画色・背景色操作
     */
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

    /**
     * アクティブドキュメントの概算メモリ使用量（バイト）
     */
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
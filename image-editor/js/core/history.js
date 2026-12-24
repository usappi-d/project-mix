// image-editor/js/core/history.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Constants, Utils } = PE;

  /**
   * レイヤー構造・ピクセル・マスク・スタイル・文字・調整レイヤー・非直線ヒストリー対応 Undo / Redo マネージャ
   */
  class HistoryManager {
    constructor() {
      this.maxStates = Constants.MAX_HISTORY_STATES;
      this.allowNonLinear = false;
    }

    setNonLinear(enabled) {
      this.allowNonLinear = !!enabled;
      Events.emit('history:changed', { doc: PE.State.getActiveDocument() });
    }

    initDocument(doc, initialLabel = '新規ドキュメント') {
      doc.history = {
        entries: [],
        index: -1
      };
      this.push(doc, initialLabel);
    }

    push(doc, label) {
      if (!doc) return;
      if (!doc.history) {
        doc.history = { entries: [], index: -1 };
      }

      if (!this.allowNonLinear && doc.history.index < doc.history.entries.length - 1) {
        doc.history.entries = doc.history.entries.slice(0, doc.history.index + 1);
      }

      const snapshot = this._captureSnapshot(doc);
      doc.history.entries.push({
        id: Utils.uid('hist'),
        label,
        timestamp: Date.now(),
        snapshot
      });

      if (doc.history.entries.length > this.maxStates) {
        doc.history.entries.shift();
      }

      doc.history.index = doc.history.entries.length - 1;
      Events.emit('history:changed', { doc });
    }

    getPreviousSnapshot(doc = PE.State.getActiveDocument()) {
      if (!doc || !doc.history || doc.history.index <= 0) return null;
      return doc.history.entries[doc.history.index - 1]?.snapshot || null;
    }

    canUndo(doc = PE.State.getActiveDocument()) {
      return !!(doc && doc.history && doc.history.index > 0);
    }

    canRedo(doc = PE.State.getActiveDocument()) {
      return !!(doc && doc.history && doc.history.index < doc.history.entries.length - 1);
    }

    undo(doc = PE.State.getActiveDocument()) {
      if (!this.canUndo(doc)) return false;
      return this.jumpTo(doc, doc.history.index - 1);
    }

    redo(doc = PE.State.getActiveDocument()) {
      if (!this.canRedo(doc)) return false;
      return this.jumpTo(doc, doc.history.index + 1);
    }

    jumpTo(doc, targetIndex) {
      if (!doc || !doc.history) return false;
      if (targetIndex < 0 || targetIndex >= doc.history.entries.length) return false;

      doc.history.index = targetIndex;
      const entry = doc.history.entries[targetIndex];
      this._restoreSnapshot(doc, entry.snapshot);

      Events.emit('history:changed', { doc });
      Events.emit('layers:changed', { doc });
      Events.emit('viewport:render-request', { doc });
      return true;
    }

    _cloneCanvas(src) {
      if (!src) return null;
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      c.getContext('2d').drawImage(src, 0, 0);
      return c;
    }

    _cloneJson(obj) {
      return obj ? JSON.parse(JSON.stringify(obj)) : null;
    }

    _captureSnapshot(doc) {
      const selIds = Array.isArray(doc.selectedLayerIds)
        ? [...doc.selectedLayerIds]
        : (doc.activeLayerId ? [doc.activeLayerId] : []);
      return {
        width: doc.width,
        height: doc.height,
        activeLayerId: doc.activeLayerId,
        selectedLayerIds: selIds,
        editingMask: !!doc.editingMask,
        layers: doc.layers.map((layer) => ({
          id: layer.id,
          name: layer.name,
          type: layer.type,
          parentId: layer.parentId || null,
          expanded: layer.expanded !== false,
          visible: layer.visible,
          opacity: layer.opacity,
          blendMode: layer.blendMode,
          x: layer.x,
          y: layer.y,
          width: layer.width,
          height: layer.height,
          isBackground: !!layer.isBackground,
          clipped: !!layer.clipped,
          maskEnabled: layer.maskEnabled !== false,
          maskLinked: layer.maskLinked !== false,
          locked: { ...(layer.locked || {}) },
          colorLabel: layer.colorLabel || 'none',
          styles: this._cloneJson(layer.styles),
          textData: this._cloneJson(layer.textData),
          adjustment: this._cloneJson(layer.adjustment),
          canvas: this._cloneCanvas(layer.canvas),
          maskCanvas: this._cloneCanvas(layer.maskCanvas)
        }))
      };
    }

    _restoreSnapshot(doc, snapshot) {
      doc.width = snapshot.width;
      doc.height = snapshot.height;
      doc.activeLayerId = snapshot.activeLayerId;
      doc.selectedLayerIds = Array.isArray(snapshot.selectedLayerIds)
        ? [...snapshot.selectedLayerIds]
        : (snapshot.activeLayerId ? [snapshot.activeLayerId] : []);
      doc.editingMask = !!snapshot.editingMask;
      doc.layers = snapshot.layers.map((layer) => ({
        id: layer.id,
        name: layer.name,
        type: layer.type,
        parentId: layer.parentId || null,
        expanded: layer.expanded !== false,
        visible: layer.visible,
        opacity: layer.opacity,
        blendMode: layer.blendMode,
        x: layer.x,
        y: layer.y,
        width: layer.width,
        height: layer.height,
        isBackground: !!layer.isBackground,
        clipped: !!layer.clipped,
        maskEnabled: layer.maskEnabled !== false,
        maskLinked: layer.maskLinked !== false,
        locked: { ...(layer.locked || {}) },
        colorLabel: layer.colorLabel || 'none',
        styles: this._cloneJson(layer.styles),
        textData: this._cloneJson(layer.textData),
        adjustment: this._cloneJson(layer.adjustment),
        canvas: this._cloneCanvas(layer.canvas),
        maskCanvas: this._cloneCanvas(layer.maskCanvas)
      }));
    }
  }

  PE.History = new HistoryManager();
})(window);
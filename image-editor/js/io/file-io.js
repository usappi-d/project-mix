// image-editor/js/io/file-io.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  class FileIO {
    constructor() {
      this.fileInput = null;
      this.dropZone = null;
      this.dropOverlay = null;
      this._dragDepth = 0;
    }

    init() {
      this.fileInput = document.getElementById('hidden-file-input');
      this.dropZone = document.getElementById('center-area');
      this.dropOverlay = document.getElementById('drop-overlay');

      if (this.fileInput) {
        this.fileInput.addEventListener('change', (e) => {
          if (e.target.files && e.target.files.length > 0) {
            this.openFiles(e.target.files);
            e.target.value = '';
          }
        });
      }
      this._bindDragAndDrop();
    }

    _bindDragAndDrop() {
      if (!this.dropZone) return;
      this.dropZone.addEventListener('dragenter', (e) => {
        if (!this._hasFiles(e)) return;
        e.preventDefault();
        this._dragDepth++;
        this.dropOverlay?.classList.remove('hidden');
      });
      this.dropZone.addEventListener('dragover', (e) => {
        if (!this._hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      });
      this.dropZone.addEventListener('dragleave', (e) => {
        if (!this._hasFiles(e)) return;
        e.preventDefault();
        this._dragDepth = Math.max(0, this._dragDepth - 1);
        if (this._dragDepth === 0) this.dropOverlay?.classList.add('hidden');
      });
      this.dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        this._dragDepth = 0;
        this.dropOverlay?.classList.add('hidden');
        if (e.dataTransfer?.files?.length > 0) this.openFiles(e.dataTransfer.files);
      });
    }

    _hasFiles(e) {
      return e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    }

    async openFiles(fileList) {
      for (const file of Array.from(fileList)) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.pmix') || lower.endsWith('.pfproj') || lower.endsWith('.json')) {
          await this.loadProjectFile(file);
        } else if (file.type.startsWith('image/')) {
          await this.loadImageFile(file);
        } else {
          Events.emit('status:notice', { message: `非対応のファイル形式です: ${file.name}` });
        }
      }
    }

    loadImageFile(file) {
      return new Promise((resolve) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          const baseName = file.name.replace(/\.[^.]+$/, '') || '画像';
          const doc = PE.State.createDocument({
            name: baseName,
            width: img.naturalWidth || 800,
            height: img.naturalHeight || 600,
            resolution: 72,
            initialImage: img
          });
          URL.revokeObjectURL(url);
          if (PE.Renderer) setTimeout(() => PE.Renderer.fitToScreen(doc), 0);
          Events.emit('status:notice', { message: `開きました: ${file.name}` });
          resolve(doc);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          Events.emit('status:notice', { message: `画像の読み込みに失敗しました: ${file.name}` });
          resolve(null);
        };
        img.src = url;
      });
    }

    serializeDocument(doc) {
      if (!doc) return null;
      return {
        id: doc.id,
        name: doc.name,
        width: doc.width,
        height: doc.height,
        resolution: doc.resolution,
        colorMode: doc.colorMode,
        bitDepth: doc.bitDepth,
        gridSize: doc.gridSize,
        showGrid: !!doc.showGrid,
        showGuides: doc.showGuides !== false,
        lockGuides: !!doc.lockGuides,
        snap: doc.snap !== false,
        showRulers: !!doc.showRulers,
        showExtras: doc.showExtras !== false,
        guides: doc.guides || [],
        paths: doc.paths || [],
        activePathId: doc.activePathId || null,
        activeLayerId: doc.activeLayerId,
        editingMask: !!doc.editingMask,
        dirty: !!doc.dirty,
        viewport: doc.viewport ? { ...doc.viewport } : { zoom: 1, panX: 0, panY: 0, rotation: 0, mirrorX: false },
        layers: doc.layers.map((l) => ({
          id: l.id,
          name: l.name,
          type: l.type,
          parentId: l.parentId || null,
          expanded: l.expanded !== false,
          visible: l.visible,
          opacity: l.opacity,
          blendMode: l.blendMode,
          x: l.x,
          y: l.y,
          width: l.width,
          height: l.height,
          isBackground: !!l.isBackground,
          clipped: !!l.clipped,
          maskEnabled: l.maskEnabled !== false,
          maskLinked: l.maskLinked !== false,
          locked: l.locked || {},
          colorLabel: l.colorLabel || 'none',
          styles: l.styles || null,
          textData: l.textData || null,
          adjustment: l.adjustment || null,
          imageDataUrl: l.type !== 'group' && l.type !== 'adjustment' ? l.canvas.toDataURL('image/png') : null,
          maskDataUrl: l.maskCanvas ? l.maskCanvas.toDataURL('image/png') : null
        }))
      };
    }

    async restoreDocumentData(d, options = {}) {
      if (!d) return null;
      const restoredLayers = [];
      for (const ld of d.layers || []) {
        const layer = PE.State._createRasterLayer({
          name: ld.name,
          width: Math.max(1, ld.width || 1),
          height: Math.max(1, ld.height || 1),
          isBackground: !!ld.isBackground,
          x: ld.x || 0,
          y: ld.y || 0
        });
        layer.id = ld.id || Utils.uid('layer');
        layer.type = ld.type || 'raster';
        layer.parentId = ld.parentId || null;
        layer.expanded = ld.expanded !== false;
        layer.visible = ld.visible !== false;
        layer.opacity = ld.opacity ?? 100;
        layer.blendMode = ld.blendMode || 'source-over';
        layer.clipped = !!ld.clipped;
        layer.maskEnabled = ld.maskEnabled !== false;
        layer.maskLinked = ld.maskLinked !== false;
        layer.locked = { ...(ld.locked || {}) };
        layer.colorLabel = ld.colorLabel || 'none';
        layer.styles = ld.styles || null;
        layer.textData = ld.textData || null;
        layer.adjustment = ld.adjustment || null;

        if (ld.imageDataUrl) {
          const img = await this._loadDataUrl(ld.imageDataUrl);
          if (img) layer.canvas.getContext('2d').drawImage(img, 0, 0);
        }
        if (ld.maskDataUrl) {
          const mImg = await this._loadDataUrl(ld.maskDataUrl);
          if (mImg) {
            const mc = document.createElement('canvas');
            mc.width = layer.width; mc.height = layer.height;
            mc.getContext('2d').drawImage(mImg, 0, 0);
            layer.maskCanvas = mc;
          }
        }
        restoredLayers.push(layer);
      }

      if (restoredLayers.length === 0) {
        restoredLayers.push(PE.State._createRasterLayer({
          name: '背景',
          width: d.width || 1280,
          height: d.height || 720,
          isBackground: true
        }));
      }

      const docId = options.preserveId && d.id ? d.id : Utils.uid('doc');
      const doc = {
        id: docId,
        name: d.name || '名称未設定',
        width: d.width || 1280,
        height: d.height || 720,
        resolution: d.resolution || 72,
        colorMode: d.colorMode || 'RGB',
        bitDepth: d.bitDepth || 8,
        layers: restoredLayers,
        activeLayerId: d.activeLayerId || restoredLayers[restoredLayers.length - 1]?.id || null,
        editingMask: !!d.editingMask,
        viewport: { zoom: 1, panX: 0, panY: 0, rotation: 0, mirrorX: false, ...(d.viewport || {}) },
        showGrid: !!d.showGrid,
        gridSize: d.gridSize || 32,
        showGuides: d.showGuides !== false,
        lockGuides: !!d.lockGuides,
        snap: d.snap !== false,
        guides: d.guides || [],
        paths: d.paths || [],
        activePathId: d.activePathId || null,
        showRulers: !!d.showRulers,
        showExtras: d.showExtras !== false,
        dirty: !!options.keepDirty && !!d.dirty,
        history: { entries: [], index: -1 }
      };

      PE.State.documents.push(doc);
      if (options.activate !== false) PE.State.activeDocId = doc.id;

      if (PE.History) {
        PE.History.initDocument(doc, options.historyLabel || '復元');
      }

      Events.emit('document:created', { doc });
      if (options.activate !== false) Events.emit('document:activated', { doc });
      Events.emit('layers:changed', { doc });
      return doc;
    }

    /**
     * .pmix 独自プロジェクトファイル保存（非破壊全データ保持）
     */
    saveProjectFile(doc = PE.State.getActiveDocument()) {
      if (!doc) return false;
      const payload = {
        format: 'ProjectMixProject',
        version: 2,
        savedAt: new Date().toISOString(),
        document: this.serializeDocument(doc)
      };

      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.name}.pmix`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      doc.dirty = false;
      Events.emit('layers:changed', { doc });
      Events.emit('status:notice', { message: `プロジェクトを保存しました: ${doc.name}.pmix` });
      return true;
    }

    async loadProjectFile(file) {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const valid = parsed && (parsed.format === 'ProjectMixProject' || parsed.format === 'PhotoForgeProject') && parsed.document;
        if (!valid) {
          Events.emit('status:notice', { message: `無効なプロジェクトファイルです: ${file.name}` });
          return null;
        }
        const d = { ...parsed.document, name: parsed.document.name || file.name.replace(/\.(pmix|pfproj)$/i, '') };
        const doc = await this.restoreDocumentData(d, {
          preserveId: false,
          activate: true,
          keepDirty: false,
          historyLabel: `プロジェクトを開く (${file.name})`
        });
        if (doc && PE.Renderer) setTimeout(() => PE.Renderer.fitToScreen(doc), 0);
        Events.emit('status:notice', { message: `プロジェクトを開きました: ${file.name}` });
        return doc;
      } catch (err) {
        console.error('[loadProjectFile]', err);
        Events.emit('status:notice', { message: `プロジェクト読み込みエラー: ${file.name}` });
        return null;
      }
    }

    _loadDataUrl(url) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });
    }

    renderExportBlob(doc, options = {}) {
      return new Promise((resolve) => {
        if (!doc) { resolve(null); return; }
        const w = Math.max(1, Math.round(options.width || doc.width));
        const h = Math.max(1, Math.round(options.height || doc.height));
        const mime = options.mimeType || 'image/png';
        const quality = typeof options.quality === 'number' ? options.quality : 0.92;
        const transparent = options.transparent !== false && mime !== 'image/jpeg';

        const merged = document.createElement('canvas');
        merged.width = doc.width; merged.height = doc.height;
        if (PE.Renderer?.renderDocumentToCanvas) {
          PE.Renderer.renderDocumentToCanvas(doc, merged, { includeInteractivePreviews: false });
        }

        const out = document.createElement('canvas');
        out.width = w; out.height = h;
        const ctx = out.getContext('2d');
        if (!transparent) {
          ctx.fillStyle = options.matteColor || '#ffffff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(merged, 0, 0, w, h);

        if (mime === 'image/svg+xml') {
          const pngUrl = out.toDataURL('image/png');
          const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image href="${pngUrl}" width="${w}" height="${h}" /></svg>`;
          resolve(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }));
          return;
        }
        out.toBlob((blob) => resolve(blob), mime, quality);
      });
    }

    async exportActiveDocument(mimeType = 'image/png', ext = 'png', quality = 0.92) {
      const doc = PE.State.getActiveDocument();
      if (!doc) return false;
      const blob = await this.renderExportBlob(doc, { mimeType, quality, transparent: mimeType !== 'image/jpeg' });
      if (!blob) return false;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.name}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      Events.emit('status:notice', { message: `書き出しました: ${doc.name}.${ext}` });
      return true;
    }
  }

  PE.FileIO = new FileIO();
})(window);
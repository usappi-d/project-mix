// image-editor/js/ui/statusbar.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  class StatusBarUI {
    constructor() {
      this.zoomInput = null;
      this.docInfoEl = null;
      this.cursorInfoEl = null;
      this.rotInfoEl = null;
      this.assetsCountEl = null;
      this._noticeTimer = null;
      this._activeNotice = null;
    }

    _t(str) {
      return PE.I18n ? PE.I18n.translateText(str) : str;
    }

    init() {
      this.zoomInput = document.getElementById('status-zoom-input');
      this.docInfoEl = document.getElementById('status-doc-info');
      this.cursorInfoEl = document.getElementById('status-cursor-info');
      this.rotInfoEl = document.getElementById('status-rotation-info');
      this.assetsCountEl = document.getElementById('status-assets-count');

      if (this.zoomInput) {
        this.zoomInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            this._commitZoomInput();
            this.zoomInput.blur();
          }
        });
        this.zoomInput.addEventListener('blur', () => this._commitZoomInput());
      }

      if (this.docInfoEl) {
        this.docInfoEl.addEventListener('click', () => {
          const modes = ['dimensions', 'memory', 'layers'];
          const idx = modes.indexOf(PE.State.statusInfoMode);
          PE.State.statusInfoMode = modes[(idx + 1) % modes.length];
          this.updateDocInfo();
        });
      }

      if (this.rotInfoEl) {
        this.rotInfoEl.addEventListener('click', () => PE.Renderer.resetRotation());
        this.rotInfoEl.style.cursor = 'pointer';
        this.rotInfoEl.title = this._t('クリックで回転を0°にリセット');
      }

      Events.on('document:activated', () => this.refreshAll());
      Events.on('viewport:changed', () => this.refreshViewport());
      Events.on('layers:changed', () => this.updateDocInfo());
      Events.on('cursor:moved', ({ pos }) => this.updateCursor(pos));
      Events.on('assets:updated', ({ count }) => this.updateAssetsCount(count));
      Events.on('status:notice', ({ message }) => this.showNotice(message));
      Events.on('language:changed', () => this.refreshAll());

      this.refreshAll();
    }

    refreshAll() {
      if (this.rotInfoEl) {
        this.rotInfoEl.title = this._t('クリックで回転を0°にリセット');
      }
      this.refreshViewport();
      this.updateDocInfo();
      const count = global.projectAssets ? global.projectAssets.getAssets().length : 0;
      this.updateAssetsCount(count);
    }

    refreshViewport() {
      const doc = PE.State.getActiveDocument();
      if (this.zoomInput) {
        if (doc) {
          this.zoomInput.disabled = false;
          this.zoomInput.value = `${Math.round(doc.viewport.zoom * 100)}%`;
        } else {
          this.zoomInput.disabled = true;
          this.zoomInput.value = '--';
        }
      }
      if (this.rotInfoEl) {
        const deg = doc ? Math.round(doc.viewport.rotation) : 0;
        this.rotInfoEl.textContent = this._t(`角度: ${deg}°`);
      }
    }

    updateDocInfo() {
      if (!this.docInfoEl) return;
      if (this._activeNotice) {
        this.docInfoEl.textContent = this._t(this._activeNotice);
        return;
      }

      const doc = PE.State.getActiveDocument();
      if (!doc) {
        this.docInfoEl.textContent = this._t('ドキュメントなし');
        return;
      }

      const mode = PE.State.statusInfoMode;
      if (mode === 'memory') {
        const bytes = PE.State.estimateDocMemory(doc);
        this.docInfoEl.textContent = this._t(`メモリ: ${Utils.formatBytes(bytes)} (${doc.layers.length} レイヤー)`);
      } else if (mode === 'layers') {
        this.docInfoEl.textContent = this._t(`レイヤー数: ${doc.layers.length} | ${doc.colorMode} ${doc.bitDepth}bit`);
      } else {
        this.docInfoEl.textContent = `${doc.width} x ${doc.height} px (${doc.resolution} ppi)`;
      }
    }

    updateCursor(pos) {
      if (!this.cursorInfoEl || !pos) return;
      this.cursorInfoEl.textContent = `X: ${pos.x} px  Y: ${pos.y} px`;
    }

    updateAssetsCount(count) {
      if (!this.assetsCountEl) return;
      this.assetsCountEl.textContent = this._t(`共通アセット: ${count}件`);
    }

    showNotice(message) {
      this._activeNotice = message;
      this.updateDocInfo();
      clearTimeout(this._noticeTimer);
      this._noticeTimer = setTimeout(() => {
        this._activeNotice = null;
        this.updateDocInfo();
      }, 3200);
    }

    _commitZoomInput() {
      const doc = PE.State.getActiveDocument();
      if (!doc || !this.zoomInput) return;
      const num = parseFloat(this.zoomInput.value.replace('%', '').trim());
      if (!Number.isNaN(num) && num > 0) {
        PE.Renderer.zoomAt(doc, num / 100);
      } else {
        this.refreshViewport();
      }
    }
  }

  PE.UI = PE.UI || {};
  PE.UI.StatusBar = new StatusBarUI();
})(window);
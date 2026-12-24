// image-editor/js/app.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;
  const IDB_NAME = 'projectmix_image_db';
  const IDB_STORE = 'session';
  const IDB_KEY = 'workspace_v1';

  class Application {
    constructor() {
      this.tabsEl = null;
      this.emptyStateEl = null;
      this.contextTaskBarEl = null;
      this._sessionReady = false;
      this._saveTimer = null;
      this._scrub = null;
    }

    init() {
      this.tabsEl = document.getElementById('document-tabs');
      this.emptyStateEl = document.getElementById('empty-state');
      this.contextTaskBarEl = document.getElementById('context-task-bar');

      PE.Paint?.ensureDefaults?.();
      PE.Crop?.ensureOptions?.();

      PE.Renderer.init();
      PE.Tools.init();
      PE.FileIO.init();
      PE.Actions?.init?.();

      PE.UI.MenuBar.init();
      PE.UI.Toolbar.init();
      PE.UI.OptionBar.init();
      PE.UI.Panels.init();
      PE.UI.StatusBar.init();

      PE.I18n?.init?.();
      PE.Preferences?.applyAll?.();

      this._bindGlobalControls();
      this._bindShortcuts();
      this._bindScrubbyNumbers();
      this._bindSessionAutoSave();

      Events.on('document:created', () => this.renderDocumentTabs());
      Events.on('document:activated', () => this.renderDocumentTabs());
      Events.on('document:closed', () => this.renderDocumentTabs());
      Events.on('layers:changed', () => this.renderDocumentTabs());
      Events.on('viewport:changed', () => { this._syncMirrorButtonState(); this.renderDocumentTabs(); });
      Events.on('language:changed', () => this._syncLangButton());

      this._syncLangButton();
      this._restoreOrInit();
    }

    _bindScrubbyNumbers() {
      if (!document.getElementById('scrubby-num-style')) {
        const st = document.createElement('style');
        st.id = 'scrubby-num-style';
        st.textContent = `.opt-group>span:has(+input[type="number"]),.layers-opacity-box>span:has(+input[type="number"]),.form-grid>label:has(+input[type="number"]){cursor:ew-resize;}`;
        document.head.appendChild(st);
      }

      const resolveTargetInput = (target) => {
        if (!target || target.nodeType !== 1) return null;
        if (target.tagName === 'INPUT' && target.type === 'number' && !target.disabled && !target.readOnly) {
          return { input: target, fromInput: true };
        }
        const tag = target.tagName;
        if (tag === 'SPAN' || tag === 'LABEL') {
          const next = target.nextElementSibling;
          if (next && next.tagName === 'INPUT' && next.type === 'number' && !next.disabled && !next.readOnly) {
            return { input: next, fromInput: false };
          }
          if (tag === 'LABEL' && next && next.tagName === 'DIV') {
            const innerNum = next.querySelector('input[type="number"]:not(:disabled):not([readonly])');
            if (innerNum) return { input: innerNum, fromInput: false };
          }
        }
        return null;
      };

      document.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const found = resolveTargetInput(e.target);
        if (!found) return;
        const { input, fromInput } = found;
        if (fromInput) {
          const rect = input.getBoundingClientRect();
          if (e.clientX >= rect.right - 16) return;
        } else {
          e.preventDefault();
        }
        const rawStep = parseFloat(input.step);
        const step = (!Number.isNaN(rawStep) && rawStep > 0) ? rawStep : 1;
        const decimals = (String(step).split('.')[1] || '').length;
        const min = input.min !== '' && !Number.isNaN(parseFloat(input.min)) ? parseFloat(input.min) : -Infinity;
        const max = input.max !== '' && !Number.isNaN(parseFloat(input.max)) ? parseFloat(input.max) : Infinity;

        this._scrub = {
          input,
          fromInput,
          startX: e.clientX,
          startVal: parseFloat(input.value) || 0,
          step,
          decimals,
          min,
          max,
          active: !fromInput,
          changed: false,
          lastVal: parseFloat(input.value) || 0
        };
        if (!fromInput) document.body.style.cursor = 'ew-resize';
      });

      global.addEventListener('pointermove', (e) => {
        const s = this._scrub;
        if (!s) return;
        const dx = e.clientX - s.startX;
        if (!s.active) {
          if (Math.abs(dx) < 4) return;
          s.active = true;
          s.input.blur();
          document.body.style.cursor = 'ew-resize';
        }
        e.preventDefault();
        const pxPerStep = s.step < 1 ? 4 : 2;
        const mult = e.shiftKey ? 5 : (e.altKey ? 0.2 : 1);
        const steps = Math.round((dx / pxPerStep) * mult);
        const nextVal = Utils.clamp(Number((s.startVal + steps * s.step).toFixed(s.decimals)), s.min, s.max);
        if (nextVal !== s.lastVal) {
          s.lastVal = nextVal;
          s.changed = true;
          s.input.value = String(nextVal);
          s.input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });

      const finishScrub = () => {
        const s = this._scrub;
        if (!s) return;
        this._scrub = null;
        document.body.style.cursor = '';
        if (s.active && s.changed) s.input.dispatchEvent(new Event('change', { bubbles: true }));
      };

      global.addEventListener('pointerup', finishScrub);
      global.addEventListener('pointercancel', finishScrub);
    }

    async _restoreOrInit() {
      let restored = false;
      try {
        restored = await this._restoreSession();
      } catch (err) {
        console.warn('[SessionRestore]', err);
      }
      if (!restored) this._createInitialDocument();
      this._sessionReady = true;
      if (!restored) this._scheduleSessionSave(300);
    }

    _openSessionDB() {
      return new Promise((resolve, reject) => {
        if (!global.indexedDB) { reject(new Error('No IndexedDB')); return; }
        const req = global.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    async _readSessionRecord() {
      const db = await this._openSessionDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      });
    }

    async _writeSessionRecord(record) {
      const db = await this._openSessionDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(record, IDB_KEY);
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      });
    }

    async _restoreSession() {
      const record = await this._readSessionRecord();
      if (!record || !Array.isArray(record.documents)) return false;
      if (record.documents.length === 0) {
        this.renderDocumentTabs();
        Events.emit('document:activated', { doc: null });
        return true;
      }

      for (const docData of record.documents) {
        await PE.FileIO.restoreDocumentData(docData, {
          preserveId: true, activate: false, keepDirty: true, historyLabel: '前回セッション復元'
        });
      }

      const targetId = record.activeDocId && PE.State.documents.some((d) => d.id === record.activeDocId)
        ? record.activeDocId
        : PE.State.documents[0]?.id || null;

      if (targetId) PE.State.setActiveDocument(targetId);
      const activeDoc = PE.State.getActiveDocument();
      if (activeDoc && PE.Guides) PE.Guides.syncRulerVisibility(activeDoc);
      this.renderDocumentTabs();
      PE.Renderer.requestRender();
      return true;
    }

    _bindSessionAutoSave() {
      const saveSoon = (delay = 500) => { if (this._sessionReady) this._scheduleSessionSave(delay); };
      Events.on('layers:changed', () => saveSoon(450));
      Events.on('history:changed', () => saveSoon(450));
      Events.on('document:created', () => saveSoon(400));
      Events.on('document:activated', () => saveSoon(400));
      Events.on('document:closed', () => saveSoon(200));
      Events.on('paths:changed', () => saveSoon(500));
      Events.on('viewport:changed', () => saveSoon(700));
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && this._sessionReady) this.saveSessionNow();
      });
      global.addEventListener('pagehide', () => { if (this._sessionReady) this.saveSessionNow(); });
    }

    _scheduleSessionSave(delayMs = 500) {
      clearTimeout(this._saveTimer);
      this._saveTimer = setTimeout(() => { this._saveTimer = null; this.saveSessionNow(); }, delayMs);
    }

    async saveSessionNow() {
      if (!this._sessionReady || !PE.FileIO) return;
      try {
        const docs = PE.State.documents.map((d) => PE.FileIO.serializeDocument(d)).filter(Boolean);
        await this._writeSessionRecord({ version: 1, savedAt: Date.now(), activeDocId: PE.State.activeDocId, documents: docs });
      } catch (err) {
        console.warn('[SessionSave]', err);
      }
    }

    _createInitialDocument() {
      const doc = PE.State.createDocument({ name: 'サンプルキャンバス', width: 1280, height: 720, resolution: 72, backgroundType: 'white' });
      PE.State.addLayer(doc, {
        name: 'サンプル図形', width: 420, height: 280, x: 430, y: 220, skipHistory: true,
        drawCallback: (ctx) => {
          const grad = ctx.createLinearGradient(0, 0, 420, 280);
          grad.addColorStop(0, '#3574b8'); grad.addColorStop(1, '#1e3f66');
          ctx.fillStyle = grad; ctx.fillRect(20, 20, 380, 240);
          ctx.strokeStyle = '#e2e2e2'; ctx.lineWidth = 4; ctx.strokeRect(20, 20, 380, 240);
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(210, 140, 64, 0, Math.PI * 2); ctx.fill();
        }
      });
      if (PE.History) PE.History.initDocument(doc, '開く / 初期ドキュメント');
      setTimeout(() => PE.Renderer.fitToScreen(doc), 20);
    }

    _syncMirrorButtonState() {
      const doc = PE.State.getActiveDocument();
      const btn = document.querySelector('#context-task-bar [data-action="mirror-view"]');
      if (!btn) return;
      const on = !!(doc && doc.viewport && doc.viewport.mirrorX);
      btn.style.backgroundColor = on ? 'var(--accent-blue)' : '';
      btn.style.borderColor = on ? 'var(--accent-blue-border)' : '';
      btn.style.color = on ? '#ffffff' : '';
    }

    _syncLangButton() {
      const btn = document.getElementById('btn-lang-toggle');
      if (!btn || !PE.I18n) return;
      btn.textContent = PE.I18n.lang === 'en' ? 'EN / JA' : 'JA / EN';
    }

    _bindGlobalControls() {
      document.getElementById('btn-empty-new')?.addEventListener('click', () => PE.UI.MenuBar.openNewDocumentModal());
      document.getElementById('btn-empty-open')?.addEventListener('click', () => document.getElementById('hidden-file-input')?.click());
      document.getElementById('btn-lang-toggle')?.addEventListener('click', () => {
        if (!PE.I18n) return;
        PE.I18n.setLanguage(PE.I18n.lang === 'ja' ? 'en' : 'ja');
      });
      document.getElementById('btn-sync-assets')?.addEventListener('click', () => {
        if (!global.projectAssets) return;
        const res = global.projectAssets.syncActiveDocument();
        Events.emit('status:notice', { message: res ? `共通アセットへ登録しました (${res.name})` : '登録対象のドキュメントがありません。' });
      });
    }

    renderDocumentTabs() {
      const docs = PE.State.documents, activeId = PE.State.activeDocId;
      this.emptyStateEl?.classList.toggle('hidden', docs.length > 0);
      this.contextTaskBarEl?.classList.toggle('hidden', docs.length === 0);
      this._syncMirrorButtonState();
      if (!this.tabsEl) return;
      this.tabsEl.innerHTML = '';

      for (const doc of docs) {
        const tab = document.createElement('div');
        tab.className = 'doc-tab' + (doc.id === activeId ? ' active' : '');
        tab.role = 'tab';
        tab.title = `${doc.name} (${doc.width} x ${doc.height} px)`;
        const title = document.createElement('span'); title.className = 'doc-tab-title';
        title.textContent = `${doc.name}${doc.dirty ? ' *' : ''} @ ${Math.round(doc.viewport.zoom * 100)}%`;
        const closeBtn = document.createElement('button'); closeBtn.type = 'button'; closeBtn.className = 'doc-tab-close'; closeBtn.textContent = 'x';
        closeBtn.addEventListener('click', (e) => { e.stopPropagation(); PE.State.closeDocument(doc.id); });
        tab.append(title, closeBtn);
        tab.addEventListener('click', () => PE.State.setActiveDocument(doc.id));
        this.tabsEl.appendChild(tab);
      }
    }

    _adjustBrushSize(delta, adjustHardness = false) {
      const tool = PE.State.activeTool;
      let targetCfg = null;
      if (tool === 'brush') targetCfg = PE.State.toolOptions.brush;
      else if (tool === 'pencil') targetCfg = PE.State.toolOptions.pencil;
      else if (tool === 'eraser') targetCfg = PE.State.toolOptions.eraser;
      else if (tool === 'clone-stamp') targetCfg = PE.State.toolOptions.cloneStamp;
      else if (tool === 'spot-healing') targetCfg = PE.State.toolOptions.spotHealing;
      else if (tool === 'dodge' || tool === 'burn') targetCfg = PE.State.toolOptions.dodgeBurn;
      else if (tool === 'sponge') targetCfg = PE.State.toolOptions.sponge;
      else if (tool === 'select-quick') {
        const sel = PE.State.toolOptions.selection;
        if (sel) { sel.quickBrushSize = Utils.clamp((sel.quickBrushSize || 20) + delta, 1, 500); Events.emit('tool:options-changed', { toolId: tool }); PE.Renderer.requestRender(); }
        return;
      }
      if (!targetCfg) return;
      if (adjustHardness && 'hardness' in targetCfg) targetCfg.hardness = Utils.clamp((targetCfg.hardness ?? 80) + (delta > 0 ? 10 : -10), 0, 100);
      else {
        const cur = targetCfg.size || 10, step = cur >= 100 ? 10 : cur >= 30 ? 5 : 2;
        targetCfg.size = Utils.clamp(cur + (delta > 0 ? step : -step), 1, 500);
      }
      Events.emit('tool:options-changed', { toolId: tool });
      PE.Renderer.requestRender();
    }

    _bindShortcuts() {
      global.addEventListener('keydown', (e) => {
        const tag = e.target?.tagName?.toLowerCase() || '';
        const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

        if (e.key === 'Escape') {
          const modal = document.getElementById('modal-overlay');
          if (modal && !modal.classList.contains('hidden')) { PE.UI.MenuBar.closeModal(); return; }
          PE.Tools.cancelCurrentInteraction();
          return;
        }
        if (isTyping) return;
        if (e.code === 'Space') { e.preventDefault(); PE.Tools.setSpacePanning(true); return; }
        if (e.key === 'Enter') { PE.Tools.confirmPolySession(); return; }

        const mod = e.ctrlKey || e.metaKey, keyLower = e.key.toLowerCase(), doc = PE.State.getActiveDocument();

        if (e.key === 'F5' && e.shiftKey) { e.preventDefault(); if (doc) PE.UI.MenuBar?.openFillModal(doc); return; }
        if (e.key === 'Delete') { e.preventDefault(); if (doc) PE.CanvasOps?.clearSelection(doc); return; }

        if (e.key === 'Backspace') {
          if (e.altKey && doc && PE.UI.MenuBar) { e.preventDefault(); PE.UI.MenuBar._fillActiveLayer(PE.State.fgColor, '描画色で塗りつぶし'); return; }
          if (mod && doc && PE.UI.MenuBar) { e.preventDefault(); PE.UI.MenuBar._fillActiveLayer(PE.State.bgColor, '背景色で塗りつぶし'); return; }
          PE.Tools.popPolyPoint();
          return;
        }

        if (e.altKey && !mod && keyLower === 'm') { e.preventDefault(); if (doc) PE.Renderer.toggleMirrorView(doc); return; }

        if (mod) {
          if (keyLower === 's' && e.shiftKey) { e.preventDefault(); if (doc) PE.ExportDialog?.open(doc); }
          else if (keyLower === 's') { e.preventDefault(); if (doc) PE.FileIO?.saveProjectFile(doc); }
          else if (keyLower === 'e' && e.shiftKey) { e.preventDefault(); if (doc) PE.ExportDialog?.open(doc); }
          else if (keyLower === 'e') { e.preventDefault(); if (doc) PE.State.mergeDown(doc); }
          else if (e.altKey && keyLower === 'g') { e.preventDefault(); const l = PE.State.getActiveLayer(doc); if (doc && l) PE.CanvasOps?.toggleClippingMask(doc, l); }
          else if (keyLower === 't') { e.preventDefault(); if (doc) PE.Transform?.start(doc); }
          else if (keyLower === 'k') { e.preventDefault(); PE.UI.MenuBar.openPreferencesModal(); }
          else if (keyLower === 'r') { e.preventDefault(); if (doc) PE.Guides?.toggleRulers(doc); }
          else if (keyLower === 'n' && e.shiftKey) { e.preventDefault(); if (doc) PE.State.addLayer(doc); }
          else if (keyLower === 'n') { e.preventDefault(); PE.UI.MenuBar.openNewDocumentModal(); }
          else if (keyLower === 'o') { e.preventDefault(); document.getElementById('hidden-file-input')?.click(); }
          else if (keyLower === 'w') { e.preventDefault(); if (doc) PE.State.closeDocument(doc.id); }
          else if ((keyLower === 'z' && e.shiftKey) || keyLower === 'y') { e.preventDefault(); if (doc) PE.History.redo(doc); }
          else if (keyLower === 'z') { e.preventDefault(); if (doc) PE.History.undo(doc); }
          else if (keyLower === 'c' && e.shiftKey) { e.preventDefault(); if (doc) PE.CanvasOps?.clipboardCopy(doc, true); }
          else if (keyLower === 'c') { e.preventDefault(); if (doc) PE.CanvasOps?.clipboardCopy(doc, false); }
          else if (keyLower === 'x') { e.preventDefault(); if (doc) PE.CanvasOps?.clipboardCut(doc); }
          else if (keyLower === 'v' && e.shiftKey) { e.preventDefault(); if (doc) PE.CanvasOps?.clipboardPaste(doc, 'in-place'); }
          else if (keyLower === 'v') { e.preventDefault(); if (doc) PE.CanvasOps?.clipboardPaste(doc, 'normal'); }
          else if (keyLower === 'a') { e.preventDefault(); Events.emit('action:trigger', { action: 'select-all' }); }
          else if (keyLower === 'd' && e.shiftKey) { e.preventDefault(); Events.emit('action:trigger', { action: 'select-reselect' }); }
          else if (keyLower === 'd') { e.preventDefault(); Events.emit('action:trigger', { action: 'select-deselect' }); }
          else if (keyLower === 'i' && e.shiftKey) { e.preventDefault(); Events.emit('action:trigger', { action: 'select-inverse' }); }
          else if (keyLower === 'j' && e.shiftKey) { e.preventDefault(); if (doc) PE.State.cutSelectionToLayer(doc); }
          else if (keyLower === 'j') { e.preventDefault(); if (doc) PE.State.duplicateSelectionOrLayer(doc); }
          else if (keyLower === 'g') { e.preventDefault(); Events.emit('action:trigger', { action: 'layer-group' }); }
          else if (keyLower === 'f' && e.shiftKey) { e.preventDefault(); if (doc) PE.UI.MenuBar?.openFadeModal(doc); }
          else if (keyLower === 'f') { e.preventDefault(); if (doc && PE.Filters?.lastApplied) PE.Filters.applyToActiveLayer(PE.Filters.lastApplied.id, PE.Filters.lastApplied.params); }
          else if (e.key === '0') { e.preventDefault(); if (doc) PE.Renderer.fitToScreen(doc); }
          else if (e.key === '1') { e.preventDefault(); if (doc) PE.Renderer.actualSize(doc); }
          else if (e.key === '+' || e.key === '=' || e.key === ';') { e.preventDefault(); if (doc) PE.Renderer.zoomAt(doc, doc.viewport.zoom * 1.25); }
          else if (e.key === '-') { e.preventDefault(); if (doc) PE.Renderer.zoomAt(doc, doc.viewport.zoom / 1.25); }
          else if (keyLower === 'h') { e.preventDefault(); if (doc) { doc.showExtras = !doc.showExtras; PE.Renderer.requestRender(); } }
          return;
        }

        if (keyLower === '[' || keyLower === '{') { e.preventDefault(); this._adjustBrushSize(-1, e.shiftKey); return; }
        if (keyLower === ']' || keyLower === '}') { e.preventDefault(); this._adjustBrushSize(1, e.shiftKey); return; }
        if (keyLower === 'd') PE.State.resetColors();
        else if (keyLower === 'x') PE.State.swapColors();
        else if (keyLower === 'f') PE.UI.MenuBar?._toggleFullscreen();
        else if (keyLower === 'q') { PE.State.quickMaskMode = !PE.State.quickMaskMode; Events.emit('quickmask:changed', { active: !!PE.State.quickMaskMode }); PE.Renderer.requestRender(); }
        else if (/^[a-z]$/.test(keyLower)) PE.UI.Toolbar.selectByShortcut(keyLower, e.shiftKey);
      });

      global.addEventListener('keyup', (e) => { if (e.code === 'Space') PE.Tools.setSpacePanning(false); });
    }
  }

  PE.App = new Application();
  document.addEventListener('DOMContentLoaded', () => PE.App.init());
})(window);
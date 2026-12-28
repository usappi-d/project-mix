// editor-3d/js/core/persistence.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;
  const DB_NAME = 'ProjectMix3D_DB';
  const DB_VERSION = 1;
  const STORE_NAME = 'projects';
  const AUTOSAVE_KEY = 'autosave_latest';

  let dbPromise = null;
  let saveTimer = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function setStatus(key) {
    const el = document.getElementById('e3d-status-autosave');
    if (el) el.textContent = I18n.t(key);
  }

  // Ensure window.projectAssets integration bus exists
  function ensureProjectAssets() {
    if (!window.projectAssets) {
      const store = [];
      const subs = new Set();
      window.projectAssets = {
        list(filterType) {
          return filterType ? store.filter((a) => a.type === filterType) : store.slice();
        },
        get(id) {
          return store.find((a) => a.id === id) || null;
        },
        register(asset) {
          const item = Object.assign({
            id: Utils.uid('asset'),
            source: 'editor-3d',
            type: 'image',
            name: 'Asset',
            dataUrl: '',
            width: 512,
            height: 512,
            createdAt: Date.now()
          }, asset);
          const idx = store.findIndex((a) => a.id === item.id);
          if (idx >= 0) store[idx] = item;
          else store.push(item);
          subs.forEach((fn) => { try { fn({ action: 'register', asset: item }); } catch (_) {} });
          Events.emit('projectAssets:updated', item);
          return item;
        },
        subscribe(fn) {
          subs.add(fn);
          return () => subs.delete(fn);
        }
      };
    }
    return window.projectAssets;
  }

  const Persistence = {
    async saveAuto() {
      setStatus('status.autosave_saving');
      try {
        const db = await openDB();
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const payload = {
          id: AUTOSAVE_KEY,
          updatedAt: Date.now(),
          lang: I18n.getLang(),
          state: Utils.deepClone(State.get())
        };
        store.put(payload);
        await new Promise((res, rej) => {
          tx.oncomplete = res;
          tx.onerror = () => rej(tx.error);
        });
        setStatus('status.autosave_saved');
        return true;
      } catch (err) {
        console.warn('[Persistence] AutoSave skipped:', err.message);
        setStatus('status.autosave_ready');
        return false;
      }
    },

    scheduleAutoSave(delay = 1200) {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        Persistence.saveAuto();
      }, delay);
    },

    async restoreAuto() {
      try {
        const db = await openDB();
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const record = await new Promise((res, rej) => {
          const req = store.get(AUTOSAVE_KEY);
          req.onsuccess = () => res(req.result || null);
          req.onerror = () => rej(req.error);
        });
        if (record && record.state && record.state.objects) {
          State.restoreSnapshot(record.state, 'autosave');
          if (record.lang) I18n.setLang(record.lang);
          setStatus('status.autosave_saved');
          return true;
        }
      } catch (err) {
        console.warn('[Persistence] Restore skipped:', err.message);
      }
      return false;
    },

    async clearAuto() {
      try {
        const db = await openDB();
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(AUTOSAVE_KEY);
      } catch (_) {}
    },

    downloadProjectJson() {
      const s = State.get();
      const blob = new Blob([JSON.stringify({ format: 'project-mix-3d', version: 1, state: s }, null, 2)], {
        type: 'application/json'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = s.projectName || 'scene.pm3d';
      a.click();
      URL.revokeObjectURL(url);
    },

    loadProjectFile(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (parsed && parsed.state && parsed.state.objects) {
            State.restoreSnapshot(parsed.state, 'file_open');
          }
        } catch (err) {
          alert('Invalid .pm3d file: ' + err.message);
        }
      };
      reader.readAsText(file);
    },

    // Project-Mix Shared Assets API
    getProjectAssets() {
      const pa = ensureProjectAssets();
      return typeof pa.list === 'function' ? pa.list() : (Array.isArray(pa.items) ? pa.items : []);
    },

    getAssetById(assetId) {
      if (!assetId) return null;
      const pa = ensureProjectAssets();
      if (typeof pa.get === 'function') return pa.get(assetId);
      return Persistence.getProjectAssets().find((a) => a.id === assetId) || null;
    },

    registerImageAsset(name, dataUrl, meta = {}) {
      const pa = ensureProjectAssets();
      const payload = Object.assign({
        id: Utils.uid('pm3d_img'),
        source: 'editor-3d',
        type: 'image',
        name,
        dataUrl,
        createdAt: Date.now()
      }, meta);
      if (typeof pa.register === 'function') return pa.register(payload);
      if (typeof pa.add === 'function') return pa.add(payload);
      if (Array.isArray(pa.items)) {
        pa.items.push(payload);
        return payload;
      }
      return payload;
    },

    openAssetsModal() {
      if (!E3D.UI || !E3D.UI.openModal) return;
      const isJa = I18n.getLang() === 'ja';
      const assets = Persistence.getProjectAssets();
      const activeObj = State.getActiveObject();
      const mat = activeObj && activeObj.materialId ? State.getMaterial(activeObj.materialId) : null;

      const listHtml = assets.length === 0
        ? `<div class="e3d-label-muted" style="padding:12px 0;">${isJa ? '登録された共有アセットはありません。image-editor で登録するか、下のボタンから 3D レンダリング結果を登録してください。' : 'No shared assets registered yet. Register from image-editor or capture 3D render below.'}</div>`
        : assets.map((a) => `
          <div class="e3d-outliner-row" style="height:auto;padding:6px;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              ${a.dataUrl ? `<img src="${a.dataUrl}" alt="" style="width:36px;height:36px;object-fit:cover;border:1px solid #141414;background:#181818;">` : ''}
              <div style="min-width:0;">
                <div style="font-weight:700;color:#fff;">${Utils.escapeHtml(a.name || a.id)}</div>
                <div class="e3d-label-muted">${Utils.escapeHtml(a.source || 'external')} | ${a.type || 'image'}</div>
              </div>
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              ${mat ? `<button type="button" class="e3d-btn e3d-btn-compact" data-pa-apply="albedo" data-id="${a.id}">${isJa ? 'BaseColorへ' : 'To BaseColor'}</button>` : ''}
              ${mat ? `<button type="button" class="e3d-btn e3d-btn-compact" data-pa-apply="normal" data-id="${a.id}">${isJa ? 'Normalへ' : 'To Normal'}</button>` : ''}
              <button type="button" class="e3d-btn e3d-btn-compact" data-pa-apply="world" data-id="${a.id}">${isJa ? 'World背景' : 'To World'}</button>
            </div>
          </div>`).join('');

      const bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid var(--e3d-border);">
            <button type="button" id="e3d-pa-capture-render" class="e3d-btn e3d-btn-primary">${isJa ? '3Dビューを画像登録' : 'Register 3D Render'}</button>
            <button type="button" id="e3d-pa-capture-uv" class="e3d-btn">${isJa ? 'UVレイアウト登録' : 'Register UV Layout'}</button>
            <label class="e3d-btn" style="cursor:pointer;">
              <span>${isJa ? 'ローカル画像追加' : 'Load Local Image'}</span>
              <input type="file" id="e3d-pa-upload" accept="image/*" class="is-hidden">
            </label>
          </div>
          <div style="max-height:280px;overflow-y:auto;border:1px solid var(--e3d-border);background:var(--e3d-bg-base);">
            ${listHtml}
          </div>
        </div>`;

      E3D.UI.openModal(
        isJa ? 'Project-Mix 共通アセット連携 (window.projectAssets)' : 'Project-Mix Shared Assets (window.projectAssets)',
        bodyHtml,
        [{ label: I18n.t('common.close'), action: () => E3D.UI.closeModal() }]
      );

      const modalBody = document.getElementById('e3d-modal-body');
      modalBody.querySelector('#e3d-pa-capture-render')?.addEventListener('click', () => {
        if (E3D.Viewport3D && E3D.Viewport3D.captureImageDataUrl) {
          const dataUrl = E3D.Viewport3D.captureImageDataUrl();
          Persistence.registerImageAsset(`3D_Render_${Date.now()}.png`, dataUrl, { kind: 'render' });
          Persistence.openAssetsModal();
        }
      });
      modalBody.querySelector('#e3d-pa-capture-uv')?.addEventListener('click', () => {
        if (E3D.UVEditor && E3D.UVEditor.exportLayoutToDataUrl) {
          const dataUrl = E3D.UVEditor.exportLayoutToDataUrl(512);
          Persistence.registerImageAsset(`UV_Layout_${Date.now()}.png`, dataUrl, { kind: 'uv_layout' });
          Persistence.openAssetsModal();
        }
      });
      modalBody.querySelector('#e3d-pa-upload')?.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const r = new FileReader();
        r.onload = () => {
          Persistence.registerImageAsset(file.name, String(r.result), { kind: 'texture' });
          Persistence.openAssetsModal();
        };
        r.readAsDataURL(file);
      });
      modalBody.querySelectorAll('[data-pa-apply]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.getAttribute('data-pa-apply');
          const id = btn.getAttribute('data-id');
          State.pushUndo('Assign Project Asset');
          if (mode === 'world') {
            State.get().world.hdriAssetId = id;
            Events.emit('world:changed');
          } else if (mat) {
            if (mode === 'albedo') mat.mapAssetId = id;
            if (mode === 'normal') mat.normalAssetId = id;
            Events.emit('material:changed', { materialId: mat.id });
          }
          E3D.UI.closeModal();
        });
      });
    },

    init() {
      ensureProjectAssets();
      const triggerSave = () => Persistence.scheduleAutoSave(1200);
      Events.on('scene:changed', triggerSave);
      Events.on('object:changed', triggerSave);
      Events.on('material:changed', triggerSave);
      Events.on('world:changed', triggerSave);
      Events.on('history:changed', triggerSave);
      Events.on('projectAssets:updated', () => {
        if (E3D.Shading) E3D.Shading.invalidateTextures();
        Events.emit('material:changed', {});
      });
    }
  };

  E3D.Persistence = Persistence;
})(window.Editor3D);
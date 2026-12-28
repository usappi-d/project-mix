// editor-3d/js/ui/main.js
(function (E3D) {
  'use strict';

  const { Events, State, I18n, Utils } = E3D;

  const UI = {
    openModal(title, bodyHtml, buttons = []) {
      const layer = document.getElementById('e3d-modal-layer');
      const titleEl = document.getElementById('e3d-modal-title');
      const bodyEl = document.getElementById('e3d-modal-body');
      const footerEl = document.getElementById('e3d-modal-footer');
      if (!layer || !titleEl || !bodyEl || !footerEl) return;

      titleEl.textContent = title;
      bodyEl.innerHTML = bodyHtml;
      footerEl.innerHTML = '';

      buttons.forEach((b) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `e3d-btn ${b.primary ? 'e3d-btn-primary' : ''}`;
        btn.textContent = b.label;
        btn.addEventListener('click', () => { if (b.action) b.action(); });
        footerEl.appendChild(btn);
      });

      layer.classList.remove('is-hidden');
    },

    closeModal() {
      document.getElementById('e3d-modal-layer')?.classList.add('is-hidden');
    },

    openUndoHistoryModal() {
      const list = State.getUndoHistory();
      const body = list.length
        ? list.slice().reverse().map((h) => `<div class="e3d-outliner-row"><span>${Utils.escapeHtml(h.label)}</span><span class="e3d-label-muted">${new Date(h.time).toLocaleTimeString()}</span></div>`).join('')
        : `<span class="e3d-label-muted">No Undo History</span>`;
      UI.openModal('Undo History', `<div style="max-height:260px;overflow-y:auto;">${body}</div>`, [
        { label: I18n.t('common.close'), action: UI.closeModal }
      ]);
    },

    openPreferencesModal() {
      const s = State.get();
      const isJa = I18n.getLang() === 'ja';
      UI.openModal(isJa ? '環境設定 (Preferences)' : 'Preferences', `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div class="e3d-prop-row"><span class="e3d-prop-label">Language</span>
            <select id="e3d-pref-lang" class="e3d-select">
              <option value="ja" ${I18n.getLang() === 'ja' ? 'selected' : ''}>日本語 (JA)</option>
              <option value="en" ${I18n.getLang() === 'en' ? 'selected' : ''}>English (EN)</option>
            </select>
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">Undo Steps</span>
            <input type="number" id="e3d-pref-undo" class="e3d-input" value="${s.preferences.undoSteps}" min="8" max="256">
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">IndexedDB</span>
            <button type="button" id="e3d-pref-clear-db" class="e3d-btn">${isJa ? '自動保存データ初期化' : 'Clear AutoSave Data'}</button>
          </div>
        </div>
      `, [
        {
          label: I18n.t('common.apply'),
          primary: true,
          action: () => {
            const lang = document.getElementById('e3d-pref-lang')?.value;
            const steps = Number(document.getElementById('e3d-pref-undo')?.value);
            if (lang) I18n.setLang(lang);
            if (steps) s.preferences.undoSteps = Utils.clamp(steps, 8, 256);
            UI.closeModal();
          }
        },
        { label: I18n.t('common.cancel'), action: UI.closeModal }
      ]);

      document.getElementById('e3d-pref-clear-db')?.addEventListener('click', () => {
        E3D.Persistence?.clearAuto();
        UI.closeModal();
      });
    }
  };

  E3D.UI = UI;

  function syncToolSettingsUI() {
    const s = State.get();
    const modeSel = document.getElementById('e3d-mode-select');
    const editSubs = document.getElementById('e3d-edit-submodes');
    const orientSel = document.getElementById('e3d-orientation-select');
    const pivotSel = document.getElementById('e3d-pivot-select');
    const snapBtn = document.getElementById('e3d-snap-toggle');
    const snapSel = document.getElementById('e3d-snap-target');
    const propBtn = document.getElementById('e3d-prop-toggle');
    const propSel = document.getElementById('e3d-prop-falloff');
    const ovlBtn = document.getElementById('e3d-btn-overlays');
    const xrayBtn = document.getElementById('e3d-btn-xray');

    if (modeSel) modeSel.value = s.mode;
    if (editSubs) editSubs.classList.toggle('is-hidden', s.mode !== 'edit');
    document.querySelectorAll('[data-mesh-mode]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-mesh-mode') === s.meshSubMode);
    });
    if (orientSel) orientSel.value = s.orientation;
    if (pivotSel) pivotSel.value = s.pivot;
    if (snapBtn) snapBtn.classList.toggle('is-active', s.snap.enabled);
    if (snapSel) snapSel.value = s.snap.target;
    if (propBtn) propBtn.classList.toggle('is-active', s.proportional.enabled);
    if (propSel) propSel.value = s.proportional.falloff;
    if (ovlBtn) ovlBtn.classList.toggle('is-active', s.viewport.overlays);
    if (xrayBtn) xrayBtn.classList.toggle('is-active', s.viewport.xray);

    document.querySelectorAll('[data-shading]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-shading') === s.viewport.shading);
    });
  }

  function bindGlobalUI() {
    document.getElementById('e3d-btn-lang')?.addEventListener('click', () => I18n.toggleLang());
    document.getElementById('e3d-btn-assets')?.addEventListener('click', () => E3D.Persistence?.openAssetsModal());
    document.getElementById('e3d-btn-extensions')?.addEventListener('click', () => E3D.Extensions?.openSlot('cycles'));

    document.getElementById('e3d-modal-close')?.addEventListener('click', UI.closeModal);
    document.getElementById('e3d-modal-backdrop')?.addEventListener('click', UI.closeModal);

    document.getElementById('e3d-mode-select')?.addEventListener('change', (e) => State.setMode(e.target.value));
    document.querySelectorAll('[data-mesh-mode]').forEach((btn) => {
      btn.addEventListener('click', () => State.setMeshSubMode(btn.getAttribute('data-mesh-mode')));
    });

    document.getElementById('e3d-orientation-select')?.addEventListener('change', (e) => {
      State.get().orientation = e.target.value;
    });
    document.getElementById('e3d-pivot-select')?.addEventListener('change', (e) => {
      State.get().pivot = e.target.value;
    });
    document.getElementById('e3d-snap-toggle')?.addEventListener('click', () => {
      State.get().snap.enabled = !State.get().snap.enabled;
      syncToolSettingsUI();
    });
    document.getElementById('e3d-snap-target')?.addEventListener('change', (e) => {
      State.get().snap.target = e.target.value;
    });
    document.getElementById('e3d-prop-toggle')?.addEventListener('click', () => {
      State.get().proportional.enabled = !State.get().proportional.enabled;
      syncToolSettingsUI();
    });
    document.getElementById('e3d-prop-falloff')?.addEventListener('change', (e) => {
      State.get().proportional.falloff = e.target.value;
    });

    document.getElementById('e3d-btn-overlays')?.addEventListener('click', () => {
      State.get().viewport.overlays = !State.get().viewport.overlays;
      Events.emit('viewport:changed');
    });
    document.getElementById('e3d-btn-xray')?.addEventListener('click', () => {
      State.get().viewport.xray = !State.get().viewport.xray;
      Events.emit('viewport:changed');
    });
    document.querySelectorAll('[data-shading]').forEach((btn) => {
      btn.addEventListener('click', () => {
        State.get().viewport.shading = btn.getAttribute('data-shading');
        Events.emit('viewport:changed');
      });
    });

    document.querySelectorAll('[data-vp-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-vp-action');
        if (act === 'camera') E3D.Viewport3D?.setPresetView('camera');
        if (act === 'ortho') {
          State.get().viewport.ortho = !State.get().viewport.ortho;
          btn.textContent = State.get().viewport.ortho ? 'ORTHO' : 'PERSP';
          Events.emit('viewport:changed');
        }
        if (act === 'quad') {
          State.get().viewport.quadView = !State.get().viewport.quadView;
        }
      });
    });

    Events.on('mode:changed', syncToolSettingsUI);
    Events.on('meshSubMode:changed', syncToolSettingsUI);
    Events.on('viewport:changed', syncToolSettingsUI);
    Events.on('toolsettings:refresh', syncToolSettingsUI);
    Events.on('state:restored', syncToolSettingsUI);
  }

  async function bootstrap() {
    I18n.apply(document);
    if (E3D.Persistence) {
      E3D.Persistence.init();
      await E3D.Persistence.restoreAuto();
    }
    if (E3D.Viewport3D) E3D.Viewport3D.init();
    if (E3D.MeshEdit) E3D.MeshEdit.init();
    if (E3D.SculptPaint) E3D.SculptPaint.init();
    if (E3D.Outliner) E3D.Outliner.init();
    if (E3D.Properties) E3D.Properties.init();
    if (E3D.UVEditor) E3D.UVEditor.init();
    if (E3D.NodeEditor) E3D.NodeEditor.init();
    if (E3D.Timeline) E3D.Timeline.init();
    if (E3D.Rigging) E3D.Rigging.init();
    if (E3D.Workspace) E3D.Workspace.init();
    if (E3D.Controls) E3D.Controls.init();

    bindGlobalUI();
    syncToolSettingsUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window.Editor3D);
// editor-3d/js/ui/workspace.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;

  // All toolbar SVGs strictly use 18x18 viewBox matching image-editor
  const TOOLS_BY_MODE = {
    object: [
      { id: 'select_box', i18n: 'tool.select_box', svg: '<rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 2"/>' },
      { id: 'cursor',     i18n: 'tool.cursor',     svg: '<circle cx="9" cy="9" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 2v14M2 9h14" stroke="currentColor" stroke-width="1.2"/>' },
      { id: 'move',       i18n: 'tool.move',       svg: '<path d="M9 2v14M2 9h14M9 2L6.8 4.2M9 2l2.2 2.2M9 16l-2.2-2.2M9 16l2.2-2.2M2 9l2.2-2.2M2 9l2.2 2.2M16 9l-2.2-2.2M16 9l-2.2 2.2" fill="none" stroke="currentColor" stroke-width="1.3"/>' },
      { id: 'rotate',     i18n: 'tool.rotate',     svg: '<path d="M14 6.5A5.5 5.5 0 1 0 14.5 10.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11.5 6.5H14.5V3.5" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'scale',      i18n: 'tool.scale',      svg: '<rect x="3" y="8" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 8l5-5M11.5 3H15v3.5" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'transform',  i18n: 'tool.transform',  svg: '<circle cx="9" cy="9" r="5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 1.5v15M1.5 9h15" stroke="currentColor" stroke-width="1.2"/>' }
    ],
    edit: [
      { id: 'select_box', i18n: 'tool.select_box', svg: '<rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 2"/>' },
      { id: 'move',       i18n: 'tool.move',       svg: '<path d="M9 2v14M2 9h14" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'extrude',    i18n: 'tool.extrude',    svg: '<rect x="3" y="9" width="12" height="6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 9V3h7v6" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'inset',      i18n: 'tool.inset',      svg: '<rect x="2.5" y="2.5" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="5.8" y="5.8" width="6.4" height="6.4" fill="none" stroke="currentColor" stroke-width="1.3"/>' },
      { id: 'bevel',      i18n: 'tool.bevel',      svg: '<polygon points="3,7 7,3 15,3 15,15 3,15" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'loopcut',    i18n: 'tool.loopcut',    svg: '<rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 3v12" stroke="#e89030" stroke-width="1.6"/>' }
    ],
    sculpt: [
      { id: 'sculpt_draw',    ja: 'ドロー',     en: 'Draw',    svg: '<circle cx="9" cy="9" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
      { id: 'sculpt_clay',    ja: 'クレイ',     en: 'Clay',    svg: '<rect x="3" y="6" width="12" height="6" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
      { id: 'sculpt_inflate', ja: '膨張',       en: 'Inflate', svg: '<circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 1.5"/>' },
      { id: 'sculpt_smooth',  ja: 'スムーズ',   en: 'Smooth',  svg: '<path d="M2.5 11.5c3.5-5 9.5-5 13 0" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
      { id: 'sculpt_flatten', ja: 'フラット化', en: 'Flatten', svg: '<path d="M2.5 10h13" stroke="currentColor" stroke-width="1.8"/>' },
      { id: 'sculpt_grab',    ja: 'グラブ',     en: 'Grab',    svg: '<path d="M4.5 12.5l9-7M10 5.5h3.5V9" fill="none" stroke="currentColor" stroke-width="1.5"/>' }
    ]
  };

  let activeSidebarTab = 'item';

  function ja() {
    return I18n.getLang() === 'ja';
  }

  function svg18(pathData) {
    return `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${pathData}</svg>`;
  }

  function renderToolbar() {
    const list = document.getElementById('e3d-toolbar-list');
    if (!list) return;
    const s = State.get();
    const tools = TOOLS_BY_MODE[s.mode] || TOOLS_BY_MODE.object;

    let activeTitle = '';
    list.innerHTML = tools.map((t) => {
      const title = t.i18n ? I18n.t(t.i18n) : (ja() ? t.ja : t.en);
      if (s.activeTool === t.id) activeTitle = title;
      return `
        <button type="button" class="tool-btn ${s.activeTool === t.id ? 'active' : ''}"
                data-tool-id="${t.id}" title="${title}">
          ${svg18(t.svg)}
        </button>`;
    }).join('');

    const lbl = document.getElementById('e3d-active-tool-label');
    if (lbl && activeTitle) lbl.textContent = activeTitle;

    list.querySelectorAll('[data-tool-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.getAttribute('data-tool-id');
        State.setTool(tid);
        if (tid === 'extrude' && E3D.MeshEdit) E3D.MeshEdit.beginModalExtrude();
        if (tid === 'inset' && E3D.MeshEdit) E3D.MeshEdit.beginModalInset();
        if (tid === 'bevel' && E3D.MeshEdit) E3D.MeshEdit.beginModalBevel();
        if (tid === 'loopcut' && E3D.MeshEdit) E3D.MeshEdit.subdivide(1);
        if (tid.startsWith('sculpt_') && E3D.SculptPaint) {
          E3D.SculptPaint.getSettings().activeBrush = tid.replace('sculpt_', '');
        }
        renderToolbar();
      });
    });
  }

  function renderSidebar() {
    const content = document.getElementById('e3d-sidebar-content');
    if (!content) return;
    const s = State.get();
    const active = State.getActiveObject();

    if (activeSidebarTab === 'item') {
      if (!active) {
        content.innerHTML = `<span class="e3d-label-muted">${ja() ? '選択なし' : 'No Active Object'}</span>`;
        return;
      }
      content.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:5px;">
          <div style="font-weight:700;">${Utils.escapeHtml(active.name)}</div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '位置 X/Y/Z' : 'Loc X/Y/Z'}</span>
            <span class="e3d-label-muted">${active.location.map((n) => Utils.formatNumber(n, 2)).join(', ')}</span>
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '回転 X/Y/Z' : 'Rot X/Y/Z'}</span>
            <span class="e3d-label-muted">${active.rotation.map((n) => Utils.formatNumber(n, 1)).join(', ')}</span>
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'スケール' : 'Scale'}</span>
            <span class="e3d-label-muted">${active.scale.map((n) => Utils.formatNumber(n, 2)).join(', ')}</span>
          </div>
        </div>`;
    } else if (activeSidebarTab === 'tool') {
      if (s.mode === 'sculpt' && E3D.SculptPaint) {
        const bs = E3D.SculptPaint.getSettings();
        content.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:6px;">
            <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'ブラシ' : 'Brush'}</span><span>${bs.activeBrush}</span></div>
            <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '半径' : 'Radius'}</span>
              <input type="range" id="e3d-sb-radius" min="0.1" max="3.0" step="0.05" value="${bs.radius}">
            </div>
            <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '強さ' : 'Strength'}</span>
              <input type="range" id="e3d-sb-str" min="0.05" max="1.0" step="0.05" value="${bs.strength}">
            </div>
            <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'ミラー対称' : 'Mirror'}</span>
              <div style="display:flex;gap:6px;">
                <label><input type="checkbox" id="e3d-sb-mx" ${bs.mirrorX ? 'checked' : ''}> X</label>
                <label><input type="checkbox" id="e3d-sb-my" ${bs.mirrorY ? 'checked' : ''}> Y</label>
              </div>
            </div>
            <button type="button" id="e3d-sb-remesh" class="e3d-btn e3d-btn-compact">${ja() ? 'ボクセルリメッシュ (細分化)' : 'Voxel Remesh (Subdiv)'}</button>
          </div>`;
        content.querySelector('#e3d-sb-radius')?.addEventListener('input', (e) => { bs.radius = Number(e.target.value); });
        content.querySelector('#e3d-sb-str')?.addEventListener('input', (e) => { bs.strength = Number(e.target.value); });
        content.querySelector('#e3d-sb-mx')?.addEventListener('change', (e) => { bs.mirrorX = e.target.checked; });
        content.querySelector('#e3d-sb-my')?.addEventListener('change', (e) => { bs.mirrorY = e.target.checked; });
        content.querySelector('#e3d-sb-remesh')?.addEventListener('click', () => E3D.SculptPaint.voxelRemesh(1));
      } else {
        content.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:5px;">
            <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'ツール' : 'Active Tool'}</span><span>${s.activeTool}</span></div>
            <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '座標軸' : 'Orientation'}</span><span>${I18n.t('orient.' + s.orientation)}</span></div>
            <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'ピボット' : 'Pivot'}</span><span>${I18n.t('pivot.' + s.pivot)}</span></div>
          </div>`;
      }
    } else {
      content.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:5px;">
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '焦点距離 mm' : 'Focal mm'}</span>
            <input type="number" id="e3d-sb-focal" class="e3d-input" value="${s.viewport.focalLength}">
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">3D Cursor</span>
            <span class="e3d-label-muted">${s.cursor.location.map((n) => Utils.formatNumber(n, 2)).join(', ')}</span>
          </div>
          <label><input type="checkbox" id="e3d-sb-faceorient" ${s.viewport.faceOrientation ? 'checked' : ''}> ${ja() ? '面の向き (表:青 / 裏:赤)' : 'Face Orientation'}</label>
          <label><input type="checkbox" id="e3d-sb-wire" ${s.viewport.showWireframe ? 'checked' : ''}> ${ja() ? 'ワイヤーフレーム重畳' : 'Wireframe Overlay'}</label>
          <label><input type="checkbox" id="e3d-sb-norms" ${s.viewport.showNormals ? 'checked' : ''}> ${ja() ? '編集モード法線表示' : 'Edit Normals'}</label>
        </div>`;
      content.querySelector('#e3d-sb-focal')?.addEventListener('change', (e) => {
        s.viewport.focalLength = Number(e.target.value) || 50;
        Events.emit('viewport:changed');
      });
      content.querySelector('#e3d-sb-faceorient')?.addEventListener('change', (e) => {
        s.viewport.faceOrientation = e.target.checked;
        Events.emit('viewport:changed');
      });
      content.querySelector('#e3d-sb-wire')?.addEventListener('change', (e) => {
        s.viewport.showWireframe = e.target.checked;
        Events.emit('viewport:changed');
      });
      content.querySelector('#e3d-sb-norms')?.addEventListener('change', (e) => {
        s.viewport.showNormals = e.target.checked;
        Events.emit('viewport:changed');
      });
    }
  }

  function renderLastOp(op) {
    const box = document.getElementById('e3d-last-op');
    const titleEl = document.getElementById('e3d-last-op-title');
    const bodyEl = document.getElementById('e3d-last-op-body');
    if (!box || !titleEl || !bodyEl) return;
    if (!op) {
      box.classList.add('is-hidden');
      return;
    }
    box.classList.remove('is-hidden');
    titleEl.textContent = op.title || I18n.t('last_op.title');
    const entries = Object.entries(op.params || {});
    bodyEl.innerHTML = entries.length
      ? entries.map(([k, v]) => `<div class="e3d-prop-row"><span class="e3d-prop-label">${k}</span><span class="e3d-label-muted">${Array.isArray(v) ? v.map((n) => Utils.formatNumber(n, 2)).join(', ') : v}</span></div>`).join('')
      : `<span class="e3d-label-muted">${ja() ? '実行完了' : 'Executed'}</span>`;
  }

  function mountEditorInArea(areaId, editorType) {
    if (areaId === 'secondary') {
      const body = document.getElementById('secondary-area-body');
      if (!body) return;
      if (editorType === 'uv' && E3D.UVEditor) E3D.UVEditor.mount(body);
      else if (editorType === 'shader' && E3D.NodeEditor) E3D.NodeEditor.mount(body, 'shader');
      else if (editorType === 'image') {
        const imgUrl = E3D.Viewport3D ? E3D.Viewport3D.captureImageDataUrl() : '';
        body.innerHTML = `
          <div style="display:flex;flex-direction:column;height:100%;background:var(--bg-canvas-outer);">
            <div style="padding:4px 6px;background:var(--bg-surface-header);border-bottom:1px solid var(--border-subtle);display:flex;gap:6px;align-items:center;">
              <span class="e3d-label-muted">${ja() ? '画像エディタ / レンダースロット 1' : 'Image Editor / Render Slot 1'}</span>
              <button type="button" class="e3d-btn e3d-btn-compact" id="e3d-img-refresh">${ja() ? 'ビューを撮影' : 'Capture View'}</button>
            </div>
            <div style="flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;">
              <img id="e3d-img-preview" src="${imgUrl}" alt="Slot" style="max-width:100%;max-height:100%;object-fit:contain;">
            </div>
          </div>`;
        body.querySelector('#e3d-img-refresh')?.addEventListener('click', () => {
          const img = body.querySelector('#e3d-img-preview');
          if (img && E3D.Viewport3D) img.src = E3D.Viewport3D.captureImageDataUrl();
        });
      }
    } else if (areaId === 'bottom') {
      const body = document.getElementById('bottom-area-body');
      const pbControls = document.getElementById('e3d-playback-controls');
      if (!body) return;
      const isTime = ['timeline', 'dopesheet', 'graph'].includes(editorType);
      if (pbControls) pbControls.classList.toggle('is-hidden', !isTime);

      if (isTime && E3D.Timeline) {
        E3D.Timeline.mount(body, editorType);
      } else if (['shader', 'geonodes', 'compositor'].includes(editorType) && E3D.NodeEditor) {
        E3D.NodeEditor.mount(body, editorType);
      }
    }
  }

  function applyWorkspacePreset(wsId) {
    const preset = E3D.CONST.WORKSPACES[wsId];
    if (!preset) return;
    State.get().workspace = wsId;
    document.querySelectorAll('.e3d-ws-tab').forEach((t) => {
      t.classList.toggle('is-active', t.getAttribute('data-ws') === wsId);
    });

    const secArea = document.getElementById('area-secondary');
    const secSplit = document.getElementById('splitter-secondary');
    if (preset.secondary) {
      secArea?.classList.remove('is-hidden');
      secSplit?.classList.remove('is-hidden');
      const sel = document.querySelector('.e3d-editor-switcher[data-area="secondary"]');
      if (sel) sel.value = preset.secondary;
      mountEditorInArea('secondary', preset.secondary);
    } else {
      secArea?.classList.add('is-hidden');
      secSplit?.classList.add('is-hidden');
    }

    const botArea = document.getElementById('area-bottom');
    const botSplit = document.getElementById('splitter-bottom');
    if (preset.bottom === 'none') {
      botArea?.classList.add('is-hidden');
      botSplit?.classList.add('is-hidden');
    } else {
      botArea?.classList.remove('is-hidden');
      botSplit?.classList.remove('is-hidden');
      const sel = document.querySelector('.e3d-editor-switcher[data-area="bottom"]');
      if (sel) sel.value = preset.bottom;
      mountEditorInArea('bottom', preset.bottom);
    }

    if (preset.mode) State.setMode(preset.mode);
    if (preset.shading) {
      State.get().viewport.shading = preset.shading;
      Events.emit('viewport:changed');
    }
  }

  function initSplitters() {
    let activeSplit = null;
    document.querySelectorAll('.e3d-splitter').forEach((sp) => {
      sp.addEventListener('mousedown', (e) => {
        e.preventDefault();
        activeSplit = { type: sp.getAttribute('data-split'), el: sp, startX: e.clientX, startY: e.clientY };
        sp.classList.add('is-dragging');
      });
    });

    window.addEventListener('mousemove', (e) => {
      if (!activeSplit) return;
      if (activeSplit.type === 'right') {
        const colR = document.getElementById('right-dock');
        if (colR) colR.style.width = `${Utils.clamp(window.innerWidth - e.clientX, 240, 520)}px`;
      } else if (activeSplit.type === 'bottom') {
        const bot = document.getElementById('area-bottom');
        if (bot) bot.style.flexBasis = `${Utils.clamp(window.innerHeight - e.clientY - 24, 80, 480)}px`;
      } else if (activeSplit.type === 'props') {
        const outliner = document.getElementById('area-outliner');
        const colR = document.getElementById('right-dock');
        if (outliner && colR) {
          const rect = colR.getBoundingClientRect();
          outliner.style.flexBasis = `${Utils.clamp(e.clientY - rect.top, 90, rect.height - 140)}px`;
        }
      } else if (activeSplit.type === 'secondary') {
        const sec = document.getElementById('area-secondary');
        const tb = document.getElementById('tool-bar');
        const tbW = tb && !tb.classList.contains('is-hidden') ? tb.offsetWidth : 0;
        if (sec) sec.style.flex = `0 0 ${Utils.clamp(e.clientX - tbW, 200, 700)}px`;
      }
      window.dispatchEvent(new Event('resize'));
    });

    window.addEventListener('mouseup', () => {
      if (activeSplit) activeSplit.el.classList.remove('is-dragging');
      activeSplit = null;
    });
  }

  const Workspace = {
    applyWorkspacePreset,
    renderToolbar,
    renderSidebar,

    toggleToolbar() {
      document.getElementById('tool-bar')?.classList.toggle('is-hidden');
      window.dispatchEvent(new Event('resize'));
    },
    toggleSidebar() {
      document.getElementById('e3d-sidebar')?.classList.toggle('is-collapsed');
      renderSidebar();
    },
    toggleMaximize(areaId = 'main') {
      const el = document.querySelector(`.e3d-area[data-area-id="${areaId}"]`);
      if (el) el.classList.toggle('is-maximized');
      window.dispatchEvent(new Event('resize'));
    },

    init() {
      initSplitters();

      document.getElementById('e3d-toolbar-cols-toggle')?.addEventListener('click', () => {
        const tb = document.getElementById('tool-bar');
        const btn = document.getElementById('e3d-toolbar-cols-toggle');
        if (!tb) return;
        const two = tb.classList.toggle('two-cols');
        if (btn) btn.textContent = two ? '|' : '||';
        window.dispatchEvent(new Event('resize'));
      });

      document.querySelectorAll('.e3d-ws-tab').forEach((btn) => {
        btn.addEventListener('click', () => applyWorkspacePreset(btn.getAttribute('data-ws')));
      });

      document.querySelectorAll('.e3d-editor-switcher').forEach((sel) => {
        sel.addEventListener('change', () => mountEditorInArea(sel.getAttribute('data-area'), sel.value));
      });

      document.querySelectorAll('[data-action="area-maximize"]').forEach((btn) => {
        btn.addEventListener('click', () => Workspace.toggleMaximize(btn.getAttribute('data-area')));
      });

      document.querySelectorAll('.e3d-sb-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          activeSidebarTab = tab.getAttribute('data-sb-tab');
          document.querySelectorAll('.e3d-sb-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
          renderSidebar();
        });
      });

      Events.on('mode:changed', renderToolbar);
      Events.on('tool:changed', renderToolbar);
      Events.on('selection:changed', renderSidebar);
      Events.on('object:changed', renderSidebar);
      Events.on('lastop:changed', renderLastOp);
      Events.on('i18n:changed', () => { renderToolbar(); renderSidebar(); });

      renderToolbar();
      renderSidebar();
    }
  };

  E3D.Workspace = Workspace;
})(window.Editor3D);
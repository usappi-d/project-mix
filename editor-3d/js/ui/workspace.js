// editor-3d/js/ui/workspace.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;

  const activeSub = {
    select: 'select_box',
    scale: 'scale',
    add: 'add_cube',
    extrude: 'extrude',
    loopcut: 'loopcut',
    knife: 'knife',
    smooth: 'smooth',
    slide: 'edge_slide',
    shrink: 'shrink_fatten',
    shear: 'shear'
  };

  const TOOL_GROUPS_OBJECT = [
    { group: 'select', items: [
      { id: 'select_box', ja: 'ボックス選択', en: 'Select Box', svg: '<rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 2"/>' },
      { id: 'select_circle', ja: 'サークル選択', en: 'Select Circle', svg: '<circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 2"/>' },
      { id: 'select_lasso', ja: '投げ縄選択', en: 'Select Lasso', svg: '<path d="M5 12C3 8 7 3 12 5c3 1 3 7-1 8-2.5.7-4.5 0-6-1z" fill="none" stroke="currentColor" stroke-width="1.4"/>' }
    ]},
    { id: 'cursor', ja: '3Dカーソル', en: '3D Cursor', svg: '<circle cx="9" cy="9" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 2v14M2 9h14" stroke="currentColor" stroke-width="1.2"/>' },
    { id: 'move', ja: '移動 [G]', en: 'Move [G]', svg: '<path d="M9 2v14M2 9h14M9 2L6.8 4.2M9 2l2.2 2.2M9 16l-2.2-2.2M9 16l2.2-2.2M2 9l2.2-2.2M2 9l2.2 2.2M16 9l-2.2-2.2M16 9l-2.2 2.2" fill="none" stroke="currentColor" stroke-width="1.3"/>' },
    { id: 'rotate', ja: '回転 [R]', en: 'Rotate [R]', svg: '<path d="M14 6.5A5.5 5.5 0 1 0 14.5 10.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11.5 6.5H14.5V3.5" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
    { group: 'scale', items: [
      { id: 'scale', ja: '拡大縮小 [S]', en: 'Scale [S]', svg: '<rect x="3" y="8" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 8l5-5M11.5 3H15v3.5" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'scale_cage', ja: 'スケールケージ', en: 'Scale Cage', svg: '<rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="6" y="6" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.2"/>' }
    ]},
    { id: 'transform', ja: 'トランスフォーム', en: 'Transform', svg: '<circle cx="9" cy="9" r="5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 1.5v15M1.5 9h15" stroke="currentColor" stroke-width="1.2"/>' },
    { id: 'annotate', ja: 'アノテーション', en: 'Annotate', svg: '<path d="M3 15l3-1 8-8-2-2-8 8-1 3z" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
    { id: 'measure', ja: '計測 (クリック2点)', en: 'Measure', svg: '<path d="M3 14L14 3M6 11l1.5 1.5M9 8l1.5 1.5M12 5l1.5 1.5" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
    { group: 'add', items: [
      { id: 'add_cube', ja: '立方体追加', en: 'Add Cube', svg: '<polygon points="9,2 15,5.5 15,12.5 9,16 3,12.5 3,5.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 9v7M9 9l6-3.5M9 9L3 5.5" stroke="currentColor" stroke-width="1.2"/>' },
      { id: 'add_cone', ja: '円錐追加', en: 'Add Cone', svg: '<polygon points="9,2 15,14 3,14" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'add_cylinder', ja: '円柱追加', en: 'Add Cylinder', svg: '<ellipse cx="9" cy="4.5" rx="5.5" ry="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 4.5v9c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2v-9" fill="none" stroke="currentColor" stroke-width="1.3"/>' },
      { id: 'add_uv_sphere', ja: 'UV球追加', en: 'Add UV Sphere', svg: '<circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" stroke-width="1.4"/><ellipse cx="9" cy="9" rx="6" ry="2.2" fill="none" stroke="currentColor" stroke-width="1.1"/>' },
      { id: 'add_ico_sphere', ja: 'ICO球追加', en: 'Add Ico Sphere', svg: '<polygon points="9,2 15,7 13,15 5,15 3,7" fill="none" stroke="currentColor" stroke-width="1.4"/>' }
    ]}
  ];

  const TOOL_GROUPS_EDIT = [
    ...TOOL_GROUPS_OBJECT,
    { group: 'extrude', items: [
      { id: 'extrude', ja: '押し出し (矢印ドラッグ)', en: 'Extrude Region', svg: '<rect x="3" y="9" width="12" height="6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 9V3h7v6" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'extrude_normals', ja: '法線に沿って押し出し', en: 'Extrude Along Normals', svg: '<path d="M4 14l5-9 5 9M9 5V2" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'extrude_individual', ja: '個別に押し出し', en: 'Extrude Individual', svg: '<rect x="3" y="5" width="4.5" height="9" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="10.5" y="5" width="4.5" height="9" fill="none" stroke="currentColor" stroke-width="1.3"/>' },
      { id: 'extrude_cursor', ja: 'カーソルへ押し出し', en: 'Extrude to Cursor', svg: '<path d="M3 14L13 4M10 4h3v3" fill="none" stroke="currentColor" stroke-width="1.4"/>' }
    ]},
    { id: 'inset', ja: '面の差し込み (黄色ハンドルドラッグ)', en: 'Inset Faces', svg: '<rect x="2.5" y="2.5" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="5.8" y="5.8" width="6.4" height="6.4" fill="none" stroke="currentColor" stroke-width="1.3"/>' },
    { id: 'bevel', ja: 'ベベル (黄色ハンドルドラッグ)', en: 'Bevel', svg: '<polygon points="3,7 7,3 15,3 15,15 3,15" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
    { group: 'loopcut', items: [
      { id: 'loopcut', ja: 'ループカット (2段階クリック)', en: 'Loop Cut', svg: '<rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 3v12" stroke="#e89030" stroke-width="1.6"/>' },
      { id: 'offset_loopcut', ja: 'オフセットループカット', en: 'Offset Edge Loop Cut', svg: '<rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6.5 3v12M11.5 3v12" stroke="#e89030" stroke-width="1.4"/>' }
    ]},
    { group: 'knife', items: [
      { id: 'knife', ja: 'ナイフ (2段階クリック)', en: 'Knife', svg: '<path d="M3 15L14 4l1.5 1.5L4.5 16.5z" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'bisect', ja: '二等分 (2段階クリック)', en: 'Bisect', svg: '<rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2 12L16 6" stroke="#ff5555" stroke-width="1.5"/>' }
    ]},
    { id: 'poly_build', ja: 'ポリビルド', en: 'Poly Build', svg: '<polygon points="3,4 11,3 14,13 4,14" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="14" cy="13" r="1.5" fill="#e89030"/>' },
    { id: 'spin', ja: 'スピン (ハンドルドラッグ)', en: 'Spin', svg: '<path d="M13 13A5.5 5.5 0 1 1 9 3.5" fill="none" stroke="currentColor" stroke-width="1.5"/><polygon points="9,2 12,4 9,6" fill="currentColor"/>' },
    { group: 'smooth', items: [
      { id: 'smooth', ja: 'スムーズ (ハンドルドラッグ)', en: 'Smooth', svg: '<path d="M2.5 11.5c3.5-5 9.5-5 13 0" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
      { id: 'randomize', ja: 'ランダム化 (ハンドルドラッグ)', en: 'Randomize', svg: '<path d="M2 12l3-6 4 7 4-8 3 6" fill="none" stroke="currentColor" stroke-width="1.4"/>' }
    ]},
    { group: 'slide', items: [
      { id: 'edge_slide', ja: '辺スライド (ドラッグ)', en: 'Edge Slide', svg: '<path d="M3 14L15 4M6 12l4-8" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'vertex_slide', ja: '頂点スライド (ドラッグ)', en: 'Vertex Slide', svg: '<path d="M3 14L15 4" stroke="currentColor" stroke-width="1.4"/><circle cx="9" cy="9" r="2.2" fill="#e89030"/>' }
    ]},
    { group: 'shrink', items: [
      { id: 'shrink_fatten', ja: '膨張 / 収縮 (ハンドルドラッグ)', en: 'Shrink/Fatten', svg: '<rect x="5" y="5" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M9 2v3M9 13v3M2 9h3M13 9h3" stroke="currentColor" stroke-width="1.3"/>' },
      { id: 'push_pull', ja: 'プッシュ / プル (ドラッグ)', en: 'Push/Pull', svg: '<path d="M3 9h12M6 6L3 9l3 3M12 6l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.4"/>' }
    ]},
    { group: 'shear', items: [
      { id: 'shear', ja: 'シアー (ハンドルドラッグ)', en: 'Shear', svg: '<polygon points="6,4 15,4 12,14 3,14" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
      { id: 'to_sphere', ja: '球体化 (ハンドルドラッグ)', en: 'To Sphere', svg: '<circle cx="9" cy="9" r="5.8" fill="none" stroke="currentColor" stroke-width="1.4"/>' }
    ]},
    { id: 'rip', ja: '切り裂き (ハンドルドラッグ)', en: 'Rip Region', svg: '<path d="M4 3l4 6-3 6M14 3l-4 6 3 6" fill="none" stroke="currentColor" stroke-width="1.4"/>' }
  ];

  const TOOL_GROUPS_SCULPT = [
    { id: 'sculpt_draw',    ja: 'ドロー',     en: 'Draw',    svg: '<circle cx="9" cy="9" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
    { id: 'sculpt_clay',    ja: 'クレイ',     en: 'Clay',    svg: '<rect x="3" y="6" width="12" height="6" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
    { id: 'sculpt_inflate', ja: '膨張',       en: 'Inflate', svg: '<circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 1.5"/>' },
    { id: 'sculpt_smooth',  ja: 'スムーズ',   en: 'Smooth',  svg: '<path d="M2.5 11.5c3.5-5 9.5-5 13 0" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
    { id: 'sculpt_flatten', ja: 'フラット化', en: 'Flatten', svg: '<path d="M2.5 10h13" stroke="currentColor" stroke-width="1.8"/>' },
    { id: 'sculpt_grab',    ja: 'グラブ',     en: 'Grab',    svg: '<path d="M4.5 12.5l9-7M10 5.5h3.5V9" fill="none" stroke="currentColor" stroke-width="1.5"/>' }
  ];

  let activeSidebarTab = 'item';

  function ja() {
    return I18n.getLang() === 'ja';
  }

  function svg18(pathData, hasSub = false) {
    const tri = hasSub ? '<polygon points="14,17 17,14 17,17" fill="currentColor" opacity="0.75"/>' : '';
    return `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${pathData}${tri}</svg>`;
  }

  function openSubToolPopup(btnEl, entry) {
    if (!entry.items || !E3D.Controls || !E3D.Controls.openDropdown) return;
    const r = btnEl.getBoundingClientRect();
    const ddItems = entry.items.map((it) => ({
      label: ja() ? it.ja : it.en,
      action: () => {
        activeSub[entry.group] = it.id;
        State.setTool(it.id);
        renderToolbar();
      }
    }));
    E3D.Controls.openDropdown(r.right + 2, r.top, ddItems, r);
  }

  function renderToolbar() {
    const list = document.getElementById('e3d-toolbar-list');
    if (!list) return;
    const s = State.get();
    const rawList = s.mode === 'edit'
      ? TOOL_GROUPS_EDIT
      : (s.mode === 'sculpt' ? TOOL_GROUPS_SCULPT : TOOL_GROUPS_OBJECT);

    let activeTitle = '';
    const resolved = rawList.map((entry) => {
      if (entry.group) {
        const curId = activeSub[entry.group] || entry.items[0].id;
        const item = entry.items.find((x) => x.id === curId) || entry.items[0];
        return { entry, item, hasSub: true };
      }
      return { entry, item: entry, hasSub: false };
    });

    list.innerHTML = resolved.map(({ item, hasSub }) => {
      const title = ja() ? item.ja : item.en;
      if (s.activeTool === item.id) activeTitle = title;
      const tip = hasSub ? `${title} (${ja() ? '右クリック/長押しで切替' : 'RMB/Hold for sub-tools'})` : title;
      return `
        <button type="button" class="tool-btn ${s.activeTool === item.id ? 'active' : ''}"
                data-tool-id="${item.id}" title="${tip}">
          ${svg18(item.svg, hasSub)}
        </button>`;
    }).join('');

    const lbl = document.getElementById('e3d-active-tool-label');
    if (lbl && activeTitle) lbl.textContent = activeTitle;

    list.querySelectorAll('[data-tool-id]').forEach((btn, idx) => {
      const { entry, item, hasSub } = resolved[idx];
      let holdTimer = null;
      let held = false;

      btn.addEventListener('mousedown', (e) => {
        if (e.button === 0 && hasSub) {
          held = false;
          holdTimer = setTimeout(() => {
            held = true;
            openSubToolPopup(btn, entry);
          }, 340);
        }
      });
      btn.addEventListener('mouseup', () => {
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      });
      btn.addEventListener('contextmenu', (e) => {
        if (hasSub) {
          e.preventDefault();
          e.stopPropagation();
          openSubToolPopup(btn, entry);
        }
      });
      btn.addEventListener('click', () => {
        if (held) return;
        // Selecting a tool ONLY switches active tool & displays its viewport gizmo/handle (never mutates mesh immediately)
        State.setTool(item.id);
        if (item.id.startsWith('sculpt_') && E3D.SculptPaint) {
          E3D.SculptPaint.getSettings().activeBrush = item.id.replace('sculpt_', '');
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
            <span class="e3d-label-muted">${active.location.map((n) => Utils.formatNumber(n, 3)).join(', ')}</span>
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '回転 X/Y/Z' : 'Rot X/Y/Z'}</span>
            <span class="e3d-label-muted">${active.rotation.map((n) => Utils.formatNumber(n, 2)).join(', ')}</span>
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'スケール' : 'Scale'}</span>
            <span class="e3d-label-muted">${active.scale.map((n) => Utils.formatNumber(n, 3)).join(', ')}</span>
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
      content.querySelector('#e3d-sb-focal')?.addEventListener('change', (e) => { s.viewport.focalLength = Number(e.target.value) || 50; Events.emit('viewport:changed'); });
      content.querySelector('#e3d-sb-faceorient')?.addEventListener('change', (e) => { s.viewport.faceOrientation = e.target.checked; Events.emit('viewport:changed'); });
      content.querySelector('#e3d-sb-wire')?.addEventListener('change', (e) => { s.viewport.showWireframe = e.target.checked; Events.emit('viewport:changed'); });
      content.querySelector('#e3d-sb-norms')?.addEventListener('change', (e) => { s.viewport.showNormals = e.target.checked; Events.emit('viewport:changed'); });
    }
  }

  function renderLastOp(op) {
    const box = document.getElementById('e3d-last-op');
    const titleEl = document.getElementById('e3d-last-op-title');
    const bodyEl = document.getElementById('e3d-last-op-body');
    if (!box || !titleEl || !bodyEl) return;
    if (!op) { box.classList.add('is-hidden'); return; }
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
      if (isTime && E3D.Timeline) E3D.Timeline.mount(body, editorType);
      else if (['shader', 'geonodes', 'compositor'].includes(editorType) && E3D.NodeEditor) E3D.NodeEditor.mount(body, editorType);
    }
  }

  function applyWorkspacePreset(wsId) {
    const preset = E3D.CONST.WORKSPACES[wsId];
    if (!preset) return;
    State.get().workspace = wsId;
    document.querySelectorAll('.e3d-ws-tab').forEach((t) => t.classList.toggle('is-active', t.getAttribute('data-ws') === wsId));

    const secArea = document.getElementById('area-secondary'), secSplit = document.getElementById('splitter-secondary');
    if (preset.secondary) {
      secArea?.classList.remove('is-hidden'); secSplit?.classList.remove('is-hidden');
      const sel = document.querySelector('.e3d-editor-switcher[data-area="secondary"]');
      if (sel) sel.value = preset.secondary;
      mountEditorInArea('secondary', preset.secondary);
    } else {
      secArea?.classList.add('is-hidden'); secSplit?.classList.add('is-hidden');
    }

    const botArea = document.getElementById('area-bottom'), botSplit = document.getElementById('splitter-bottom');
    if (preset.bottom === 'none') {
      botArea?.classList.add('is-hidden'); botSplit?.classList.add('is-hidden');
    } else {
      botArea?.classList.remove('is-hidden'); botSplit?.classList.remove('is-hidden');
      const sel = document.querySelector('.e3d-editor-switcher[data-area="bottom"]');
      if (sel) sel.value = preset.bottom;
      mountEditorInArea('bottom', preset.bottom);
    }

    if (preset.mode) State.setMode(preset.mode);
    if (preset.shading) { State.get().viewport.shading = preset.shading; Events.emit('viewport:changed'); }
  }

  function initSplitters() {
    let activeSplit = null;
    document.querySelectorAll('.e3d-splitter').forEach((sp) => {
      sp.addEventListener('mousedown', (e) => {
        e.preventDefault();
        activeSplit = { type: sp.getAttribute('data-split'), el: sp };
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
        const outliner = document.getElementById('area-outliner'), colR = document.getElementById('right-dock');
        if (outliner && colR) {
          const rect = colR.getBoundingClientRect();
          outliner.style.flexBasis = `${Utils.clamp(e.clientY - rect.top, 90, rect.height - 140)}px`;
        }
      } else if (activeSplit.type === 'secondary') {
        const sec = document.getElementById('area-secondary'), tb = document.getElementById('tool-bar');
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
      document.querySelectorAll('.e3d-ws-tab').forEach((btn) => btn.addEventListener('click', () => applyWorkspacePreset(btn.getAttribute('data-ws'))));
      document.querySelectorAll('.e3d-editor-switcher').forEach((sel) => sel.addEventListener('change', () => mountEditorInArea(sel.getAttribute('data-area'), sel.value)));
      document.querySelectorAll('[data-action="area-maximize"]').forEach((btn) => btn.addEventListener('click', () => Workspace.toggleMaximize(btn.getAttribute('data-area'))));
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
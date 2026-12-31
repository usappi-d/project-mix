// editor-3d/js/ui/controls.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;

  let scrubTarget = null;
  let lastActionFn = null;
  let clipboardObjects = [];
  let activeMenuGroup = null; // 'top' | 'vp' | null
  let lastMousePos = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };

  function ja() {
    return I18n.getLang() === 'ja';
  }

  function runCommand(fn) {
    if (typeof fn !== 'function') return;
    lastActionFn = fn;
    fn();
  }

  function closeMenus() {
    const dd = document.getElementById('e3d-dropdown-layer');
    const pie = document.getElementById('e3d-pie-layer');
    if (dd) dd.innerHTML = '';
    if (pie) pie.innerHTML = '';
    activeMenuGroup = null;
    document.querySelectorAll('.e3d-menu-trigger.is-open, [data-vp-menu].is-open').forEach((el) => el.classList.remove('is-open'));
  }

  function openDropdown(x, y, items, anchorRect = null) {
    const MARGIN = 8;
    const layer = document.getElementById('e3d-dropdown-layer');
    if (!layer) return;

    const keepGroup = activeMenuGroup;
    if (!anchorRect) {
      closeMenus();
      activeMenuGroup = keepGroup;
    } else {
      layer.querySelectorAll('[data-submenu="1"]').forEach((el) => el.remove());
    }

    const box = document.createElement('div');
    box.className = 'e3d-dropdown';
    box.style.maxHeight = 'calc(100vh - 16px)';
    box.style.overflowY = 'auto';
    if (anchorRect) box.setAttribute('data-submenu', '1');
    box.style.left = `${x}px`;
    box.style.top = `${y}px`;

    for (const item of items) {
      if (item === 'sep') {
        const sep = document.createElement('div');
        sep.className = 'e3d-dd-sep';
        box.appendChild(sep);
        continue;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'e3d-dd-item';
      const rightPart = item.submenu
        ? `<span class="e3d-dd-key">&gt;</span>`
        : (item.key ? `<span class="e3d-dd-key">${item.key}</span>` : '');
      btn.innerHTML = `<span>${Utils.escapeHtml(item.label)}</span>${rightPart}`;

      if (item.submenu) {
        btn.addEventListener('mouseenter', () => {
          const r = btn.getBoundingClientRect();
          openDropdown(r.right - 2, r.top, item.submenu, r);
        });
      } else {
        btn.addEventListener('mouseenter', () => {
          layer.querySelectorAll('[data-submenu="1"]').forEach((el) => el.remove());
        });
        btn.addEventListener('click', () => {
          closeMenus();
          if (item.action) runCommand(item.action);
        });
      }
      box.appendChild(btn);
    }

    layer.appendChild(box);

    const rect = box.getBoundingClientRect();
    let finalLeft = x;
    let finalTop = y;

    if (anchorRect) {
      if (finalLeft + rect.width > window.innerWidth - MARGIN) {
        finalLeft = Math.max(MARGIN, anchorRect.left - rect.width + 2);
      }
      if (finalTop + rect.height > window.innerHeight - MARGIN) {
        finalTop = Math.max(MARGIN, window.innerHeight - rect.height - MARGIN);
      }
    } else {
      if (finalLeft + rect.width > window.innerWidth - MARGIN) {
        finalLeft = finalLeft - rect.width >= MARGIN
          ? finalLeft - rect.width
          : Math.max(MARGIN, window.innerWidth - rect.width - MARGIN);
      }
      if (finalTop + rect.height > window.innerHeight - MARGIN) {
        finalTop = finalTop - rect.height >= MARGIN
          ? finalTop - rect.height
          : Math.max(MARGIN, window.innerHeight - rect.height - MARGIN);
      }
    }

    box.style.left = `${Math.max(MARGIN, finalLeft)}px`;
    box.style.top = `${Math.max(MARGIN, finalTop)}px`;
  }

  function openPieMenu(cx, cy, title, items) {
    closeMenus();
    const layer = document.getElementById('e3d-pie-layer');
    if (!layer) return;
    const radius = 94;
    const wrap = document.createElement('div');
    wrap.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;z-index:4200;`;

    const center = document.createElement('div');
    center.textContent = title;
    center.style.cssText = 'position:absolute;transform:translate(-50%,-50%);padding:4px 8px;background:#222222;border:1px solid #1a1a1a;font-size:11px;font-weight:700;color:#e2e2e2;white-space:nowrap;';
    wrap.appendChild(center);

    items.forEach((it, idx) => {
      const ang = (idx / items.length) * Math.PI * 2 - Math.PI / 2;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `e3d-btn ${it.active ? 'e3d-btn-primary' : ''}`;
      btn.textContent = it.label;
      btn.style.cssText = `position:absolute;left:${Math.cos(ang) * radius}px;top:${Math.sin(ang) * radius}px;transform:translate(-50%,-50%);min-width:96px;`;
      btn.addEventListener('click', () => { closeMenus(); if (it.action) runCommand(it.action); });
      wrap.appendChild(btn);
    });
    layer.appendChild(wrap);
  }

  function copySelectedObjects() {
    const sel = State.getSelectedObjects();
    if (!sel.length) return;
    clipboardObjects = sel.map((o) => Utils.deepClone(o));
  }

  function pasteObjects() {
    if (!clipboardObjects.length) return;
    const s = State.get();
    State.pushUndo('Paste Objects');
    const newIds = [];
    for (const src of clipboardObjects) {
      const clone = Utils.deepClone(src);
      clone.id = Utils.uid('obj');
      clone.name = State.uniqueName(src.name);
      clone.location[0] += 0.5;
      s.objects[clone.id] = clone;
      s.objectOrder.push(clone.id);
      newIds.push(clone.id);
    }
    State.setSelection(newIds, newIds[newIds.length - 1]);
    Events.emit('scene:changed');
  }

  function mirrorSelected(axisIdx, local = false) {
    const sel = State.getSelectedObjects();
    if (!sel.length) return;
    State.pushUndo('Mirror Objects');
    for (const o of sel) {
      if (local && o.type === 'mesh' && o.data.meshData) {
        o.data.meshData.vertices.forEach((v) => { v[axisIdx] = -v[axisIdx]; });
        o.data.meshData.faces.forEach((f) => f.reverse());
        Events.emit('object:rebuilt', { id: o.id });
      } else {
        o.scale[axisIdx] = -o.scale[axisIdx];
      }
    }
    Events.emit('object:changed', { ids: State.get().selectedIds });
  }

  function setHideObjects(mode) {
    const s = State.get();
    State.pushUndo(`Visibility: ${mode}`);
    for (const id of s.objectOrder) {
      const o = s.objects[id];
      if (!o) continue;
      const isSel = s.selectedIds.includes(id);
      if (mode === 'hide_selected' && isSel) o.visible = false;
      if (mode === 'hide_unselected' && !isSel) o.visible = false;
      if (mode === 'show_all') o.visible = true;
    }
    Events.emit('object:changed', { ids: s.objectOrder });
    Events.emit('scene:changed');
  }

  function openMoveToCollectionModal() {
    if (!E3D.UI) return;
    const s = State.get(), cols = s.collections.filter((c) => c.id !== 'col_scene');
    const opts = cols.map((c) => `<option value="${c.id}">${Utils.escapeHtml(c.name)}</option>`).join('');
    E3D.UI.openModal(ja() ? 'コレクションへ移動 [M]' : 'Move to Collection [M]', `
      <select id="e3d-m2c-sel" class="e3d-select" style="width:100%;">${opts}</select>
    `, [
      {
        label: I18n.t('common.apply'), primary: true,
        action: () => {
          const cid = document.getElementById('e3d-m2c-sel')?.value;
          if (cid) { State.pushUndo('Move to Collection'); State.getSelectedObjects().forEach((o) => { o.collectionId = cid; }); Events.emit('scene:changed'); }
          E3D.UI.closeModal();
        }
      },
      { label: I18n.t('common.cancel'), action: () => E3D.UI.closeModal() }
    ]);
  }

  function purgeUnusedData() {
    const s = State.get(), usedMats = new Set(['mat_default']);
    for (const id of s.objectOrder) { const o = s.objects[id]; if (o && o.materialId) usedMats.add(o.materialId); }
    let count = 0;
    for (const mid of Object.keys(s.materials)) { if (!usedMats.has(mid)) { delete s.materials[mid]; count += 1; } }
    Events.emit('properties:refresh');
    alert(ja() ? `未使用データブロックを ${count} 件削除しました。` : `Purged ${count} unused data-block(s).`);
  }

  function openBatchRenameModal() {
    if (!E3D.UI) return;
    E3D.UI.openModal(ja() ? '一括リネーム (Batch Rename) [Ctrl+F2]' : 'Batch Rename [Ctrl+F2]', `
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '対象' : 'Target'}</span>
          <select id="e3d-br-scope" class="e3d-select">
            <option value="selected">${ja() ? '選択中オブジェクト' : 'Selected Objects'}</option>
            <option value="all">${ja() ? 'すべてのオブジェクト' : 'All Objects'}</option>
          </select>
        </div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '検索文字列' : 'Find'}</span><input type="text" id="e3d-br-find" class="e3d-input"></div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '置換後' : 'Replace'}</span><input type="text" id="e3d-br-rep" class="e3d-input"></div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '接頭辞' : 'Prefix'}</span><input type="text" id="e3d-br-pre" class="e3d-input"></div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '接尾辞' : 'Suffix'}</span><input type="text" id="e3d-br-suf" class="e3d-input"></div>
      </div>
    `, [
      {
        label: I18n.t('common.apply'), primary: true,
        action: () => {
          const scope = document.getElementById('e3d-br-scope')?.value;
          const find = document.getElementById('e3d-br-find')?.value || '';
          const rep = document.getElementById('e3d-br-rep')?.value || '';
          const pre = document.getElementById('e3d-br-pre')?.value || '';
          const suf = document.getElementById('e3d-br-suf')?.value || '';
          const targets = scope === 'all' ? Object.values(State.get().objects) : State.getSelectedObjects();
          if (targets.length) {
            State.pushUndo('Batch Rename');
            for (const o of targets) {
              let next = o.name;
              if (find) next = next.split(find).join(rep);
              o.name = `${pre}${next}${suf}`;
            }
            Events.emit('scene:changed');
          }
          E3D.UI.closeModal();
        }
      },
      { label: I18n.t('common.cancel'), action: () => E3D.UI.closeModal() }
    ]);
  }

  function renameActivePrompt() {
    const active = State.getActiveObject();
    if (!active) return;
    const next = window.prompt(ja() ? 'オブジェクト名を変更 [F2]' : 'Rename Active Item [F2]', active.name);
    if (next && next.trim()) { State.pushUndo('Rename Active'); active.name = next.trim(); Events.emit('scene:changed'); }
  }

  function getTopMenuItems(menuId) {
    if (menuId === 'file') {
      return [
        { label: ja() ? '新規シーン' : 'New Scene', key: 'Ctrl+N', action: () => State.resetNew() },
        { label: ja() ? '開く (.pm3d / 3D)...' : 'Open (.pm3d / 3D)...', action: () => E3D.Exporters.openImportDialog() },
        { label: ja() ? 'プロジェクト保存 (.pm3d)' : 'Save Project (.pm3d)', key: 'Ctrl+S', action: () => E3D.Persistence.downloadProjectJson() },
        'sep',
        { label: ja() ? 'インポート (glTF / OBJ / STL / PLY)' : 'Import glTF / OBJ / STL / PLY', action: () => E3D.Exporters.openImportDialog() },
        { label: 'Export glTF Binary (.glb)', action: () => E3D.Exporters.exportFormat('glb') },
        { label: 'Export Wavefront (.obj)', action: () => E3D.Exporters.exportFormat('obj') },
        { label: 'Export STL (.stl)', action: () => E3D.Exporters.exportFormat('stl') },
        { label: 'Export PLY (.ply)', action: () => E3D.Exporters.exportFormat('ply') },
        'sep',
        { label: ja() ? 'クリーンアップ (未使用データ削除)' : 'Clean Up (Purge Unused)', action: purgeUnusedData },
        { label: ja() ? '[拡張] FBX / USD / Alembic 変換' : '[Ext] FBX / USD / Alembic', action: () => E3D.Extensions.openSlot('pro_io') }
      ];
    }
    if (menuId === 'edit') {
      return [
        { label: ja() ? '元に戻す (Undo)' : 'Undo', key: 'Ctrl+Z', action: () => State.undo() },
        { label: ja() ? 'やり直す (Redo)' : 'Redo', key: 'Ctrl+Shift+Z', action: () => State.redo() },
        { label: ja() ? '操作履歴...' : 'Undo History...', key: 'Ctrl+Alt+Z', action: () => E3D.UI.openUndoHistoryModal() },
        'sep',
        { label: ja() ? '直前の操作を繰り返す' : 'Repeat Last', key: 'Shift+R', action: () => { if (lastActionFn) lastActionFn(); } },
        { label: ja() ? 'アクティブ項目をリネーム' : 'Rename Active Item', key: 'F2', action: renameActivePrompt },
        { label: ja() ? '一括リネーム...' : 'Batch Rename...', key: 'Ctrl+F2', action: openBatchRenameModal },
        'sep',
        { label: ja() ? 'メニュー検索' : 'Operator Search', key: 'F3', action: () => Controls.openSearchMenu() },
        { label: ja() ? '環境設定 (Preferences)' : 'Preferences...', action: () => E3D.UI.openPreferencesModal() }
      ];
    }
    if (menuId === 'render') {
      return [
        { label: ja() ? '画像レンダリング' : 'Render Image', key: 'F12', action: () => E3D.Exporters.renderStillImage() },
        { label: ja() ? '[拡張] Cycles パストレーシング' : '[Ext] Cycles Path Trace', action: () => E3D.Extensions.openSlot('cycles') }
      ];
    }
    if (menuId === 'window') {
      return [
        { label: ja() ? 'ツールバー切替' : 'Toggle Toolbar', key: 'T', action: () => E3D.Workspace.toggleToolbar() },
        { label: ja() ? 'サイドバー切替' : 'Toggle Sidebar', key: 'N', action: () => E3D.Workspace.toggleSidebar() },
        { label: ja() ? 'メインエリア最大化' : 'Maximize Main Area', key: 'Ctrl+Space', action: () => E3D.Workspace.toggleMaximize('main') },
        'sep',
        {
          label: ja() ? 'スクリーンショット保存 (PNG)' : 'Save Screenshot (PNG)',
          action: () => {
            if (!E3D.Viewport3D) return;
            const a = document.createElement('a'); a.href = E3D.Viewport3D.captureImageDataUrl();
            a.download = `screenshot_${Date.now()}.png`; a.click();
          }
        }
      ];
    }
    return [
      { label: ja() ? 'Project-Mix 共通アセット連携' : 'Project-Mix Shared Assets', action: () => E3D.Persistence.openAssetsModal() },
      { label: ja() ? '[拡張] Python (bpy) スロット' : '[Ext] Python (bpy) Slot', action: () => E3D.Extensions.openSlot('python_bpy') }
    ];
  }

  function getObjectModeContextItems() {
    const active = State.getActiveObject();
    const isCam = active && active.type === 'camera';
    const items = [
      { label: ja() ? 'スムーズシェード' : 'Shade Smooth', action: () => E3D.Primitives.setShadeSmooth(true) },
      { label: ja() ? '自動スムーズ (Shade Auto Smooth)' : 'Shade Auto Smooth', action: () => E3D.Primitives.setShadeSmooth(true, 30) },
      { label: ja() ? 'フラットシェード' : 'Shade Flat', action: () => E3D.Primitives.setShadeSmooth(false) }
    ];
    if (isCam) {
      items.push({
        label: ja() ? 'アクティブオブジェクトをカメラに設定' : 'Set Active Object as Camera', key: 'Ctrl+Num0',
        action: () => { State.get().viewport.activeCameraId = active.id; E3D.Viewport3D.setPresetView('camera'); }
      });
    }
    items.push(
      'sep',
      {
        label: ja() ? '原点を設定 (Set Origin)' : 'Set Origin',
        submenu: [
          { label: ja() ? 'ジオメトリを原点へ' : 'Geometry to Origin', action: () => E3D.Primitives.setOrigin('geometry_to_origin') },
          { label: ja() ? '原点をジオメトリへ' : 'Origin to Geometry', action: () => E3D.Primitives.setOrigin('origin_to_geometry') },
          { label: ja() ? '原点を3Dカーソルへ' : 'Origin to 3D Cursor', action: () => E3D.Primitives.setOrigin('origin_to_cursor') },
          { label: ja() ? '原点を重心へ (Surface)' : 'Origin to Center of Mass', action: () => E3D.Primitives.setOrigin('origin_to_geometry') }
        ]
      },
      {
        label: ja() ? 'ミラー (Mirror)' : 'Mirror',
        submenu: [
          { label: 'Global X', action: () => mirrorSelected(0, false) },
          { label: 'Global Y', action: () => mirrorSelected(1, false) },
          { label: 'Global Z', action: () => mirrorSelected(2, false) },
          'sep',
          { label: 'Local X', action: () => mirrorSelected(0, true) },
          { label: 'Local Y', action: () => mirrorSelected(1, true) },
          { label: 'Local Z', action: () => mirrorSelected(2, true) }
        ]
      },
      {
        label: ja() ? 'スナップ (Snap)' : 'Snap',
        submenu: [
          { label: ja() ? '選択物 → グリッド' : 'Selection to Grid', action: () => { const a = State.getActiveObject(); if (a) { State.pushUndo('Snap Grid'); a.location = a.location.map((n) => Math.round(n)); Events.emit('object:changed', { ids: [a.id] }); } } },
          { label: ja() ? '選択物 → カーソル' : 'Selection to Cursor', action: () => { const a = State.getActiveObject(); if (a) { State.pushUndo('Snap Cursor'); a.location = [...State.get().cursor.location]; Events.emit('object:changed', { ids: [a.id] }); } } },
          { label: ja() ? '選択物 → アクティブ' : 'Selection to Active', action: () => { const a = State.getActiveObject(); if (a) { State.pushUndo('Snap Active'); State.getSelectedObjects().forEach((o) => { o.location = [...a.location]; }); Events.emit('object:changed', { ids: State.get().selectedIds }); } } },
          'sep',
          { label: ja() ? 'カーソル → 選択物' : 'Cursor to Selected', action: () => { const a = State.getActiveObject(); if (a) { State.get().cursor.location = [...a.location]; Events.emit('cursor:changed', State.get().cursor); } } },
          { label: ja() ? 'カーソル → ワールド原点' : 'Cursor to World Origin', action: () => { State.get().cursor.location = [0, 0, 0]; Events.emit('cursor:changed', State.get().cursor); } }
        ]
      },
      {
        label: ja() ? 'ペアレント (Parent)' : 'Parent',
        submenu: [
          { label: ja() ? 'オブジェクトに設定 (Parent)' : 'Set Parent (Object)', key: 'Ctrl+P', action: () => { const a = State.getActiveObject(); if (a) { State.pushUndo('Set Parent'); State.getSelectedObjects().forEach((o) => { if (o.id !== a.id) o.parentId = a.id; }); Events.emit('scene:changed'); } } },
          { label: ja() ? 'ペアレントをクリア' : 'Clear Parent', key: 'Alt+P', action: () => { State.pushUndo('Clear Parent'); State.getSelectedObjects().forEach((o) => { o.parentId = null; }); Events.emit('scene:changed'); } }
        ]
      },
      'sep',
      { label: ja() ? 'オブジェクトを複製' : 'Duplicate Objects', key: 'Shift+D', action: () => E3D.Primitives.duplicateSelected(false) },
      { label: ja() ? 'リンク複製' : 'Duplicate Linked', key: 'Alt+D', action: () => E3D.Primitives.duplicateSelected(true) },
      { label: ja() ? 'オブジェクトをコピー' : 'Copy Objects', key: 'Ctrl+C', action: copySelectedObjects },
      { label: ja() ? 'オブジェクトをペースト' : 'Paste Objects', key: 'Ctrl+V', action: pasteObjects },
      { label: ja() ? '統合 (Join)' : 'Join', key: 'Ctrl+J', action: () => E3D.Primitives.joinSelected() },
      { label: ja() ? 'コレクションへ移動' : 'Move to Collection', key: 'M', action: openMoveToCollectionModal },
      {
        label: ja() ? '表示 / 非表示 (Show/Hide)' : 'Show/Hide',
        submenu: [
          { label: ja() ? '選択物を隠す' : 'Hide Selected', key: 'H', action: () => setHideObjects('hide_selected') },
          { label: ja() ? '非選択を隠す' : 'Hide Unselected', key: 'Shift+H', action: () => setHideObjects('hide_unselected') },
          { label: ja() ? '隠したオブジェクトを表示' : 'Show Hidden Objects', key: 'Alt+H', action: () => setHideObjects('show_all') }
        ]
      },
      {
        label: ja() ? 'キーフレーム (Animation)' : 'Insert / Clear Keyframes',
        submenu: [
          { label: ja() ? 'キーフレーム挿入' : 'Insert Keyframe', key: 'I', action: () => E3D.Timeline?.insertKeyframes('locrotscale') },
          { label: ja() ? '全キーフレーム消去' : 'Clear Keyframes', key: 'Alt+I', action: () => { if (active) { State.pushUndo('Clear Keyframes'); active.keyframes = {}; E3D.Timeline?.draw(); } } }
        ]
      },
      {
        label: ja() ? '変換 (Convert To)' : 'Convert To',
        submenu: [
          { label: ja() ? 'メッシュへ確定 (Visual Geometry to Mesh)' : 'Mesh', action: () => { if (active && active.modifiers.length && E3D.Modifiers) { State.pushUndo('Convert to Mesh'); active.data.meshData = E3D.Modifiers.evaluateStack(active.data.meshData, active.modifiers); active.modifiers = []; Events.emit('object:rebuilt', { id: active.id }); } } }
        ]
      },
      {
        label: ja() ? 'クイックエフェクト (Quick Effects)' : 'Quick Effects',
        submenu: [
          { label: 'Quick Explode', action: () => { if (active && E3D.Modifiers) E3D.Modifiers.addModifier(active.id, 'explode'); } },
          { label: ja() ? '[拡張] Quick Smoke / Liquid / Fur' : '[Ext] Quick Smoke / Liquid / Fur', action: () => E3D.Extensions?.openSlot('physics_bake') }
        ]
      },
      {
        label: ja() ? 'リンク / データ転送' : 'Link / Transfer Data',
        submenu: [
          { label: ja() ? 'シングルユーザー化 (Material)' : 'Make Single User', action: () => { if (active) { State.pushUndo('Single User'); const mid = Utils.uid('mat'); const src = State.getMaterial(active.materialId); State.get().materials[mid] = Object.assign(Utils.deepClone(src), { id: mid, name: src.name + '.Copy' }); active.materialId = mid; Events.emit('material:changed', {}); } } },
          { label: ja() ? 'マテリアルをリンク' : 'Link Materials', key: 'Ctrl+L', action: () => { if (active) { State.pushUndo('Link Materials'); State.getSelectedObjects().forEach((o) => { o.materialId = active.materialId; }); Events.emit('material:changed', {}); } } }
        ]
      },
      'sep',
      { label: ja() ? '削除 (Delete)' : 'Delete', key: 'X', action: () => E3D.Primitives.deleteSelected() }
    );
    return items;
  }

  function getContextMenuItems() {
    const s = State.get();
    if (s.mode === 'sculpt') {
      const bs = E3D.SculptPaint ? E3D.SculptPaint.getSettings() : { mirrorX: false };
      return [
        { label: 'Brush: Draw', action: () => { if (E3D.SculptPaint) E3D.SculptPaint.getSettings().activeBrush = 'draw'; } },
        { label: 'Brush: Clay Strips', action: () => { if (E3D.SculptPaint) E3D.SculptPaint.getSettings().activeBrush = 'clay'; } },
        { label: 'Brush: Smooth', action: () => { if (E3D.SculptPaint) E3D.SculptPaint.getSettings().activeBrush = 'smooth'; } },
        { label: 'Brush: Grab', action: () => { if (E3D.SculptPaint) E3D.SculptPaint.getSettings().activeBrush = 'grab'; } },
        'sep',
        { label: ja() ? `Xミラー切替 (${bs.mirrorX ? 'ON' : 'OFF'})` : `Toggle X Mirror (${bs.mirrorX ? 'ON' : 'OFF'})`, action: () => { if (E3D.SculptPaint) E3D.SculptPaint.getSettings().mirrorX = !bs.mirrorX; } },
        { label: ja() ? 'マスク解除' : 'Clear Mask', key: 'Alt+M', action: () => E3D.SculptPaint?.clearMask() },
        { label: ja() ? 'ボクセルリメッシュ (細分化)' : 'Voxel Remesh', action: () => E3D.SculptPaint?.voxelRemesh(1) }
      ];
    }
    if (s.mode === 'edit') {
      const sub = s.meshSubMode;
      if (sub === 'vertex') {
        return [
          { label: ja() ? '頂点を移動 (カーソル)' : 'Move Vertices', key: 'G', action: () => E3D.Viewport3D.startModalTransform('move') },
          { label: ja() ? '中心にマージ' : 'Merge at Center', key: 'M', action: () => E3D.MeshEdit.mergeAtCenter() },
          { label: ja() ? '距離でマージ (重複削除)' : 'Merge by Distance', action: () => E3D.MeshEdit.mergeByDistance(0.01) },
          { label: ja() ? '頂点をスムーズ' : 'Smooth Vertices', action: () => E3D.MeshEdit.smoothSelected(0.5, 2) },
          'sep',
          { label: ja() ? '削除' : 'Delete Vertices', key: 'X', action: () => E3D.MeshEdit.deleteSelectedElements('vertices') }
        ];
      }
      if (sub === 'edge') {
        return [
          { label: ja() ? 'ループカット (2段階クリック)' : 'Loop Cut', key: 'Ctrl+R', action: () => E3D.Viewport3D.startTwoStageTool('loopcut', lastMousePos.x, lastMousePos.y) },
          { label: ja() ? '細分化 (Subdivide)' : 'Subdivide', action: () => E3D.MeshEdit.subdivide(1) },
          { label: ja() ? 'ベベル (面取り)' : 'Bevel', key: 'Ctrl+B', action: () => E3D.MeshEdit.beginModalBevel() },
          { label: ja() ? '距離でマージ' : 'Merge by Distance', action: () => E3D.MeshEdit.mergeByDistance(0.01) },
          'sep',
          { label: ja() ? '削除' : 'Delete Edges', key: 'X', action: () => E3D.MeshEdit.deleteSelectedElements('edges') }
        ];
      }
      return [
        { label: ja() ? '面を押し出し (カーソル)' : 'Extrude Faces', key: 'E', action: () => E3D.MeshEdit.beginModalExtrude() },
        { label: ja() ? '面の差し込み (インセット)' : 'Inset Faces', key: 'I', action: () => E3D.MeshEdit.beginModalInset() },
        { label: ja() ? 'ベベル (面取り)' : 'Bevel', key: 'Ctrl+B', action: () => E3D.MeshEdit.beginModalBevel() },
        { label: ja() ? 'ループカット (2段階クリック)' : 'Loop Cut', key: 'Ctrl+R', action: () => E3D.Viewport3D.startTwoStageTool('loopcut', lastMousePos.x, lastMousePos.y) },
        { label: ja() ? '細分化 (Subdivide)' : 'Subdivide', action: () => E3D.MeshEdit.subdivide(1) },
        'sep',
        { label: ja() ? '面を三角化' : 'Triangulate Faces', key: 'Ctrl+T', action: () => E3D.MeshEdit.triangulate() },
        { label: ja() ? '法線を外側に再計算' : 'Recalculate Normals Outside', key: 'Shift+N', action: () => E3D.MeshEdit.recalculateNormals() },
        { label: ja() ? '法線を反転' : 'Flip Normals', action: () => E3D.MeshEdit.flipNormals() },
        { label: ja() ? '選択部分を分離' : 'Separate Selection', key: 'P', action: () => E3D.MeshEdit.separateSelection() },
        'sep',
        { label: ja() ? '面を削除' : 'Delete Faces', key: 'X', action: () => E3D.MeshEdit.deleteSelectedElements('faces') }
      ];
    }
    return getObjectModeContextItems();
  }

  function getViewportMenuItems(menuId) {
    if (menuId === 'add') {
      return [
        { label: ja() ? 'メッシュ > 平面 (Plane)' : 'Mesh > Plane', action: () => E3D.Primitives.addPrimitive('mesh', 'plane') },
        { label: ja() ? 'メッシュ > 立方体 (Cube)' : 'Mesh > Cube', action: () => E3D.Primitives.addPrimitive('mesh', 'cube') },
        { label: ja() ? 'メッシュ > 円 (Circle)' : 'Mesh > Circle', action: () => E3D.Primitives.addPrimitive('mesh', 'circle') },
        { label: ja() ? 'メッシュ > UV球 (UV Sphere)' : 'Mesh > UV Sphere', action: () => E3D.Primitives.addPrimitive('mesh', 'uv_sphere') },
        { label: ja() ? 'メッシュ > ICO球 (Ico Sphere)' : 'Mesh > Ico Sphere', action: () => E3D.Primitives.addPrimitive('mesh', 'ico_sphere') },
        { label: ja() ? 'メッシュ > 円柱 (Cylinder)' : 'Mesh > Cylinder', action: () => E3D.Primitives.addPrimitive('mesh', 'cylinder') },
        { label: ja() ? 'メッシュ > 円錐 (Cone)' : 'Mesh > Cone', action: () => E3D.Primitives.addPrimitive('mesh', 'cone') },
        { label: ja() ? 'メッシュ > トーラス (Torus)' : 'Mesh > Torus', action: () => E3D.Primitives.addPrimitive('mesh', 'torus') },
        { label: ja() ? 'メッシュ > グリッド (Grid)' : 'Mesh > Grid', action: () => E3D.Primitives.addPrimitive('mesh', 'grid') },
        { label: ja() ? 'メッシュ > モンキー (Suzanne)' : 'Mesh > Monkey (Suzanne)', action: () => E3D.Primitives.addPrimitive('mesh', 'monkey') },
        'sep',
        { label: ja() ? 'カーブ > ベジェ' : 'Curve > Bezier', action: () => E3D.Primitives.addPrimitive('curve', 'bezier') },
        { label: ja() ? 'テキスト' : 'Text', action: () => E3D.Primitives.addPrimitive('text') },
        { label: ja() ? 'エンプティ > 十字軸' : 'Empty > Plain Axes', action: () => E3D.Primitives.addPrimitive('empty', 'plain_axes') },
        'sep',
        { label: ja() ? 'ライト > ポイント' : 'Light > Point', action: () => E3D.Primitives.addPrimitive('light', 'point') },
        { label: ja() ? 'ライト > サン (平行光)' : 'Light > Sun', action: () => E3D.Primitives.addPrimitive('light', 'sun') },
        { label: ja() ? 'ライト > スポット' : 'Light > Spot', action: () => E3D.Primitives.addPrimitive('light', 'spot') },
        { label: ja() ? 'カメラ' : 'Camera', action: () => E3D.Primitives.addPrimitive('camera') }
      ];
    }
    if (menuId === 'view') {
      return [
        { label: ja() ? '選択物へズーム' : 'Frame Selected', key: 'Numpad .', action: () => E3D.Viewport3D.frameSelected() },
        { label: ja() ? 'すべて表示' : 'Frame All', key: 'Home', action: () => E3D.Viewport3D.frameAll() },
        'sep',
        { label: ja() ? '正面視点 (Front)' : 'Front', key: 'Numpad 1', action: () => E3D.Viewport3D.setPresetView('front') },
        { label: ja() ? '右側面視点 (Right)' : 'Right', key: 'Numpad 3', action: () => E3D.Viewport3D.setPresetView('right') },
        { label: ja() ? '上面視点 (Top)' : 'Top', key: 'Numpad 7', action: () => E3D.Viewport3D.setPresetView('top') },
        { label: ja() ? 'カメラ視点' : 'Camera', key: 'Numpad 0', action: () => E3D.Viewport3D.setPresetView('camera') },
        'sep',
        { label: ja() ? '4分割ビュー切替' : 'Toggle Quad View', key: 'Ctrl+Alt+Q', action: () => { State.get().viewport.quadView = !State.get().viewport.quadView; } },
        { label: ja() ? 'ウォークナビゲーション' : 'Walk Navigation', key: 'Shift+`', action: () => E3D.Viewport3D.toggleWalk() }
      ];
    }
    if (menuId === 'select') {
      return [
        { label: ja() ? 'すべて選択' : 'All', key: 'A', action: () => (State.get().mode === 'edit' ? E3D.MeshEdit.selectAll(false) : State.setSelection(State.get().objectOrder)) },
        { label: ja() ? '選択解除' : 'None', key: 'Alt+A', action: () => State.setSelection([], null) },
        { label: ja() ? '選択反転' : 'Invert', key: 'Ctrl+I', action: () => State.get().mode === 'edit' && E3D.MeshEdit.invertSelection() }
      ];
    }
    return getObjectModeContextItems();
  }

  function handlePropertyRightClick(e) {
    const inputEl = e.target.closest('[data-bind], [data-mat-bind], [data-data-bind]');
    if (!inputEl) return false;
    e.preventDefault();
    const bind = inputEl.getAttribute('data-bind') || inputEl.getAttribute('data-mat-bind') || inputEl.getAttribute('data-data-bind');
    const isActiveProp = bind.startsWith('active.');

    const items = [];
    if (isActiveProp && E3D.Timeline) {
      items.push({ label: ja() ? 'キーフレーム挿入 [I]' : 'Insert Keyframe [I]', action: () => E3D.Timeline.insertKeyframes('locrotscale') });
    }
    items.push({
      label: ja() ? 'デフォルト値にリセット' : 'Reset to Default Value',
      key: 'Bksp',
      action: () => {
        const def = inputEl.getAttribute('data-default');
        if (def !== null) { inputEl.value = def; inputEl.dispatchEvent(new Event('change')); }
        else if (bind.includes('scale')) { inputEl.value = '1'; inputEl.dispatchEvent(new Event('change')); }
        else if (bind.includes('location') || bind.includes('rotation')) { inputEl.value = '0'; inputEl.dispatchEvent(new Event('change')); }
      }
    });
    if (isActiveProp) {
      items.push({
        label: ja() ? '選択オブジェクトへ一括コピー' : 'Copy to Selected',
        action: () => {
          const active = State.getActiveObject(), sel = State.getSelectedObjects();
          if (!active || sel.length < 2) return;
          const parts = bind.split('.');
          State.pushUndo('Copy Property to Selected');
          for (const o of sel) {
            if (o.id === active.id) continue;
            if (parts[2] !== undefined && o[parts[1]]) o[parts[1]][Number(parts[2])] = active[parts[1]][Number(parts[2])];
            else o[parts[1]] = active[parts[1]];
          }
          Events.emit('object:changed', { ids: State.get().selectedIds });
        }
      });
    }
    items.push({ label: ja() ? 'データパスをコピー' : 'Copy Data Path', action: () => navigator.clipboard?.writeText(bind).catch(() => {}) });
    openDropdown(e.clientX, e.clientY, items);
    return true;
  }

  function buildSearchCommands() {
    return [
      { label: ja() ? '追加 > 立方体 (Cube)' : 'Add > Cube', action: () => E3D.Primitives.addPrimitive('mesh', 'cube') },
      { label: ja() ? '追加 > UV球 (UV Sphere)' : 'Add > UV Sphere', action: () => E3D.Primitives.addPrimitive('mesh', 'uv_sphere') },
      { label: ja() ? '追加 > 円柱 (Cylinder)' : 'Add > Cylinder', action: () => E3D.Primitives.addPrimitive('mesh', 'cylinder') },
      { label: ja() ? '追加 > トーラス (Torus)' : 'Add > Torus', action: () => E3D.Primitives.addPrimitive('mesh', 'torus') },
      { label: ja() ? '追加 > モンキー (Suzanne)' : 'Add > Monkey (Suzanne)', action: () => E3D.Primitives.addPrimitive('mesh', 'monkey') },
      { label: ja() ? '追加 > ポイントライト' : 'Add > Point Light', action: () => E3D.Primitives.addPrimitive('light', 'point') },
      { label: ja() ? '編集 > 一括リネーム [Ctrl+F2]' : 'Edit > Batch Rename [Ctrl+F2]', action: openBatchRenameModal },
      { label: ja() ? 'ファイル > 未使用データ削除 (Clean Up)' : 'File > Clean Up (Purge Unused)', action: purgeUnusedData },
      { label: ja() ? 'オブジェクト > スムーズシェード' : 'Object > Shade Smooth', action: () => E3D.Primitives.setShadeSmooth(true) },
      { label: ja() ? 'オブジェクト > フラットシェード' : 'Object > Shade Flat', action: () => E3D.Primitives.setShadeSmooth(false) },
      { label: ja() ? 'オブジェクト > 全トランスフォーム適用' : 'Object > Apply All Transforms', action: () => E3D.Primitives.applyTransforms('all') },
      { label: ja() ? 'オブジェクト > 統合 (Join)' : 'Object > Join', action: () => E3D.Primitives.joinSelected() },
      { label: ja() ? 'メッシュ > ループカット [Ctrl+R]' : 'Mesh > Loop Cut [Ctrl+R]', action: () => E3D.Viewport3D.startTwoStageTool('loopcut', lastMousePos.x, lastMousePos.y) },
      { label: ja() ? 'メッシュ > 押し出し (Extrude)' : 'Mesh > Extrude Region', action: () => E3D.MeshEdit.beginModalExtrude() },
      { label: ja() ? 'メッシュ > 差し込み (Inset)' : 'Mesh > Inset Faces', action: () => E3D.MeshEdit.beginModalInset() },
      { label: ja() ? 'メッシュ > ベベル (Bevel)' : 'Mesh > Bevel', action: () => E3D.MeshEdit.beginModalBevel() },
      { label: ja() ? 'メッシュ > 細分化 (Subdivide)' : 'Mesh > Subdivide', action: () => E3D.MeshEdit.subdivide(1) },
      { label: ja() ? 'メッシュ > 距離でマージ' : 'Mesh > Merge by Distance', action: () => E3D.MeshEdit.mergeByDistance(0.01) },
      { label: ja() ? 'メッシュ > 法線を外側に再計算' : 'Mesh > Recalculate Normals Outside', action: () => E3D.MeshEdit.recalculateNormals() },
      { label: ja() ? 'UV > スマートUV投影' : 'UV > Smart UV Project', action: () => E3D.UVEditor.unwrap('smart') },
      { label: ja() ? 'レンダー > 画像レンダリング [F12]' : 'Render > Render Image [F12]', action: () => E3D.Exporters.renderStillImage() },
      { label: ja() ? 'エクスポート > glTF Binary (.glb)' : 'Export > glTF Binary (.glb)', action: () => E3D.Exporters.exportFormat('glb') },
      { label: ja() ? '[拡張] Cycles パストレーシング' : '[Ext] Cycles Path Tracing', action: () => E3D.Extensions.openSlot('cycles') }
    ];
  }

  function showTopMenu(btn) {
    const r = btn.getBoundingClientRect();
    activeMenuGroup = 'top';
    openDropdown(r.left, r.bottom + 1, getTopMenuItems(btn.getAttribute('data-menu')));
    btn.classList.add('is-open');
  }

  function showVpMenu(btn) {
    const r = btn.getBoundingClientRect();
    activeMenuGroup = 'vp';
    openDropdown(r.left, r.bottom + 1, getViewportMenuItems(btn.getAttribute('data-vp-menu')));
    btn.classList.add('is-open');
  }

  const Controls = {
    openDropdown,
    openContextMenu(x, y) {
      activeMenuGroup = null;
      openDropdown(x, y, getContextMenuItems());
    },

    openSearchMenu() {
      if (!E3D.UI) return;
      const cmds = buildSearchCommands();
      E3D.UI.openModal(ja() ? 'オペレータ検索 [F3]' : 'Operator Search [F3]', `
        <input type="text" id="e3d-f3-input" class="e3d-input" style="width:100%;margin-bottom:8px;" placeholder="${ja() ? 'コマンド名を入力...' : 'Type command...'}">
        <div id="e3d-f3-list" style="max-height:260px;overflow-y:auto;border:1px solid var(--border-subtle);"></div>
      `, [{ label: I18n.t('common.close'), action: () => E3D.UI.closeModal() }]);

      const inp = document.getElementById('e3d-f3-input'), list = document.getElementById('e3d-f3-list');
      const renderList = (q) => {
        const filtered = cmds.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));
        list.innerHTML = filtered.map((c, i) => `<div class="e3d-outliner-row" data-f3-idx="${i}">${Utils.escapeHtml(c.label)}</div>`).join('');
        list.querySelectorAll('[data-f3-idx]').forEach((row, i) => {
          row.addEventListener('click', () => { E3D.UI.closeModal(); runCommand(filtered[i].action); });
        });
      };
      renderList('');
      inp.focus();
      inp.addEventListener('input', () => renderList(inp.value));
    },

    init() {
      window.addEventListener('contextmenu', (e) => { if (handlePropertyRightClick(e)) return; });

      window.addEventListener('mousedown', (e) => {
        if (!e.target.closest('.e3d-dropdown') && !e.target.closest('#e3d-pie-layer')
            && !e.target.closest('.e3d-menu-trigger') && !e.target.closest('[data-vp-menu]')) {
          closeMenus();
        }
        const el = e.target.closest('.e3d-scrub');
        if (!el || e.button !== 0 || document.activeElement === el) return;
        scrubTarget = {
          el, startX: e.clientX,
          startVal: Utils.parseExpression(el.value, 0),
          step: Number(el.getAttribute('data-scrub-step')) || 0.05,
          min: el.getAttribute('data-min') !== '' ? Number(el.getAttribute('data-min')) : -Infinity,
          max: el.getAttribute('data-max') !== '' ? Number(el.getAttribute('data-max')) : Infinity,
          moved: false
        };
      });

      window.addEventListener('mousemove', (e) => {
        lastMousePos.x = e.clientX;
        lastMousePos.y = e.clientY;
        if (!scrubTarget) return;
        const dx = e.clientX - scrubTarget.startX;
        if (!scrubTarget.moved && Math.abs(dx) < 3) return;
        if (!scrubTarget.moved) { scrubTarget.moved = true; scrubTarget.el.classList.add('is-scrubbing'); State.pushUndo('Scrub Value'); }
        const mult = e.shiftKey ? 0.1 : (e.ctrlKey ? 5 : 1);
        const next = Utils.clamp(scrubTarget.startVal + dx * 0.25 * scrubTarget.step * mult, scrubTarget.min, scrubTarget.max);
        scrubTarget.el.value = Utils.formatNumber(next, 3);
        Events.emit('scrub:update', { el: scrubTarget.el, value: next });
      });

      window.addEventListener('mouseup', () => {
        if (scrubTarget) {
          if (scrubTarget.moved) { scrubTarget.el.classList.remove('is-scrubbing'); scrubTarget.el.dispatchEvent(new Event('change')); }
          scrubTarget = null;
        }
      });

      // Top Menu Bar: click toggles, hover switches automatically when open
      document.querySelectorAll('.e3d-menu-trigger').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (btn.classList.contains('is-open')) closeMenus();
          else showTopMenu(btn);
        });
        btn.addEventListener('mouseenter', () => {
          if (activeMenuGroup === 'top' && !btn.classList.contains('is-open')) {
            showTopMenu(btn);
          }
        });
      });

      // Viewport Header Menu: click toggles, hover switches automatically when open
      document.querySelectorAll('[data-vp-menu]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (btn.classList.contains('is-open')) closeMenus();
          else showVpMenu(btn);
        });
        btn.addEventListener('mouseenter', () => {
          if (activeMenuGroup === 'vp' && !btn.classList.contains('is-open')) {
            showVpMenu(btn);
          }
        });
      });

      const cvs = document.getElementById('e3d-canvas');
      if (cvs) {
        cvs.addEventListener('mousedown', (e) => {
          const tool = State.get().activeTool;
          const twoStageActive = E3D.Viewport3D?.getTwoStageTool()?.active;
          const isModalTool = ['loopcut', 'offset_loopcut', 'knife', 'bisect', 'measure', 'cursor'].includes(tool) || tool.startsWith('add_');
          if (State.get().mode === 'edit' && e.button === 0 && !e.altKey && E3D.MeshEdit && !twoStageActive && !isModalTool) {
            if (E3D.Viewport3D && E3D.Viewport3D.getModalTransform().active) return;
            const hit = E3D.MeshEdit.selectElementByRay(e.clientX, e.clientY, e.shiftKey);
            if (hit) e.stopPropagation();
          }
        }, true);
      }

      window.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

        const vp = E3D.Viewport3D;
        const ts = vp && vp.getTwoStageTool && vp.getTwoStageTool();
        if (ts && ts.active) {
          if (e.key === 'Enter') { vp.finishTwoStageTool(false); return; }
          if (e.key === 'Escape') { vp.finishTwoStageTool(true); return; }
          return;
        }

        const mt = vp && vp.getModalTransform();
        if (mt && mt.active) {
          const k = e.key.toLowerCase();
          if (k === 'x' || k === 'y' || k === 'z') {
            if (e.shiftKey) mt.axisLock = k === 'x' ? 'yz' : (k === 'y' ? 'xz' : 'xy');
            else if (mt.axisLock === k) mt.localSpace = !mt.localSpace;
            else { mt.axisLock = k; mt.localSpace = State.get().orientation === 'local'; }
            vp.updateAxisGuidesVisual();
            vp.updateStatsHud();
            return;
          }
          if (/^[0-9.\-]$/.test(e.key)) { mt.numericBuffer += e.key; vp.applyModalNumeric(); return; }
          if (e.key === 'Backspace') { mt.numericBuffer = mt.numericBuffer.slice(0, -1); vp.applyModalNumeric(); return; }
          if (e.key === 'Enter') { vp.finishModalTransform(false); return; }
          if (e.key === 'Escape') { vp.finishModalTransform(true); return; }
          return;
        }

        const key = e.key.toLowerCase();
        if (e.ctrlKey && key === 'z' && !e.shiftKey && !e.altKey) { e.preventDefault(); State.undo(); return; }
        if (e.ctrlKey && e.shiftKey && key === 'z') { e.preventDefault(); State.redo(); return; }
        if (e.ctrlKey && e.altKey && key === 'z') { e.preventDefault(); E3D.UI.openUndoHistoryModal(); return; }
        if (e.ctrlKey && key === 'c') { e.preventDefault(); copySelectedObjects(); return; }
        if (e.ctrlKey && key === 'v') { e.preventDefault(); pasteObjects(); return; }
        if (e.ctrlKey && key === ' ') { e.preventDefault(); E3D.Workspace.toggleMaximize('main'); return; }
        if (e.ctrlKey && e.altKey && key === 'q') { State.get().viewport.quadView = !State.get().viewport.quadView; return; }
        if (e.ctrlKey && e.key === 'F2') { e.preventDefault(); openBatchRenameModal(); return; }
        if (e.ctrlKey && e.code === 'Numpad0') {
          e.preventDefault();
          const a = State.getActiveObject();
          if (a && a.type === 'camera') { State.get().viewport.activeCameraId = a.id; vp.setPresetView('camera'); }
          return;
        }
        if (e.ctrlKey && e.key === 'Tab') {
          e.preventDefault();
          openPieMenu(window.innerWidth * 0.5, window.innerHeight * 0.5, ja() ? 'モード' : 'Mode', [
            { label: 'Object', active: State.get().mode === 'object', action: () => State.setMode('object') },
            { label: 'Edit', active: State.get().mode === 'edit', action: () => State.setMode('edit') },
            { label: 'Sculpt', active: State.get().mode === 'sculpt', action: () => State.setMode('sculpt') },
            { label: 'Texture Paint', active: State.get().mode === 'texture_paint', action: () => State.setMode('texture_paint') }
          ]);
          return;
        }
        if (e.ctrlKey && key === 'b' && State.get().mode === 'edit') { e.preventDefault(); runCommand(() => E3D.MeshEdit.beginModalBevel()); return; }
        if (e.ctrlKey && key === 'r' && State.get().mode === 'edit') { e.preventDefault(); vp.startTwoStageTool('loopcut', lastMousePos.x, lastMousePos.y); return; }
        if (e.ctrlKey && key === 'j') { e.preventDefault(); runCommand(() => E3D.Primitives.joinSelected()); return; }
        if (e.ctrlKey && key === 'a') { e.preventDefault(); runCommand(() => E3D.Primitives.applyTransforms('all')); return; }
        if (e.ctrlKey && key === 's') { e.preventDefault(); E3D.Persistence.downloadProjectJson(); return; }
        if (e.ctrlKey && key === 'p') { e.preventDefault(); const a = State.getActiveObject(); if (a) { State.pushUndo('Set Parent'); State.getSelectedObjects().forEach((o) => { if (o.id !== a.id) o.parentId = a.id; }); Events.emit('scene:changed'); } return; }
        if (e.altKey && key === 'p') { e.preventDefault(); State.pushUndo('Clear Parent'); State.getSelectedObjects().forEach((o) => { o.parentId = null; }); Events.emit('scene:changed'); return; }

        if (e.key === 'F2') { e.preventDefault(); renameActivePrompt(); return; }
        if (e.key === 'F3') { e.preventDefault(); Controls.openSearchMenu(); return; }
        if (e.key === 'F12') { e.preventDefault(); E3D.Exporters.renderStillImage(); return; }
        if (e.shiftKey && key === 'r') { e.preventDefault(); if (lastActionFn) lastActionFn(); return; }

        if (e.key === 'Tab') { e.preventDefault(); State.setMode(State.get().mode === 'edit' ? 'object' : 'edit'); return; }
        if (e.shiftKey && key === 'a') { e.preventDefault(); openDropdown(window.innerWidth * 0.4, window.innerHeight * 0.3, getViewportMenuItems('add')); return; }
        if (e.shiftKey && key === 'd') { e.preventDefault(); runCommand(() => E3D.Primitives.duplicateSelected(false)); return; }
        if (e.altKey && key === 'd') { e.preventDefault(); runCommand(() => E3D.Primitives.duplicateSelected(true)); return; }
        if (e.shiftKey && key === 'tab') { e.preventDefault(); State.get().snap.enabled = !State.get().snap.enabled; Events.emit('toolsettings:refresh'); return; }
        if (e.shiftKey && key === 's') {
          e.preventDefault();
          openPieMenu(window.innerWidth * 0.5, window.innerHeight * 0.5, ja() ? 'スナップ' : 'Snap', [
            { label: ja() ? 'カーソル→原点' : 'Cursor to Origin', action: () => { State.get().cursor.location = [0, 0, 0]; Events.emit('cursor:changed', State.get().cursor); } },
            { label: ja() ? 'カーソル→選択物' : 'Cursor to Selected', action: () => { const a = State.getActiveObject(); if (a) { State.get().cursor.location = [...a.location]; Events.emit('cursor:changed', State.get().cursor); } } },
            { label: ja() ? '選択物→カーソル' : 'Selection to Cursor', action: () => { const a = State.getActiveObject(); if (a) { State.pushUndo('Snap to Cursor'); a.location = [...State.get().cursor.location]; Events.emit('object:changed', { ids: [a.id] }); } } }
          ]);
          return;
        }

        if (key === 'h' && State.get().mode === 'object') {
          if (e.altKey) setHideObjects('show_all');
          else if (e.shiftKey) setHideObjects('hide_unselected');
          else setHideObjects('hide_selected');
          return;
        }
        if (key === 'm' && State.get().mode === 'object') { openMoveToCollectionModal(); return; }

        if (e.key === '.') {
          openPieMenu(window.innerWidth * 0.5, window.innerHeight * 0.5, ja() ? 'ピボット' : 'Pivot Point', [
            { label: 'Median', active: State.get().pivot === 'median', action: () => { State.get().pivot = 'median'; Events.emit('toolsettings:refresh'); } },
            { label: 'BBox', active: State.get().pivot === 'bbox', action: () => { State.get().pivot = 'bbox'; Events.emit('toolsettings:refresh'); } },
            { label: '3D Cursor', active: State.get().pivot === 'cursor', action: () => { State.get().pivot = 'cursor'; Events.emit('toolsettings:refresh'); } },
            { label: 'Individual', active: State.get().pivot === 'individual', action: () => { State.get().pivot = 'individual'; Events.emit('toolsettings:refresh'); } },
            { label: 'Active', active: State.get().pivot === 'active', action: () => { State.get().pivot = 'active'; Events.emit('toolsettings:refresh'); } }
          ]);
          return;
        }
        if (e.key === ',') {
          openPieMenu(window.innerWidth * 0.5, window.innerHeight * 0.5, ja() ? '座標軸' : 'Orientation', [
            { label: 'Global', active: State.get().orientation === 'global', action: () => { State.get().orientation = 'global'; Events.emit('toolsettings:refresh'); } },
            { label: 'Local', active: State.get().orientation === 'local', action: () => { State.get().orientation = 'local'; Events.emit('toolsettings:refresh'); } },
            { label: 'Normal', active: State.get().orientation === 'normal', action: () => { State.get().orientation = 'normal'; Events.emit('toolsettings:refresh'); } },
            { label: 'View', active: State.get().orientation === 'view', action: () => { State.get().orientation = 'view'; Events.emit('toolsettings:refresh'); } },
            { label: 'Cursor', active: State.get().orientation === 'cursor', action: () => { State.get().orientation = 'cursor'; Events.emit('toolsettings:refresh'); } }
          ]);
          return;
        }
        if (e.key === '`' || e.key === '@') {
          openPieMenu(window.innerWidth * 0.5, window.innerHeight * 0.5, ja() ? '視点' : 'View', [
            { label: 'Top', action: () => vp.setPresetView('top') },
            { label: 'Right', action: () => vp.setPresetView('right') },
            { label: 'Front', action: () => vp.setPresetView('front') },
            { label: 'Bottom', action: () => vp.setPresetView('bottom') },
            { label: 'Left', action: () => vp.setPresetView('left') },
            { label: 'Camera', action: () => vp.setPresetView('camera') }
          ]);
          return;
        }

        if (key === 'z' && !e.altKey) {
          openPieMenu(window.innerWidth * 0.5, window.innerHeight * 0.5, ja() ? 'シェーディング' : 'Shading', [
            { label: ja() ? 'ワイヤーフレーム' : 'Wireframe', action: () => { State.get().viewport.shading = 'wireframe'; Events.emit('viewport:changed'); } },
            { label: ja() ? 'ソリッド' : 'Solid', action: () => { State.get().viewport.shading = 'solid'; Events.emit('viewport:changed'); } },
            { label: ja() ? 'マテリアル' : 'Material', action: () => { State.get().viewport.shading = 'material'; Events.emit('viewport:changed'); } },
            { label: ja() ? 'レンダード' : 'Rendered', action: () => { State.get().viewport.shading = 'rendered'; Events.emit('viewport:changed'); } }
          ]);
          return;
        }
        if (e.altKey && key === 'z') { State.get().viewport.xray = !State.get().viewport.xray; Events.emit('viewport:changed'); return; }
        if (e.altKey && key === 'i') { const a = State.getActiveObject(); if (a) { State.pushUndo('Clear Keyframes'); a.keyframes = {}; E3D.Timeline?.draw(); } return; }

        if (key === 'g') vp.startModalTransform('move');
        else if (key === 'r') vp.startModalTransform('rotate');
        else if (key === 's') vp.startModalTransform('scale');
        else if (key === 'k' && State.get().mode === 'edit') vp.startTwoStageTool('knife', lastMousePos.x, lastMousePos.y);
        else if (key === 'e' && State.get().mode === 'edit') runCommand(() => E3D.MeshEdit.beginModalExtrude());
        else if (key === 'i' && State.get().mode === 'edit') runCommand(() => E3D.MeshEdit.beginModalInset());
        else if (key === 'i' && State.get().mode === 'object') runCommand(() => E3D.Timeline.insertKeyframes('locrotscale'));
        else if (key === 'm' && State.get().mode === 'edit') runCommand(() => E3D.MeshEdit.mergeAtCenter());
        else if (key === 'x' || e.key === 'Delete') {
          runCommand(() => (State.get().mode === 'edit' ? E3D.MeshEdit.deleteSelectedElements('faces') : E3D.Primitives.deleteSelected()));
        } else if (key === 'a') {
          if (State.get().mode === 'edit') E3D.MeshEdit.selectAll(true);
          else State.setSelection(e.altKey ? [] : State.get().objectOrder);
        } else if (key === 't') E3D.Workspace.toggleToolbar();
        else if (key === 'n') E3D.Workspace.toggleSidebar();
        else if (key === 'o') { State.get().proportional.enabled = !State.get().proportional.enabled; Events.emit('toolsettings:refresh'); }
        else if (e.key === ' ') { e.preventDefault(); E3D.Timeline.togglePlay(); }
        else if (e.key === '1' && State.get().mode === 'edit') State.setMeshSubMode('vertex');
        else if (e.key === '2' && State.get().mode === 'edit') State.setMeshSubMode('edge');
        else if (e.key === '3' && State.get().mode === 'edit') State.setMeshSubMode('face');
        else if (e.code === 'Numpad1') vp.setPresetView(e.ctrlKey ? 'back' : 'front');
        else if (e.code === 'Numpad3') vp.setPresetView(e.ctrlKey ? 'left' : 'right');
        else if (e.code === 'Numpad7') vp.setPresetView(e.ctrlKey ? 'bottom' : 'top');
        else if (e.code === 'Numpad0') vp.setPresetView('camera');
        else if (e.code === 'Numpad5') { State.get().viewport.ortho = !State.get().viewport.ortho; Events.emit('viewport:changed'); }
        else if (e.code === 'NumpadDecimal') vp.frameSelected();
        else if (e.key === 'Home') vp.frameAll();
      });
    }
  };

  E3D.Controls = Controls;
})(window.Editor3D);
// editor-3d/js/ui/controls.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;

  let scrubTarget = null;

  function ja() {
    return I18n.getLang() === 'ja';
  }

  function closeMenus() {
    const dd = document.getElementById('e3d-dropdown-layer');
    const pie = document.getElementById('e3d-pie-layer');
    if (dd) dd.innerHTML = '';
    if (pie) pie.innerHTML = '';
    document.querySelectorAll('.e3d-menu-trigger.is-open').forEach((el) => el.classList.remove('is-open'));
  }

  function openDropdown(x, y, items) {
    closeMenus();
    const layer = document.getElementById('e3d-dropdown-layer');
    if (!layer) return;
    const box = document.createElement('div');
    box.className = 'e3d-dropdown';
    box.style.left = `${Math.min(x, window.innerWidth - 210)}px`;
    box.style.top = `${Math.min(y, window.innerHeight - 280)}px`;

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
      btn.innerHTML = `<span>${Utils.escapeHtml(item.label)}</span>${item.key ? `<span class="e3d-dd-key">${item.key}</span>` : ''}`;
      btn.addEventListener('click', () => {
        closeMenus();
        if (item.action) item.action();
      });
      box.appendChild(btn);
    }
    layer.appendChild(box);
  }

  function openPieMenu(cx, cy, title, items) {
    closeMenus();
    const layer = document.getElementById('e3d-pie-layer');
    if (!layer) return;
    const radius = 92;
    const wrap = document.createElement('div');
    wrap.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;z-index:4200;`;

    const center = document.createElement('div');
    center.textContent = title;
    center.style.cssText = 'position:absolute;transform:translate(-50%,-50%);padding:4px 8px;background:#222222;border:1px solid #1a1a1a;font-size:11px;font-weight:700;color:#e2e2e2;white-space:nowrap;';
    wrap.appendChild(center);

    items.forEach((it, idx) => {
      const ang = (idx / items.length) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(ang) * radius;
      const py = Math.sin(ang) * radius;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `e3d-btn ${it.active ? 'e3d-btn-primary' : ''}`;
      btn.textContent = it.label;
      btn.style.cssText = `position:absolute;left:${px}px;top:${py}px;transform:translate(-50%,-50%);min-width:94px;`;
      btn.addEventListener('click', () => {
        closeMenus();
        if (it.action) it.action();
      });
      wrap.appendChild(btn);
    });
    layer.appendChild(wrap);
  }

  function getTopMenuItems(menuId) {
    if (menuId === 'file') {
      return [
        { label: ja() ? '新規シーン' : 'New Scene', key: 'Ctrl+N', action: () => State.resetNew() },
        { label: ja() ? '開く (.pm3d / 3D)...' : 'Open (.pm3d / 3D)...', action: () => E3D.Exporters.openImportDialog() },
        { label: ja() ? 'プロジェクト保存 (.pm3d)' : 'Save Project (.pm3d)', key: 'Ctrl+S', action: () => E3D.Persistence.downloadProjectJson() },
        'sep',
        { label: ja() ? 'インポート (glTF / OBJ / STL / PLY)' : 'Import glTF / OBJ / STL / PLY', action: () => E3D.Exporters.openImportDialog() },
        { label: ja() ? 'エクスポート glTF Binary (.glb)' : 'Export glTF Binary (.glb)', action: () => E3D.Exporters.exportFormat('glb') },
        { label: ja() ? 'エクスポート Wavefront (.obj)' : 'Export Wavefront (.obj)', action: () => E3D.Exporters.exportFormat('obj') },
        { label: ja() ? 'エクスポート STL (.stl)' : 'Export STL (.stl)', action: () => E3D.Exporters.exportFormat('stl') },
        { label: ja() ? 'エクスポート PLY (.ply)' : 'Export PLY (.ply)', action: () => E3D.Exporters.exportFormat('ply') },
        'sep',
        { label: ja() ? '[拡張] FBX / USD / Alembic 変換' : '[Ext] FBX / USD / Alembic', action: () => E3D.Extensions.openSlot('pro_io') }
      ];
    }
    if (menuId === 'edit') {
      return [
        { label: ja() ? '元に戻す (Undo)' : 'Undo', key: 'Ctrl+Z', action: () => State.undo() },
        { label: ja() ? 'やり直す (Redo)' : 'Redo', key: 'Ctrl+Shift+Z', action: () => State.redo() },
        { label: ja() ? '操作履歴...' : 'Undo History...', key: 'Ctrl+Alt+Z', action: () => E3D.UI.openUndoHistoryModal() },
        'sep',
        { label: ja() ? 'メニュー検索' : 'Menu Search', key: 'F3', action: () => Controls.openSearchMenu() },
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
        { label: ja() ? 'メインエリア最大化' : 'Maximize Main Area', key: 'Ctrl+Space', action: () => E3D.Workspace.toggleMaximize('main') }
      ];
    }
    return [
      { label: ja() ? 'Project-Mix 共通アセット連携' : 'Project-Mix Shared Assets', action: () => E3D.Persistence.openAssetsModal() },
      { label: ja() ? '[拡張] Python (bpy) スロット' : '[Ext] Python (bpy) Slot', action: () => E3D.Extensions.openSlot('python_bpy') }
    ];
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
    if (State.get().mode === 'edit') {
      return [
        { label: ja() ? '領域を押し出し (カーソル移動)' : 'Extrude Region (Cursor)', key: 'E', action: () => E3D.MeshEdit.beginModalExtrude() },
        { label: ja() ? '面の差し込み (インセット)' : 'Inset Faces', key: 'I', action: () => E3D.MeshEdit.beginModalInset() },
        { label: ja() ? 'ベベル (面取り)' : 'Bevel', key: 'Ctrl+B', action: () => E3D.MeshEdit.beginModalBevel() },
        { label: ja() ? '細分化 (Subdivide)' : 'Subdivide', key: 'Ctrl+R', action: () => E3D.MeshEdit.subdivide(1) },
        { label: ja() ? '頂点をスムーズ' : 'Smooth Vertices', action: () => E3D.MeshEdit.smoothSelected(0.5, 2) },
        'sep',
        { label: ja() ? '中心にマージ' : 'Merge at Center', key: 'M', action: () => E3D.MeshEdit.mergeAtCenter() },
        { label: ja() ? '距離でマージ (重複頂点削除)' : 'Merge by Distance', action: () => E3D.MeshEdit.mergeByDistance(0.01) },
        { label: ja() ? '面を三角化' : 'Triangulate Faces', key: 'Ctrl+T', action: () => E3D.MeshEdit.triangulate() },
        { label: ja() ? '面の向きを外側に揃える' : 'Recalculate Normals Outside', key: 'Shift+N', action: () => E3D.MeshEdit.recalculateNormals() },
        { label: ja() ? '法線を反転' : 'Flip Normals', action: () => E3D.MeshEdit.flipNormals() },
        { label: ja() ? '選択部分を別オブジェクトへ分離' : 'Separate Selection', key: 'P', action: () => E3D.MeshEdit.separateSelection() }
      ];
    }
    return [
      { label: ja() ? 'オブジェクトを複製' : 'Duplicate Objects', key: 'Shift+D', action: () => E3D.Primitives.duplicateSelected(false) },
      { label: ja() ? 'リンク複製' : 'Duplicate Linked', key: 'Alt+D', action: () => E3D.Primitives.duplicateSelected(true) },
      { label: ja() ? '統合 (Join)' : 'Join', key: 'Ctrl+J', action: () => E3D.Primitives.joinSelected() },
      'sep',
      { label: ja() ? 'スムーズシェード' : 'Shade Smooth', action: () => E3D.Primitives.setShadeSmooth(true) },
      { label: ja() ? 'フラットシェード' : 'Shade Flat', action: () => E3D.Primitives.setShadeSmooth(false) },
      'sep',
      { label: ja() ? '全トランスフォームを適用' : 'Apply All Transforms', key: 'Ctrl+A', action: () => E3D.Primitives.applyTransforms('all') },
      { label: ja() ? '原点をジオメトリへ移動' : 'Origin to Geometry', action: () => E3D.Primitives.setOrigin('origin_to_geometry') },
      { label: ja() ? '原点を3Dカーソルへ移動' : 'Origin to 3D Cursor', action: () => E3D.Primitives.setOrigin('origin_to_cursor') },
      'sep',
      { label: ja() ? '削除' : 'Delete', key: 'X', action: () => E3D.Primitives.deleteSelected() }
    ];
  }

  function buildSearchCommands() {
    return [
      { label: ja() ? '追加 > 立方体 (Cube)' : 'Add > Cube', action: () => E3D.Primitives.addPrimitive('mesh', 'cube') },
      { label: ja() ? '追加 > UV球 (UV Sphere)' : 'Add > UV Sphere', action: () => E3D.Primitives.addPrimitive('mesh', 'uv_sphere') },
      { label: ja() ? '追加 > 円柱 (Cylinder)' : 'Add > Cylinder', action: () => E3D.Primitives.addPrimitive('mesh', 'cylinder') },
      { label: ja() ? '追加 > トーラス (Torus)' : 'Add > Torus', action: () => E3D.Primitives.addPrimitive('mesh', 'torus') },
      { label: ja() ? '追加 > モンキー (Suzanne)' : 'Add > Monkey (Suzanne)', action: () => E3D.Primitives.addPrimitive('mesh', 'monkey') },
      { label: ja() ? '追加 > ポイントライト' : 'Add > Point Light', action: () => E3D.Primitives.addPrimitive('light', 'point') },
      { label: ja() ? 'オブジェクト > スムーズシェード' : 'Object > Shade Smooth', action: () => E3D.Primitives.setShadeSmooth(true) },
      { label: ja() ? 'オブジェクト > フラットシェード' : 'Object > Shade Flat', action: () => E3D.Primitives.setShadeSmooth(false) },
      { label: ja() ? 'オブジェクト > 全トランスフォーム適用' : 'Object > Apply All Transforms', action: () => E3D.Primitives.applyTransforms('all') },
      { label: ja() ? 'オブジェクト > 統合 (Join)' : 'Object > Join', action: () => E3D.Primitives.joinSelected() },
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

  const Controls = {
    openContextMenu(x, y) {
      openDropdown(x, y, getViewportMenuItems('object'));
    },

    openSearchMenu() {
      if (!E3D.UI) return;
      const cmds = buildSearchCommands();
      E3D.UI.openModal(ja() ? 'オペレータ検索 [F3]' : 'Operator Search [F3]', `
        <input type="text" id="e3d-f3-input" class="e3d-input" style="width:100%;margin-bottom:8px;" placeholder="${ja() ? 'コマンド名を入力...' : 'Type command...'}">
        <div id="e3d-f3-list" style="max-height:260px;overflow-y:auto;border:1px solid var(--border-subtle);"></div>
      `, [{ label: I18n.t('common.close'), action: () => E3D.UI.closeModal() }]);

      const inp = document.getElementById('e3d-f3-input');
      const list = document.getElementById('e3d-f3-list');
      const renderList = (q) => {
        const filtered = cmds.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));
        list.innerHTML = filtered.map((c, i) => `<div class="e3d-outliner-row" data-f3-idx="${i}">${Utils.escapeHtml(c.label)}</div>`).join('');
        list.querySelectorAll('[data-f3-idx]').forEach((row, i) => {
          row.addEventListener('click', () => {
            E3D.UI.closeModal();
            filtered[i].action();
          });
        });
      };
      renderList('');
      inp.focus();
      inp.addEventListener('input', () => renderList(inp.value));
    },

    init() {
      window.addEventListener('mousedown', (e) => {
        const el = e.target.closest('.e3d-scrub');
        if (!el || e.button !== 0 || document.activeElement === el) return;
        scrubTarget = {
          el,
          startX: e.clientX,
          startVal: Utils.parseExpression(el.value, 0),
          step: Number(el.getAttribute('data-scrub-step')) || 0.05,
          min: el.getAttribute('data-min') !== '' ? Number(el.getAttribute('data-min')) : -Infinity,
          max: el.getAttribute('data-max') !== '' ? Number(el.getAttribute('data-max')) : Infinity,
          moved: false
        };
      });

      window.addEventListener('mousemove', (e) => {
        if (!scrubTarget) return;
        const dx = e.clientX - scrubTarget.startX;
        if (!scrubTarget.moved && Math.abs(dx) < 3) return;
        if (!scrubTarget.moved) {
          scrubTarget.moved = true;
          scrubTarget.el.classList.add('is-scrubbing');
          State.pushUndo('Scrub Value');
        }
        const mult = e.shiftKey ? 0.1 : (e.ctrlKey ? 5 : 1);
        let next = scrubTarget.startVal + dx * 0.25 * scrubTarget.step * mult;
        next = Utils.clamp(next, scrubTarget.min, scrubTarget.max);
        scrubTarget.el.value = Utils.formatNumber(next, 3);
        Events.emit('scrub:update', { el: scrubTarget.el, value: next });
      });

      window.addEventListener('mouseup', () => {
        if (scrubTarget) {
          if (scrubTarget.moved) {
            scrubTarget.el.classList.remove('is-scrubbing');
            scrubTarget.el.dispatchEvent(new Event('change'));
          }
          scrubTarget = null;
        }
      });

      document.querySelectorAll('.e3d-menu-trigger').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const r = btn.getBoundingClientRect();
          btn.classList.add('is-open');
          openDropdown(r.left, r.bottom + 1, getTopMenuItems(btn.getAttribute('data-menu')));
        });
      });

      document.querySelectorAll('[data-vp-menu]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const r = btn.getBoundingClientRect();
          openDropdown(r.left, r.bottom + 1, getViewportMenuItems(btn.getAttribute('data-vp-menu')));
        });
      });

      window.addEventListener('mousedown', (e) => {
        if (!e.target.closest('.e3d-dropdown') && !e.target.closest('#e3d-pie-layer')) closeMenus();
      });

      // Edit Mode Element Picking (capture phase)
      const cvs = document.getElementById('e3d-canvas');
      if (cvs) {
        cvs.addEventListener('mousedown', (e) => {
          if (State.get().mode === 'edit' && e.button === 0 && !e.altKey && E3D.MeshEdit) {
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
        const mt = vp && vp.getModalTransform();
        if (mt && mt.active) {
          const k = e.key.toLowerCase();
          if (k === 'x' || k === 'y' || k === 'z') {
            if (e.shiftKey) {
              mt.axisLock = k === 'x' ? 'yz' : (k === 'y' ? 'xz' : 'xy');
            } else if (mt.axisLock === k) {
              // Pressing the same axis twice toggles Local <-> Global space
              mt.localSpace = !mt.localSpace;
            } else {
              mt.axisLock = k;
              mt.localSpace = State.get().orientation === 'local';
            }
            vp.updateAxisGuidesVisual();
            vp.updateStatsHud();
            return;
          }
          if (/^[0-9.\-]$/.test(e.key)) {
            mt.numericBuffer += e.key;
            vp.applyModalNumeric();
            return;
          }
          if (e.key === 'Backspace') {
            mt.numericBuffer = mt.numericBuffer.slice(0, -1);
            vp.applyModalNumeric();
            return;
          }
          if (e.key === 'Enter') { vp.finishModalTransform(false); return; }
          if (e.key === 'Escape') { vp.finishModalTransform(true); return; }
          return;
        }

        const key = e.key.toLowerCase();
        if (e.ctrlKey && key === 'z' && !e.shiftKey && !e.altKey) { e.preventDefault(); State.undo(); return; }
        if (e.ctrlKey && e.shiftKey && key === 'z') { e.preventDefault(); State.redo(); return; }
        if (e.ctrlKey && e.altKey && key === 'z') { e.preventDefault(); E3D.UI.openUndoHistoryModal(); return; }
        if (e.ctrlKey && key === ' ') { e.preventDefault(); E3D.Workspace.toggleMaximize('main'); return; }
        if (e.ctrlKey && e.altKey && key === 'q') { State.get().viewport.quadView = !State.get().viewport.quadView; return; }
        if (e.ctrlKey && key === 'b' && State.get().mode === 'edit') { e.preventDefault(); E3D.MeshEdit.beginModalBevel(); return; }
        if (e.ctrlKey && key === 'r' && State.get().mode === 'edit') { e.preventDefault(); E3D.MeshEdit.subdivide(1); return; }
        if (e.ctrlKey && key === 'j') { e.preventDefault(); E3D.Primitives.joinSelected(); return; }
        if (e.ctrlKey && key === 'a') { e.preventDefault(); E3D.Primitives.applyTransforms('all'); return; }
        if (e.ctrlKey && key === 's') { e.preventDefault(); E3D.Persistence.downloadProjectJson(); return; }

        if (e.key === 'F3') { e.preventDefault(); Controls.openSearchMenu(); return; }
        if (e.key === 'F12') { e.preventDefault(); E3D.Exporters.renderStillImage(); return; }

        if (e.key === 'Tab') {
          e.preventDefault();
          State.setMode(State.get().mode === 'edit' ? 'object' : 'edit');
          return;
        }

        if (e.shiftKey && key === 'a') {
          e.preventDefault();
          openDropdown(window.innerWidth * 0.4, window.innerHeight * 0.3, getViewportMenuItems('add'));
          return;
        }
        if (e.shiftKey && key === 'd') { e.preventDefault(); E3D.Primitives.duplicateSelected(false); return; }
        if (e.altKey && key === 'd') { e.preventDefault(); E3D.Primitives.duplicateSelected(true); return; }
        if (e.shiftKey && key === 'tab') {
          e.preventDefault();
          State.get().snap.enabled = !State.get().snap.enabled;
          Events.emit('toolsettings:refresh');
          return;
        }
        if (e.shiftKey && key === 's') {
          e.preventDefault();
          openPieMenu(window.innerWidth * 0.5, window.innerHeight * 0.5, ja() ? 'スナップ' : 'Snap', [
            { label: ja() ? 'カーソル→原点' : 'Cursor to Origin', action: () => { State.get().cursor.location = [0, 0, 0]; Events.emit('cursor:changed', State.get().cursor); } },
            { label: ja() ? 'カーソル→選択物' : 'Cursor to Selected', action: () => { const a = State.getActiveObject(); if (a) { State.get().cursor.location = [...a.location]; Events.emit('cursor:changed', State.get().cursor); } } },
            { label: ja() ? '選択物→カーソル' : 'Selection to Cursor', action: () => { const a = State.getActiveObject(); if (a) { State.pushUndo('Snap to Cursor'); a.location = [...State.get().cursor.location]; Events.emit('object:changed', { ids: [a.id] }); } } }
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
        if (e.altKey && key === 'z') {
          State.get().viewport.xray = !State.get().viewport.xray;
          Events.emit('viewport:changed');
          return;
        }

        if (key === 'g') vp.startModalTransform('move');
        else if (key === 'r') vp.startModalTransform('rotate');
        else if (key === 's') vp.startModalTransform('scale');
        else if (key === 'e' && State.get().mode === 'edit') E3D.MeshEdit.beginModalExtrude();
        else if (key === 'i' && State.get().mode === 'edit') E3D.MeshEdit.beginModalInset();
        else if (key === 'i' && State.get().mode === 'object') E3D.Timeline.insertKeyframes('locrotscale');
        else if (key === 'm' && State.get().mode === 'edit') E3D.MeshEdit.mergeAtCenter();
        else if (key === 'x' || e.key === 'Delete') {
          if (State.get().mode === 'edit') E3D.MeshEdit.deleteSelectedElements('faces');
          else E3D.Primitives.deleteSelected();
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
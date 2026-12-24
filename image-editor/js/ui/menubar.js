// image-editor/js/ui/menubar.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Constants, Utils } = PE;

  const EXTRA_EN = {
    '開く (画像 / .pmix)...': 'Open (Image / .pmix)...',
    'プロジェクトを保存 (.pmix)': 'Save Project (.pmix)',
    'キャンバスサイズ...': 'Canvas Size...', 'キャンバスサイズ': 'Canvas Size',
    'キャンバスを水平に反転': 'Flip Canvas Horizontal', 'キャンバスを垂直に反転': 'Flip Canvas Vertical',
    'フェード...': 'Fade...', 'カット': 'Cut', 'コピー': 'Copy', '結合部分をコピー': 'Copy Merged',
    'ペースト': 'Paste', '特殊ペースト': 'Paste Special', '同じ位置にペースト': 'Paste in Place',
    '選択範囲内へペースト': 'Paste Into', '消去': 'Clear', '塗りつぶし...': 'Fill...', '境界線を描く...': 'Stroke...',
    '切り抜き (選択範囲)': 'Crop (Selection)', 'トリミング...': 'Trim...', '複製': 'Duplicate...', '画像を適用...': 'Apply Image...',
    '背景からレイヤーへ': 'Layer from Background', '選択範囲をコピーしたレイヤー': 'Layer via Copy',
    '選択範囲をカットしたレイヤー': 'Layer via Cut', '非表示レイヤーを削除': 'Delete Hidden Layers',
    'レイヤーカラー': 'Layer Color', '下のレイヤーと結合': 'Merge Down',
    'スクリーンモード切替': 'Toggle Fullscreen Mode',
    'フェード': 'Fade', '塗りつぶし': 'Fill', '境界線を描く': 'Stroke', 'トリミング': 'Trim', '画像を適用': 'Apply Image',
    '内容:': 'Contents:', '描画色': 'Foreground Color', '背景色': 'Background Color',
    'カスタムカラー': 'Color...', '50%グレー': '50% Gray', '透明部分の保護': 'Preserve Transparency',
    '位置:': 'Location:', '内側': 'Inside', '中央': 'Center', '外側': 'Outside',
    '基準カラー:': 'Based On:', '透明ピクセル': 'Transparent Pixels',
    '左上ピクセルカラー': 'Top Left Pixel Color', '右下ピクセルカラー': 'Bottom Right Pixel Color',
    'ソース:': 'Source:', '結合されたレイヤー': 'Merged', '反転': 'Invert'
  };

  class MenuBarUI {
    constructor() {
      this.container = null;
      this.openMenuId = null;
      this.openDropdownEl = null;
      this._boundDocDown = this._onDocumentPointerDown.bind(this);
    }

    _t(str) {
      if (!PE.I18n) return str;
      const res = PE.I18n.translateText(str);
      if (res === str && PE.I18n.lang === 'en' && EXTRA_EN[str]) return EXTRA_EN[str];
      return res;
    }

    init() {
      this.container = document.getElementById('menu-items');
      if (!this.container) return;
      this._injectSubmenuStyles();
      this._renderTopLevel();
      this._bindModalEvents();
      document.addEventListener('pointerdown', this._boundDocDown);
      Events.on('extension:slot-requested', ({ slot, source }) => {
        if (slot === 'ai' && PE.AIBridge) PE.AIBridge.openDialog(source);
        else this.showExtensionDialog(slot, source);
      });
      Events.on('language:changed', () => this._renderTopLevel());
      Events.on('action:trigger', (p) => { if (p?.action === 'select-and-mask') this.openSelectRefineModal(); });
    }

    _injectSubmenuStyles() {
      if (document.getElementById('menubar-submenu-style')) return;
      const st = document.createElement('style');
      st.id = 'menubar-submenu-style';
      st.textContent = `.menu-item-row{position:relative;}.menu-submenu{position:absolute;top:-4px;left:100%;min-width:225px;background:var(--bg-surface);border:1px solid var(--border-control);border-radius:var(--radius-sm);box-shadow:var(--shadow-popup);padding:4px 0;z-index:1600;display:none;}.menu-item-row:hover>.menu-submenu,.menu-item-row.submenu-open>.menu-submenu{display:block;}`;
      document.head.appendChild(st);
    }

    _focusPanel(panelId) {
      const dock = document.getElementById('right-dock');
      const splitter = document.getElementById('right-splitter');
      if (dock) dock.classList.remove('hidden');
      if (splitter) splitter.classList.remove('hidden');
      const tab = document.querySelector(`#right-dock .panel-tab[data-panel="${panelId}"]`);
      if (tab) tab.click();
    }

    _toggleBarVisibility(elId) {
      const el = document.getElementById(elId);
      if (el) el.classList.toggle('hidden');
      if (elId === 'right-dock') {
        document.getElementById('right-splitter')?.classList.toggle('hidden', el?.classList.contains('hidden'));
      }
    }

    _toggleWorkspaceFlipped() {
      if (!PE.Preferences) return;
      PE.Preferences.data.workspaceFlipped = !PE.Preferences.data.workspaceFlipped;
      PE.Preferences.save();
      PE.Preferences.applyAll();
    }

    _toggleFullscreen() {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    }

    _getMenuSchema() {
      const doc = PE.State.getActiveDocument();
      const layer = PE.State.getActiveLayer(doc);
      const hasDoc = !!doc;
      const hasSel = !!(doc && doc.selection?.active);
      const hasLastFilter = !!(PE.Filters && PE.Filters.lastApplied);
      const hasClip = !!(PE.CanvasOps && PE.CanvasOps.hasClipboard());
      const canFade = !!(PE.History?.canUndo(doc));
      const qFmt = PE.Preferences?.data?.quickExportFormat || 'png';
      const isFlipped = !!PE.Preferences?.data?.workspaceFlipped;

      const adjItems = (PE.Adjustments ? PE.Adjustments.list() : []).map((a) => ({
        label: a.label, disabled: !hasDoc, action: () => this._triggerAdjustment(a.id)
      }));

      const newAdjLayerItems = (PE.Adjustments ? PE.Adjustments.list() : [])
        .filter((a) => !a.id.startsWith('auto-'))
        .map((a) => ({
          label: a.label.replace('...', ''), disabled: !hasDoc,
          action: () => {
            if (PE.Dialogs?.createAdjustmentLayer) {
              const def = PE.Adjustments.get(a.id);
              if (def.params.length === 0) PE.Dialogs.createAdjustmentLayer(doc, a.id, {}, def.label);
              else this._triggerAdjustment(a.id);
            }
          }
        }));

      const filterSubmenus = [];
      if (PE.Filters) {
        for (const cat of PE.Filters.getCategories()) {
          filterSubmenus.push({
            label: cat.label, isExt: cat.id === 'workspace',
            children: PE.Filters.list(cat.id).map((f) => ({
              label: f.label, isExt: !!f.extSlot, disabled: !hasDoc && !f.extSlot, action: () => this._triggerFilter(f.id)
            }))
          });
        }
      }

      const styleList = PE.Styles ? PE.Styles.list() : [
        { id: 'dropShadow', label: 'ドロップシャドウ' },
        { id: 'stroke', label: '境界線' },
        { id: 'colorOverlay', label: 'カラーオーバーレイ' }
      ];
      const styleChildren = styleList.map((s) => ({
        label: s.label + '...',
        disabled: !hasDoc || !layer || layer.type === 'group',
        action: () => this._triggerLayerStyle(s.id)
      }));
      if (PE.Styles) {
        styleChildren.push(
          { type: 'divider' },
          { label: 'スタイルをコピー', disabled: !hasDoc || !layer, action: () => PE.Styles.copyStyles(layer) },
          { label: 'スタイルをペースト', disabled: !hasDoc || !layer || !PE.Styles.hasClipboardStyles(), action: () => PE.Styles.pasteStyles(doc, layer.id) },
          { label: 'スタイルをクリア', disabled: !hasDoc || !layer, action: () => PE.Styles.clearStyles(doc, layer.id) }
        );
      }

      const maskItems = [
        { label: 'すべてを表示', disabled: !hasDoc || !layer || layer.type === 'group', action: () => PE.CanvasOps.addLayerMask(doc, layer, 'reveal') },
        { label: 'すべてを隠す', disabled: !hasDoc || !layer || layer.type === 'group', action: () => PE.CanvasOps.addLayerMask(doc, layer, 'hide') },
        { label: '選択範囲から作成', disabled: !hasDoc || !layer || !hasSel, action: () => PE.CanvasOps.addLayerMask(doc, layer, 'from-selection') },
        { type: 'divider' },
        { label: 'マスクを反転', disabled: !hasDoc || !layer?.maskCanvas, action: () => PE.CanvasOps.invertLayerMask(doc, layer) },
        { label: 'マスクを有効/無効', disabled: !hasDoc || !layer?.maskCanvas, action: () => { layer.maskEnabled = layer.maskEnabled === false; Events.emit('layers:changed', { doc }); PE.Renderer.requestRender(); } },
        { label: 'マスクを適用', disabled: !hasDoc || !layer?.maskCanvas, action: () => PE.CanvasOps.applyLayerMask(doc, layer) },
        { label: 'マスクを削除', disabled: !hasDoc || !layer?.maskCanvas, action: () => PE.CanvasOps.deleteLayerMask(doc, layer) }
      ];

      const colorLabelItems = (Constants.LAYER_COLORS || []).map((c) => ({
        label: c.label,
        disabled: !hasDoc || !layer,
        action: () => PE.State.setLayerColorLabel(doc, layer.id, c.id)
      }));

      return [
        {
          id: 'file', label: 'ファイル(F)',
          items: [
            { label: '新規...', shortcut: 'Ctrl+N', action: () => this.openNewDocumentModal() },
            { label: '開く (画像 / .pmix)...', shortcut: 'Ctrl+O', action: () => this._triggerFileOpen() },
            { label: 'プロジェクトを保存 (.pmix)', shortcut: 'Ctrl+S', disabled: !hasDoc, action: () => PE.FileIO?.saveProjectFile(doc) },
            { label: '閉じる', shortcut: 'Ctrl+W', disabled: !hasDoc, action: () => PE.State.closeDocument(doc.id) },
            { type: 'divider' },
            { label: `クイック書き出し (${qFmt.toUpperCase()})`, disabled: !hasDoc, action: () => this._exportFile(qFmt === 'jpeg' ? 'image/jpeg' : qFmt === 'webp' ? 'image/webp' : 'image/png', qFmt === 'jpeg' ? 'jpg' : qFmt) },
            { label: '書き出し形式 (Export As)...', shortcut: 'Ctrl+Shift+E', disabled: !hasDoc, action: () => PE.ExportDialog?.open(doc) },
            { label: 'PNGとして書き出し', disabled: !hasDoc, action: () => this._exportFile('image/png', 'png') },
            { label: 'JPEGとして書き出し', disabled: !hasDoc, action: () => this._exportFile('image/jpeg', 'jpg') },
            { label: 'WebPとして書き出し', disabled: !hasDoc, action: () => this._exportFile('image/webp', 'webp') },
            { type: 'divider' },
            { label: '共通アセットストアへ登録 (projectAssets)', disabled: !hasDoc, action: () => global.projectAssets?.syncActiveDocument() },
            { label: '全可視レイヤーを共通アセットへ出力', disabled: !hasDoc, action: () => { const res = global.projectAssets?.exportAllLayers(doc.id); if (res) Events.emit('status:notice', { message: `${res.length}個のレイヤーを共通アセットへ登録しました` }); } }
          ]
        },
        {
          id: 'edit', label: '編集(E)',
          items: [
            { label: '取り消し', shortcut: 'Ctrl+Z', disabled: !PE.History?.canUndo(doc), action: () => PE.History.undo(doc) },
            { label: 'やり直し', shortcut: 'Ctrl+Shift+Z', disabled: !PE.History?.canRedo(doc), action: () => PE.History.redo(doc) },
            { label: 'フェード...', shortcut: 'Shift+Ctrl+F', disabled: !canFade, action: () => this.openFadeModal(doc) },
            { type: 'divider' },
            { label: 'カット', shortcut: 'Ctrl+X', disabled: !hasDoc || !layer, action: () => PE.CanvasOps?.clipboardCut(doc) },
            { label: 'コピー', shortcut: 'Ctrl+C', disabled: !hasDoc || !layer, action: () => PE.CanvasOps?.clipboardCopy(doc, false) },
            { label: '結合部分をコピー', shortcut: 'Ctrl+Shift+C', disabled: !hasDoc, action: () => PE.CanvasOps?.clipboardCopy(doc, true) },
            { label: 'ペースト', shortcut: 'Ctrl+V', disabled: !hasDoc || !hasClip, action: () => PE.CanvasOps?.clipboardPaste(doc, 'normal') },
            {
              label: '特殊ペースト', disabled: !hasDoc || !hasClip,
              children: [
                { label: '同じ位置にペースト', shortcut: 'Ctrl+Shift+V', action: () => PE.CanvasOps?.clipboardPaste(doc, 'in-place') },
                { label: '選択範囲内へペースト', disabled: !hasSel, action: () => PE.CanvasOps?.clipboardPaste(doc, 'into') }
              ]
            },
            { label: '消去', shortcut: 'Del', disabled: !hasDoc || !layer, action: () => PE.CanvasOps?.clearSelection(doc) },
            { type: 'divider' },
            { label: '塗りつぶし...', shortcut: 'Shift+F5', disabled: !hasDoc || !layer, action: () => this.openFillModal(doc) },
            { label: '境界線を描く...', disabled: !hasDoc || !layer, action: () => this.openStrokeModal(doc) },
            { label: '描画色で塗りつぶし', shortcut: 'Alt+Back', disabled: !hasDoc || !layer, action: () => this._fillActiveLayer(PE.State.fgColor, '描画色で塗りつぶし') },
            { label: '背景色で塗りつぶし', shortcut: 'Ctrl+Back', disabled: !hasDoc || !layer, action: () => this._fillActiveLayer(PE.State.bgColor, '背景色で塗りつぶし') },
            { type: 'divider' },
            { label: '自由変形', shortcut: 'Ctrl+T', disabled: !hasDoc || !layer || layer.type === 'group', action: () => PE.Transform?.start(doc) },
            {
              label: '変形 (レイヤー単体)', disabled: !hasDoc || !layer || layer.type === 'group',
              children: [
                { label: '180°回転', action: () => this._transformSingleLayer(doc, layer, 180, false, false) },
                { label: '90° (時計回り)', action: () => this._transformSingleLayer(doc, layer, 90, false, false) },
                { label: '90° (反時計回り)', action: () => this._transformSingleLayer(doc, layer, -90, false, false) },
                { label: '水平方向に反転', action: () => this._transformSingleLayer(doc, layer, 0, true, false) },
                { label: '垂直方向に反転', action: () => this._transformSingleLayer(doc, layer, 0, false, true) }
              ]
            },
            { type: 'divider' },
            { label: '環境設定...', shortcut: 'Ctrl+K', action: () => this.openPreferencesModal() }
          ]
        },
        {
          id: 'image', label: 'イメージ(I)',
          items: [
            {
              label: 'モード',
              children: [
                { label: 'RGBカラー (8bit)', disabled: !hasDoc, action: () => Events.emit('status:notice', { message: '現在のモード: RGB 8bit' }) },
                { label: 'CMYKカラー [拡張]', isExt: true, action: () => this.showExtensionDialog('cmyk', 'CMYKモード変換') },
                { label: '16bit / 32bit [拡張]', isExt: true, action: () => this.showExtensionDialog('psb', '高ビット深度モード') }
              ]
            },
            { label: '色調補正', disabled: !hasDoc, children: adjItems },
            { type: 'divider' },
            { label: '画像解像度...', disabled: !hasDoc, action: () => this.openImageSizeModal(doc) },
            { label: 'キャンバスサイズ...', disabled: !hasDoc, action: () => this.openCanvasSizeModal(doc) },
            {
              label: '画像の回転', disabled: !hasDoc,
              children: [
                { label: '180°', action: () => this._rotateDocument(180) },
                { label: '90° (時計回り)', action: () => this._rotateDocument(90) },
                { label: '90° (反時計回り)', action: () => this._rotateDocument(-90) },
                { label: 'キャンバスを水平に反転', action: () => this._flipDocument(true, false) },
                { label: 'キャンバスを垂直に反転', action: () => this._flipDocument(false, true) }
              ]
            },
            { label: '切り抜き (選択範囲)', disabled: !hasDoc || !hasSel, action: () => PE.CanvasOps?.cropToSelection(doc) },
            { label: 'トリミング...', disabled: !hasDoc, action: () => this.openTrimModal(doc) },
            { type: 'divider' },
            { label: '複製...', disabled: !hasDoc, action: () => PE.State.duplicateDocument(doc) },
            { label: '画像を適用...', disabled: !hasDoc || !layer, action: () => this.openApplyImageModal(doc) }
          ]
        },
        {
          id: 'layer', label: 'レイヤー(L)',
          items: [
            { label: '新規レイヤー', shortcut: 'Ctrl+Shift+N', disabled: !hasDoc, action: () => PE.State.addLayer(doc) },
            { label: '背景からレイヤーへ', disabled: !hasDoc || !layer?.isBackground, action: () => PE.State.convertBackgroundToLayer(doc) },
            { label: '新規調整レイヤー (非破壊)', disabled: !hasDoc, children: newAdjLayerItems },
            { label: '選択範囲をコピーしたレイヤー', shortcut: 'Ctrl+J', disabled: !hasDoc || !layer, action: () => PE.State.duplicateSelectionOrLayer(doc) },
            { label: '選択範囲をカットしたレイヤー', shortcut: 'Ctrl+Shift+J', disabled: !hasDoc || !layer || !hasSel, action: () => PE.State.cutSelectionToLayer(doc) },
            { label: 'レイヤーを削除', disabled: !hasDoc || !layer || doc.layers.length <= 1, action: () => PE.State.removeLayer(doc, layer.id) },
            { label: '非表示レイヤーを削除', disabled: !hasDoc || doc.layers.length <= 1, action: () => PE.State.deleteHiddenLayers(doc) },
            { label: 'レイヤーカラー', disabled: !hasDoc || !layer, children: colorLabelItems },
            { type: 'divider' },
            { label: 'レイヤースタイル', disabled: !hasDoc || !layer, children: styleChildren },
            { label: 'レイヤーマスク', disabled: !hasDoc || !layer, children: maskItems },
            { label: layer?.clipped ? 'クリッピングマスクを解除' : 'クリッピングマスクを作成', shortcut: 'Ctrl+Alt+G', disabled: !hasDoc || !layer || layer.type === 'group', action: () => PE.CanvasOps?.toggleClippingMask(doc, layer) },
            { label: 'レイヤーをキャンバスに合わせる [GIMP]', disabled: !hasDoc || !layer || layer.type === 'group', action: () => PE.CanvasOps?.fitLayerToCanvas(doc, layer) },
            { type: 'divider' },
            { label: 'グループ化', shortcut: 'Ctrl+G', disabled: !hasDoc, action: () => Events.emit('action:trigger', { action: 'layer-group' }) },
            { label: '下のレイヤーと結合', shortcut: 'Ctrl+E', disabled: !hasDoc || !layer || doc.layers.indexOf(layer) <= 0, action: () => PE.State.mergeDown(doc) },
            { label: '表示レイヤーを結合', disabled: !hasDoc || doc.layers.length <= 1, action: () => this._mergeVisibleLayers(doc) },
            { label: '画像を統合', disabled: !hasDoc || doc.layers.length <= 1, action: () => this._flattenDocument(doc) }
          ]
        },
        {
          id: 'type', label: '書式(T)',
          items: [
            { label: '文字ツールを選択', shortcut: 'T', action: () => PE.State.setActiveTool('text') },
            { label: '選択中テキストを編集...', disabled: !hasDoc || !layer || layer.type !== 'text', action: () => PE.Text?.openEditDialog(doc, layer) }
          ]
        },
        {
          id: 'select', label: '選択範囲(S)',
          items: [
            { label: 'すべてを選択', shortcut: 'Ctrl+A', disabled: !hasDoc, action: () => Events.emit('action:trigger', { action: 'select-all' }) },
            { label: '選択を解除', shortcut: 'Ctrl+D', disabled: !hasDoc, action: () => Events.emit('action:trigger', { action: 'select-deselect' }) },
            { label: '再選択', shortcut: 'Ctrl+Shift+D', disabled: !hasDoc, action: () => Events.emit('action:trigger', { action: 'select-reselect' }) },
            { label: '選択範囲を反転', shortcut: 'Ctrl+Shift+I', disabled: !hasDoc, action: () => Events.emit('action:trigger', { action: 'select-inverse' }) },
            { type: 'divider' },
            { label: '選択範囲を調整 (ぼかし等)...', disabled: !hasDoc || !hasSel, action: () => this.openSelectRefineModal() }
          ]
        },
        {
          id: 'filter', label: 'フィルター(T)',
          items: [
            { label: hasLastFilter ? `前回のフィルター (${PE.Filters.get(PE.Filters.lastApplied.id)?.label.replace('...', '') || ''})` : '前回のフィルター', shortcut: 'Ctrl+F', disabled: !hasDoc || !hasLastFilter, action: () => { if (hasLastFilter) PE.Filters.applyToActiveLayer(PE.Filters.lastApplied.id, PE.Filters.lastApplied.params); } },
            { type: 'divider' },
            ...filterSubmenus
          ]
        },
        { id: '3d', label: '3D [拡張]', items: [{ label: '3D/動画タイムライン統合ブリッジ', isExt: true, action: () => this.showExtensionDialog('timeline3d', '3D / 動画統合ブリッジ') }] },
        {
          id: 'view', label: '表示(V)',
          items: [
            { label: 'ズームイン', shortcut: 'Ctrl++', disabled: !hasDoc, action: () => PE.Renderer.zoomAt(doc, doc.viewport.zoom * 1.25) },
            { label: 'ズームアウト', shortcut: 'Ctrl+-', disabled: !hasDoc, action: () => PE.Renderer.zoomAt(doc, doc.viewport.zoom / 1.25) },
            { label: '画面サイズに合わせる', shortcut: 'Ctrl+0', disabled: !hasDoc, action: () => PE.Renderer.fitToScreen(doc) },
            { label: '100%表示', shortcut: 'Ctrl+1', disabled: !hasDoc, action: () => PE.Renderer.actualSize(doc) },
            { label: '画面全体を埋める', disabled: !hasDoc, action: () => PE.Renderer.fillScreen(doc) },
            { type: 'divider' },
            { label: doc?.viewport?.mirrorX ? '表示を左右反転 [Krita: ON]' : '表示を左右反転 [Krita]', shortcut: 'Alt+M', disabled: !hasDoc, action: () => PE.Renderer.toggleMirrorView(doc) },
            { label: '回転をリセット', disabled: !hasDoc, action: () => PE.Renderer.resetRotation(doc) },
            { label: 'スクリーンモード切替', shortcut: 'F', action: () => this._toggleFullscreen() },
            { type: 'divider' },
            { label: doc?.showRulers ? '定規 [ON]' : '定規 [OFF]', shortcut: 'Ctrl+R', disabled: !hasDoc, action: () => PE.Guides?.toggleRulers(doc) },
            { label: doc?.snap ? 'スナップ [ON]' : 'スナップ [OFF]', disabled: !hasDoc, action: () => { doc.snap = !doc.snap; Events.emit('status:notice', { message: `スナップ: ${doc.snap ? 'ON' : 'OFF'}` }); } },
            {
              label: 'ガイド', disabled: !hasDoc,
              children: [
                { label: doc?.showGuides ? 'ガイドを表示 [ON]' : 'ガイドを表示 [OFF]', action: () => { doc.showGuides = !doc.showGuides; PE.Renderer.requestRender(); } },
                { label: '新規ガイド...', action: () => this.openNewGuideModal(doc) },
                { label: doc?.lockGuides ? 'ガイドをロック [ON]' : 'ガイドをロック [OFF]', action: () => { doc.lockGuides = !doc.lockGuides; } },
                { label: 'ガイドを消去', action: () => PE.Guides?.clearGuides(doc) }
              ]
            },
            { label: doc?.showExtras ? 'エクストラを表示 [ON]' : 'エクストラを表示 [OFF]', shortcut: 'Ctrl+H', disabled: !hasDoc, action: () => { doc.showExtras = !doc.showExtras; PE.Renderer.requestRender(); } },
            { label: doc?.showGrid ? 'グリッドを表示 [ON]' : 'グリッドを表示 [OFF]', disabled: !hasDoc, action: () => { doc.showGrid = !doc.showGrid; PE.Renderer.requestRender(); } }
          ]
        },
        {
          id: 'window', label: 'ウィンドウ(W)',
          items: [
            { label: 'ナビゲーター', action: () => this._focusPanel('navigator') },
            { label: 'カラー / スウォッチ', action: () => this._focusPanel('color') },
            { label: 'ヒストグラム', action: () => this._focusPanel('histogram') },
            { label: '情報', action: () => this._focusPanel('info') },
            { label: '色調補正プリセット', action: () => this._focusPanel('ext-adjustments') },
            { type: 'divider' },
            { label: 'レイヤー', action: () => this._focusPanel('layers') },
            { label: 'ヒストリー', action: () => this._focusPanel('history') },
            { label: 'アクション', action: () => this._focusPanel('actions') },
            { label: '統合アセット', action: () => this._focusPanel('ext-timeline') },
            { type: 'divider' },
            { label: 'ツールバー 表示/非表示', action: () => this._toggleBarVisibility('tool-bar') },
            { label: 'オプションバー 表示/非表示', action: () => this._toggleBarVisibility('option-bar') },
            { label: '右パネルドック 表示/非表示', action: () => this._toggleBarVisibility('right-dock') },
            { label: '下部操作バー 表示/非表示', action: () => this._toggleBarVisibility('context-task-bar') },
            { label: isFlipped ? 'ワークスペースを左右反転 [ON]' : 'ワークスペースを左右反転', action: () => this._toggleWorkspaceFlipped() },
            { type: 'divider' },
            { label: 'ワークスペースをリセット', action: () => { ['tool-bar', 'option-bar', 'right-dock', 'right-splitter', 'context-task-bar'].forEach((id) => document.getElementById(id)?.classList.remove('hidden')); Events.emit('workspace:reset'); } },
            { label: '環境設定...', shortcut: 'Ctrl+K', action: () => this.openPreferencesModal() }
          ]
        },
        {
          id: 'help', label: 'ヘルプ(H)',
          items: [
            { label: '統合API仕様 (window.projectAssets)', action: () => this.showExtensionDialog('timeline3d', '統合API仕様') },
            { label: 'Project-Mix Image について', action: () => this._showAboutModal() }
          ]
        }
      ];
    }

    openFillModal(doc) {
      if (!doc || !PE.CanvasOps) return;
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `
        <label>内容:</label>
        <div style="display:flex;gap:6px;align-items:center;">
          <select id="fl-content" style="flex:1;"><option value="fg">描画色</option><option value="bg">背景色</option><option value="custom">カスタムカラー</option><option value="gray50">50%グレー</option><option value="black">黒</option><option value="white">白</option></select>
          <input id="fl-col" type="color" value="${PE.State.fgColor || '#3574b8'}" />
        </div>
        <label>描画モード:</label>
        <select id="fl-mode">${Constants.BLEND_MODES.map((m) => `<option value="${m.id}">${Utils.escapeHtml(m.label)}</option>`).join('')}</select>
        <label>不透明度 (%):</label>
        <input id="fl-op" type="number" min="1" max="100" value="100" />
        <label>透明部分の保護:</label>
        <input id="fl-pt" type="checkbox" />
      `;
      this.openModal('塗りつぶし', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => {
          PE.CanvasOps.fillWithOptions(doc, {
            content: wrap.querySelector('#fl-content').value,
            customColor: wrap.querySelector('#fl-col').value,
            blendMode: wrap.querySelector('#fl-mode').value,
            opacity: Utils.clamp(parseInt(wrap.querySelector('#fl-op').value, 10) || 100, 1, 100),
            preserveTransparent: wrap.querySelector('#fl-pt').checked
          });
          this.closeModal();
        } }
      ]);
    }

    openStrokeModal(doc) {
      if (!doc || !PE.CanvasOps) return;
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `
        <label>幅 (px):</label><input id="st-w" type="number" min="1" max="100" value="4" />
        <label>カラー:</label><input id="st-col" type="color" value="${PE.State.fgColor || '#ffffff'}" />
        <label>位置:</label><select id="st-pos"><option value="inside">内側</option><option value="center" selected>中央</option><option value="outside">外側</option></select>
        <label>描画モード:</label><select id="st-mode">${Constants.BLEND_MODES.map((m) => `<option value="${m.id}">${Utils.escapeHtml(m.label)}</option>`).join('')}</select>
        <label>不透明度 (%):</label><input id="st-op" type="number" min="1" max="100" value="100" />
      `;
      this.openModal('境界線を描く', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => {
          PE.CanvasOps.strokeSelectionOrLayer(doc, {
            width: parseInt(wrap.querySelector('#st-w').value, 10) || 4,
            color: wrap.querySelector('#st-col').value,
            position: wrap.querySelector('#st-pos').value,
            blendMode: wrap.querySelector('#st-mode').value,
            opacity: Utils.clamp(parseInt(wrap.querySelector('#st-op').value, 10) || 100, 1, 100)
          });
          this.closeModal();
        } }
      ]);
    }

    openFadeModal(doc) {
      if (!doc || !PE.History?.canUndo(doc) || !PE.CanvasOps) return;
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `
        <label>不透明度 (%):</label><input id="fd-op" type="number" min="0" max="100" value="50" />
        <label>描画モード:</label><select id="fd-mode">${Constants.BLEND_MODES.map((m) => `<option value="${m.id}">${Utils.escapeHtml(m.label)}</option>`).join('')}</select>
      `;
      this.openModal('フェード', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => {
          PE.CanvasOps.fadeLastOperation(doc, Utils.clamp(parseInt(wrap.querySelector('#fd-op').value, 10) || 0, 0, 100), wrap.querySelector('#fd-mode').value);
          this.closeModal();
        } }
      ]);
    }

    openTrimModal(doc) {
      if (!doc || !PE.CanvasOps) return;
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `<label>基準カラー:</label><select id="tr-mode"><option value="transparent">透明ピクセル</option><option value="top-left">左上ピクセルカラー</option><option value="bottom-right">右下ピクセルカラー</option></select>`;
      this.openModal('トリミング', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => { PE.CanvasOps.trimDocument(doc, wrap.querySelector('#tr-mode').value); this.closeModal(); } }
      ]);
    }

    openApplyImageModal(doc) {
      if (!doc || !PE.CanvasOps) return;
      const optsHtml = [`<option value="merged">結合されたレイヤー</option>`]
        .concat(doc.layers.filter((l) => l.type !== 'group' && l.type !== 'adjustment').map((l) => `<option value="${l.id}">${Utils.escapeHtml(l.name)}</option>`))
        .join('');
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `
        <label>ソース:</label><select id="ai-src">${optsHtml}</select>
        <label>反転:</label><input id="ai-inv" type="checkbox" />
        <label>描画モード:</label><select id="ai-mode">${Constants.BLEND_MODES.map((m) => `<option value="${m.id}" ${m.id === 'multiply' ? 'selected' : ''}>${Utils.escapeHtml(m.label)}</option>`).join('')}</select>
        <label>不透明度 (%):</label><input id="ai-op" type="number" min="1" max="100" value="100" />
      `;
      this.openModal('画像を適用', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => {
          PE.CanvasOps.applyImage(doc, {
            sourceLayerId: wrap.querySelector('#ai-src').value,
            invert: wrap.querySelector('#ai-inv').checked,
            blendMode: wrap.querySelector('#ai-mode').value,
            opacity: Utils.clamp(parseInt(wrap.querySelector('#ai-op').value, 10) || 100, 1, 100)
          });
          this.closeModal();
        } }
      ]);
    }

    openSelectRefineModal() {
      const doc = PE.State.getActiveDocument();
      if (!doc || !doc.selection?.active || !PE.Selection) { Events.emit('status:notice', { message: '先に選択範囲を作成してください。' }); return; }
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `<label>境界をぼかす (px):</label><input id="sr-feather" type="number" min="0" max="100" value="0" /><label>出力先:</label><select id="sr-out"><option value="selection">選択範囲を更新</option><option value="mask">選択中レイヤーのマスクにする</option></select>`;
      this.openModal('選択範囲を調整', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: '適用', className: 'btn-primary', onClick: () => {
          const f = Math.max(0, parseFloat(wrap.querySelector('#sr-feather').value) || 0);
          if (f > 0) {
            const copy = document.createElement('canvas'); copy.width = doc.width; copy.height = doc.height;
            copy.getContext('2d').drawImage(doc.selection.maskCanvas, 0, 0);
            PE.Selection.commitMask(doc, copy, 'new', f);
          }
          if (wrap.querySelector('#sr-out').value === 'mask') {
            const layer = PE.State.getActiveLayer(doc);
            if (layer && PE.CanvasOps) PE.CanvasOps.addLayerMask(doc, layer, 'from-selection');
          }
          this.closeModal();
        } }
      ]);
    }

    openPreferencesModal() {
      if (!PE.Preferences) return;
      const p = PE.Preferences.data, isEn = PE.I18n?.lang === 'en';
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `
        <label>UI言語 (Language):</label>
        <select id="pref-lang"><option value="ja" ${p.language === 'ja' ? 'selected' : ''}>日本語 (Japanese)</option><option value="en" ${p.language === 'en' ? 'selected' : ''}>English (英語)</option></select>
        <label>UIカラーテーマ:</label>
        <select id="pref-theme"><option value="dark" ${p.theme === 'dark' ? 'selected' : ''}>ダークグレー (標準)</option><option value="darker" ${p.theme === 'darker' ? 'selected' : ''}>ディープダーク (最暗)</option><option value="medium" ${p.theme === 'medium' ? 'selected' : ''}>ミディアムグレー (CS6風)</option></select>
        <label>${isEn ? 'Toolbar Columns:' : 'ツールバー列数:'}</label>
        <select id="pref-tbcols"><option value="1" ${p.toolBarCols !== 2 ? 'selected' : ''}>${isEn ? '1 Column' : '1列'}</option><option value="2" ${p.toolBarCols === 2 ? 'selected' : ''}>${isEn ? '2 Columns' : '2列'}</option></select>
        <label>${isEn ? 'Flip Workspace:' : '左右反転レイアウト:'}</label>
        <input id="pref-flip" type="checkbox" ${p.workspaceFlipped ? 'checked' : ''} />
        <label>最大ヒストリー保持数:</label><input id="pref-hist" type="number" min="10" max="200" value="${p.historyStates}" />
        <label>クイック書き出し形式:</label><select id="pref-exp"><option value="png" ${p.quickExportFormat === 'png' ? 'selected' : ''}>PNG</option><option value="jpeg" ${p.quickExportFormat === 'jpeg' ? 'selected' : ''}>JPEG</option><option value="webp" ${p.quickExportFormat === 'webp' ? 'selected' : ''}>WebP</option></select>
      `;
      this.openModal('環境設定', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => {
          p.language = wrap.querySelector('#pref-lang').value; p.theme = wrap.querySelector('#pref-theme').value;
          p.toolBarCols = wrap.querySelector('#pref-tbcols').value === '2' ? 2 : 1;
          p.workspaceFlipped = wrap.querySelector('#pref-flip').checked;
          p.historyStates = Utils.clamp(parseInt(wrap.querySelector('#pref-hist').value, 10) || 50, 10, 200);
          p.quickExportFormat = wrap.querySelector('#pref-exp').value;
          PE.Preferences.save(); PE.Preferences.applyAll(); this.closeModal();
        } }
      ]);
    }

    openNewGuideModal(doc) {
      if (!doc || !PE.Guides) return;
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `<label>方向:</label><select id="ng-orient"><option value="v">垂直 (縦線)</option><option value="h">水平 (横線)</option></select><label>位置 (px):</label><input id="ng-pos" type="number" value="${Math.round(doc.width / 2)}" />`;
      const oSel = wrap.querySelector('#ng-orient'), pInp = wrap.querySelector('#ng-pos');
      oSel.addEventListener('change', () => { pInp.value = Math.round((oSel.value === 'v' ? doc.width : doc.height) / 2); });
      this.openModal('新規ガイド', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => { PE.Guides.addGuide(doc, oSel.value, parseFloat(pInp.value) || 0); this.closeModal(); } }
      ]);
    }

    _renderTopLevel() {
      this.container.innerHTML = '';
      for (const menu of this._getMenuSchema()) {
        const wrap = document.createElement('div'); wrap.className = 'menu-root-wrapper';
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'menu-root-btn';
        btn.textContent = this._t(menu.label); btn.dataset.menuId = menu.id;
        btn.addEventListener('click', (e) => { e.stopPropagation(); if (this.openMenuId === menu.id) this.closeMenu(); else this._openMenu(menu.id, wrap); });
        btn.addEventListener('mouseenter', () => { if (this.openMenuId && this.openMenuId !== menu.id) this._openMenu(menu.id, wrap); });
        wrap.appendChild(btn); this.container.appendChild(wrap);
      }
    }

    _openMenu(menuId, wrapperEl) {
      this.closeMenu();
      const menuDef = this._getMenuSchema().find((m) => m.id === menuId); if (!menuDef) return;
      this.openMenuId = menuId;
      wrapperEl.querySelector('.menu-root-btn')?.classList.add('open');
      const dropdown = this._buildDropdown(menuDef.items, 'menu-dropdown');
      wrapperEl.appendChild(dropdown); this.openDropdownEl = dropdown;
    }

    _buildDropdown(items, className) {
      const box = document.createElement('div'); box.className = className;
      for (const item of items) {
        if (item.type === 'divider') { const div = document.createElement('div'); div.className = 'menu-divider'; box.appendChild(div); continue; }
        const row = document.createElement('div'); row.className = 'menu-item-row';
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'menu-item-btn' + (item.isExt ? ' is-ext' : ''); btn.disabled = !!item.disabled;
        const lbl = this._t(item.label);
        btn.innerHTML = `<span>${Utils.escapeHtml(lbl)}</span><span class="menu-item-shortcut">${Utils.escapeHtml(item.children ? '>' : (item.shortcut || ''))}</span>`;
        if (!item.children) btn.addEventListener('click', (e) => { e.stopPropagation(); if (!item.disabled) { this.closeMenu(); item.action?.(); } });
        else { btn.addEventListener('click', (e) => e.stopPropagation()); row.appendChild(this._buildDropdown(item.children, 'menu-submenu')); }
        row.appendChild(btn); box.appendChild(row);
      }
      return box;
    }

    closeMenu() {
      if (this.openDropdownEl) { this.openDropdownEl.remove(); this.openDropdownEl = null; }
      this.container?.querySelectorAll('.menu-root-btn.open').forEach((b) => b.classList.remove('open'));
      this.openMenuId = null;
    }

    _onDocumentPointerDown(e) { if (this.openMenuId && !(this.container && this.container.contains(e.target))) this.closeMenu(); }

    openImageSizeModal(doc) {
      if (!doc || !PE.CanvasOps) return;
      const aspect = doc.width / Math.max(1, doc.height);
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `<label>幅 (px):</label><input id="is-w" type="number" min="1" max="16384" value="${doc.width}" /><label>高さ (px):</label><input id="is-h" type="number" min="1" max="16384" value="${doc.height}" /><label>縦横比固定:</label><input id="is-lock" type="checkbox" checked /><label>補間:</label><select id="is-interp"><option value="smooth">バイキュービック</option><option value="nearest">ニアレストネイバー</option></select>`;
      const wInp = wrap.querySelector('#is-w'), hInp = wrap.querySelector('#is-h'), lockCb = wrap.querySelector('#is-lock');
      wInp.addEventListener('input', () => { if (lockCb.checked) hInp.value = Math.max(1, Math.round((parseInt(wInp.value, 10) || 1) / aspect)); });
      hInp.addEventListener('input', () => { if (lockCb.checked) wInp.value = Math.max(1, Math.round((parseInt(hInp.value, 10) || 1) * aspect)); });
      this.openModal('画像解像度', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => { PE.CanvasOps.resizeImage(doc, Utils.clamp(parseInt(wInp.value, 10) || doc.width, 1, 16384), Utils.clamp(parseInt(hInp.value, 10) || doc.height, 1, 16384), wrap.querySelector('#is-interp').value); this.closeModal(); } }
      ]);
    }

    openCanvasSizeModal(doc) {
      if (!doc || !PE.CanvasOps) return;
      let anchor = 'mc';
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `<label>現在:</label><div class="tabular-nums">${doc.width} x ${doc.height} px</div><label>新しい幅 (px):</label><input id="cs-w" type="number" min="1" max="16384" value="${doc.width}" /><label>新しい高さ (px):</label><input id="cs-h" type="number" min="1" max="16384" value="${doc.height}" /><label>基準位置:</label><div id="cs-anchor-grid" style="display:grid;grid-template-columns:repeat(3,28px);gap:3px;"></div><label>拡張カラー:</label><select id="cs-fill"><option value="transparent">透明</option><option value="white">白</option><option value="black">黒</option><option value="fg">描画色</option><option value="bg">背景色</option></select>`;
      const grid = wrap.querySelector('#cs-anchor-grid');
      for (const [id, txt] of [['tl', 'TL'], ['tc', 'T'], ['tr', 'TR'], ['ml', 'L'], ['mc', 'C'], ['mr', 'R'], ['bl', 'BL'], ['bc', 'B'], ['br', 'BR']]) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'opt-btn' + (id === anchor ? ' active' : '');
        b.style.cssText = 'padding:0;height:24px;'; b.textContent = txt;
        b.addEventListener('click', () => { anchor = id; grid.querySelectorAll('button').forEach((x) => x.classList.remove('active')); b.classList.add('active'); });
        grid.appendChild(b);
      }
      this.openModal('キャンバスサイズ', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => { PE.CanvasOps.resizeCanvas(doc, Utils.clamp(parseInt(wrap.querySelector('#cs-w').value, 10) || doc.width, 1, 16384), Utils.clamp(parseInt(wrap.querySelector('#cs-h').value, 10) || doc.height, 1, 16384), anchor, wrap.querySelector('#cs-fill').value); this.closeModal(); } }
      ]);
    }

    _transformSingleLayer(doc, layer, deg, flipH, flipV) {
      if (!doc || !layer || layer.type === 'group') return;
      const rad = Utils.degToRad(deg), swap = Math.abs(deg) === 90;
      const oldW = layer.canvas.width, oldH = layer.canvas.height, newW = swap ? oldH : oldW, newH = swap ? oldW : oldH;
      const tmp = document.createElement('canvas'); tmp.width = newW; tmp.height = newH;
      const tCtx = tmp.getContext('2d');
      tCtx.translate(newW / 2, newH / 2); if (deg !== 0) tCtx.rotate(rad); tCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      tCtx.drawImage(layer.canvas, -oldW / 2, -oldH / 2);
      layer.canvas = tmp; layer.width = newW; layer.height = newH; doc.dirty = true;
      if (PE.History) PE.History.push(doc, `レイヤー変形 (${layer.name})`);
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
    }

    _triggerFilter(filterId) {
      const def = PE.Filters.get(filterId); if (!def) return;
      if (def.extSlot) { this.showExtensionDialog(def.extSlot, def.label); return; }
      if (!def.params || def.params.length === 0) { PE.Filters.applyToActiveLayer(filterId, {}); return; }
      let claimed = false;
      Events.emit('dialog:filter', { filterId, claim: () => { claimed = true; } });
      if (!claimed && PE.Dialogs) PE.Dialogs.openParamDialog('filter', filterId);
    }

    _triggerAdjustment(adjId) {
      const def = PE.Adjustments.get(adjId); if (!def) return;
      if (!def.params || def.params.length === 0) { PE.Adjustments.applyToActiveLayer(adjId, {}); return; }
      let claimed = false;
      Events.emit('dialog:adjustment', { adjId, claim: () => { claimed = true; } });
      if (!claimed && PE.Dialogs) PE.Dialogs.openParamDialog('adjustment', adjId);
    }

    _triggerLayerStyle(styleId) {
      const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || !PE.Styles) return;
      const styles = PE.Styles.getLayerStyles(layer);
      if (styles[styleId] && !styles[styleId].enabled) PE.Styles.updateStyle(doc, layer.id, styleId, { enabled: true }, false);
      PE.UI.Panels?._openQuickStyleModal?.(styleId);
    }

    _triggerFileOpen() { document.getElementById('hidden-file-input')?.click(); }
    _exportFile(mimeType, ext) {
      const doc = PE.State.getActiveDocument(); if (!doc) return;
      if (PE.FileIO?.exportActiveDocument) { PE.FileIO.exportActiveDocument(mimeType, ext); return; }
      const url = global.exportMergedImage({ mimeType });
      if (url) { const a = document.createElement('a'); a.href = url; a.download = `${doc.name}.${ext}`; a.click(); }
    }

    _fillActiveLayer(color, historyLabel) {
      const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.locked?.all || layer.locked?.pixels) return;
      const targetCanvas = doc.editingMask && layer.maskCanvas ? layer.maskCanvas : layer.canvas;
      const ctx = targetCanvas.getContext('2d');
      ctx.save(); ctx.fillStyle = color;
      if (doc.selection?.active && doc.selection.maskCanvas) {
        const tmp = document.createElement('canvas'); tmp.width = targetCanvas.width; tmp.height = targetCanvas.height;
        const tCtx = tmp.getContext('2d'); tCtx.fillStyle = color; tCtx.fillRect(0, 0, tmp.width, tmp.height);
        tCtx.globalCompositeOperation = 'destination-in'; tCtx.drawImage(doc.selection.maskCanvas, -layer.x, -layer.y);
        ctx.drawImage(tmp, 0, 0);
      } else ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
      ctx.restore(); doc.dirty = true;
      if (PE.History) PE.History.push(doc, historyLabel);
      Events.emit('layers:changed', { doc }); Events.emit('viewport:render-request', { doc });
    }

    _rotateDocument(deg) {
      const doc = PE.State.getActiveDocument(); if (!doc) return;
      const rad = Utils.degToRad(deg), swap = Math.abs(deg) === 90;
      const newW = swap ? doc.height : doc.width, newH = swap ? doc.width : doc.height;
      for (const layer of doc.layers) {
        if (layer.type === 'group') continue;
        const ow = layer.canvas.width, oh = layer.canvas.height, lw = swap ? oh : ow, lh = swap ? ow : oh;
        const tmp = document.createElement('canvas'); tmp.width = lw; tmp.height = lh;
        const tCtx = tmp.getContext('2d'); tCtx.translate(lw / 2, lh / 2); tCtx.rotate(rad);
        tCtx.drawImage(layer.canvas, -ow / 2, -oh / 2);
        layer.canvas = tmp; layer.width = lw; layer.height = lh; layer.x = 0; layer.y = 0;
      }
      doc.width = newW; doc.height = newH; doc.dirty = true;
      if (PE.History) PE.History.push(doc, `画像の回転 (${deg}°)`);
      Events.emit('layers:changed', { doc }); Events.emit('viewport:render-request', { doc });
    }

    _flipDocument(flipH, flipV) {
      const doc = PE.State.getActiveDocument(); if (!doc) return;
      for (const layer of doc.layers) {
        if (layer.type === 'group') continue;
        const w = layer.canvas.width, h = layer.canvas.height;
        const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
        const tCtx = tmp.getContext('2d'); tCtx.translate(flipH ? w : 0, flipV ? h : 0); tCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        tCtx.drawImage(layer.canvas, 0, 0); layer.canvas = tmp;
      }
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, flipH ? '水平方向に反転' : '垂直方向に反転');
      Events.emit('layers:changed', { doc }); Events.emit('viewport:render-request', { doc });
    }

    _mergeVisibleLayers(doc) {
      if (!doc || doc.layers.length <= 1) return;
      const merged = PE.State._createRasterLayer({ name: '結合レイヤー', width: doc.width, height: doc.height });
      PE.Renderer.renderDocumentToCanvas(doc, merged.canvas, { includeInteractivePreviews: false });
      const remaining = doc.layers.filter((l) => !l.visible && l.type !== 'group');
      remaining.unshift(merged);
      doc.layers = remaining; doc.activeLayerId = merged.id; doc.selectedLayerIds = [merged.id]; doc.dirty = true;
      if (PE.History) PE.History.push(doc, '表示レイヤーを結合');
      Events.emit('layers:changed', { doc }); Events.emit('viewport:render-request', { doc });
    }

    _flattenDocument(doc) {
      if (!doc) return;
      const merged = PE.State._createRasterLayer({ name: '背景', width: doc.width, height: doc.height, isBackground: true });
      const tmp = document.createElement('canvas'); tmp.width = doc.width; tmp.height = doc.height;
      PE.Renderer.renderDocumentToCanvas(doc, tmp, { includeInteractivePreviews: false });
      const mCtx = merged.canvas.getContext('2d'); mCtx.fillStyle = '#ffffff'; mCtx.fillRect(0, 0, doc.width, doc.height); mCtx.drawImage(tmp, 0, 0);
      doc.layers = [merged]; doc.activeLayerId = merged.id; doc.selectedLayerIds = [merged.id]; doc.dirty = true;
      if (PE.History) PE.History.push(doc, '画像を統合');
      Events.emit('layers:changed', { doc }); Events.emit('viewport:render-request', { doc });
    }

    _bindModalEvents() {
      document.getElementById('modal-close')?.addEventListener('click', () => this.closeModal());
      document.getElementById('modal-overlay')?.addEventListener('click', (e) => { if (e.target.id === 'modal-overlay') this.closeModal(); });
    }

    openModal(title, bodyContent, buttons = []) {
      const overlay = document.getElementById('modal-overlay'), titleEl = document.getElementById('modal-title'), contentEl = document.getElementById('modal-content'), footerEl = document.getElementById('modal-footer');
      if (!overlay || !titleEl || !contentEl || !footerEl) return;
      titleEl.textContent = this._t(title); contentEl.innerHTML = '';
      if (typeof bodyContent === 'string') contentEl.innerHTML = bodyContent;
      else if (bodyContent instanceof HTMLElement) contentEl.appendChild(bodyContent);
      footerEl.innerHTML = '';
      for (const b of buttons) {
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = b.className || 'btn-secondary'; btn.textContent = this._t(b.label);
        btn.addEventListener('click', () => b.onClick?.()); footerEl.appendChild(btn);
      }
      overlay.classList.remove('hidden');
      if (PE.I18n && PE.I18n.lang === 'en') PE.I18n.applyToDocument();
    }

    closeModal() { document.getElementById('modal-overlay')?.classList.add('hidden'); }

    openNewDocumentModal() {
      const isEn = PE.I18n?.lang === 'en';
      const wrap = document.createElement('div'); wrap.className = 'form-grid';
      wrap.innerHTML = `<label>プリセット:</label><select id="nd-preset"><option value="custom">カスタム</option>${Constants.DEFAULT_DOC_PRESETS.map((p) => `<option value="${p.id}">${Utils.escapeHtml(p.label)}</option>`).join('')}</select><label>ドキュメント名:</label><input id="nd-name" type="text" value="名称未設定-${PE.State.documents.length + 1}" /><label>幅 (px):</label><input id="nd-width" type="number" min="1" max="16384" value="1280" /><label>高さ (px):</label><input id="nd-height" type="number" min="1" max="16384" value="720" /><label>解像度 (ppi):</label><input id="nd-res" type="number" min="72" max="1200" value="72" /><label>${isEn ? 'Background:' : 'キャンバス:'}</label><select id="nd-bg"><option value="white">白</option><option value="black">黒</option><option value="transparent">透明</option></select>`;
      const wInp = wrap.querySelector('#nd-width'), hInp = wrap.querySelector('#nd-height'), rInp = wrap.querySelector('#nd-res');
      wrap.querySelector('#nd-preset').addEventListener('change', (e) => {
        const p = Constants.DEFAULT_DOC_PRESETS.find((x) => x.id === e.target.value);
        if (p) { wInp.value = p.width; hInp.value = p.height; rInp.value = p.resolution; }
      });
      this.openModal('新規ドキュメント', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => this.closeModal() },
        { label: '作成', className: 'btn-primary', onClick: () => {
          const doc = PE.State.createDocument({ name: wrap.querySelector('#nd-name').value.trim() || '名称未設定', width: parseInt(wInp.value, 10) || 1280, height: parseInt(hInp.value, 10) || 720, resolution: parseInt(rInp.value, 10) || 72, backgroundType: wrap.querySelector('#nd-bg').value });
          this.closeModal(); PE.Renderer.fitToScreen(doc);
        } }
      ]);
    }

    showExtensionDialog(slotKey, sourceTitle = '') {
      const slot = Constants.EXTENSION_SLOTS[slotKey] || { title: sourceTitle || '拡張プラグインスロット', desc: '将来のElectron/Tauriネイティブ連携またはAI推論ブリッジ接続時に有効化されます。' };
      const isEn = PE.I18n?.lang === 'en';
      const titleText = isEn ? (this._t(slot.title) || slot.title) : slot.title;
      const descText = isEn ? 'This extension slot activates when connected to an external AI API / local inference server or Electron/Tauri native bridge.' : slot.desc;
      this.openModal('拡張スロット (未接続)', `<div class="ext-slot-box" style="margin:0;"><div class="ext-title">${Utils.escapeHtml(titleText)}</div><div class="ext-desc">${Utils.escapeHtml(descText)}</div>${sourceTitle ? `<div class="ext-desc" style="margin-top:8px;color:var(--text-muted);">${Utils.escapeHtml(this._t(`呼び出し元: ${this._t(sourceTitle)}`))}</div>` : ''}</div>`, [{ label: '閉じる', className: 'btn-primary', onClick: () => this.closeModal() }]);
    }

    _showAboutModal() {
      const isEn = PE.I18n?.lang === 'en';
      this.openModal('バージョン情報', `<div style="line-height:1.7;"><div style="font-weight:700;font-size:14px;">${Constants.APP_NAME} (${Constants.APP_VERSION})</div><div style="color:var(--text-secondary);">${isEn ? 'Browser-based Creative Image Editor (PS / GIMP / Krita inspired)' : 'PS / GIMP / Krita 融合コンセプト Web 画像編集アプリ'}</div><div style="margin-top:8px;font-size:11px;color:var(--text-muted);">${isEn ? 'Integration API' : '統合API'}: window.projectAssets / window.exportMergedImage()</div></div>`, [{ label: '閉じる', className: 'btn-primary', onClick: () => this.closeModal() }]);
    }
  }

  PE.UI = PE.UI || {};
  PE.UI.MenuBar = new MenuBarUI();
})(window);
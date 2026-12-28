// editor-3d/js/core/i18n.js
(function (E3D) {
  'use strict';

  const DICT = {
    ja: {
      'app.title': 'Project-Mix 3D',
      'menu.file': 'ファイル',
      'menu.edit': '編集',
      'menu.render': 'レンダー',
      'menu.window': 'ウィンドウ',
      'menu.help': 'ヘルプ',

      'ws.layout': 'Layout',
      'ws.modeling': 'Modeling',
      'ws.sculpting': 'Sculpting',
      'ws.uv': 'UV Editing',
      'ws.texpaint': 'Texture Paint',
      'ws.shading': 'Shading',
      'ws.animation': 'Animation',
      'ws.rendering': 'Rendering',
      'ws.compositing': 'Compositing',
      'ws.geonodes': 'Geometry Nodes',

      'topbar.scene': 'シーン',
      'topbar.scene_tip': 'アクティブシーン',
      'topbar.project_assets': 'Assets',
      'topbar.project_assets_tip': 'Project-Mix 共通アセット連携 (window.projectAssets)',
      'topbar.extensions': '[拡張]',
      'topbar.extensions_tip': '[拡張] 高負荷レンダリング・物理ベイクスロット',
      'topbar.lang_tip': '表示言語切替 (JA / EN)',

      'mode.tip': '作業モード切替 (Tab)',
      'mode.object': 'オブジェクトモード',
      'mode.edit': '編集モード',
      'mode.sculpt': 'スカルプトモード',
      'mode.vertex_paint': '頂点ペイント',
      'mode.weight_paint': 'ウェイトペイント',
      'mode.texture_paint': 'テクスチャペイント',
      'mode.pose': 'ポーズモード',

      'mesh.vertex': '頂点選択 [1]',
      'mesh.edge': '辺選択 [2]',
      'mesh.face': '面選択 [3]',

      'transform.orientation': '座標変換オリエンテーション',
      'orient.global': 'グローバル',
      'orient.local': 'ローカル',
      'orient.normal': 'ノーマル',
      'orient.view': 'ビュー',
      'orient.cursor': 'カーソル',

      'transform.pivot': 'ピボットポイント [.]',
      'pivot.median': '中点',
      'pivot.bbox': 'バウンディングボックス中心',
      'pivot.cursor': '3Dカーソル',
      'pivot.individual': '各自の原点',
      'pivot.active': 'アクティブ要素',

      'snap.toggle_tip': 'スナップ切替 [Shift+Tab]',
      'snap.target_tip': 'スナップターゲット',
      'snap.increment': '増分 (グリッド)',
      'snap.vertex': '頂点',
      'snap.edge': '辺',
      'snap.face': '面',

      'prop.toggle_tip': 'プロポーショナル編集 [O]',
      'prop.falloff_tip': '減衰カーブ',
      'falloff.smooth': 'スムーズ',
      'falloff.sphere': '球',
      'falloff.root': 'ルート',
      'falloff.sharp': 'シャープ',
      'falloff.linear': 'リニア',
      'falloff.constant': '一定',

      'editor.viewport': '3Dビューポート',
      'editor.uv': 'UVエディタ',
      'editor.image': '画像エディタ',
      'editor.shader': 'シェーダーエディタ',
      'editor.compositor': 'コンポジター',
      'editor.geonodes': 'ジオメトリノード',
      'editor.timeline': 'タイムライン',
      'editor.dopesheet': 'ドープシート',
      'editor.graph': 'グラフエディタ',
      'editor.outliner': 'アウトライナー',
      'editor.properties': 'プロパティ',

      'vp.view': 'ビュー',
      'vp.select': '選択',
      'vp.add': '追加',
      'vp.object': 'オブジェクト',
      'vp.mesh': 'メッシュ',
      'vp.overlays_tip': 'オーバーレイ表示 [Shift+Alt+Z]',
      'vp.xray_tip': '透過 X-Ray [Alt+Z]',
      'vp.nav_gizmo_tip': '軸クリックで視点切替 / ドラッグで回転',
      'vp.cam_view': 'カメラビュー [Numpad 0]',
      'vp.ortho_toggle': '平行/透視投影切替 [Numpad 5]',
      'vp.quad_view': '4分割ビュー [Ctrl+Alt+Q]',

      'shade.wireframe': 'ワイヤーフレーム [Z]',
      'shade.solid': 'ソリッド [Z]',
      'shade.material': 'マテリアルプレビュー [Z]',
      'shade.rendered': 'レンダード [Z]',

      'area.maximize': 'エリア最大化 [Ctrl+Space]',
      'sb.item': 'アイテム',
      'sb.tool': 'ツール',
      'sb.view': 'ビュー',
      'last_op.title': '最後の操作を調整',

      'tl.jump_start': '最初へ',
      'tl.prev_key': '前のキーフレーム',
      'tl.play': '再生 / 停止 [Space]',
      'tl.next_key': '次のキーフレーム',
      'tl.jump_end': '最後へ',
      'tl.autokey': '自動キー記録',
      'tl.frame': '現在',
      'tl.start': '開始',
      'tl.end': '終了',

      'outliner.search': '検索...',
      'outliner.new_col': '新規コレクション作成',
      'status.autosave_ready': '自動保存: 待機中',
      'status.autosave_saved': '自動保存: 保存済',
      'status.autosave_saving': '自動保存: 保存中...',

      'tool.select_box': 'ボックス選択',
      'tool.cursor': '3Dカーソル',
      'tool.move': '移動 [G]',
      'tool.rotate': '回転 [R]',
      'tool.scale': '拡大縮小 [S]',
      'tool.transform': 'トランスフォーム',
      'tool.annotate': 'アノテーション',
      'tool.measure': '計測',
      'tool.extrude': '押し出し [E]',
      'tool.inset': '面の差し込み [I]',
      'tool.bevel': 'ベベル [Ctrl+B]',
      'tool.loopcut': 'ループカット [Ctrl+R]',
      'tool.knife': 'ナイフ [K]',
      'tool.bisect': '二等分',

      'props.tab.render': 'レンダー',
      'props.tab.output': '出力',
      'props.tab.scene': 'シーン',
      'props.tab.world': 'ワールド',
      'props.tab.object': 'オブジェクト',
      'props.tab.modifiers': 'モディファイア',
      'props.tab.physics': '物理演算',
      'props.tab.constraints': 'コンストレイント',
      'props.tab.data': 'オブジェクトデータ',
      'props.tab.material': 'マテリアル',

      'common.apply': '適用',
      'common.cancel': 'キャンセル',
      'common.close': '閉じる',
      'common.delete': '削除',
      'common.duplicate': '複製',
      'common.add': '追加',
      'common.reset': 'リセット',
      'common.ok': 'OK'
    },
    en: {
      'app.title': 'Project-Mix 3D',
      'menu.file': 'File',
      'menu.edit': 'Edit',
      'menu.render': 'Render',
      'menu.window': 'Window',
      'menu.help': 'Help',

      'ws.layout': 'Layout',
      'ws.modeling': 'Modeling',
      'ws.sculpting': 'Sculpting',
      'ws.uv': 'UV Editing',
      'ws.texpaint': 'Texture Paint',
      'ws.shading': 'Shading',
      'ws.animation': 'Animation',
      'ws.rendering': 'Rendering',
      'ws.compositing': 'Compositing',
      'ws.geonodes': 'Geometry Nodes',

      'topbar.scene': 'Scene',
      'topbar.scene_tip': 'Active Scene',
      'topbar.project_assets': 'Assets',
      'topbar.project_assets_tip': 'Project-Mix Shared Assets (window.projectAssets)',
      'topbar.extensions': '[Ext]',
      'topbar.extensions_tip': '[Ext] Heavy Render & Physics Bake Slots',
      'topbar.lang_tip': 'Switch Language (JA / EN)',

      'mode.tip': 'Switch Interaction Mode (Tab)',
      'mode.object': 'Object Mode',
      'mode.edit': 'Edit Mode',
      'mode.sculpt': 'Sculpt Mode',
      'mode.vertex_paint': 'Vertex Paint',
      'mode.weight_paint': 'Weight Paint',
      'mode.texture_paint': 'Texture Paint',
      'mode.pose': 'Pose Mode',

      'mesh.vertex': 'Vertex Select [1]',
      'mesh.edge': 'Edge Select [2]',
      'mesh.face': 'Face Select [3]',

      'transform.orientation': 'Transform Orientation',
      'orient.global': 'Global',
      'orient.local': 'Local',
      'orient.normal': 'Normal',
      'orient.view': 'View',
      'orient.cursor': 'Cursor',

      'transform.pivot': 'Transform Pivot Point [.]',
      'pivot.median': 'Median Point',
      'pivot.bbox': 'Bounding Box Center',
      'pivot.cursor': '3D Cursor',
      'pivot.individual': 'Individual Origins',
      'pivot.active': 'Active Element',

      'snap.toggle_tip': 'Toggle Snapping [Shift+Tab]',
      'snap.target_tip': 'Snap Target',
      'snap.increment': 'Increment',
      'snap.vertex': 'Vertex',
      'snap.edge': 'Edge',
      'snap.face': 'Face',

      'prop.toggle_tip': 'Proportional Editing [O]',
      'prop.falloff_tip': 'Proportional Falloff',
      'falloff.smooth': 'Smooth',
      'falloff.sphere': 'Sphere',
      'falloff.root': 'Root',
      'falloff.sharp': 'Sharp',
      'falloff.linear': 'Linear',
      'falloff.constant': 'Constant',

      'editor.viewport': '3D Viewport',
      'editor.uv': 'UV Editor',
      'editor.image': 'Image Editor',
      'editor.shader': 'Shader Editor',
      'editor.compositor': 'Compositor',
      'editor.geonodes': 'Geometry Nodes',
      'editor.timeline': 'Timeline',
      'editor.dopesheet': 'Dope Sheet',
      'editor.graph': 'Graph Editor',
      'editor.outliner': 'Outliner',
      'editor.properties': 'Properties',

      'vp.view': 'View',
      'vp.select': 'Select',
      'vp.add': 'Add',
      'vp.object': 'Object',
      'vp.mesh': 'Mesh',
      'vp.overlays_tip': 'Viewport Overlays [Shift+Alt+Z]',
      'vp.xray_tip': 'Toggle X-Ray [Alt+Z]',
      'vp.nav_gizmo_tip': 'Click Axis to Align / Drag to Orbit',
      'vp.cam_view': 'Camera View [Numpad 0]',
      'vp.ortho_toggle': 'Persp/Ortho [Numpad 5]',
      'vp.quad_view': 'Quad View [Ctrl+Alt+Q]',

      'shade.wireframe': 'Wireframe [Z]',
      'shade.solid': 'Solid [Z]',
      'shade.material': 'Material Preview [Z]',
      'shade.rendered': 'Rendered [Z]',

      'area.maximize': 'Maximize Area [Ctrl+Space]',
      'sb.item': 'Item',
      'sb.tool': 'Tool',
      'sb.view': 'View',
      'last_op.title': 'Adjust Last Operation',

      'tl.jump_start': 'Jump to Start',
      'tl.prev_key': 'Previous Keyframe',
      'tl.play': 'Play / Pause [Space]',
      'tl.next_key': 'Next Keyframe',
      'tl.jump_end': 'Jump to End',
      'tl.autokey': 'Auto Keyframing',
      'tl.frame': 'Frame',
      'tl.start': 'Start',
      'tl.end': 'End',

      'outliner.search': 'Search...',
      'outliner.new_col': 'New Collection',
      'status.autosave_ready': 'AutoSave: Ready',
      'status.autosave_saved': 'AutoSave: Saved',
      'status.autosave_saving': 'AutoSave: Saving...',

      'tool.select_box': 'Select Box',
      'tool.cursor': '3D Cursor',
      'tool.move': 'Move [G]',
      'tool.rotate': 'Rotate [R]',
      'tool.scale': 'Scale [S]',
      'tool.transform': 'Transform',
      'tool.annotate': 'Annotate',
      'tool.measure': 'Measure',
      'tool.extrude': 'Extrude Region [E]',
      'tool.inset': 'Inset Faces [I]',
      'tool.bevel': 'Bevel [Ctrl+B]',
      'tool.loopcut': 'Loop Cut [Ctrl+R]',
      'tool.knife': 'Knife [K]',
      'tool.bisect': 'Bisect',

      'props.tab.render': 'Render',
      'props.tab.output': 'Output',
      'props.tab.scene': 'Scene',
      'props.tab.world': 'World',
      'props.tab.object': 'Object',
      'props.tab.modifiers': 'Modifiers',
      'props.tab.physics': 'Physics',
      'props.tab.constraints': 'Constraints',
      'props.tab.data': 'Object Data',
      'props.tab.material': 'Material',

      'common.apply': 'Apply',
      'common.cancel': 'Cancel',
      'common.close': 'Close',
      'common.delete': 'Delete',
      'common.duplicate': 'Duplicate',
      'common.add': 'Add',
      'common.reset': 'Reset',
      'common.ok': 'OK'
    }
  };

  let currentLang = 'ja';

  const I18n = {
    getLang() {
      return currentLang;
    },
    setLang(lang) {
      if (!DICT[lang]) return;
      currentLang = lang;
      document.documentElement.lang = lang;
      I18n.apply(document);
      E3D.Events.emit('i18n:changed', { lang });
    },
    toggleLang() {
      I18n.setLang(currentLang === 'ja' ? 'en' : 'ja');
    },
    register(lang, entries) {
      if (!DICT[lang]) DICT[lang] = {};
      Object.assign(DICT[lang], entries);
    },
    t(key, fallback) {
      const table = DICT[currentLang] || DICT.en;
      if (Object.prototype.hasOwnProperty.call(table, key)) return table[key];
      if (Object.prototype.hasOwnProperty.call(DICT.en, key)) return DICT.en[key];
      return fallback !== undefined ? fallback : key;
    },
    apply(root = document) {
      const textEls = root.querySelectorAll('[data-i18n]');
      for (const el of textEls) {
        const key = el.getAttribute('data-i18n');
        el.textContent = I18n.t(key, el.textContent);
      }
      const titleEls = root.querySelectorAll('[data-i18n-title]');
      for (const el of titleEls) {
        const key = el.getAttribute('data-i18n-title');
        el.setAttribute('title', I18n.t(key, el.getAttribute('title') || ''));
      }
      const phEls = root.querySelectorAll('[data-i18n-placeholder]');
      for (const el of phEls) {
        const key = el.getAttribute('data-i18n-placeholder');
        el.setAttribute('placeholder', I18n.t(key, el.getAttribute('placeholder') || ''));
      }
    }
  };

  E3D.I18n = I18n;
})(window.Editor3D);
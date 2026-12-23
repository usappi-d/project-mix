// js/core/i18n.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Constants } = PE;
  const STORAGE_KEY = 'projectmix_image_prefs_v1';

  const JA_TO_EN = {
    'ファイル(F)': 'File', '編集(E)': 'Edit', 'イメージ(I)': 'Image', 'レイヤー(L)': 'Layers',
    '書式(T)': 'Type', '選択範囲(S)': 'Select', 'フィルター(T)': 'Filter', '3D [拡張]': '3D [Ext]',
    '表示(V)': 'View', 'ウィンドウ(W)': 'Window', 'ヘルプ(H)': 'Help',
    '新規...': 'New...', '開く (画像 / .pfproj)...': 'Open (Image / .pfproj)...',
    'プロジェクトを保存 (.pfproj)': 'Save Project (.pfproj)', '閉じる': 'Close',
    '書き出し形式 (Export As)...': 'Export As...', 'PNGとして書き出し': 'Export as PNG',
    'JPEGとして書き出し': 'Export as JPEG', 'WebPとして書き出し': 'Export as WebP',
    '共通アセットストアへ登録 (projectAssets)': 'Register to Shared Assets',
    '全可視レイヤーを共通アセットへ出力': 'Export All Visible Layers to Assets',
    '取り消し': 'Undo', 'やり直し': 'Redo',
    '描画色で塗りつぶし': 'Fill with Foreground', '背景色で塗りつぶし': 'Fill with Background',
    '自由変形': 'Free Transform', '変形 (レイヤー単体)': 'Transform Layer',
    '環境設定...': 'Preferences...', 'モード': 'Mode', '色調補正': 'Adjustments',
    '画像解像度...': 'Image Size...', 'カンバスサイズ...': 'Canvas Size...', '画像の回転': 'Image Rotation',
    '新規レイヤー': 'New Layer', '新規調整レイヤー (非破壊)': 'New Adjustment Layer',
    'レイヤーを複製': 'Duplicate Layer', 'レイヤーを削除': 'Delete Layer',
    'レイヤースタイル': 'Layer Style', 'レイヤーマスク': 'Layer Mask',
    'クリッピングマスクを作成': 'Create Clipping Mask', 'クリッピングマスクを解除': 'Release Clipping Mask',
    'レイヤーをキャンバスに合わせる [GIMP]': 'Layer to Image Size [GIMP]',
    'グループ化': 'Group Layers', '表示レイヤーを結合': 'Merge Visible', '画像を統合': 'Flatten Image',
    '文字ツールを選択': 'Select Type Tool', '選択中テキストを編集...': 'Edit Selected Text...',
    'すべてを選択': 'Select All', '選択を解除': 'Deselect', '再選択': 'Reselect',
    '選択範囲を反転': 'Inverse', '選択範囲を調整 (ぼかし等)...': 'Refine Selection...',
    '前回のフィルター': 'Last Filter', 'ズームイン': 'Zoom In', 'ズームアウト': 'Zoom Out',
    '画面サイズに合わせる': 'Fit on Screen', '100%表示': 'Actual Pixels (100%)', '画面全体を埋める': 'Fill Screen',
    '表示を左右反転 [Krita]': 'Mirror View [Krita]', '表示を左右反転 [Krita: ON]': 'Mirror View [Krita: ON]',
    '回転をリセット': 'Reset Rotation', '定規 [ON]': 'Rulers [ON]', '定規 [OFF]': 'Rulers [OFF]',
    'スナップ [ON]': 'Snap [ON]', 'スナップ [OFF]': 'Snap [OFF]', 'ガイド': 'Guides',
    'カラー / スウォッチ': 'Color / Swatches', '色調補正プリセット': 'Adjustment Presets',
    'ツールバー 表示/非表示': 'Toggle Toolbar', 'オプションバー 表示/非表示': 'Toggle Option Bar',
    '右パネルドック 表示/非表示': 'Toggle Right Dock', '下部操作バー 表示/非表示': 'Toggle Context Bar',
    'ワークスペースをリセット': 'Reset Workspace', '統合API仕様 (window.projectAssets)': 'Integration API Docs',
    'Project-Mix Image について': 'About Project-Mix Image',
    'PhotoForge Studio について': 'About Project-Mix Image',
    'アセット連携': 'Sync Asset', '拡張スロット: 待機': 'Ext Slot: Standby',
    'ナビゲーター': 'Navigator', 'カラー': 'Color', 'ヒストグラム': 'Histogram', '情報': 'Info',
    'レイヤー': 'Layers', 'ヒストリー': 'History', 'チャンネル[拡張]': 'Channels[Ext]',
    '統合アセット': 'Shared Assets', 'アクション': 'Actions',
    '通常': 'Normal', 'ディザ合成 [拡張]': 'Dissolve [Ext]', '比較 (暗)': 'Darken', '乗算': 'Multiply',
    '焼き込みカラー': 'Color Burn', '焼き込み (リニア) [拡張]': 'Linear Burn [Ext]', '比較 (明)': 'Lighten',
    'スクリーン': 'Screen', '覆い焼きカラー': 'Color Dodge', 'オーバーレイ': 'Overlay',
    'ソフトライト': 'Soft Light', 'ハードライト': 'Hard Light', '差の絶対値': 'Difference',
    '除外': 'Exclusion', '色相': 'Hue', '彩度': 'Saturation', 'カラー': 'Color', '輝度': 'Luminosity',
    '明るさ・コントラスト': 'Brightness/Contrast', 'レベル補正': 'Levels',
    'トーンカーブ (グラフ)': 'Curves (Graph)', 'カラーグレーディング (3ホイール)': 'Color Grading (3-Way)',
    '露光量': 'Exposure', '自然な彩度': 'Vibrance', '色相・彩度': 'Hue/Saturation',
    'カラーバランス': 'Color Balance', '白黒': 'Black & White', 'レンズフィルター': 'Photo Filter',
    'チャンネルミキサー': 'Channel Mixer', 'カラールックアップ (LUT)': 'Color Lookup (LUT)',
    '階調の反転': 'Invert', 'ポスタリゼーション': 'Posterize', 'しきい値': 'Threshold',
    'グラデーションマップ': 'Gradient Map', '特定色域の選択': 'Selective Color',
    'シャドウ・ハイライト': 'Shadows/Highlights', '彩度を下げる': 'Desaturate',
    '自動トーン補正': 'Auto Tone', '自動コントラスト': 'Auto Contrast', '自動カラー補正': 'Auto Color',
    '移動ツール': 'Move Tool', '長方形選択': 'Rect Marquee', '楕円形選択': 'Elliptical Marquee',
    '1行選択': 'Single Row', '1列選択': 'Single Column', 'なげなわ': 'Lasso',
    '多角形選択': 'Polygonal Lasso', 'マグネット選択': 'Magnetic Lasso',
    'オブジェクト選択': 'Object Selection', 'クイック選択': 'Quick Selection', '自動選択': 'Magic Wand',
    '切り抜き': 'Crop Tool', 'スポイト': 'Eyedropper', 'カラーサンプラー': 'Color Sampler',
    'ものさしツール': 'Ruler Tool', 'スポット修復': 'Spot Healing', 'ブラシ': 'Brush', '鉛筆': 'Pencil',
    'コピースタンプ': 'Clone Stamp', '消しゴム': 'Eraser', 'マジック消しゴム': 'Magic Eraser',
    'グラデーション': 'Gradient', '塗りつぶし': 'Paint Bucket', 'ぼかし': 'Blur Tool',
    'シャープ': 'Sharpen Tool', '指先': 'Smudge Tool', '覆い焼き': 'Dodge Tool',
    '焼き込み': 'Burn Tool', 'スポンジ': 'Sponge Tool', 'ペン': 'Pen Tool', '文字': 'Type Tool',
    'シェイプ': 'Shape Tool', '手のひら': 'Hand Tool', '画面回転': 'Rotate View', 'ズーム': 'Zoom Tool',
    'サイズ:': 'Size:', '硬さ:': 'Hardness:', '不透明度:': 'Opacity:', '流量:': 'Flow:',
    'モード:': 'Mode:', 'スムージング:': 'Smoothing:', '対称:': 'Symmetry:', 'オフ': 'Off',
    '垂直': 'Vertical', '水平': 'Horizontal', '2軸': 'Dual Axis', 'マンダラ': 'Mandala',
    '分割:': 'Segments:', '自動選択:': 'Auto-Select:', 'バウンディングボックス': 'Show Transform Controls',
    '整列先:': 'Align To:', 'キャンバス': 'Canvas', '選択範囲': 'Selection',
    'ぼかし:': 'Feather:', 'アンチエイリアス': 'Anti-alias', 'スタイル:': 'Style:',
    '標準': 'Normal', '比率固定': 'Fixed Ratio', '固定': 'Fixed Size', '幅:': 'W:', '高さ:': 'H:',
    '許容値:': 'Tolerance:', '隣接': 'Contiguous', '全レイヤー': 'Sample All Layers',
    '被写体を選択': 'Select Subject', '全体表示': 'Fit Screen', '左右反転': 'Mirror',
    '回転リセット': 'Reset Rot', '選択解除': 'Deselect', '生成塗りつぶし [拡張]': 'Gen Fill [Ext]',
    'ビューポート': 'Viewport', 'ロック:': 'Lock:', '戻る': 'Undo', '進む': 'Redo',
    '合成画像を登録': 'Sync Merged', 'レイヤーを登録': 'Sync Layer',
    '描画色': 'FG Color', '背景色': 'BG Color', 'スウォッチ': 'Swatches',
    'チャンネル:': 'Channel:', '更新': 'Refresh', '新規作成 (Ctrl+N)': 'New (Ctrl+N)', '開く (Ctrl+O)': 'Open (Ctrl+O)',
    'キャンセル': 'Cancel', '作成': 'Create', '閉じる': 'Close', '完了': 'Done', '適用 (OK)': 'Apply (OK)',
    '初期値に戻す': 'Reset', '調整レイヤーとして作成 (非破壊)': 'Create Adjustment Layer',
    'ドラッグしてパネル幅を調整': 'Drag to resize panel width', '記録開始 (Rec)': 'Record', '記録停止': 'Stop Rec',
    '再生 (Play)': 'Play', '複数画像へバッチ実行...': 'Batch Process Files...'
  };

  const REGEX_TRANSLATIONS = [
    [/^共通アセット:\s*(\d+)件$/, 'Shared Assets: $1'],
    [/^角度:\s*(-?\d+)°$/, 'Angle: $1°'],
    [/^ドキュメントなし$/, 'No Document'],
    [/^window\.projectAssets 登録済み \((\d+)件\)$/, 'window.projectAssets ($1 items)'],
    [/^平均輝度:\s*([\d.]+)\s*\|\s*画像:\s*(\d+)\s*x\s*(\d+)\s*px$/, 'Mean Lum: $1 | Size: $2 x $3 px'],
    [/^登録数:\s*(\d+)\s*\/\s*10(.*)$/, 'Samplers: $1 / 10$2'],
    [/^(.+)\.\.\.$/, (m, p1) => (JA_TO_EN[p1] ? JA_TO_EN[p1] + '...' : m)]
  ];

  class PreferencesStore {
    constructor() {
      this.data = {
        language: 'ja',
        theme: 'dark',
        checkerSize: 16,
        historyStates: Constants.MAX_HISTORY_STATES || 50,
        quickExportFormat: 'png',
        rightDockWidth: 340,
        toolBarCols: 1,
        workspaceFlipped: false
      };
      this._load();
    }

    _load() {
      try {
        const raw = global.localStorage?.getItem(STORAGE_KEY);
        if (raw) Object.assign(this.data, JSON.parse(raw));
      } catch (e) { /* ignore */ }
    }

    save() {
      try { global.localStorage?.setItem(STORAGE_KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ }
    }

    applyAll() {
      const root = document.documentElement;
      if (this.data.theme === 'darker') {
        root.style.setProperty('--bg-app', '#181818');
        root.style.setProperty('--bg-surface', '#252525');
        root.style.setProperty('--bg-surface-header', '#1e1e1e');
      } else if (this.data.theme === 'medium') {
        root.style.setProperty('--bg-app', '#333333');
        root.style.setProperty('--bg-surface', '#464646');
        root.style.setProperty('--bg-surface-header', '#3c3c3c');
      } else {
        root.style.setProperty('--bg-app', '#222222');
        root.style.setProperty('--bg-surface', '#323232');
        root.style.setProperty('--bg-surface-header', '#2a2a2a');
      }
      if (PE.History) PE.History.maxStates = Math.max(10, Math.min(200, Number(this.data.historyStates) || 50));
      if (PE.I18n) PE.I18n.setLanguage(this.data.language, false);

      const dock = document.getElementById('right-dock');
      if (dock && this.data.rightDockWidth) dock.style.width = `${this.data.rightDockWidth}px`;
      const tb = document.getElementById('tool-bar');
      if (tb) tb.classList.toggle('two-cols', this.data.toolBarCols === 2);
      const ws = document.getElementById('workspace');
      if (ws) ws.classList.toggle('flipped-layout', !!this.data.workspaceFlipped);

      Events.emit('preferences:changed', { prefs: this.data });
    }
  }

  class I18nEngine {
    constructor() {
      this.lang = 'ja';
      this._isApplying = false;
      this._observer = null;
    }

    init() {
      this.lang = PE.Preferences.data.language || 'ja';
      this._startObserver();
      this.applyToDocument();
    }

    setLanguage(lang, save = true) {
      this.lang = lang === 'en' ? 'en' : 'ja';
      if (save) { PE.Preferences.data.language = this.lang; PE.Preferences.save(); }
      document.documentElement.lang = this.lang;
      this.applyToDocument();
      Events.emit('language:changed', { lang: this.lang });
    }

    translateText(jaText) {
      if (!jaText || this.lang === 'ja') return jaText;
      const trimmed = jaText.trim();
      if (!trimmed) return jaText;
      if (JA_TO_EN[trimmed]) return jaText.replace(trimmed, JA_TO_EN[trimmed]);
      for (const [re, rep] of REGEX_TRANSLATIONS) {
        if (re.test(trimmed)) return jaText.replace(trimmed, typeof rep === 'function' ? trimmed.replace(re, rep) : trimmed.replace(re, rep));
      }
      return jaText;
    }

    applyToDocument() {
      this._isApplying = true;
      try {
        for (const id of ['app-root', 'modal-overlay']) {
          const el = document.getElementById(id);
          if (el) this._walkAndTranslate(el);
        }
      } finally { this._isApplying = false; }
    }

    _walkAndTranslate(root) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const tag = node.parentElement?.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') continue;
        const cur = node.nodeValue;
        if (!cur || !cur.trim()) continue;
        if (/[\u3040-\u30ff\u4e00-\u9faf]/.test(cur)) node._origJa = cur;
        if (node._origJa !== undefined) {
          const target = this.lang === 'en' ? this.translateText(node._origJa) : node._origJa;
          if (cur !== target) node.nodeValue = target;
        }
      }
      if (root.querySelectorAll) {
        root.querySelectorAll('[title]').forEach((el) => {
          const t = el.getAttribute('title');
          if (t && /[\u3040-\u30ff\u4e00-\u9faf]/.test(t)) el._origJaTitle = t;
          if (el._origJaTitle !== undefined) {
            const targetT = this.lang === 'en' ? this.translateText(el._origJaTitle) : el._origJaTitle;
            if (t !== targetT) el.setAttribute('title', targetT);
          }
        });
      }
    }

    _startObserver() {
      if (this._observer) return;
      this._observer = new MutationObserver((mutations) => {
        if (this._isApplying || this.lang === 'ja') return;
        this._isApplying = true;
        try {
          for (const m of mutations) {
            if (m.type === 'childList') {
              m.addedNodes.forEach((n) => {
                if (n.nodeType === 1) this._walkAndTranslate(n);
                else if (n.nodeType === 3 && n.parentElement) this._walkAndTranslate(n.parentElement);
              });
            } else if (m.type === 'characterData' && m.target.parentElement) {
              this._walkAndTranslate(m.target.parentElement);
            }
          }
        } finally { this._isApplying = false; }
      });
      const cfg = { childList: true, subtree: true, characterData: true };
      document.getElementById('app-root') && this._observer.observe(document.getElementById('app-root'), cfg);
      document.getElementById('modal-overlay') && this._observer.observe(document.getElementById('modal-overlay'), cfg);
    }
  }

  PE.Preferences = new PreferencesStore();
  PE.I18n = new I18nEngine();
})(window);
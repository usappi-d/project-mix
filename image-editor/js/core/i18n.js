// js/core/i18n.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Constants } = PE;

  const STORAGE_KEY = 'photoforge_prefs_v1';

  const JA_TO_EN = {
    'ファイル(F)': 'File', '編集(E)': 'Edit', 'イメージ(I)': 'Image', 'レイヤー(L)': 'Layers',
    '書式(T)': 'Type', '選択範囲(S)': 'Select', 'フィルター(T)': 'Filter', '3D [拡張]': '3D [Ext]',
    '表示(V)': 'View', 'ウィンドウ(W)': 'Window', 'ヘルプ(H)': 'Help',
    '新規...': 'New...', '開く...': 'Open...', '閉じる': 'Close',
    'PNGとして書き出し': 'Export as PNG', 'JPEGとして書き出し': 'Export as JPEG', 'WebPとして書き出し': 'Export as WebP',
    '書き出し形式... [第11回予定]': 'Export As... [Planned]',
    '共通アセットストアへ登録 (projectAssets)': 'Register to Shared Assets (projectAssets)',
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
    'すべてを選択': 'Select All', '選択を解除': 'Deselect', '再選択': 'Reselect', '選択範囲を反転': 'Inverse',
    '選択とマスク...': 'Select and Mask...', '前回のフィルター': 'Last Filter',
    'ズームイン': 'Zoom In', 'ズームアウト': 'Zoom Out', '画面サイズに合わせる': 'Fit on Screen',
    '100%表示': 'Actual Pixels (100%)', '画面全体を埋める': 'Fill Screen',
    '表示を左右反転 [Krita]': 'Mirror View [Krita]', '表示を左右反転 [Krita: ON]': 'Mirror View [Krita: ON]',
    '回転をリセット': 'Reset Rotation', '定規 [ON]': 'Rulers [ON]', '定規 [OFF]': 'Rulers [OFF]',
    'スナップ [ON]': 'Snap [ON]', 'スナップ [OFF]': 'Snap [OFF]', 'ガイド': 'Guides',
    'ワークスペースをリセット': 'Reset Workspace', '統合API仕様 (window.projectAssets)': 'Integration API Docs',
    'PhotoForge Studio について': 'About PhotoForge Studio',
    'アセット連携': 'Sync Asset', '拡張スロット: 待機': 'Ext Slot: Standby',
    'ナビゲーター': 'Navigator', 'カラー': 'Color', 'ヒストグラム': 'Histogram', '情報': 'Info',
    'レイヤー': 'Layers', 'ヒストリー': 'History', 'チャンネル[拡張]': 'Channels[Ext]',
    '統合アセット': 'Shared Assets', 'アクション': 'Actions',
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
    'チャンネル:': 'Channel:', '更新': 'Refresh', '新規作成 (Ctrl+N)': 'New (Ctrl+N)', '画像を開く (Ctrl+O)': 'Open (Ctrl+O)',
    'キャンセル': 'Cancel', '作成': 'Create', '閉じる': 'Close', '完了': 'Done', '適用 (OK)': 'Apply (OK)'
  };

  const REGEX_TRANSLATIONS = [
    [/^共通アセット:\s*(\d+)件$/, 'Shared Assets: $1'],
    [/^角度:\s*(-?\d+)°$/, 'Angle: $1°'],
    [/^ドキュメントなし$/, 'No Document'],
    [/^window\.projectAssets 登録済み \((\d+)件\)$/, 'window.projectAssets ($1 items)'],
    [/^平均輝度:\s*([\d.]+)\s*\|\s*画像:\s*(\d+)\s*x\s*(\d+)\s*px$/, 'Mean Lum: $1 | Size: $2 x $3 px'],
    [/^登録数:\s*(\d+)\s*\/\s*10/, 'Samplers: $1 / 10']
  ];

  class PreferencesStore {
    constructor() {
      this.data = {
        language: 'ja', // 'ja' | 'en'
        theme: 'dark',  // 'dark' | 'darker' | 'medium'
        checkerSize: 16,
        historyStates: Constants.MAX_HISTORY_STATES || 50,
        quickExportFormat: 'png'
      };
      this._load();
    }

    _load() {
      try {
        const raw = global.localStorage?.getItem(STORAGE_KEY);
        if (raw) Object.assign(this.data, JSON.parse(raw));
      } catch (e) { /* localStorage制限時はデフォルト維持 */ }
    }

    save() {
      try {
        global.localStorage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (e) { /* ignore */ }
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

      if (PE.History) {
        PE.History.maxStates = Math.max(10, Math.min(200, Number(this.data.historyStates) || 50));
      }
      if (PE.I18n) {
        PE.I18n.setLanguage(this.data.language, false);
      }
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
      if (save) {
        PE.Preferences.data.language = this.lang;
        PE.Preferences.save();
      }
      document.documentElement.lang = this.lang;
      this.applyToDocument();
      Events.emit('language:changed', { lang: this.lang });
    }

    translateText(jaText) {
      if (!jaText || this.lang === 'ja') return jaText;
      const trimmed = jaText.trim();
      if (!trimmed) return jaText;

      if (JA_TO_EN[trimmed]) {
        return jaText.replace(trimmed, JA_TO_EN[trimmed]);
      }
      for (const [re, rep] of REGEX_TRANSLATIONS) {
        if (re.test(trimmed)) {
          return jaText.replace(trimmed, trimmed.replace(re, rep));
        }
      }
      return jaText;
    }

    applyToDocument() {
      this._isApplying = true;
      try {
        const roots = [document.getElementById('app-root'), document.getElementById('modal-overlay')];
        for (const r of roots) {
          if (r) this._walkAndTranslate(r);
        }
      } finally {
        this._isApplying = false;
      }
    }

    _walkAndTranslate(root) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const parentTag = node.parentElement?.tagName;
        if (parentTag === 'SCRIPT' || parentTag === 'STYLE' || parentTag === 'TEXTAREA') continue;

        const cur = node.nodeValue;
        if (!cur || !cur.trim()) continue;

        if (/[\u3040-\u30ff\u4e00-\u9faf]/.test(cur)) {
          node._origJa = cur;
        }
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
        } finally {
          this._isApplying = false;
        }
      });

      const appRoot = document.getElementById('app-root');
      const modal = document.getElementById('modal-overlay');
      const cfg = { childList: true, subtree: true, characterData: true };
      if (appRoot) this._observer.observe(appRoot, cfg);
      if (modal) this._observer.observe(modal, cfg);
    }
  }

  PE.Preferences = new PreferencesStore();
  PE.I18n = new I18nEngine();
})(window);
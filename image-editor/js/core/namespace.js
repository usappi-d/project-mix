(function (global) {
  'use strict';

  const PhotoEditor = (global.PhotoEditor = global.PhotoEditor || {});

  /**
   * 軽量イベントバス
   */
  class EventBus {
    constructor() {
      this._listeners = new Map();
    }

    on(event, fn) {
      if (!this._listeners.has(event)) {
        this._listeners.set(event, new Set());
      }
      this._listeners.get(event).add(fn);
      return () => this.off(event, fn);
    }

    off(event, fn) {
      const set = this._listeners.get(event);
      if (set) {
        set.delete(fn);
      }
    }

    emit(event, payload) {
      const set = this._listeners.get(event);
      if (!set) return;
      for (const fn of set) {
        try {
          fn(payload);
        } catch (err) {
          console.error(`[EventBus:${event}]`, err);
        }
      }
    }
  }

  PhotoEditor.Events = new EventBus();

  /**
   * 定数定義
   */
  PhotoEditor.Constants = {
    APP_NAME: 'PhotoForge Studio',
    APP_VERSION: '0.1.0-alpha',
    MAX_HISTORY_STATES: 50,
    MIN_ZOOM: 0.05,
    MAX_ZOOM: 32.0,
    DEFAULT_DOC_PRESETS: [
      { id: 'fhd', label: 'Full HD (1920 × 1080)', width: 1920, height: 1080, resolution: 72 },
      { id: 'square', label: '正方形 SNS (1080 × 1080)', width: 1080, height: 1080, resolution: 72 },
      { id: '4k', label: '4K UHD (3840 × 2160)', width: 3840, height: 2160, resolution: 72 },
      { id: 'a4', label: 'A4 縦 300dpi (2480 × 3508)', width: 2480, height: 3508, resolution: 300 },
      { id: 'icon', label: 'テクスチャ 1024 (1024 × 1024)', width: 1024, height: 1024, resolution: 72 }
    ],
    // Photoshop互換 描画モード（Canvas2D対応 + 拡張スロット表記）
    BLEND_MODES: [
      { id: 'source-over', label: '通常', supported: true },
      { id: 'dissolve', label: 'ディザ合成 [拡張]', supported: false },
      { id: 'darken', label: '比較 (暗)', supported: true },
      { id: 'multiply', label: '乗算', supported: true },
      { id: 'color-burn', label: '焼き込みカラー', supported: true },
      { id: 'linear-burn', label: '焼き込み (リニア) [拡張]', supported: false },
      { id: 'lighten', label: '比較 (明)', supported: true },
      { id: 'screen', label: 'スクリーン', supported: true },
      { id: 'color-dodge', label: '覆い焼きカラー', supported: true },
      { id: 'overlay', label: 'オーバーレイ', supported: true },
      { id: 'soft-light', label: 'ソフトライト', supported: true },
      { id: 'hard-light', label: 'ハードライト', supported: true },
      { id: 'difference', label: '差の絶対値', supported: true },
      { id: 'exclusion', label: '除外', supported: true },
      { id: 'hue', label: '色相', supported: true },
      { id: 'saturation', label: '彩度', supported: true },
      { id: 'color', label: 'カラー', supported: true },
      { id: 'luminosity', label: '輝度', supported: true }
    ],
    // ブラウザ単体では制限されるため、将来Electron/Nativeプラグインに接続するスロット定義
    EXTENSION_SLOTS: {
      cmyk: {
        title: 'CMYK / 特色（スポットカラー）エンジン',
        desc: 'ブラウザのCanvas2DはsRGB専用です。ICCプロファイル変換および印刷用CMYK分版はElectron/LittleCMSネイティブブリッジ接続時に有効化されます。'
      },
      psb: {
        title: '大容量PSB / 300,000px 仮想メモリエンジン',
        desc: 'ブラウザの単一Canvas上限を超過する画像は、Tauri/Electronのスクラッチディスク（タイル分割ストリーム）接続後に開放されます。'
      },
      ai: {
        title: 'AI生成塗りつぶし / ニューラルフィルター',
        desc: '生成塗りつぶし・スーパーズーム・被写体クラウド抽出用の外部推論API（ローカルWebGPU / クラウドエンドポイント）接続スロットです。'
      },
      timeline3d: {
        title: '3D空間 / 動画タイムライン統合ブリッジ',
        desc: 'window.projectAssets および window.exportMergedImage() を介して、将来の3D編集・動画編集モジュールへテクスチャやフレームを供給します。'
      }
    }
  };

  /**
   * 共通ユーティリティ
   */
  PhotoEditor.Utils = {
    uid(prefix = 'id') {
      return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    },

    clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    },

    degToRad(deg) {
      return (deg * Math.PI) / 180;
    },

    radToDeg(rad) {
      return (rad * 180) / Math.PI;
    },

    normalizeAngle(deg) {
      let a = deg % 360;
      if (a > 180) a -= 360;
      if (a <= -180) a += 360;
      return a;
    },

    formatBytes(bytes) {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    },

    escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  };
})(window);
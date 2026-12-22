(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  /**
   * フィルターカテゴリ定義
   */
  const CATEGORIES = [
    { id: 'workspace', label: 'ワークスペース / AI [拡張]' },
    { id: 'blur', label: 'ぼかし' },
    { id: 'distort', label: '変形' },
    { id: 'noise', label: 'ノイズ' },
    { id: 'pixelate', label: 'ピクセレート' },
    { id: 'sharpen', label: 'シャープ' },
    { id: 'render', label: '描画' },
    { id: 'stylize', label: '表現手法' },
    { id: 'other', label: 'その他' }
  ];

  /**
   * フィルター定義レジストリ
   */
  const FILTER_DEFS = [
    // --- ワークスペース / 拡張スロット ---
    { id: 'ext-neural', category: 'workspace', label: 'ニューラルフィルター...', extSlot: 'ai', params: [] },
    { id: 'ext-gallery', category: 'workspace', label: 'フィルターギャラリー...', extSlot: 'ai', params: [] },
    { id: 'ext-wide-angle', category: 'workspace', label: '広角補正...', extSlot: 'ai', params: [] },
    { id: 'ext-camera-raw', category: 'workspace', label: 'Camera Raw フィルター...', extSlot: 'ai', params: [] },
    { id: 'ext-lens-correct', category: 'workspace', label: 'レンズ補正...', extSlot: 'ai', params: [] },
    { id: 'ext-liquify', category: 'workspace', label: 'ゆがみ...', extSlot: 'ai', params: [] },
    { id: 'ext-vanishing', category: 'workspace', label: 'Vanishing Point...', extSlot: 'ai', params: [] },

    // --- ぼかし ---
    { id: 'blur-average', category: 'blur', label: '平均', params: [] },
    { id: 'blur-basic', category: 'blur', label: 'ぼかし', params: [] },
    { id: 'blur-more', category: 'blur', label: 'ぼかし (強)', params: [] },
    {
      id: 'blur-box',
      category: 'blur',
      label: 'ボックス...',
      params: [{ key: 'radius', label: '半径', type: 'range', min: 1, max: 60, step: 1, default: 5, unit: 'px' }]
    },
    {
      id: 'blur-gaussian',
      category: 'blur',
      label: 'ぼかし (ガウス)...',
      params: [{ key: 'radius', label: '半径', type: 'range', min: 0.5, max: 80, step: 0.5, default: 4, unit: 'px' }]
    },
    {
      id: 'blur-motion',
      category: 'blur',
      label: 'ぼかし (移動)...',
      params: [
        { key: 'angle', label: '角度', type: 'range', min: -90, max: 90, step: 1, default: 0, unit: '°' },
        { key: 'distance', label: '距離', type: 'range', min: 1, max: 80, step: 1, default: 12, unit: 'px' }
      ]
    },
    {
      id: 'blur-radial',
      category: 'blur',
      label: 'ぼかし (放射状)...',
      params: [
        { key: 'amount', label: '量', type: 'range', min: 1, max: 100, step: 1, default: 20, unit: '%' },
        {
          key: 'method',
          label: '方法',
          type: 'select',
          default: 'spin',
          options: [
            { value: 'spin', label: 'スピン' },
            { value: 'zoom', label: 'ズーム' }
          ]
        }
      ]
    },
    {
      id: 'blur-surface',
      category: 'blur',
      label: 'ぼかし (表面)...',
      params: [
        { key: 'radius', label: '半径', type: 'range', min: 1, max: 20, step: 1, default: 4, unit: 'px' },
        { key: 'threshold', label: 'しきい値', type: 'range', min: 2, max: 128, step: 1, default: 24, unit: '' }
      ]
    },
    { id: 'ext-blur-gallery', category: 'blur', label: 'ぼかしギャラリー...', extSlot: 'ai', params: [] },

    // --- 変形 ---
    {
      id: 'distort-pinch',
      category: 'distort',
      label: 'つまむ...',
      params: [{ key: 'amount', label: '量', type: 'range', min: -100, max: 100, step: 1, default: 50, unit: '%' }]
    },
    {
      id: 'distort-twirl',
      category: 'distort',
      label: '渦巻き...',
      params: [{ key: 'angle', label: '角度', type: 'range', min: -360, max: 360, step: 5, default: 90, unit: '°' }]
    },
    {
      id: 'distort-spherize',
      category: 'distort',
      label: '球面...',
      params: [
        { key: 'amount', label: '量', type: 'range', min: -100, max: 100, step: 1, default: 50, unit: '%' },
        {
          key: 'mode',
          label: 'モード',
          type: 'select',
          default: 'normal',
          options: [
            { value: 'normal', label: '標準' },
            { value: 'horizontal', label: '水平方向のみ' },
            { value: 'vertical', label: '垂直方向のみ' }
          ]
        }
      ]
    },
    {
      id: 'distort-ripple',
      category: 'distort',
      label: '波紋...',
      params: [
        { key: 'amount', label: '量', type: 'range', min: -200, max: 200, step: 5, default: 60, unit: '%' },
        {
          key: 'size',
          label: 'サイズ',
          type: 'select',
          default: 'medium',
          options: [
            { value: 'small', label: '小' },
            { value: 'medium', label: '中' },
            { value: 'large', label: '大' }
          ]
        }
      ]
    },
    {
      id: 'distort-zigzag',
      category: 'distort',
      label: 'ジグザグ...',
      params: [
        { key: 'amount', label: '量', type: 'range', min: -100, max: 100, step: 1, default: 30, unit: '' },
        { key: 'ridges', label: '折り返し', type: 'range', min: 1, max: 20, step: 1, default: 6, unit: '' }
      ]
    },
    {
      id: 'distort-polar',
      category: 'distort',
      label: '極座標...',
      params: [
        {
          key: 'mode',
          label: '変換方法',
          type: 'select',
          default: 'rectToPolar',
          options: [
            { value: 'rectToPolar', label: '直交座標を極座標に' },
            { value: 'polarToRect', label: '極座標を直交座標に' }
          ]
        }
      ]
    },

    // --- ノイズ ---
    {
      id: 'noise-add',
      category: 'noise',
      label: 'ノイズを加える...',
      params: [
        { key: 'amount', label: '量', type: 'range', min: 1, max: 100, step: 1, default: 15, unit: '%' },
        {
          key: 'distribution',
          label: '分布方法',
          type: 'select',
          default: 'uniform',
          options: [
            { value: 'uniform', label: '均等' },
            { value: 'gaussian', label: 'ガウス分布' }
          ]
        },
        { key: 'monochrome', label: 'グレースケールノイズ', type: 'checkbox', default: false }
      ]
    },
    {
      id: 'noise-median',
      category: 'noise',
      label: '明るさの中間値...',
      params: [{ key: 'radius', label: '半径', type: 'range', min: 1, max: 8, step: 1, default: 2, unit: 'px' }]
    },
    {
      id: 'noise-dust',
      category: 'noise',
      label: 'ダスト＆スクラッチ...',
      params: [
        { key: 'radius', label: '半径', type: 'range', min: 1, max: 8, step: 1, default: 2, unit: 'px' },
        { key: 'threshold', label: 'しきい値', type: 'range', min: 0, max: 255, step: 1, default: 18, unit: '' }
      ]
    },

    // --- ピクセレート ---
    {
      id: 'pixelate-mosaic',
      category: 'pixelate',
      label: 'モザイク...',
      params: [{ key: 'cellSize', label: 'セルの大きさ', type: 'range', min: 2, max: 100, step: 1, default: 12, unit: 'px' }]
    },
    {
      id: 'pixelate-pointillize',
      category: 'pixelate',
      label: '点描...',
      params: [{ key: 'cellSize', label: 'セルの大きさ', type: 'range', min: 3, max: 60, step: 1, default: 10, unit: 'px' }]
    },
    {
      id: 'pixelate-crystallize',
      category: 'pixelate',
      label: 'クリスタライズ...',
      params: [{ key: 'cellSize', label: 'セルの大きさ', type: 'range', min: 4, max: 80, step: 1, default: 16, unit: 'px' }]
    },
    {
      id: 'pixelate-halftone',
      category: 'pixelate',
      label: 'カラーハーフトーン...',
      params: [{ key: 'radius', label: '最大半径', type: 'range', min: 4, max: 40, step: 1, default: 8, unit: 'px' }]
    },

    // --- シャープ ---
    { id: 'sharpen-basic', category: 'sharpen', label: 'シャープ', params: [] },
    { id: 'sharpen-more', category: 'sharpen', label: 'シャープ (強)', params: [] },
    { id: 'sharpen-edges', category: 'sharpen', label: '輪郭のみシャープ', params: [] },
    {
      id: 'sharpen-usm',
      category: 'sharpen',
      label: 'アンシャープマスク...',
      params: [
        { key: 'amount', label: '量', type: 'range', min: 1, max: 300, step: 1, default: 80, unit: '%' },
        { key: 'radius', label: '半径', type: 'range', min: 0.5, max: 20, step: 0.5, default: 1.5, unit: 'px' },
        { key: 'threshold', label: 'しきい値', type: 'range', min: 0, max: 128, step: 1, default: 0, unit: '' }
      ]
    },

    // --- 描画 ---
    { id: 'render-clouds', category: 'render', label: '雲模様', params: [] },
    { id: 'render-diff-clouds', category: 'render', label: '雲模様 2', params: [] },
    {
      id: 'render-fibers',
      category: 'render',
      label: 'ファイバー...',
      params: [
        { key: 'variance', label: '変化', type: 'range', min: 1, max: 64, step: 1, default: 16, unit: '' },
        { key: 'strength', label: '強さ', type: 'range', min: 1, max: 64, step: 1, default: 12, unit: '' }
      ]
    },
    {
      id: 'render-lensflare',
      category: 'render',
      label: '逆光...',
      params: [
        { key: 'brightness', label: '明るさ', type: 'range', min: 10, max: 300, step: 5, default: 100, unit: '%' },
        { key: 'posX', label: '中心 X', type: 'range', min: 0, max: 100, step: 1, default: 30, unit: '%' },
        { key: 'posY', label: '中心 Y', type: 'range', min: 0, max: 100, step: 1, default: 30, unit: '%' }
      ]
    },
    { id: 'ext-render-tree', category: 'render', label: '炎 / フレーム / ツリー...', extSlot: 'ai', params: [] },

    // --- 表現手法 ---
    {
      id: 'stylize-emboss',
      category: 'stylize',
      label: 'エンボス...',
      params: [
        { key: 'angle', label: '角度', type: 'range', min: -180, max: 180, step: 5, default: 135, unit: '°' },
        { key: 'height', label: '高さ', type: 'range', min: 1, max: 10, step: 1, default: 3, unit: 'px' },
        { key: 'amount', label: '量', type: 'range', min: 1, max: 300, step: 5, default: 100, unit: '%' }
      ]
    },
    {
      id: 'stylize-edges',
      category: 'stylize',
      label: '輪郭のトレース...',
      params: [{ key: 'threshold', label: 'エッジ感度', type: 'range', min: 1, max: 100, step: 1, default: 35, unit: '' }]
    },
    { id: 'stylize-solarize', category: 'stylize', label: 'ソラリゼーション', params: [] },

    // --- その他 ---
    {
      id: 'other-highpass',
      category: 'other',
      label: 'ハイパス...',
      params: [{ key: 'radius', label: '半径', type: 'range', min: 0.5, max: 50, step: 0.5, default: 8, unit: 'px' }]
    },
    {
      id: 'other-maximum',
      category: 'other',
      label: '明るさの最大値...',
      params: [{ key: 'radius', label: '半径', type: 'range', min: 1, max: 12, step: 1, default: 2, unit: 'px' }]
    },
    {
      id: 'other-minimum',
      category: 'other',
      label: '明るさの最小値...',
      params: [{ key: 'radius', label: '半径', type: 'range', min: 1, max: 12, step: 1, default: 2, unit: 'px' }]
    },
    {
      id: 'other-offset',
      category: 'other',
      label: 'スクロール...',
      params: [
        { key: 'offsetX', label: '水平方向', type: 'range', min: -1024, max: 1024, step: 1, default: 64, unit: 'px' },
        { key: 'offsetY', label: '垂直方向', type: 'range', min: -1024, max: 1024, step: 1, default: 64, unit: 'px' },
        {
          key: 'edgeMode',
          label: '未定義領域',
          type: 'select',
          default: 'wrap',
          options: [
            { value: 'wrap', label: '折り返し' },
            { value: 'repeat', label: '端のピクセルを反復' },
            { value: 'bg', label: '背景色で塗りつぶし' }
          ]
        }
      ]
    }
  ];

  class FilterRegistry {
    constructor() {
      this.lastApplied = null;
    }

    getCategories() {
      return CATEGORIES;
    }

    list(categoryId = null) {
      if (!categoryId) return [...FILTER_DEFS];
      return FILTER_DEFS.filter((f) => f.category === categoryId);
    }

    get(filterId) {
      return FILTER_DEFS.find((f) => f.id === filterId) || null;
    }

    getDefaultParams(filterId) {
      const def = this.get(filterId);
      const out = {};
      if (!def) return out;
      for (const p of def.params) {
        out[p.key] = p.default;
      }
      return out;
    }

    /**
     * アクティブレイヤーへフィルター適用（選択範囲があればマスク合成）
     */
    applyToActiveLayer(filterId, params = {}, options = {}) {
      const def = this.get(filterId);
      if (!def) return false;
      if (def.extSlot) {
        Events.emit('extension:slot-requested', { slot: def.extSlot, source: def.label });
        return false;
      }

      const doc = PE.State.getActiveDocument();
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer) return false;
      if (layer.locked?.all || layer.locked?.pixels) {
        Events.emit('status:notice', { message: 'レイヤーがロックされているためフィルターを実行できません。' });
        return false;
      }

      const mergedParams = { ...this.getDefaultParams(filterId), ...params };
      const w = layer.canvas.width;
      const h = layer.canvas.height;
      const layerCtx = layer.canvas.getContext('2d');
      const srcData = layerCtx.getImageData(0, 0, w, h);

      // 出力用キャンバス
      const tmpCanvas = document.createElement('canvas');
      tmpCanvas.width = w;
      tmpCanvas.height = h;
      const tmpCtx = tmpCanvas.getContext('2d');

      this.renderFilterToCanvas(filterId, mergedParams, layer.canvas, tmpCanvas, srcData);

      // 選択範囲があれば選択領域内のみ合成、なければ全体置換
      const sel = doc.selection;
      if (sel && sel.active && sel.maskCanvas) {
        const masked = document.createElement('canvas');
        masked.width = w;
        masked.height = h;
        const mCtx = masked.getContext('2d');
        mCtx.drawImage(tmpCanvas, 0, 0);
        mCtx.globalCompositeOperation = 'destination-in';
        mCtx.drawImage(sel.maskCanvas, -layer.x, -layer.y);

        // 元の非選択領域を残し、選択領域を置き換える
        const outCanvas = document.createElement('canvas');
        outCanvas.width = w;
        outCanvas.height = h;
        const oCtx = outCanvas.getContext('2d');
        oCtx.drawImage(layer.canvas, 0, 0);
        oCtx.globalCompositeOperation = 'destination-out';
        oCtx.drawImage(sel.maskCanvas, -layer.x, -layer.y);
        oCtx.globalCompositeOperation = 'source-over';
        oCtx.drawImage(masked, 0, 0);

        layerCtx.clearRect(0, 0, w, h);
        layerCtx.drawImage(outCanvas, 0, 0);
      } else {
        layerCtx.clearRect(0, 0, w, h);
        layerCtx.drawImage(tmpCanvas, 0, 0);
      }

      doc.dirty = true;
      this.lastApplied = { id: filterId, params: mergedParams };

      if (!options.skipHistory && PE.History) {
        PE.History.push(doc, `フィルター: ${def.label.replace('...', '')}`);
      }

      Events.emit('layers:changed', { doc });
      Events.emit('viewport:render-request', { doc });
      return true;
    }

    /**
     * srcCanvas -> dstCanvas へフィルター描画（モーダルプレビューにも使用）
     */
    renderFilterToCanvas(filterId, params, srcCanvas, dstCanvas, preCapturedSrcData = null) {
      const w = srcCanvas.width;
      const h = srcCanvas.height;
      if (dstCanvas.width !== w || dstCanvas.height !== h) {
        dstCanvas.width = w;
        dstCanvas.height = h;
      }

      const dCtx = dstCanvas.getContext('2d');
      dCtx.clearRect(0, 0, w, h);

      // Canvas2D組み込みの高速ガウスぼかしを利用できるケース
      if (filterId === 'blur-gaussian') {
        const r = Math.max(0, Number(params.radius) || 0);
        dCtx.save();
        dCtx.filter = `blur(${r}px)`;
        dCtx.drawImage(srcCanvas, 0, 0);
        dCtx.restore();
        return;
      }

      const sCtx = srcCanvas.getContext('2d');
      const srcData = preCapturedSrcData || sCtx.getImageData(0, 0, w, h);
      const dstData = dCtx.createImageData(w, h);

      this._processPixels(filterId, params, srcData, dstData, srcCanvas, dstCanvas);
      if (!this._isDirectCanvasFilter(filterId)) {
        dCtx.putImageData(dstData, 0, 0);
      }
    }

    _isDirectCanvasFilter(id) {
      return id === 'pixelate-pointillize' || id === 'render-lensflare';
    }

    _processPixels(id, p, src, dst, srcCanvas, dstCanvas) {
      const w = src.width;
      const h = src.height;
      const s = src.data;
      const d = dst.data;

      switch (id) {
        case 'blur-average': {
          let r = 0, g = 0, b = 0, a = 0;
          const total = w * h;
          for (let i = 0; i < s.length; i += 4) {
            r += s[i];
            g += s[i + 1];
            b += s[i + 2];
            a += s[i + 3];
          }
          const ar = Math.round(r / total);
          const ag = Math.round(g / total);
          const ab = Math.round(b / total);
          const aa = Math.round(a / total);
          for (let i = 0; i < d.length; i += 4) {
            d[i] = ar; d[i + 1] = ag; d[i + 2] = ab; d[i + 3] = aa;
          }
          return;
        }

        case 'blur-basic':
          this._boxBlur(s, d, w, h, 1);
          return;

        case 'blur-more':
          this._boxBlur(s, d, w, h, 2);
          return;

        case 'blur-box':
          this._boxBlur(s, d, w, h, Math.max(1, Math.round(p.radius || 5)));
          return;

        case 'blur-motion': {
          const rad = Utils.degToRad(p.angle || 0);
          const dist = Math.max(1, Math.round(p.distance || 12));
          const dx = Math.cos(rad);
          const dy = Math.sin(rad);
          const half = Math.floor(dist / 2);
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              let rr = 0, gg = 0, bb = 0, aa = 0, cnt = 0;
              for (let k = -half; k <= half; k++) {
                const sx = Utils.clamp(Math.round(x + dx * k), 0, w - 1);
                const sy = Utils.clamp(Math.round(y + dy * k), 0, h - 1);
                const idx = (sy * w + sx) * 4;
                rr += s[idx]; gg += s[idx + 1]; bb += s[idx + 2]; aa += s[idx + 3];
                cnt++;
              }
              const oi = (y * w + x) * 4;
              d[oi] = rr / cnt; d[oi + 1] = gg / cnt; d[oi + 2] = bb / cnt; d[oi + 3] = aa / cnt;
            }
          }
          return;
        }

        case 'blur-radial': {
          const cx = w / 2;
          const cy = h / 2;
          const amt = (p.amount || 20) * 0.01;
          const steps = 12;
          const isZoom = p.method === 'zoom';
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              let rr = 0, gg = 0, bb = 0, aa = 0;
              const vx = x - cx;
              const vy = y - cy;
              for (let k = 0; k < steps; k++) {
                const t = (k / (steps - 1) - 0.5) * amt;
                let sx, sy;
                if (isZoom) {
                  const scale = 1 - t * 0.4;
                  sx = cx + vx * scale;
                  sy = cy + vy * scale;
                } else {
                  const ang = t * 0.35;
                  const cos = Math.cos(ang);
                  const sin = Math.sin(ang);
                  sx = cx + vx * cos - vy * sin;
                  sy = cy + vx * sin + vy * cos;
                }
                const ix = Utils.clamp(Math.round(sx), 0, w - 1);
                const iy = Utils.clamp(Math.round(sy), 0, h - 1);
                const idx = (iy * w + ix) * 4;
                rr += s[idx]; gg += s[idx + 1]; bb += s[idx + 2]; aa += s[idx + 3];
              }
              const oi = (y * w + x) * 4;
              d[oi] = rr / steps; d[oi + 1] = gg / steps; d[oi + 2] = bb / steps; d[oi + 3] = aa / steps;
            }
          }
          return;
        }

        case 'blur-surface': {
          const r = Math.min(8, Math.max(1, Math.round(p.radius || 4)));
          const th = Math.max(1, p.threshold || 24);
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const ci = (y * w + x) * 4;
              const cr = s[ci], cg = s[ci + 1], cb = s[ci + 2];
              let rr = 0, gg = 0, bb = 0, aa = 0, wSum = 0;
              for (let ky = -r; ky <= r; ky++) {
                const sy = Utils.clamp(y + ky, 0, h - 1);
                for (let kx = -r; kx <= r; kx++) {
                  const sx = Utils.clamp(x + kx, 0, w - 1);
                  const idx = (sy * w + sx) * 4;
                  const diff = Math.abs(s[idx] - cr) + Math.abs(s[idx + 1] - cg) + Math.abs(s[idx + 2] - cb);
                  if (diff <= th * 3) {
                    rr += s[idx]; gg += s[idx + 1]; bb += s[idx + 2]; aa += s[idx + 3];
                    wSum++;
                  }
                }
              }
              d[ci] = rr / wSum; d[ci + 1] = gg / wSum; d[ci + 2] = bb / wSum; d[ci + 3] = aa / wSum;
            }
          }
          return;
        }

        case 'distort-pinch':
        case 'distort-spherize':
        case 'distort-twirl':
        case 'distort-ripple':
        case 'distort-zigzag':
        case 'distort-polar':
          this._processDistort(id, p, s, d, w, h);
          return;

        case 'noise-add': {
          const amt = (p.amount || 15) * 2.55;
          const isGauss = p.distribution === 'gaussian';
          const mono = !!p.monochrome;
          const randVal = () => {
            if (!isGauss) return (Math.random() * 2 - 1) * amt;
            return ((Math.random() + Math.random() + Math.random()) / 3 * 2 - 1) * amt * 1.6;
          };
          for (let i = 0; i < s.length; i += 4) {
            if (mono) {
              const n = randVal();
              d[i] = Utils.clamp(s[i] + n, 0, 255);
              d[i + 1] = Utils.clamp(s[i + 1] + n, 0, 255);
              d[i + 2] = Utils.clamp(s[i + 2] + n, 0, 255);
            } else {
              d[i] = Utils.clamp(s[i] + randVal(), 0, 255);
              d[i + 1] = Utils.clamp(s[i + 1] + randVal(), 0, 255);
              d[i + 2] = Utils.clamp(s[i + 2] + randVal(), 0, 255);
            }
            d[i + 3] = s[i + 3];
          }
          return;
        }

        case 'noise-median':
        case 'noise-dust': {
          const r = Math.min(5, Math.max(1, Math.round(p.radius || 2)));
          const th = id === 'noise-dust' ? (p.threshold || 18) : 0;
          const bufR = [];
          const bufG = [];
          const bufB = [];
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              bufR.length = 0; bufG.length = 0; bufB.length = 0;
              for (let ky = -r; ky <= r; ky++) {
                const sy = Utils.clamp(y + ky, 0, h - 1);
                for (let kx = -r; kx <= r; kx++) {
                  const sx = Utils.clamp(x + kx, 0, w - 1);
                  const idx = (sy * w + sx) * 4;
                  bufR.push(s[idx]); bufG.push(s[idx + 1]); bufB.push(s[idx + 2]);
                }
              }
              bufR.sort((a, b) => a - b);
              bufG.sort((a, b) => a - b);
              bufB.sort((a, b) => a - b);
              const mid = bufR.length >> 1;
              const oi = (y * w + x) * 4;
              if (id === 'noise-dust') {
                const diff = Math.max(Math.abs(s[oi] - bufR[mid]), Math.abs(s[oi + 1] - bufG[mid]), Math.abs(s[oi + 2] - bufB[mid]));
                if (diff > th) {
                  d[oi] = bufR[mid]; d[oi + 1] = bufG[mid]; d[oi + 2] = bufB[mid];
                } else {
                  d[oi] = s[oi]; d[oi + 1] = s[oi + 1]; d[oi + 2] = s[oi + 2];
                }
              } else {
                d[oi] = bufR[mid]; d[oi + 1] = bufG[mid]; d[oi + 2] = bufB[mid];
              }
              d[oi + 3] = s[oi + 3];
            }
          }
          return;
        }

        case 'pixelate-mosaic': {
          const cs = Math.max(2, Math.round(p.cellSize || 12));
          for (let by = 0; by < h; by += cs) {
            for (let bx = 0; bx < w; bx += cs) {
              const ew = Math.min(cs, w - bx);
              const eh = Math.min(cs, h - by);
              let rr = 0, gg = 0, bb = 0, aa = 0, cnt = ew * eh;
              for (let y = by; y < by + eh; y++) {
                for (let x = bx; x < bx + ew; x++) {
                  const idx = (y * w + x) * 4;
                  rr += s[idx]; gg += s[idx + 1]; bb += s[idx + 2]; aa += s[idx + 3];
                }
              }
              const ar = rr / cnt, ag = gg / cnt, ab = bb / cnt, aaVal = aa / cnt;
              for (let y = by; y < by + eh; y++) {
                for (let x = bx; x < bx + ew; x++) {
                  const idx = (y * w + x) * 4;
                  d[idx] = ar; d[idx + 1] = ag; d[idx + 2] = ab; d[idx + 3] = aaVal;
                }
              }
            }
          }
          return;
        }

        case 'pixelate-pointillize': {
          const cs = Math.max(3, Math.round(p.cellSize || 10));
          const ctx = dstCanvas.getContext('2d');
          ctx.fillStyle = PE.State.bgColor || '#ffffff';
          ctx.fillRect(0, 0, w, h);
          for (let y = cs / 2; y < h; y += cs) {
            for (let x = cs / 2; x < w; x += cs) {
              const sx = Utils.clamp(Math.round(x), 0, w - 1);
              const sy = Utils.clamp(Math.round(y), 0, h - 1);
              const idx = (sy * w + sx) * 4;
              if (s[idx + 3] < 10) continue;
              ctx.fillStyle = `rgba(${s[idx]},${s[idx + 1]},${s[idx + 2]},${s[idx + 3] / 255})`;
              const jx = x + (Math.random() - 0.5) * cs * 0.45;
              const jy = y + (Math.random() - 0.5) * cs * 0.45;
              ctx.beginPath();
              ctx.arc(jx, jy, cs * 0.48, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          return;
        }

        case 'pixelate-crystallize': {
          const cs = Math.max(4, Math.round(p.cellSize || 16));
          const cols = Math.ceil(w / cs);
          const rows = Math.ceil(h / cs);
          const seeds = [];
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const sx = Utils.clamp(Math.round((c + Math.random()) * cs), 0, w - 1);
              const sy = Utils.clamp(Math.round((r + Math.random()) * cs), 0, h - 1);
              const idx = (sy * w + sx) * 4;
              seeds.push({ x: sx, y: sy, r: s[idx], g: s[idx + 1], b: s[idx + 2], a: s[idx + 3] });
            }
          }
          for (let y = 0; y < h; y++) {
            const gy = Math.floor(y / cs);
            for (let x = 0; x < w; x++) {
              const gx = Math.floor(x / cs);
              let best = seeds[0];
              let minD = Infinity;
              for (let ny = Math.max(0, gy - 1); ny <= Math.min(rows - 1, gy + 1); ny++) {
                for (let nx = Math.max(0, gx - 1); nx <= Math.min(cols - 1, gx + 1); nx++) {
                  const sd = seeds[ny * cols + nx];
                  const dist = (x - sd.x) * (x - sd.x) + (y - sd.y) * (y - sd.y);
                  if (dist < minD) {
                    minD = dist;
                    best = sd;
                  }
                }
              }
              const oi = (y * w + x) * 4;
              d[oi] = best.r; d[oi + 1] = best.g; d[oi + 2] = best.b; d[oi + 3] = best.a;
            }
          }
          return;
        }

        case 'pixelate-halftone': {
          const rad = Math.max(4, Math.round(p.radius || 8));
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const cx = Math.floor(x / rad) * rad + rad / 2;
              const cy = Math.floor(y / rad) * rad + rad / 2;
              const sx = Utils.clamp(Math.round(cx), 0, w - 1);
              const sy = Utils.clamp(Math.round(cy), 0, h - 1);
              const sIdx = (sy * w + sx) * 4;
              const lum = (0.299 * s[sIdx] + 0.587 * s[sIdx + 1] + 0.114 * s[sIdx + 2]) / 255;
              const dotR = (1 - lum) * (rad * 0.65);
              const dist = Math.hypot(x - cx, y - cy);
              const oi = (y * w + x) * 4;
              if (dist <= dotR) {
                d[oi] = 20; d[oi + 1] = 20; d[oi + 2] = 20;
              } else {
                d[oi] = 255; d[oi + 1] = 255; d[oi + 2] = 255;
              }
              d[oi + 3] = s[oi + 3];
            }
          }
          return;
        }

        case 'sharpen-basic':
          this._convolve3x3(s, d, w, h, [0, -1, 0, -1, 5, -1, 0, -1, 0]);
          return;

        case 'sharpen-more':
          this._convolve3x3(s, d, w, h, [-1, -1, -1, -1, 9, -1, -1, -1, -1]);
          return;

        case 'sharpen-edges':
          this._convolve3x3(s, d, w, h, [0, -0.5, 0, -0.5, 3, -0.5, 0, -0.5, 0]);
          return;

        case 'sharpen-usm': {
          const blurBuf = new Uint8ClampedArray(s.length);
          this._boxBlur(s, blurBuf, w, h, Math.max(1, Math.round(p.radius || 1.5)));
          const amt = (p.amount || 80) / 100;
          const th = p.threshold || 0;
          for (let i = 0; i < s.length; i += 4) {
            for (let c = 0; c < 3; c++) {
              const diff = s[i + c] - blurBuf[i + c];
              d[i + c] = Math.abs(diff) >= th ? Utils.clamp(s[i + c] + diff * amt, 0, 255) : s[i + c];
            }
            d[i + 3] = s[i + 3];
          }
          return;
        }

        case 'render-clouds':
        case 'render-diff-clouds': {
          const fg = this._hexToRgb(PE.State.fgColor || '#000000');
          const bg = this._hexToRgb(PE.State.bgColor || '#ffffff');
          const isDiff = id === 'render-diff-clouds';
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const n = this._fbm(x * 0.015, y * 0.015);
              const oi = (y * w + x) * 4;
              const cr = Math.round(bg.r + (fg.r - bg.r) * n);
              const cg = Math.round(bg.g + (fg.g - bg.g) * n);
              const cb = Math.round(bg.b + (fg.b - bg.b) * n);
              if (isDiff) {
                d[oi] = Math.abs(s[oi] - cr);
                d[oi + 1] = Math.abs(s[oi + 1] - cg);
                d[oi + 2] = Math.abs(s[oi + 2] - cb);
                d[oi + 3] = s[oi + 3];
              } else {
                d[oi] = cr; d[oi + 1] = cg; d[oi + 2] = cb; d[oi + 3] = 255;
              }
            }
          }
          return;
        }

        case 'render-fibers': {
          const fg = this._hexToRgb(PE.State.fgColor || '#000000');
          const bg = this._hexToRgb(PE.State.bgColor || '#ffffff');
          const vScale = (p.variance || 16) * 0.008;
          const str = (p.strength || 12) * 0.04;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const n = this._fbm(x * 0.12, y * vScale * str);
              const oi = (y * w + x) * 4;
              d[oi] = Math.round(bg.r + (fg.r - bg.r) * n);
              d[oi + 1] = Math.round(bg.g + (fg.g - bg.g) * n);
              d[oi + 2] = Math.round(bg.b + (fg.b - bg.b) * n);
              d[oi + 3] = 255;
            }
          }
          return;
        }

        case 'render-lensflare': {
          const ctx = dstCanvas.getContext('2d');
          ctx.drawImage(srcCanvas, 0, 0);
          const fx = ((p.posX ?? 30) / 100) * w;
          const fy = ((p.posY ?? 30) / 100) * h;
          const br = Math.min(2.5, (p.brightness || 100) / 100);
          const maxR = Math.max(w, h) * 0.45 * br;
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const grad = ctx.createRadialGradient(fx, fy, 2, fx, fy, maxR);
          grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, 0.95 * br)})`);
          grad.addColorStop(0.15, `rgba(255, 220, 170, ${Math.min(0.85, 0.6 * br)})`);
          grad.addColorStop(0.45, `rgba(120, 170, 255, ${Math.min(0.45, 0.25 * br)})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
          return;
        }

        case 'stylize-emboss': {
          const rad = Utils.degToRad(p.angle || 135);
          const dx = Math.round(Math.cos(rad) * (p.height || 3));
          const dy = Math.round(Math.sin(rad) * (p.height || 3));
          const factor = (p.amount || 100) / 100;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const x1 = Utils.clamp(x + dx, 0, w - 1);
              const y1 = Utils.clamp(y + dy, 0, h - 1);
              const i0 = (y * w + x) * 4;
              const i1 = (y1 * w + x1) * 4;
              d[i0] = Utils.clamp(128 + (s[i0] - s[i1]) * factor, 0, 255);
              d[i0 + 1] = Utils.clamp(128 + (s[i0 + 1] - s[i1 + 1]) * factor, 0, 255);
              d[i0 + 2] = Utils.clamp(128 + (s[i0 + 2] - s[i1 + 2]) * factor, 0, 255);
              d[i0 + 3] = s[i0 + 3];
            }
          }
          return;
        }

        case 'stylize-edges': {
          const sens = (p.threshold || 35) * 0.04;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const xm = Math.max(0, x - 1), xp = Math.min(w - 1, x + 1);
              const ym = Math.max(0, y - 1), yp = Math.min(h - 1, y + 1);
              const il = (y * w + xm) * 4, ir = (y * w + xp) * 4;
              const it = (ym * w + x) * 4, ib = (yp * w + x) * 4;
              const oi = (y * w + x) * 4;
              for (let c = 0; c < 3; c++) {
                const gx = Math.abs(s[ir + c] - s[il + c]);
                const gy = Math.abs(s[ib + c] - s[it + c]);
                const mag = Math.min(255, Math.hypot(gx, gy) * sens);
                d[oi + c] = 255 - mag;
              }
              d[oi + 3] = s[oi + 3];
            }
          }
          return;
        }

        case 'stylize-solarize': {
          for (let i = 0; i < s.length; i += 4) {
            d[i] = s[i] > 127 ? 255 - s[i] : s[i];
            d[i + 1] = s[i + 1] > 127 ? 255 - s[i + 1] : s[i + 1];
            d[i + 2] = s[i + 2] > 127 ? 255 - s[i + 2] : s[i + 2];
            d[i + 3] = s[i + 3];
          }
          return;
        }

        case 'other-highpass': {
          const blurBuf = new Uint8ClampedArray(s.length);
          this._boxBlur(s, blurBuf, w, h, Math.max(1, Math.round(p.radius || 8)));
          for (let i = 0; i < s.length; i += 4) {
            d[i] = Utils.clamp(128 + s[i] - blurBuf[i], 0, 255);
            d[i + 1] = Utils.clamp(128 + s[i + 1] - blurBuf[i + 1], 0, 255);
            d[i + 2] = Utils.clamp(128 + s[i + 2] - blurBuf[i + 2], 0, 255);
            d[i + 3] = s[i + 3];
          }
          return;
        }

        case 'other-maximum':
        case 'other-minimum': {
          const isMax = id === 'other-maximum';
          const r = Math.min(10, Math.max(1, Math.round(p.radius || 2)));
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              let rVal = isMax ? 0 : 255, gVal = isMax ? 0 : 255, bVal = isMax ? 0 : 255;
              for (let ky = -r; ky <= r; ky++) {
                const sy = Utils.clamp(y + ky, 0, h - 1);
                for (let kx = -r; kx <= r; kx++) {
                  const sx = Utils.clamp(x + kx, 0, w - 1);
                  const idx = (sy * w + sx) * 4;
                  if (isMax) {
                    if (s[idx] > rVal) rVal = s[idx];
                    if (s[idx + 1] > gVal) gVal = s[idx + 1];
                    if (s[idx + 2] > bVal) bVal = s[idx + 2];
                  } else {
                    if (s[idx] < rVal) rVal = s[idx];
                    if (s[idx + 1] < gVal) gVal = s[idx + 1];
                    if (s[idx + 2] < bVal) bVal = s[idx + 2];
                  }
                }
              }
              const oi = (y * w + x) * 4;
              d[oi] = rVal; d[oi + 1] = gVal; d[oi + 2] = bVal; d[oi + 3] = s[oi + 3];
            }
          }
          return;
        }

        case 'other-offset': {
          const ox = Math.round(p.offsetX || 0);
          const oy = Math.round(p.offsetY || 0);
          const mode = p.edgeMode || 'wrap';
          const bg = this._hexToRgb(PE.State.bgColor || '#ffffff');
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              let sx = x - ox;
              let sy = y - oy;
              const oi = (y * w + x) * 4;
              if (mode === 'wrap') {
                sx = ((sx % w) + w) % w;
                sy = ((sy % h) + h) % h;
              } else if (mode === 'repeat') {
                sx = Utils.clamp(sx, 0, w - 1);
                sy = Utils.clamp(sy, 0, h - 1);
              } else if (sx < 0 || sx >= w || sy < 0 || sy >= h) {
                d[oi] = bg.r; d[oi + 1] = bg.g; d[oi + 2] = bg.b; d[oi + 3] = 255;
                continue;
              }
              const si = (sy * w + sx) * 4;
              d[oi] = s[si]; d[oi + 1] = s[si + 1]; d[oi + 2] = s[si + 2]; d[oi + 3] = s[si + 3];
            }
          }
          return;
        }

        default:
          d.set(s);
      }
    }

    _processDistort(id, p, s, d, w, h) {
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.min(cx, cy) || 1;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let sx = x;
          let sy = y;

          if (id === 'distort-pinch' || id === 'distort-spherize') {
            const amt = (p.amount || 50) / 100;
            const dx = x - cx;
            const dy = y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < maxR && dist > 0) {
              const norm = dist / maxR;
              const factor =
                id === 'distort-pinch'
                  ? Math.pow(norm, amt >= 0 ? -amt * 0.8 : -amt * 0.8)
                  : amt >= 0
                  ? Math.pow(norm, 1 - amt * 0.65)
                  : Math.pow(norm, 1 / (1 + amt * 0.5));
              const scale = (id === 'distort-pinch' && amt < 0)
                ? 1 / Math.max(0.1, Math.pow(norm, amt * 0.6))
                : factor;
              if (id === 'distort-spherize' && p.mode === 'horizontal') {
                sx = cx + dx * scale;
              } else if (id === 'distort-spherize' && p.mode === 'vertical') {
                sy = cy + dy * scale;
              } else {
                sx = cx + (dx / norm) * scale * norm;
                sy = cy + (dy / norm) * scale * norm;
              }
            }
          } else if (id === 'distort-twirl') {
            const maxAng = Utils.degToRad(p.angle || 90);
            const dx = x - cx;
            const dy = y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < maxR) {
              const ang = (1 - dist / maxR) * maxAng;
              const cos = Math.cos(ang);
              const sin = Math.sin(ang);
              sx = cx + dx * cos - dy * sin;
              sy = cy + dx * sin + dy * cos;
            }
          } else if (id === 'distort-ripple') {
            const freq = p.size === 'small' ? 0.18 : p.size === 'large' ? 0.04 : 0.09;
            const amp = (p.amount || 60) * 0.12;
            sx = x + Math.sin(y * freq) * amp;
            sy = y + Math.cos(x * freq) * amp;
          } else if (id === 'distort-zigzag') {
            const dx = x - cx;
            const dy = y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < maxR) {
              const norm = dist / maxR;
              const wave = Math.sin(norm * Math.PI * (p.ridges || 6)) * (1 - norm) * (p.amount || 30) * 0.015;
              const cos = Math.cos(wave);
              const sin = Math.sin(wave);
              sx = cx + dx * cos - dy * sin;
              sy = cy + dx * sin + dy * cos;
            }
          } else if (id === 'distort-polar') {
            if (p.mode === 'rectToPolar') {
              const dx = x - cx;
              const dy = y - cy;
              const r = Math.hypot(dx, dy) / maxR;
              const theta = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
              sx = theta * (w - 1);
              sy = Utils.clamp(r * (h - 1), 0, h - 1);
            } else {
              const ang = (x / w) * Math.PI * 2 - Math.PI;
              const rad = (y / h) * maxR;
              sx = cx + Math.cos(ang) * rad;
              sy = cy + Math.sin(ang) * rad;
            }
          }

          const ix = Utils.clamp(Math.round(sx), 0, w - 1);
          const iy = Utils.clamp(Math.round(sy), 0, h - 1);
          const si = (iy * w + ix) * 4;
          const oi = (y * w + x) * 4;
          d[oi] = s[si];
          d[oi + 1] = s[si + 1];
          d[oi + 2] = s[si + 2];
          d[oi + 3] = s[si + 3];
        }
      }
    }

    _boxBlur(s, d, w, h, radius) {
      const tmp = new Uint8ClampedArray(s.length);
      const size = radius * 2 + 1;
      // 水平パス
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let rr = 0, gg = 0, bb = 0, aa = 0;
          for (let kx = -radius; kx <= radius; kx++) {
            const sx = Utils.clamp(x + kx, 0, w - 1);
            const idx = (y * w + sx) * 4;
            rr += s[idx]; gg += s[idx + 1]; bb += s[idx + 2]; aa += s[idx + 3];
          }
          const oi = (y * w + x) * 4;
          tmp[oi] = rr / size; tmp[oi + 1] = gg / size; tmp[oi + 2] = bb / size; tmp[oi + 3] = aa / size;
        }
      }
      // 垂直パス
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let rr = 0, gg = 0, bb = 0, aa = 0;
          for (let ky = -radius; ky <= radius; ky++) {
            const sy = Utils.clamp(y + ky, 0, h - 1);
            const idx = (sy * w + x) * 4;
            rr += tmp[idx]; gg += tmp[idx + 1]; bb += tmp[idx + 2]; aa += tmp[idx + 3];
          }
          const oi = (y * w + x) * 4;
          d[oi] = rr / size; d[oi + 1] = gg / size; d[oi + 2] = bb / size; d[oi + 3] = aa / size;
        }
      }
    }

    _convolve3x3(s, d, w, h, kernel) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let rr = 0, gg = 0, bb = 0;
          let ki = 0;
          for (let ky = -1; ky <= 1; ky++) {
            const sy = Utils.clamp(y + ky, 0, h - 1);
            for (let kx = -1; kx <= 1; kx++) {
              const sx = Utils.clamp(x + kx, 0, w - 1);
              const idx = (sy * w + sx) * 4;
              const weight = kernel[ki++];
              rr += s[idx] * weight;
              gg += s[idx + 1] * weight;
              bb += s[idx + 2] * weight;
            }
          }
          const oi = (y * w + x) * 4;
          d[oi] = Utils.clamp(rr, 0, 255);
          d[oi + 1] = Utils.clamp(gg, 0, 255);
          d[oi + 2] = Utils.clamp(bb, 0, 255);
          d[oi + 3] = s[oi + 3];
        }
      }
    }

    _hash2d(x, y) {
      const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
      return h - Math.floor(h);
    }

    _valueNoise(x, y) {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const fx = x - ix;
      const fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx);
      const uy = fy * fy * (3 - 2 * fy);
      const a = this._hash2d(ix, iy);
      const b = this._hash2d(ix + 1, iy);
      const c = this._hash2d(ix, iy + 1);
      const d = this._hash2d(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    }

    _fbm(x, y) {
      let v = 0;
      let amp = 0.5;
      for (let i = 0; i < 4; i++) {
        v += amp * this._valueNoise(x, y);
        x *= 2.02;
        y *= 2.02;
        amp *= 0.5;
      }
      return Utils.clamp(v, 0, 1);
    }

    _hexToRgb(hex) {
      const clean = String(hex).replace('#', '');
      const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16) || 0;
      return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }
  }

  PE.Filters = new FilterRegistry();
})(window);
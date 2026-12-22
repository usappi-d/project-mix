// js/adjustments/registry.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  const ADJUSTMENT_DEFS = [
    {
      id: 'brightness-contrast',
      label: '明るさ・コントラスト...',
      params: [
        { key: 'brightness', label: '明るさ', type: 'range', min: -150, max: 150, step: 1, default: 0, unit: '' },
        { key: 'contrast', label: 'コントラスト', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '' },
        { key: 'legacy', label: '従来方式を使用', type: 'checkbox', default: false }
      ]
    },
    {
      id: 'levels',
      label: 'レベル補正...',
      params: [
        { key: 'channel', label: 'チャンネル', type: 'select', default: 'rgb', options: [{ value: 'rgb', label: 'RGB' }, { value: 'r', label: 'レッド' }, { value: 'g', label: 'グリーン' }, { value: 'b', label: 'ブルー' }] },
        { key: 'inBlack', label: '入力 黒点', type: 'range', min: 0, max: 253, step: 1, default: 0, unit: '' },
        { key: 'inGamma', label: '入力 ガンマ', type: 'range', min: 0.1, max: 4.0, step: 0.05, default: 1.0, unit: '' },
        { key: 'inWhite', label: '入力 白点', type: 'range', min: 2, max: 255, step: 1, default: 255, unit: '' },
        { key: 'outBlack', label: '出力 黒レベル', type: 'range', min: 0, max: 255, step: 1, default: 0, unit: '' },
        { key: 'outWhite', label: '出力 白レベル', type: 'range', min: 0, max: 255, step: 1, default: 255, unit: '' }
      ]
    },
    {
      id: 'curves',
      label: 'トーンカーブ (グラフ)...',
      params: [
        { key: 'channel', label: 'チャンネル', type: 'select', default: 'rgb', options: [{ value: 'rgb', label: 'RGB' }, { value: 'r', label: 'レッド' }, { value: 'g', label: 'グリーン' }, { value: 'b', label: 'ブルー' }] },
        { key: 'pointsRGB', label: 'RGBポイント', type: 'curve', default: [[0, 0], [255, 255]] },
        { key: 'pointsR', label: 'Rポイント', type: 'curve', default: [[0, 0], [255, 255]] },
        { key: 'pointsG', label: 'Gポイント', type: 'curve', default: [[0, 0], [255, 255]] },
        { key: 'pointsB', label: 'Bポイント', type: 'curve', default: [[0, 0], [255, 255]] }
      ]
    },
    {
      id: 'color-grading',
      label: 'カラーグレーディング (3ホイール)...',
      params: [
        { key: 'shadowHue', label: 'シャドウ色相', type: 'range', min: 0, max: 360, step: 1, default: 0 },
        { key: 'shadowSat', label: 'シャドウ強さ', type: 'range', min: 0, max: 100, step: 1, default: 0 },
        { key: 'shadowLift', label: 'シャドウ輝度 (Lift)', type: 'range', min: -50, max: 50, step: 1, default: 0 },
        { key: 'midHue', label: '中間調色相', type: 'range', min: 0, max: 360, step: 1, default: 0 },
        { key: 'midSat', label: '中間調強さ', type: 'range', min: 0, max: 100, step: 1, default: 0 },
        { key: 'midGamma', label: '中間調輝度 (Gamma)', type: 'range', min: -50, max: 50, step: 1, default: 0 },
        { key: 'highHue', label: 'ハイライト色相', type: 'range', min: 0, max: 360, step: 1, default: 0 },
        { key: 'highSat', label: 'ハイライト強さ', type: 'range', min: 0, max: 100, step: 1, default: 0 },
        { key: 'highGain', label: 'ハイライト輝度 (Gain)', type: 'range', min: -50, max: 50, step: 1, default: 0 }
      ]
    },
    {
      id: 'exposure', label: '露光量...',
      params: [
        { key: 'exposure', label: '露光量', type: 'range', min: -5.0, max: 5.0, step: 0.1, default: 0.0, unit: 'EV' },
        { key: 'offset', label: 'オフセット', type: 'range', min: -0.5, max: 0.5, step: 0.01, default: 0.0, unit: '' },
        { key: 'gamma', label: 'ガンマ補正', type: 'range', min: 0.1, max: 3.0, step: 0.05, default: 1.0, unit: '' }
      ]
    },
    {
      id: 'vibrance', label: '自然な彩度...',
      params: [
        { key: 'vibrance', label: '自然な彩度', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '' },
        { key: 'saturation', label: '彩度', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '' }
      ]
    },
    {
      id: 'hue-saturation', label: '色相・彩度...',
      params: [
        { key: 'hue', label: '色相', type: 'range', min: -180, max: 180, step: 1, default: 0, unit: '°' },
        { key: 'saturation', label: '彩度', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '' },
        { key: 'lightness', label: '明度', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '' },
        { key: 'colorize', label: '色彩の統一', type: 'checkbox', default: false }
      ]
    },
    {
      id: 'color-balance', label: 'カラーバランス...',
      params: [
        { key: 'cr', label: 'シアン - レッド', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '' },
        { key: 'mg', label: 'マゼンタ - グリーン', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '' },
        { key: 'yb', label: 'イエロー - ブルー', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '' },
        { key: 'tone', label: '階調バランス', type: 'select', default: 'midtones', options: [{ value: 'shadows', label: 'シャドウ' }, { value: 'midtones', label: '中間調' }, { value: 'highlights', label: 'ハイライト' }] },
        { key: 'preserveLuminosity', label: '輝度を保持', type: 'checkbox', default: true }
      ]
    },
    {
      id: 'black-white', label: '白黒...',
      params: [
        { key: 'reds', label: 'レッド', type: 'range', min: -100, max: 200, step: 1, default: 40, unit: '%' },
        { key: 'yellows', label: 'イエロー', type: 'range', min: -100, max: 200, step: 1, default: 60, unit: '%' },
        { key: 'greens', label: 'グリーン', type: 'range', min: -100, max: 200, step: 1, default: 40, unit: '%' },
        { key: 'cyans', label: 'シアン', type: 'range', min: -100, max: 200, step: 1, default: 60, unit: '%' },
        { key: 'blues', label: 'ブルー', type: 'range', min: -100, max: 200, step: 1, default: 20, unit: '%' },
        { key: 'magentas', label: 'マゼンタ', type: 'range', min: -100, max: 200, step: 1, default: 80, unit: '%' },
        { key: 'tint', label: '着色 (セピア調)', type: 'checkbox', default: false }
      ]
    },
    {
      id: 'photo-filter', label: 'レンズフィルター...',
      params: [
        { key: 'preset', label: 'フィルター', type: 'select', default: 'warming85', options: [{ value: 'warming85', label: '温調フィルター (85)' }, { value: 'warming81', label: '温調フィルター (81)' }, { value: 'cooling80', label: '寒色フィルター (80)' }, { value: 'cooling82', label: '寒色フィルター (82)' }, { value: 'sepia', label: 'セピア' }] },
        { key: 'density', label: '密度', type: 'range', min: 1, max: 100, step: 1, default: 25, unit: '%' },
        { key: 'preserveLuminosity', label: '輝度を保持', type: 'checkbox', default: true }
      ]
    },
    {
      id: 'channel-mixer', label: 'チャンネルミキサー...',
      params: [
        { key: 'outChannel', label: '出力チャンネル', type: 'select', default: 'r', options: [{ value: 'r', label: 'レッド' }, { value: 'g', label: 'グリーン' }, { value: 'b', label: 'ブルー' }] },
        { key: 'red', label: 'レッド', type: 'range', min: -200, max: 200, step: 1, default: 100, unit: '%' },
        { key: 'green', label: 'グリーン', type: 'range', min: -200, max: 200, step: 1, default: 0, unit: '%' },
        { key: 'blue', label: 'ブルー', type: 'range', min: -200, max: 200, step: 1, default: 0, unit: '%' },
        { key: 'constant', label: '定数', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '%' },
        { key: 'monochrome', label: 'モノクローム', type: 'checkbox', default: false }
      ]
    },
    {
      id: 'color-lookup', label: 'カラールックアップ (LUT)...',
      params: [{ key: 'lutPreset', label: '3DLUTファイル', type: 'select', default: 'cinematic', options: [{ value: 'cinematic', label: 'Teal & Orange' }, { value: 'film-warm', label: 'Film Warm' }, { value: 'bleach-bypass', label: 'Bleach Bypass' }, { value: 'night-blue', label: 'Moonlight Blue' }] }]
    },
    { id: 'invert', label: '階調の反転', params: [] },
    { id: 'posterize', label: 'ポスタリゼーション...', params: [{ key: 'levels', label: '階調数', type: 'range', min: 2, max: 64, step: 1, default: 6, unit: '' }] },
    { id: 'threshold', label: 'しきい値...', params: [{ key: 'level', label: 'しきい値レベル', type: 'range', min: 1, max: 255, step: 1, default: 128, unit: '' }] },
    { id: 'gradient-map', label: 'グラデーションマップ...', params: [{ key: 'startColor', label: 'シャドウ色', type: 'color', default: '#101830' }, { key: 'endColor', label: 'ハイライト色', type: 'color', default: '#f5d796' }, { key: 'reverse', label: '逆方向', type: 'checkbox', default: false }] },
    {
      id: 'selective-color', label: '特定色域の選択...',
      params: [
        { key: 'target', label: 'カラー', type: 'select', default: 'reds', options: [{ value: 'reds', label: 'レッド系' }, { value: 'yellows', label: 'イエロー系' }, { value: 'greens', label: 'グリーン系' }, { value: 'cyans', label: 'シアン系' }, { value: 'blues', label: 'ブルー系' }, { value: 'magentas', label: 'マゼンタ系' }, { value: 'whites', label: '白色系' }, { value: 'neutrals', label: '中間色系' }, { value: 'blacks', label: 'ブラック系' }] },
        { key: 'cyan', label: 'シアン', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '%' },
        { key: 'magenta', label: 'マゼンタ', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '%' },
        { key: 'yellow', label: 'イエロー', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '%' },
        { key: 'black', label: 'ブラック', type: 'range', min: -100, max: 100, step: 1, default: 0, unit: '%' }
      ]
    },
    {
      id: 'shadows-highlights', label: 'シャドウ・ハイライト...',
      params: [
        { key: 'shadowAmount', label: 'シャドウ量', type: 'range', min: 0, max: 100, step: 1, default: 35, unit: '%' },
        { key: 'highlightAmount', label: 'ハイライト量', type: 'range', min: 0, max: 100, step: 1, default: 25, unit: '%' },
        { key: 'midContrast', label: '中間調コントラスト', type: 'range', min: -50, max: 50, step: 1, default: 0, unit: '' }
      ]
    },
    { id: 'desaturate', label: '彩度を下げる', params: [] },
    { id: 'auto-tone', label: '自動トーン補正', params: [] },
    { id: 'auto-contrast', label: '自動コントラスト', params: [] },
    { id: 'auto-color', label: '自動カラー補正', params: [] }
  ];

  class AdjustmentRegistry {
    list() { return [...ADJUSTMENT_DEFS]; }
    get(adjId) { return ADJUSTMENT_DEFS.find((a) => a.id === adjId) || null; }

    getDefaultParams(adjId) {
      const def = this.get(adjId), out = {};
      if (!def) return out;
      for (const p of def.params) {
        out[p.key] = Array.isArray(p.default) ? p.default.map((pt) => [...pt]) : p.default;
      }
      return out;
    }

    /** スプライン補間による256段階トーンカーブLUT生成 */
    buildCurveLUT(points) {
      const lut = new Uint8Array(256);
      if (!points || points.length < 2) {
        for (let i = 0; i < 256; i++) lut[i] = i;
        return lut;
      }
      const pts = [...points].sort((a, b) => a[0] - b[0]);
      const n = pts.length;
      const tangents = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        if (i === 0) tangents[i] = (pts[1][1] - pts[0][1]) / Math.max(1, pts[1][0] - pts[0][0]);
        else if (i === n - 1) tangents[i] = (pts[n - 1][1] - pts[n - 2][1]) / Math.max(1, pts[n - 1][0] - pts[n - 2][0]);
        else tangents[i] = (pts[i + 1][1] - pts[i - 1][1]) / Math.max(1, pts[i + 1][0] - pts[i - 1][0]);
      }

      let seg = 0;
      for (let x = 0; x < 256; x++) {
        if (x <= pts[0][0]) { lut[x] = Utils.clamp(Math.round(pts[0][1]), 0, 255); continue; }
        if (x >= pts[n - 1][0]) { lut[x] = Utils.clamp(Math.round(pts[n - 1][1]), 0, 255); continue; }
        while (seg < n - 2 && x > pts[seg + 1][0]) seg++;
        const x0 = pts[seg][0], y0 = pts[seg][1], x1 = pts[seg + 1][0], y1 = pts[seg + 1][1];
        const dx = Math.max(1, x1 - x0), t = (x - x0) / dx;
        const t2 = t * t, t3 = t2 * t;
        const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
        const y = h00 * y0 + h10 * dx * tangents[seg] + h01 * y1 + h11 * dx * tangents[seg + 1];
        lut[x] = Utils.clamp(Math.round(y), 0, 255);
      }
      return lut;
    }

    applyToActiveLayer(adjId, params = {}, options = {}) {
      const def = this.get(adjId);
      if (!def) return false;
      const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group') return false;
      if (layer.locked?.all || layer.locked?.pixels) {
        Events.emit('status:notice', { message: 'レイヤーがロックされているため色調補正を実行できません。' });
        return false;
      }

      const merged = { ...this.getDefaultParams(adjId), ...params };
      const w = layer.canvas.width, h = layer.canvas.height, ctx = layer.canvas.getContext('2d');
      const imgData = ctx.getImageData(0, 0, w, h);
      this.applyToImageData(adjId, merged, imgData);

      const sel = doc.selection;
      if (sel && sel.active && sel.maskCanvas) {
        const adjCanvas = document.createElement('canvas'); adjCanvas.width = w; adjCanvas.height = h;
        adjCanvas.getContext('2d').putImageData(imgData, 0, 0);
        const masked = document.createElement('canvas'); masked.width = w; masked.height = h;
        const mCtx = masked.getContext('2d'); mCtx.drawImage(adjCanvas, 0, 0);
        mCtx.globalCompositeOperation = 'destination-in'; mCtx.drawImage(sel.maskCanvas, -layer.x, -layer.y);
        const outCanvas = document.createElement('canvas'); outCanvas.width = w; outCanvas.height = h;
        const oCtx = outCanvas.getContext('2d'); oCtx.drawImage(layer.canvas, 0, 0);
        oCtx.globalCompositeOperation = 'destination-out'; oCtx.drawImage(sel.maskCanvas, -layer.x, -layer.y);
        oCtx.globalCompositeOperation = 'source-over'; oCtx.drawImage(masked, 0, 0);
        ctx.clearRect(0, 0, w, h); ctx.drawImage(outCanvas, 0, 0);
      } else {
        ctx.putImageData(imgData, 0, 0);
      }

      doc.dirty = true;
      if (!options.skipHistory && PE.History) PE.History.push(doc, `色調補正: ${def.label.replace('...', '')}`);
      Events.emit('layers:changed', { doc }); Events.emit('viewport:render-request', { doc });
      return true;
    }

    renderPreview(adjId, params, srcCanvas, dstCanvas) {
      const w = srcCanvas.width, h = srcCanvas.height;
      if (dstCanvas.width !== w || dstCanvas.height !== h) { dstCanvas.width = w; dstCanvas.height = h; }
      const imgData = srcCanvas.getContext('2d').getImageData(0, 0, w, h);
      this.applyToImageData(adjId, params, imgData);
      dstCanvas.getContext('2d').putImageData(imgData, 0, 0);
    }

    applyToImageData(id, p, imageData) {
      const d = imageData.data;

      switch (id) {
        case 'invert':
          for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }
          return;

        case 'desaturate':
          for (let i = 0; i < d.length; i += 4) { const l = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]); d[i] = l; d[i + 1] = l; d[i + 2] = l; }
          return;

        case 'posterize': {
          const lv = Math.max(2, Math.round(p.levels || 6)), step = 255 / (lv - 1);
          for (let i = 0; i < d.length; i += 4) { d[i] = Math.round(Math.round(d[i] / step) * step); d[i + 1] = Math.round(Math.round(d[i + 1] / step) * step); d[i + 2] = Math.round(Math.round(d[i + 2] / step) * step); }
          return;
        }

        case 'threshold': {
          const th = p.level ?? 128;
          for (let i = 0; i < d.length; i += 4) { const v = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) >= th ? 255 : 0; d[i] = v; d[i + 1] = v; d[i + 2] = v; }
          return;
        }

        case 'brightness-contrast': {
          const br = p.brightness || 0, ct = p.contrast || 0, factor = (259 * (ct + 255)) / (255 * (259 - ct));
          for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Utils.clamp(factor * (d[i + c] + br - 128) + 128, 0, 255);
          return;
        }

        case 'levels': {
          const inB = p.inBlack ?? 0, inW = Math.max(inB + 1, p.inWhite ?? 255), gamma = Math.max(0.05, p.inGamma ?? 1.0), outB = p.outBlack ?? 0, outW = p.outWhite ?? 255, ch = p.channel || 'rgb';
          const lut = new Uint8Array(256);
          for (let v = 0; v < 256; v++) lut[v] = Utils.clamp(Math.round(outB + Math.pow(Utils.clamp((v - inB) / (inW - inB), 0, 1), 1 / gamma) * (outW - outB)), 0, 255);
          for (let i = 0; i < d.length; i += 4) {
            if (ch === 'rgb' || ch === 'r') d[i] = lut[d[i]];
            if (ch === 'rgb' || ch === 'g') d[i + 1] = lut[d[i + 1]];
            if (ch === 'rgb' || ch === 'b') d[i + 2] = lut[d[i + 2]];
          }
          return;
        }

        case 'curves': {
          const lutRGB = this.buildCurveLUT(p.pointsRGB);
          const lutR = this.buildCurveLUT(p.pointsR);
          const lutG = this.buildCurveLUT(p.pointsG);
          const lutB = this.buildCurveLUT(p.pointsB);
          for (let i = 0; i < d.length; i += 4) {
            d[i] = lutRGB[lutR[d[i]]];
            d[i + 1] = lutRGB[lutG[d[i + 1]]];
            d[i + 2] = lutRGB[lutB[d[i + 2]]];
          }
          return;
        }

        case 'color-grading': {
          // DaVinci Resolve風 3ウェイ（Lift / Gamma / Gain）カラーグレーディング
          const sRgb = this._hslToRgb((p.shadowHue || 0) / 360, (p.shadowSat || 0) / 100, 0.5);
          const mRgb = this._hslToRgb((p.midHue || 0) / 360, (p.midSat || 0) / 100, 0.5);
          const hRgb = this._hslToRgb((p.highHue || 0) / 360, (p.highSat || 0) / 100, 0.5);

          const sStr = (p.shadowSat || 0) * 0.009, mStr = (p.midSat || 0) * 0.009, hStr = (p.highSat || 0) * 0.009;
          const sr = (sRgb.r - 128) * sStr, sg = (sRgb.g - 128) * sStr, sb = (sRgb.b - 128) * sStr;
          const mr = (mRgb.r - 128) * mStr, mg = (mRgb.g - 128) * mStr, mb = (mRgb.b - 128) * mStr;
          const hr = (hRgb.r - 128) * hStr, hg = (hRgb.g - 128) * hStr, hb = (hRgb.b - 128) * hStr;

          const lift = (p.shadowLift || 0) * 1.4;
          const gamma = Math.pow(2, -(p.midGamma || 0) / 60);
          const gain = 1 + (p.highGain || 0) / 80;

          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2];
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const wS = Math.pow(Math.max(0, 1 - lum * 1.45), 1.4);
            const wH = Math.pow(Math.max(0, (lum - 0.3) * 1.45), 1.4);
            const wM = Math.max(0, 1 - Math.abs(lum - 0.5) * 1.8);

            let nr = (Math.pow(Utils.clamp(r / 255, 0, 1), gamma) * 255) * gain + lift * (1 - lum);
            let ng = (Math.pow(Utils.clamp(g / 255, 0, 1), gamma) * 255) * gain + lift * (1 - lum);
            let nb = (Math.pow(Utils.clamp(b / 255, 0, 1), gamma) * 255) * gain + lift * (1 - lum);

            d[i] = Utils.clamp(nr + sr * wS + mr * wM + hr * wH, 0, 255);
            d[i + 1] = Utils.clamp(ng + sg * wS + mg * wM + hg * wH, 0, 255);
            d[i + 2] = Utils.clamp(nb + sb * wS + mb * wM + hb * wH, 0, 255);
          }
          return;
        }

        case 'exposure': {
          const expMul = Math.pow(2, p.exposure || 0), off = (p.offset || 0) * 255, invGamma = 1 / Math.max(0.1, p.gamma || 1.0);
          for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Math.round(Math.pow(Utils.clamp((d[i + c] * expMul + off) / 255, 0, 1), invGamma) * 255);
          return;
        }

        case 'vibrance': {
          const vib = (p.vibrance || 0) / 100, sat = (p.saturation || 0) / 100;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], maxC = Math.max(r, g, b), minC = Math.min(r, g, b), avg = (r + g + b) / 3;
            const amt = sat + vib * (1 - (maxC > 0 ? (maxC - minC) / maxC : 0));
            d[i] = Utils.clamp(avg + (r - avg) * (1 + amt), 0, 255);
            d[i + 1] = Utils.clamp(avg + (g - avg) * (1 + amt), 0, 255);
            d[i + 2] = Utils.clamp(avg + (b - avg) * (1 + amt), 0, 255);
          }
          return;
        }

        case 'hue-saturation': {
          const hS = (p.hue || 0) / 360, sS = (p.saturation || 0) / 100, lS = (p.lightness || 0) / 100;
          for (let i = 0; i < d.length; i += 4) {
            const hsl = this._rgbToHsl(d[i], d[i + 1], d[i + 2]);
            if (p.colorize) { hsl.h = ((p.hue || 0) % 360 + 360) % 360 / 360; hsl.s = Utils.clamp(Math.abs(sS) || 0.45, 0, 1); }
            else { hsl.h = (hsl.h + hS + 1) % 1; hsl.s = Utils.clamp(hsl.s * (1 + sS), 0, 1); }
            hsl.l = Utils.clamp(hsl.l + lS * 0.5, 0, 1);
            const rgb = this._hslToRgb(hsl.h, hsl.s, hsl.l);
            d[i] = rgb.r; d[i + 1] = rgb.g; d[i + 2] = rgb.b;
          }
          return;
        }

        case 'color-balance': {
          const cr = (p.cr || 0) * 0.9, mg = (p.mg || 0) * 0.9, yb = (p.yb || 0) * 0.9, tone = p.tone || 'midtones';
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const w = tone === 'shadows' ? Math.max(0, 1 - lum * 1.5) : tone === 'highlights' ? Math.max(0, (lum - 0.35) * 1.5) : 1 - Math.abs(lum - 0.5) * 1.2;
            let nr = Utils.clamp(r + cr * w, 0, 255), ng = Utils.clamp(g + mg * w, 0, 255), nb = Utils.clamp(b + yb * w, 0, 255);
            if (p.preserveLuminosity) {
              const nl = 0.299 * nr + 0.587 * ng + 0.114 * nb;
              if (nl > 1) { const rt = (lum * 255) / nl; nr = Utils.clamp(nr * rt, 0, 255); ng = Utils.clamp(ng * rt, 0, 255); nb = Utils.clamp(nb * rt, 0, 255); }
            }
            d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
          }
          return;
        }

        case 'black-white': {
          const wr = (p.reds ?? 40) / 100, wy = (p.yellows ?? 60) / 100, wg = (p.greens ?? 40) / 100, wc = (p.cyans ?? 60) / 100, wb = (p.blues ?? 20) / 100, wm = (p.magentas ?? 80) / 100;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], max = Math.max(r, g, b), min = Math.min(r, g, b), diff = max - min;
            let lum = max;
            if (diff > 0) {
              const deg = this._rgbToHsl(r, g, b).h * 360;
              const weight = deg < 60 ? wr + (wy - wr) * (deg / 60) : deg < 120 ? wy + (wg - wy) * ((deg - 60) / 60) : deg < 180 ? wg + (wc - wg) * ((deg - 120) / 60) : deg < 240 ? wc + (wb - wc) * ((deg - 180) / 60) : deg < 300 ? wb + (wm - wb) * ((deg - 240) / 60) : wm + (wr - wm) * ((deg - 300) / 60);
              lum = min + diff * weight;
            }
            const v = Utils.clamp(Math.round(lum), 0, 255);
            if (p.tint) { d[i] = Utils.clamp(v + 24, 0, 255); d[i + 1] = Utils.clamp(v + 8, 0, 255); d[i + 2] = Utils.clamp(v - 18, 0, 255); }
            else { d[i] = v; d[i + 1] = v; d[i + 2] = v; }
          }
          return;
        }

        case 'photo-filter': {
          const pc = { warming85: { r: 236, g: 138, b: 0 }, warming81: { r: 235, g: 177, b: 19 }, cooling80: { r: 0, g: 109, b: 255 }, cooling82: { r: 0, g: 181, b: 255 }, sepia: { r: 172, g: 122, b: 51 } };
          const fc = pc[p.preset] || pc.warming85, den = (p.density ?? 25) / 100;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], ol = 0.299 * r + 0.587 * g + 0.114 * b;
            let nr = r * (1 - den) + (r * fc.r / 255) * den, ng = g * (1 - den) + (g * fc.g / 255) * den, nb = b * (1 - den) + (b * fc.b / 255) * den;
            if (p.preserveLuminosity) { const nl = 0.299 * nr + 0.587 * ng + 0.114 * nb; if (nl > 1) { const rt = ol / nl; nr *= rt; ng *= rt; nb *= rt; } }
            d[i] = Utils.clamp(nr, 0, 255); d[i + 1] = Utils.clamp(ng, 0, 255); d[i + 2] = Utils.clamp(nb, 0, 255);
          }
          return;
        }

        case 'channel-mixer': {
          const wr = (p.red ?? 100) / 100, wg = (p.green ?? 0) / 100, wb = (p.blue ?? 0) / 100, cnst = ((p.constant || 0) / 100) * 255, out = p.outChannel || 'r';
          for (let i = 0; i < d.length; i += 4) {
            const val = Utils.clamp(d[i] * wr + d[i + 1] * wg + d[i + 2] * wb + cnst, 0, 255);
            if (p.monochrome) { d[i] = val; d[i + 1] = val; d[i + 2] = val; }
            else if (out === 'r') d[i] = val; else if (out === 'g') d[i + 1] = val; else d[i + 2] = val;
          }
          return;
        }

        case 'color-lookup': {
          const lut = p.lutPreset || 'cinematic';
          for (let i = 0; i < d.length; i += 4) {
            let r = d[i], g = d[i + 1], b = d[i + 2], lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            if (lut === 'cinematic') { r += lum > 0.5 ? 18 : -14; g += 4; b += lum < 0.5 ? 24 : -16; }
            else if (lut === 'film-warm') { r = r * 1.08 + 8; g *= 1.02; b *= 0.9; }
            else if (lut === 'bleach-bypass') { const l2 = lum * 255; r = r * 0.45 + l2 * 0.55; g = g * 0.45 + l2 * 0.55; b = b * 0.45 + l2 * 0.55; }
            else if (lut === 'night-blue') { r *= 0.72; g *= 0.85; b = b * 1.15 + 12; }
            d[i] = Utils.clamp(r, 0, 255); d[i + 1] = Utils.clamp(g, 0, 255); d[i + 2] = Utils.clamp(b, 0, 255);
          }
          return;
        }

        case 'gradient-map': {
          let c1 = this._hexToRgb(p.startColor || '#101830'), c2 = this._hexToRgb(p.endColor || '#f5d796');
          if (p.reverse) { const t = c1; c1 = c2; c2 = t; }
          for (let i = 0; i < d.length; i += 4) {
            const t = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
            d[i] = Math.round(c1.r + (c2.r - c1.r) * t); d[i + 1] = Math.round(c1.g + (c2.g - c1.g) * t); d[i + 2] = Math.round(c1.b + (c2.b - c1.b) * t);
          }
          return;
        }

        case 'selective-color': {
          const target = p.target || 'reds', dc = -(p.cyan || 0) * 1.2, dm = -(p.magenta || 0) * 1.2, dy = -(p.yellow || 0) * 1.2, dk = -(p.black || 0) * 1.2;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], max = Math.max(r, g, b), min = Math.min(r, g, b), lum = (max + min) / 510;
            let w = 0;
            if (target === 'whites') w = Math.max(0, (lum - 0.65) * 2.8);
            else if (target === 'blacks') w = Math.max(0, (0.35 - lum) * 2.8);
            else if (target === 'neutrals') w = 1 - Math.abs(lum - 0.5) * 2;
            else if (max > min) {
              const h = this._rgbToHsl(r, g, b).h * 360, c = { reds: 0, yellows: 60, greens: 120, cyans: 180, blues: 240, magentas: 300 }[target] ?? 0;
              w = Math.max(0, 1 - Math.min(Math.abs(h - c), 360 - Math.abs(h - c)) / 60) * ((max - min) / 255);
            }
            if (w > 0) { d[i] = Utils.clamp(r + (dc + dk) * w, 0, 255); d[i + 1] = Utils.clamp(g + (dm + dk) * w, 0, 255); d[i + 2] = Utils.clamp(b + (dy + dk) * w, 0, 255); }
          }
          return;
        }

        case 'shadows-highlights': {
          const sa = (p.shadowAmount || 35) / 100, ha = (p.highlightAmount || 25) / 100, mc = (p.midContrast || 0) * 0.5;
          for (let i = 0; i < d.length; i += 4) {
            const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
            const shift = Math.pow(Math.max(0, 1 - lum * 1.4), 1.5) * sa * 110 - Math.pow(Math.max(0, (lum - 0.35) * 1.5), 1.5) * ha * 110 + (lum - 0.5) * mc;
            for (let c = 0; c < 3; c++) d[i + c] = Utils.clamp(d[i + c] + shift, 0, 255);
          }
          return;
        }

        case 'auto-tone':
        case 'auto-contrast':
        case 'auto-color':
          this._autoCorrect(d, id);
          return;
      }
    }

    _autoCorrect(d, mode) {
      let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0, minL = 255, maxL = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        if (d[i] < minR) minR = d[i]; if (d[i] > maxR) maxR = d[i];
        if (d[i + 1] < minG) minG = d[i + 1]; if (d[i + 1] > maxG) maxG = d[i + 1];
        if (d[i + 2] < minB) minB = d[i + 2]; if (d[i + 2] > maxB) maxB = d[i + 2];
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (l < minL) minL = l; if (l > maxL) maxL = l;
      }
      if (mode === 'auto-contrast') {
        const span = Math.max(1, maxL - minL);
        for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Utils.clamp(((d[i + c] - minL) / span) * 255, 0, 255);
      } else {
        const sR = Math.max(1, maxR - minR), sG = Math.max(1, maxG - minG), sB = Math.max(1, maxB - minB);
        for (let i = 0; i < d.length; i += 4) { d[i] = Utils.clamp(((d[i] - minR) / sR) * 255, 0, 255); d[i + 1] = Utils.clamp(((d[i + 1] - minG) / sG) * 255, 0, 255); d[i + 2] = Utils.clamp(((d[i + 2] - minB) / sB) * 255, 0, 255); }
      }
    }

    _rgbToHsl(r, g, b) {
      r /= 255; g /= 255; b /= 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
      let h = 0, s = 0;
      if (max !== min) {
        const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        h = (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
      }
      return { h, s, l };
    }

    _hslToRgb(h, s, l) {
      if (s === 0) { const v = Math.round(l * 255); return { r: v, g: v, b: v }; }
      const hue2rgb = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
      return { r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255), g: Math.round(hue2rgb(p, q, h) * 255), b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255) };
    }

    _hexToRgb(hex) {
      const clean = String(hex).replace('#', ''), num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16) || 0;
      return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }
  }

  PE.Adjustments = new AdjustmentRegistry();
})(window);
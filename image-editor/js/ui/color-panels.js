// js/ui/color-panels.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  const DEFAULT_SWATCHES = [
    '#000000', '#444444', '#888888', '#cccccc', '#ffffff',
    '#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#1abc9c',
    '#3498db', '#3574b8', '#9b59b6', '#e84393', '#8c5a3c',
    '#f5cba7', '#fad7a0', '#abebc6', '#aed6f1', '#d2b4de'
  ];

  /**
   * HSBカラーピッカー ＆ スウォッチパネル
   */
  class ColorPanelUI {
    constructor() {
      this.rootEl = null;
      this.svCanvas = null;
      this.hueCanvas = null;
      this.h = 210;
      this.s = 70;
      this.v = 72;
      this.targetSlot = 'fg'; // 'fg' | 'bg'
      this.swatches = [...DEFAULT_SWATCHES];
      this._draggingSV = false;
      this._draggingHue = false;
    }

    mount(el) {
      if (!el) return;
      this.rootEl = el;
      this._syncFromState();

      el.innerHTML = `
        <div style="padding:8px; display:flex; flex-direction:column; gap:8px; height:100%; overflow-y:auto;">
          <div style="display:flex; gap:8px; align-items:stretch;">
            <canvas id="cp-sv-canvas" width="168" height="106" style="border:1px solid var(--border-control); cursor:crosshair; flex:1; min-width:120px;"></canvas>
            <canvas id="cp-hue-canvas" width="18" height="106" style="border:1px solid var(--border-control); cursor:ns-resize; flex-shrink:0;"></canvas>
          </div>
          <div style="display:flex; align-items:center; gap:6px; font-size:11px;">
            <button id="cp-target-fg" class="opt-btn active" type="button" style="height:20px; padding:0 6px;">描画色</button>
            <button id="cp-target-bg" class="opt-btn" type="button" style="height:20px; padding:0 6px;">背景色</button>
            <span style="margin-left:auto;">Hex:</span>
            <input id="cp-hex-inp" type="text" value="${PE.State.fgColor}" style="width:68px; text-align:center;" />
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <span style="font-size:10px; font-weight:700; color:var(--text-muted);">スウォッチ</span>
            <button id="cp-add-swatch" class="opt-btn" type="button" style="height:18px; padding:0 6px; font-size:10px;">+ 現在の色を追加</button>
          </div>
          <div id="cp-swatches-grid" style="display:grid; grid-template-columns:repeat(10, 1fr); gap:3px;"></div>
        </div>
      `;

      this.svCanvas = el.querySelector('#cp-sv-canvas');
      this.hueCanvas = el.querySelector('#cp-hue-canvas');

      this._drawHueBar();
      this._drawSVSquare();
      this._renderSwatches();

      const btnFg = el.querySelector('#cp-target-fg');
      const btnBg = el.querySelector('#cp-target-bg');
      btnFg.addEventListener('click', () => {
        this.targetSlot = 'fg';
        btnFg.classList.add('active'); btnBg.classList.remove('active');
        this._syncFromState(); this._drawSVSquare();
      });
      btnBg.addEventListener('click', () => {
        this.targetSlot = 'bg';
        btnBg.classList.add('active'); btnFg.classList.remove('active');
        this._syncFromState(); this._drawSVSquare();
      });

      const hexInp = el.querySelector('#cp-hex-inp');
      hexInp.addEventListener('change', (e) => {
        let val = e.target.value.trim();
        if (!val.startsWith('#')) val = '#' + val;
        if (/^#[0-9a-fA-F]{6}$/.test(val)) {
          this._applyColor(val.toUpperCase());
          this._syncFromState();
          this._drawSVSquare();
        }
      });

      el.querySelector('#cp-add-swatch').addEventListener('click', () => {
        const cur = this.targetSlot === 'bg' ? PE.State.bgColor : PE.State.fgColor;
        if (!this.swatches.includes(cur)) {
          this.swatches.push(cur);
          this._renderSwatches();
        }
      });

      this.svCanvas.addEventListener('pointerdown', (e) => {
        this._draggingSV = true;
        this.svCanvas.setPointerCapture(e.pointerId);
        this._pickSV(e);
      });
      this.svCanvas.addEventListener('pointermove', (e) => { if (this._draggingSV) this._pickSV(e); });
      this.svCanvas.addEventListener('pointerup', () => { this._draggingSV = false; });

      this.hueCanvas.addEventListener('pointerdown', (e) => {
        this._draggingHue = true;
        this.hueCanvas.setPointerCapture(e.pointerId);
        this._pickHue(e);
      });
      this.hueCanvas.addEventListener('pointermove', (e) => { if (this._draggingHue) this._pickHue(e); });
      this.hueCanvas.addEventListener('pointerup', () => { this._draggingHue = false; });

      Events.on('colors:changed', () => {
        if (!this._draggingSV && !this._draggingHue) {
          this._syncFromState();
          this._drawSVSquare();
        }
      });
    }

    _pickSV(e) {
      const rect = this.svCanvas.getBoundingClientRect();
      this.s = Utils.clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100);
      this.v = Utils.clamp((1 - (e.clientY - rect.top) / rect.height) * 100, 0, 100);
      this._drawSVSquare();
      this._applyColor(this._hsvToHex(this.h, this.s, this.v));
    }

    _pickHue(e) {
      const rect = this.hueCanvas.getBoundingClientRect();
      this.h = Utils.clamp(((e.clientY - rect.top) / rect.height) * 360, 0, 359.9);
      this._drawHueBar();
      this._drawSVSquare();
      this._applyColor(this._hsvToHex(this.h, this.s, this.v));
    }

    _applyColor(hex) {
      const hexInp = this.rootEl?.querySelector('#cp-hex-inp');
      if (hexInp) hexInp.value = hex;
      if (this.targetSlot === 'bg') PE.State.setBgColor(hex);
      else PE.State.setFgColor(hex);
    }

    _syncFromState() {
      const hex = this.targetSlot === 'bg' ? PE.State.bgColor : PE.State.fgColor;
      const hexInp = this.rootEl?.querySelector('#cp-hex-inp');
      if (hexInp) hexInp.value = hex;
      const hsv = this._hexToHsv(hex);
      if (hsv.s > 1) this.h = hsv.h;
      this.s = hsv.s;
      this.v = hsv.v;
    }

    _drawHueBar() {
      if (!this.hueCanvas) return;
      const ctx = this.hueCanvas.getContext('2d');
      const w = this.hueCanvas.width, h = this.hueCanvas.height;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      for (let i = 0; i <= 6; i++) {
        grad.addColorStop(i / 6, `hsl(${i * 60}, 100%, 50%)`);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const y = (this.h / 360) * h;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0.5, y - 2, w - 1, 4);
    }

    _drawSVSquare() {
      if (!this.svCanvas) return;
      const ctx = this.svCanvas.getContext('2d');
      const w = this.svCanvas.width, h = this.svCanvas.height;

      ctx.fillStyle = `hsl(${this.h}, 100%, 50%)`;
      ctx.fillRect(0, 0, w, h);

      const whiteGrad = ctx.createLinearGradient(0, 0, w, 0);
      whiteGrad.addColorStop(0, '#ffffff');
      whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = whiteGrad;
      ctx.fillRect(0, 0, w, h);

      const blackGrad = ctx.createLinearGradient(0, 0, 0, h);
      blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
      blackGrad.addColorStop(1, '#000000');
      ctx.fillStyle = blackGrad;
      ctx.fillRect(0, 0, w, h);

      const cx = (this.s / 100) * w;
      const cy = (1 - this.v / 100) * h;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    _renderSwatches() {
      const grid = this.rootEl?.querySelector('#cp-swatches-grid');
      if (!grid) return;
      grid.innerHTML = '';
      for (const hex of this.swatches) {
        const b = document.createElement('button');
        b.type = 'button';
        b.style.width = '100%';
        b.style.height = '16px';
        b.style.padding = '0';
        b.style.backgroundColor = hex;
        b.style.border = '1px solid var(--border-control)';
        b.title = hex;
        b.addEventListener('click', () => {
          this._applyColor(hex);
          this._syncFromState();
          this._drawSVSquare();
          this._drawHueBar();
        });
        grid.appendChild(b);
      }
    }

    _hsvToHex(h, s, v) {
      s /= 100; v /= 100;
      const k = (n) => (n + h / 60) % 6;
      const f = (n) => v - v * s * Math.max(0, Math.min(k(n), 4 - k(n), 1));
      const toHex = (x) => Math.round(x * 255).toString(16).padStart(2, '0').toUpperCase();
      return `#${toHex(f(5))}${toHex(f(3))}${toHex(f(1))}`;
    }

    _hexToHsv(hex) {
      const clean = String(hex).replace('#', '');
      const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16) || 0;
      const r = ((num >> 16) & 255) / 255;
      const g = ((num >> 8) & 255) / 255;
      const b = (num & 255) / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const d = max - min;
      let h = 0;
      if (d !== 0) {
        if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        else if (max === g) h = ((b - r) / d + 2) * 60;
        else h = ((r - g) / d + 4) * 60;
      }
      const s = max === 0 ? 0 : (d / max) * 100;
      return { h, s, v: max * 100 };
    }
  }

  /**
   * ヒストグラムパネル（RGB / 輝度 リアルタイム分析）
   */
  class HistogramPanelUI {
    constructor() {
      this.rootEl = null;
      this.canvas = null;
      this.channel = 'rgb'; // 'rgb' | 'lum' | 'r' | 'g' | 'b'
      this._lastUpdate = 0;
    }

    mount(el) {
      if (!el) return;
      this.rootEl = el;
      el.innerHTML = `
        <div style="padding:8px; display:flex; flex-direction:column; gap:6px; height:100%;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
            <span style="font-size:11px; font-weight:700;">チャンネル:</span>
            <select id="hist-ch-sel" style="flex:1;">
              <option value="rgb">RGB カラー</option>
              <option value="lum">輝度 (Luminosity)</option>
              <option value="r">レッド</option>
              <option value="g">グリーン</option>
              <option value="b">ブルー</option>
            </select>
            <button id="hist-refresh-btn" class="opt-btn" type="button" style="height:22px;">更新</button>
          </div>
          <canvas id="hist-canvas" width="256" height="96" style="width:100%; height:96px; background:#191919; border:1px solid var(--border-control);"></canvas>
          <div id="hist-stats" class="tabular-nums" style="font-size:10px; color:var(--text-secondary);">平均: -- | ピクセル数: --</div>
        </div>
      `;

      this.canvas = el.querySelector('#hist-canvas');
      el.querySelector('#hist-ch-sel').addEventListener('change', (e) => {
        this.channel = e.target.value;
        this.render(true);
      });
      el.querySelector('#hist-refresh-btn').addEventListener('click', () => this.render(true));

      Events.on('document:activated', () => this.render(true));
      Events.on('layers:changed', () => this.render(false));
      this.render(true);
    }

    render(force = false) {
      if (!this.canvas || !this.rootEl) return;
      const now = Date.now();
      if (!force && now - this._lastUpdate < 300) return;
      this._lastUpdate = now;

      const doc = PE.State.getActiveDocument();
      const ctx = this.canvas.getContext('2d');
      const cw = this.canvas.width, ch = this.canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      const statsEl = this.rootEl.querySelector('#hist-stats');
      if (!doc || !PE.Renderer.compositeCanvas) {
        if (statsEl) statsEl.textContent = 'アクティブなドキュメントがありません';
        return;
      }

      const comp = PE.Renderer.compositeCanvas;
      const w = comp.width, h = comp.height;
      const data = comp.getContext('2d').getImageData(0, 0, w, h).data;

      const binsR = new Uint32Array(256);
      const binsG = new Uint32Array(256);
      const binsB = new Uint32Array(256);
      const binsL = new Uint32Array(256);

      // 高速間引きサンプリング
      const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 40000)));
      let sumLum = 0;
      let count = 0;

      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const i4 = (y * w + x) * 4;
          if (data[i4 + 3] < 10) continue;
          const r = data[i4], g = data[i4 + 1], b = data[i4 + 2];
          const l = Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b));
          binsR[r]++; binsG[g]++; binsB[b]++; binsL[l]++;
          sumLum += l;
          count++;
        }
      }

      if (count === 0) return;
      const maxVal = Math.max(1, ...binsR, ...binsG, ...binsB, ...binsL);

      const drawBins = (bins, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, ch);
        for (let i = 0; i < 256; i++) {
          const bh = Math.min(ch, (bins[i] / maxVal) * ch * 1.35);
          ctx.lineTo(i, ch - bh);
        }
        ctx.lineTo(255, ch);
        ctx.closePath();
        ctx.fill();
      };

      if (this.channel === 'rgb') {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        drawBins(binsR, 'rgba(220, 60, 60, 0.75)');
        drawBins(binsG, 'rgba(60, 210, 80, 0.75)');
        drawBins(binsB, 'rgba(70, 140, 240, 0.75)');
        ctx.restore();
      } else if (this.channel === 'r') drawBins(binsR, '#e05555');
      else if (this.channel === 'g') drawBins(binsG, '#55cc77');
      else if (this.channel === 'b') drawBins(binsB, '#5599ee');
      else drawBins(binsL, '#c8c8c8');

      if (statsEl) {
        statsEl.textContent = `平均輝度: ${(sumLum / count).toFixed(1)} | 画像: ${w} x ${h} px`;
      }
    }
  }

  PE.ColorPanel = new ColorPanelUI();
  PE.Histogram = new HistogramPanelUI();
})(window);
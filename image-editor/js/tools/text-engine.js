// image-editor/js/tools/text-engine.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  const VERTICAL_ROTATE_CHARS = new Set(['ー', '―', '…', '(', ')', '（', '）', '「', '」', '『', '』', '【', '】', '-', '~', '〜']);

  const BUILTIN_FONTS = [
    ['"Yu Gothic UI", "Meiryo", sans-serif', '游ゴシック UI / メイリオ'],
    ['"Meiryo", sans-serif', 'メイリオ (Meiryo)'],
    ['"BIZ UDPGothic", "Yu Gothic", sans-serif', 'BIZ UDPゴシック'],
    ['"MS PGothic", sans-serif', 'MS Pゴシック'],
    ['"HGP創英角ｺﾞｼｯｸUB", "HG創英角ｺﾞｼｯｸUB", Impact, sans-serif', '創英角ゴシックUB (極太POP)'],
    ['"HG丸ｺﾞｼｯｸM-PRO", "Hiragino Maru Gothic ProN", sans-serif', '丸ゴシック体'],
    ['"Yu Mincho", "MS PMincho", serif', '游明朝 / 明朝体'],
    ['"HGP明朝B", "Hiragino Mincho ProN", serif', 'HGP明朝B'],
    ['"Inter", "Segoe UI", Arial, sans-serif', 'Inter / Segoe UI (欧文)'],
    ['"Arial Black", Impact, sans-serif', 'Arial Black (太欧文)'],
    ['Impact, sans-serif', 'Impact (ポスター)'],
    ['Georgia, "Times New Roman", serif', 'Georgia / Times (セリフ)'],
    ['Verdana, sans-serif', 'Verdana'],
    ['"Comic Sans MS", cursive', 'Comic Sans MS'],
    ['Consolas, "Courier New", monospace', 'Consolas (等幅)']
  ];

  class TextEngine {
    constructor() {
      this.localFontsLoaded = [];
    }

    ensureDefaults() {
      const opts = PE.State.toolOptions;
      if (!opts.text) {
        opts.text = {
          orientation: 'horizontal',
          fontFamily: BUILTIN_FONTS[0][0],
          fontSize: 56,
          fontWeight: '700',
          italic: false,
          color: '#ffffff',
          strokeEnabled: true,
          strokeColor: '#1a1a1a',
          strokeWidth: 4,
          shadowEnabled: false,
          shadowColor: '#000000',
          shadowBlur: 6,
          align: 'left',
          lineHeight: 1.3,
          letterSpacing: 0,
          warpStyle: 'none',
          warpBend: 35,
          asMask: false
        };
      }
    }

    openCreateDialog(doc, docPt) {
      this.ensureDefaults();
      if (!doc || !PE.UI.MenuBar) return;
      const cfg = PE.State.toolOptions.text;
      const data = { ...cfg, text: 'サンプル文字' };

      this._showTextModal('新規テキスト作成', data, (confirmed) => {
        Object.assign(PE.State.toolOptions.text, confirmed);
        if (confirmed.asMask && PE.Selection) {
          const tmpLayer = { textData: confirmed, canvas: document.createElement('canvas') };
          this.renderTextLayer(tmpLayer);
          const selMask = document.createElement('canvas');
          selMask.width = doc.width; selMask.height = doc.height;
          selMask.getContext('2d').drawImage(tmpLayer.canvas, Math.round(docPt.x), Math.round(docPt.y));
          PE.Selection.commitMask(doc, selMask, 'new', 0);
          Events.emit('status:notice', { message: '文字マスク（選択範囲）を作成しました' });
          return;
        }
        const layer = PE.State.addLayer(doc, {
          name: confirmed.text.split('\n')[0].slice(0, 18) || 'テキスト',
          width: 100, height: 60,
          x: Math.round(docPt.x), y: Math.round(docPt.y),
          skipHistory: true
        });
        layer.type = 'text';
        layer.textData = confirmed;
        this.renderTextLayer(layer);
        if (PE.History) PE.History.push(doc, `文字入力 (${layer.name})`);
        Events.emit('layers:changed', { doc });
        PE.Renderer.requestRender();
      }, true);
    }

    openEditDialog(doc, layer) {
      if (!doc || !layer || !layer.textData || !PE.UI.MenuBar) return;
      const data = { strokeEnabled: false, strokeColor: '#000000', strokeWidth: 3, shadowEnabled: false, shadowColor: '#000000', shadowBlur: 6, asMask: false, ...layer.textData };
      this._showTextModal(`テキスト編集: ${layer.name}`, data, (confirmed) => {
        layer.textData = confirmed;
        layer.name = confirmed.text.split('\n')[0].slice(0, 18) || 'テキスト';
        this.renderTextLayer(layer);
        doc.dirty = true;
        if (PE.History) PE.History.push(doc, `テキスト編集 (${layer.name})`);
        Events.emit('layers:changed', { doc });
        PE.Renderer.requestRender();
      }, false);
    }

    _showTextModal(title, data, onCommit, allowMaskOption = false) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:10px;min-width:440px;';

      const previewBox = document.createElement('canvas');
      previewBox.width = 420; previewBox.height = 84;
      previewBox.style.cssText = 'width:100%;height:84px;background:#262626;border:1px solid var(--border-control);';

      const ta = document.createElement('textarea');
      ta.rows = 3; ta.value = data.text;
      ta.style.cssText = 'width:100%;background:var(--bg-input);color:var(--text-primary);border:1px solid var(--border-control);padding:6px 8px;font-family:inherit;font-size:13px;font-weight:600;';

      const grid = document.createElement('div');
      grid.className = 'form-grid';
      const allFonts = [...BUILTIN_FONTS, ...this.localFontsLoaded.map((f) => [`"${f}", sans-serif`, `[PC] ${f}`])];
      grid.innerHTML = `
        <label>フォント選択:</label>
        <div style="display:flex;gap:4px;">
          <select id="tx-font" style="flex:1;">${allFonts.map(([v, l]) => `<option value="${Utils.escapeHtml(v)}">${Utils.escapeHtml(l)}</option>`).join('')}</select>
          <button id="tx-load-pc-fonts" class="opt-btn" type="button" title="PCにインストール済みのフォントを取得">PC読込</button>
        </div>
        <label>フォント名直接入力:</label>
        <input id="tx-font-custom" type="text" placeholder="任意のフォント名 (空欄なら上の選択を使用)" />
        <label>向き / サイズ:</label>
        <div style="display:flex;gap:6px;">
          <select id="tx-orient" style="flex:1;"><option value="horizontal">横書き</option><option value="vertical">縦書き</option></select>
          <input id="tx-size" type="number" min="6" max="500" value="${data.fontSize}" style="width:74px;" />
          <span style="align-self:center;">px</span>
        </div>
        <label>太さ / 装飾:</label>
        <div style="display:flex;gap:8px;align-items:center;">
          <select id="tx-weight" style="flex:1;"><option value="400">標準 (400)</option><option value="600">中太 (600)</option><option value="700">太字 (700)</option><option value="900">極太 (900)</option></select>
          <label style="display:inline-flex;align-items:center;gap:4px;"><input id="tx-italic" type="checkbox" ${data.italic ? 'checked' : ''} /> 斜体</label>
          <input id="tx-color" type="color" value="${data.color || '#ffffff'}" title="文字色" />
        </div>
        <label>文字の枠線 (フチ):</label>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="tx-stroke-on" type="checkbox" ${data.strokeEnabled ? 'checked' : ''} />
          <input id="tx-stroke-col" type="color" value="${data.strokeColor || '#1a1a1a'}" />
          <input id="tx-stroke-w" type="number" min="1" max="40" value="${data.strokeWidth || 4}" style="width:56px;" />
          <span>px</span>
        </div>
        <label>ドロップシャドウ:</label>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="tx-shadow-on" type="checkbox" ${data.shadowEnabled ? 'checked' : ''} />
          <input id="tx-shadow-col" type="color" value="${data.shadowColor || '#000000'}" />
          <span>ぼかし:</span>
          <input id="tx-shadow-blur" type="number" min="0" max="40" value="${data.shadowBlur ?? 6}" style="width:54px;" />
        </div>
        <label>テキストワープ:</label>
        <div style="display:flex;gap:6px;">
          <select id="tx-warp" style="flex:1;"><option value="none">なし</option><option value="arc">円弧</option><option value="flag">旗</option><option value="wave">波形</option><option value="bulge">膨張</option></select>
          <input id="tx-bend" type="number" min="-100" max="100" value="${data.warpBend || 35}" style="width:58px;" />
        </div>
        ${allowMaskOption ? `<label>出力モード:</label><select id="tx-output"><option value="layer">通常テキストレイヤー</option><option value="mask" ${data.asMask ? 'selected' : ''}>文字マスク (選択範囲を作成)</option></select>` : ''}
      `;

      const fontSel = grid.querySelector('#tx-font'), customInp = grid.querySelector('#tx-font-custom');
      if ([...fontSel.options].some((o) => o.value === data.fontFamily)) fontSel.value = data.fontFamily;
      else customInp.value = data.fontFamily;
      grid.querySelector('#tx-orient').value = data.orientation || 'horizontal';
      grid.querySelector('#tx-weight').value = String(data.fontWeight || '700');
      grid.querySelector('#tx-warp').value = data.warpStyle || 'none';

      const readState = () => ({
        ...data,
        text: ta.value || 'テキスト',
        fontFamily: customInp.value.trim() ? `"${customInp.value.trim()}", sans-serif` : fontSel.value,
        orientation: grid.querySelector('#tx-orient').value,
        fontSize: Utils.clamp(parseInt(grid.querySelector('#tx-size').value, 10) || 48, 6, 500),
        fontWeight: grid.querySelector('#tx-weight').value,
        italic: grid.querySelector('#tx-italic').checked,
        color: grid.querySelector('#tx-color').value,
        strokeEnabled: grid.querySelector('#tx-stroke-on').checked,
        strokeColor: grid.querySelector('#tx-stroke-col').value,
        strokeWidth: Utils.clamp(parseInt(grid.querySelector('#tx-stroke-w').value, 10) || 4, 1, 40),
        shadowEnabled: grid.querySelector('#tx-shadow-on').checked,
        shadowColor: grid.querySelector('#tx-shadow-col').value,
        shadowBlur: Utils.clamp(parseInt(grid.querySelector('#tx-shadow-blur').value, 10) || 0, 0, 40),
        warpStyle: grid.querySelector('#tx-warp').value,
        warpBend: Utils.clamp(parseInt(grid.querySelector('#tx-bend').value, 10) || 0, -100, 100),
        asMask: allowMaskOption ? grid.querySelector('#tx-output').value === 'mask' : false
      });

      const updatePreview = () => {
        const tmpLayer = { textData: readState(), canvas: document.createElement('canvas') };
        this.renderTextLayer(tmpLayer);
        const pCtx = previewBox.getContext('2d');
        pCtx.clearRect(0, 0, previewBox.width, previewBox.height);
        const s = Math.min((previewBox.width - 12) / tmpLayer.width, (previewBox.height - 10) / tmpLayer.height);
        const dw = tmpLayer.width * s, dh = tmpLayer.height * s;
        pCtx.drawImage(tmpLayer.canvas, (previewBox.width - dw) / 2, (previewBox.height - dh) / 2, dw, dh);
      };

      grid.querySelector('#tx-load-pc-fonts').addEventListener('click', async () => {
        if (!global.queryLocalFonts) {
          Events.emit('status:notice', { message: 'このブラウザはPCフォント自動取得に非対応です（下の直接入力欄をご利用ください）' });
          return;
        }
        try {
          const fonts = await global.queryLocalFonts();
          const families = [...new Set(fonts.map((f) => f.family))].slice(0, 120);
          this.localFontsLoaded = families;
          families.forEach((f) => {
            const val = `"${f}", sans-serif`;
            if (![...fontSel.options].some((o) => o.value === val)) {
              const opt = document.createElement('option'); opt.value = val; opt.textContent = `[PC] ${f}`;
              fontSel.appendChild(opt);
            }
          });
          Events.emit('status:notice', { message: `PCフォントを ${families.length}件 読み込みました` });
        } catch (err) {
          Events.emit('status:notice', { message: 'PCフォント取得が許可されませんでした。' });
        }
      });

      wrap.append(previewBox, ta, grid);
      ta.addEventListener('input', updatePreview);
      grid.addEventListener('input', updatePreview);
      grid.addEventListener('change', updatePreview);
      updatePreview();

      PE.UI.MenuBar.openModal(title, wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => PE.UI.MenuBar.closeModal() },
        { label: 'OK', className: 'btn-primary', onClick: () => { const res = readState(); PE.UI.MenuBar.closeModal(); onCommit(res); } }
      ]);
      setTimeout(() => ta.focus(), 30);
    }

    renderTextLayer(layer) {
      if (!layer || !layer.textData) return;
      const td = layer.textData, lines = (td.text || ' ').split('\n');
      const fontSize = td.fontSize || 48, linePx = Math.round(fontSize * (td.lineHeight || 1.3)), tracking = Number(td.letterSpacing) || 0;
      const fontStr = `${td.italic ? 'italic ' : ''}${td.fontWeight || '700'} ${fontSize}px ${td.fontFamily || 'sans-serif'}`;

      const mCtx = document.createElement('canvas').getContext('2d'); mCtx.font = fontStr;
      let contentW = 20, contentH = fontSize;
      if (td.orientation === 'vertical') {
        const maxLen = Math.max(1, ...lines.map((l) => l.length));
        contentW = Math.max(linePx, lines.length * linePx); contentH = Math.max(fontSize, maxLen * (fontSize + tracking));
      } else {
        contentW = Math.max(20, Math.ceil(Math.max(...lines.map((l) => mCtx.measureText(l).width + Math.max(0, l.length - 1) * tracking))));
        contentH = Math.max(fontSize, lines.length * linePx);
      }

      const strokePad = td.strokeEnabled ? (td.strokeWidth || 4) : 0;
      const shadowPad = td.shadowEnabled ? (td.shadowBlur || 6) + 8 : 0;
      const pad = Math.max(14, strokePad + shadowPad + (td.warpStyle && td.warpStyle !== 'none' ? Math.ceil(fontSize * 1.1) : 4));
      const cw = contentW + pad * 2, ch = contentH + pad * 2;

      const flatCanvas = document.createElement('canvas'); flatCanvas.width = cw; flatCanvas.height = ch;
      const ctx = flatCanvas.getContext('2d');
      ctx.font = fontStr; ctx.textBaseline = 'top';

      const drawGlyph = (text, gx, gy, centered) => {
        if (centered) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; }
        if (td.shadowEnabled) {
          ctx.save(); ctx.shadowColor = td.shadowColor || '#000000'; ctx.shadowBlur = td.shadowBlur ?? 6;
          ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 3;
          ctx.fillStyle = td.strokeEnabled ? (td.strokeColor || '#000000') : (td.color || '#ffffff');
          if (td.strokeEnabled) { ctx.lineJoin = 'round'; ctx.lineWidth = (td.strokeWidth || 4) * 2; ctx.strokeStyle = td.strokeColor || '#000000'; ctx.strokeText(text, gx, gy); }
          else ctx.fillText(text, gx, gy);
          ctx.restore();
        } else if (td.strokeEnabled) {
          ctx.lineJoin = 'round'; ctx.lineWidth = (td.strokeWidth || 4) * 2; ctx.strokeStyle = td.strokeColor || '#000000';
          ctx.strokeText(text, gx, gy);
        }
        ctx.fillStyle = td.color || '#ffffff';
        ctx.fillText(text, gx, gy);
      };

      if (td.orientation === 'vertical') {
        for (let col = 0; col < lines.length; col++) {
          const chars = Array.from(lines[col]), cx = cw - pad - (col + 0.5) * linePx;
          for (let row = 0; row < chars.length; row++) {
            const chChar = chars[row], cy = pad + row * (fontSize + tracking) + fontSize * 0.5;
            ctx.save(); ctx.translate(cx, cy);
            if (VERTICAL_ROTATE_CHARS.has(chChar)) ctx.rotate(Math.PI / 2);
            drawGlyph(chChar, 0, 0, true);
            ctx.restore();
          }
        }
      } else {
        for (let row = 0; row < lines.length; row++) {
          const line = lines[row], py = pad + row * linePx;
          const lw = mCtx.measureText(line).width + Math.max(0, line.length - 1) * tracking;
          let px = pad;
          if (td.align === 'center') px = pad + (contentW - lw) / 2;
          else if (td.align === 'right') px = pad + (contentW - lw);
          if (tracking === 0) drawGlyph(line, px, py, false);
          else { let curX = px; for (const c of line) { drawGlyph(c, curX, py, false); curX += mCtx.measureText(c).width + tracking; } }
        }
      }

      layer.canvas = (td.warpStyle && td.warpStyle !== 'none') ? this._applyTextWarp(flatCanvas, td.warpStyle, td.warpBend || 35) : flatCanvas;
      layer.width = layer.canvas.width; layer.height = layer.canvas.height;
    }

    _applyTextWarp(srcCanvas, style, bend) {
      const w = srcCanvas.width, h = srcCanvas.height, out = document.createElement('canvas');
      out.width = w; out.height = h;
      const ctx = out.getContext('2d'), amp = (bend / 100) * (h * 0.28);
      for (let x = 0; x < w; x++) {
        const u = (x / Math.max(1, w - 1)) * 2 - 1;
        let dy = 0, scaleY = 1;
        if (style === 'arc') dy = -(1 - u * u) * amp;
        else if (style === 'flag') dy = Math.sin(u * Math.PI) * amp;
        else if (style === 'wave') dy = Math.sin(u * Math.PI * 2) * amp * 0.65;
        else if (style === 'bulge') scaleY = 1 + (1 - u * u) * (bend / 120);
        const dh = h * scaleY;
        ctx.drawImage(srcCanvas, x, 0, 1, h, x, (h - dh) / 2 + dy, 1, dh);
      }
      return out;
    }
  }

  PE.Text = new TextEngine();
})(window);
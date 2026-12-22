// js/ui/export-dialog.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  /**
   * 高度な書き出しダイアログ (Export As)
   * フォーマット・透過・スケール・実測ファイルサイズ計算・プレビュー対応
   */
  class ExportDialogUI {
    open(doc = PE.State.getActiveDocument()) {
      if (!doc || !PE.UI.MenuBar || !PE.FileIO) return;

      const state = {
        format: 'png', // 'png' | 'jpeg' | 'webp' | 'svg'
        quality: 90,
        transparent: true,
        scale: 1,
        width: doc.width,
        height: doc.height,
        syncAsset: false
      };

      const aspect = doc.width / Math.max(1, doc.height);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;gap:14px;min-width:540px;align-items:flex-start;';

      const leftCol = document.createElement('div');
      leftCol.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:8px;background:var(--bg-input);border:1px solid var(--border-panel);padding:10px;align-items:center;';
      const prevCanvas = document.createElement('canvas');
      prevCanvas.width = 280; prevCanvas.height = 200;
      prevCanvas.style.cssText = 'border:1px solid var(--border-control);background-image:linear-gradient(45deg,#333 25%,transparent 25%),linear-gradient(-45deg,#333 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#333 75%),linear-gradient(-45deg,transparent 75%,#333 75%);background-size:12px 12px;background-position:0 0,0 6px,6px -6px,-6px 0;';
      const sizeInfo = document.createElement('div');
      sizeInfo.className = 'tabular-nums';
      sizeInfo.style.cssText = 'font-size:11px;font-weight:700;color:var(--text-secondary);';
      sizeInfo.textContent = '推定ファイルサイズ: 計算中...';
      leftCol.append(prevCanvas, sizeInfo);

      const rightCol = document.createElement('div');
      rightCol.className = 'form-grid';
      rightCol.style.width = '250px';
      rightCol.innerHTML = `
        <label>形式:</label>
        <select id="ex-fmt">
          <option value="png">PNG</option>
          <option value="jpeg">JPG</option>
          <option value="webp">WebP</option>
          <option value="svg">SVG</option>
        </select>
        <label>透明:</label>
        <input id="ex-trans" type="checkbox" checked />
        <label>画質 (%):</label>
        <div style="display:flex;align-items:center;gap:6px;">
          <input id="ex-qual" type="range" min="10" max="100" value="90" style="flex:1;" disabled />
          <span id="ex-qual-val" class="tabular-nums" style="min-width:34px;text-align:right;">90%</span>
        </div>
        <label>スケール:</label>
        <select id="ex-scale">
          <option value="0.5">0.5x</option>
          <option value="1" selected>1x (等倍)</option>
          <option value="2">2x</option>
          <option value="3">3x</option>
          <option value="custom">カスタム</option>
        </select>
        <label>幅 (px):</label>
        <input id="ex-w" type="number" min="1" max="16384" value="${doc.width}" />
        <label>高さ (px):</label>
        <input id="ex-h" type="number" min="1" max="16384" value="${doc.height}" />
        <label>共通アセット:</label>
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input id="ex-sync" type="checkbox" /> 書き出し時に登録</label>
      `;

      wrap.append(leftCol, rightCol);

      const fmtSel = rightCol.querySelector('#ex-fmt');
      const transChk = rightCol.querySelector('#ex-trans');
      const qualRng = rightCol.querySelector('#ex-qual');
      const qualVal = rightCol.querySelector('#ex-qual-val');
      const scaleSel = rightCol.querySelector('#ex-scale');
      const wInp = rightCol.querySelector('#ex-w');
      const hInp = rightCol.querySelector('#ex-h');
      const syncChk = rightCol.querySelector('#ex-sync');

      let updateTimer = null;
      const mimeMap = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' };
      const extMap = { png: 'png', jpeg: 'jpg', webp: 'webp', svg: 'svg' };

      const refreshPreview = () => {
        clearTimeout(updateTimer);
        updateTimer = setTimeout(async () => {
          const mime = mimeMap[state.format];
          const blob = await PE.FileIO.renderExportBlob(doc, {
            mimeType: mime,
            quality: state.quality / 100,
            transparent: state.transparent,
            width: state.width,
            height: state.height
          });
          if (!blob) return;

          sizeInfo.textContent = `出力サイズ: ${state.width} x ${state.height} px | ${Utils.formatBytes(blob.size)}`;
          const url = URL.createObjectURL(blob);
          const img = new Image();
          img.onload = () => {
            const pCtx = prevCanvas.getContext('2d');
            pCtx.clearRect(0, 0, prevCanvas.width, prevCanvas.height);
            const s = Math.min((prevCanvas.width - 8) / img.width, (prevCanvas.height - 8) / img.height);
            const dw = img.width * s, dh = img.height * s;
            pCtx.drawImage(img, (prevCanvas.width - dw) / 2, (prevCanvas.height - dh) / 2, dw, dh);
            URL.revokeObjectURL(url);
          };
          img.src = url;
        }, 60);
      };

      fmtSel.addEventListener('change', (e) => {
        state.format = e.target.value;
        const isLossy = state.format === 'jpeg' || state.format === 'webp';
        qualRng.disabled = !isLossy;
        transChk.disabled = state.format === 'jpeg';
        if (state.format === 'jpeg') transChk.checked = false;
        state.transparent = transChk.checked;
        refreshPreview();
      });
      transChk.addEventListener('change', (e) => { state.transparent = e.target.checked; refreshPreview(); });
      qualRng.addEventListener('input', (e) => { state.quality = parseInt(e.target.value, 10); qualVal.textContent = `${state.quality}%`; refreshPreview(); });
      scaleSel.addEventListener('change', (e) => {
        if (e.target.value !== 'custom') {
          const sc = parseFloat(e.target.value);
          state.width = Math.max(1, Math.round(doc.width * sc));
          state.height = Math.max(1, Math.round(doc.height * sc));
          wInp.value = state.width; hInp.value = state.height;
          refreshPreview();
        }
      });
      wInp.addEventListener('change', (e) => {
        scaleSel.value = 'custom';
        state.width = Utils.clamp(parseInt(e.target.value, 10) || 1, 1, 16384);
        state.height = Math.max(1, Math.round(state.width / aspect));
        hInp.value = state.height;
        refreshPreview();
      });
      hInp.addEventListener('change', (e) => {
        scaleSel.value = 'custom';
        state.height = Utils.clamp(parseInt(e.target.value, 10) || 1, 1, 16384);
        state.width = Math.max(1, Math.round(state.height * aspect));
        wInp.value = state.width;
        refreshPreview();
      });
      syncChk.addEventListener('change', (e) => { state.syncAsset = e.target.checked; });

      refreshPreview();

      PE.UI.MenuBar.openModal('書き出し形式 (Export As)', wrap, [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => PE.UI.MenuBar.closeModal() },
        {
          label: '書き出し',
          className: 'btn-primary',
          onClick: async () => {
            const mime = mimeMap[state.format], ext = extMap[state.format];
            const blob = await PE.FileIO.renderExportBlob(doc, {
              mimeType: mime, quality: state.quality / 100, transparent: state.transparent,
              width: state.width, height: state.height
            });
            if (blob) {
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a'); a.href = url; a.download = `${doc.name}.${ext}`;
              document.body.appendChild(a); a.click(); a.remove();
              URL.revokeObjectURL(url);
              if (state.syncAsset && global.projectAssets) global.projectAssets.syncActiveDocument();
              Events.emit('status:notice', { message: `書き出しました: ${doc.name}.${ext}` });
            }
            PE.UI.MenuBar.closeModal();
          }
        }
      ]);
    }
  }

  PE.ExportDialog = new ExportDialogUI();
})(window);
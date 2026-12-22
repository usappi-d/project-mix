// js/ui/dialogs.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  class PreviewDialogs {
    constructor() {
      this._debounceId = null;
    }

    init() {
      Events.on('dialog:filter', ({ filterId, claim }) => {
        if (claim) claim();
        this.openParamDialog('filter', filterId);
      });
      Events.on('dialog:adjustment', ({ adjId, claim }) => {
        if (claim) claim();
        this.openParamDialog('adjustment', adjId);
      });
    }

    openParamDialog(kind, itemId) {
      const doc = PE.State.getActiveDocument();
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || !PE.UI.MenuBar) return;

      const isFilter = kind === 'filter';
      const registry = isFilter ? PE.Filters : PE.Adjustments;
      const def = registry?.get(itemId);
      if (!def) return;

      const defaults = registry.getDefaultParams(itemId);
      const params = { ...defaults };

      // リアルタイムプレビュー用の縮小ソース作成
      const maxW = 340;
      const maxH = 210;
      const scale = Math.min(1, maxW / Math.max(1, layer.width), maxH / Math.max(1, layer.height));
      const pw = Math.max(1, Math.round(layer.width * scale));
      const ph = Math.max(1, Math.round(layer.height * scale));

      const srcThumb = document.createElement('canvas');
      srcThumb.width = pw;
      srcThumb.height = ph;
      srcThumb.getContext('2d').drawImage(layer.canvas, 0, 0, pw, ph);

      const container = document.createElement('div');
      container.style.display = 'flex';
      container.style.flexDirection = 'column';
      container.style.gap = '12px';
      container.style.minWidth = '380px';

      // プレビュー表示枠
      const previewWrap = document.createElement('div');
      previewWrap.style.display = 'flex';
      previewWrap.style.flexDirection = 'column';
      previewWrap.style.alignItems = 'center';
      previewWrap.style.gap = '6px';
      previewWrap.style.padding = '8px';
      previewWrap.style.backgroundColor = 'var(--bg-input)';
      previewWrap.style.border = '1px solid var(--border-panel)';

      const previewCanvas = document.createElement('canvas');
      previewCanvas.width = pw;
      previewCanvas.height = ph;
      previewCanvas.style.maxWidth = '100%';
      previewCanvas.style.border = '1px solid var(--border-control)';

      const prevCtrlRow = document.createElement('div');
      prevCtrlRow.style.width = '100%';
      prevCtrlRow.style.display = 'flex';
      prevCtrlRow.style.justifyContent = 'space-between';
      prevCtrlRow.style.alignItems = 'center';
      prevCtrlRow.style.fontSize = '11px';

      const prevChkLbl = document.createElement('label');
      prevChkLbl.style.display = 'inline-flex';
      prevChkLbl.style.alignItems = 'center';
      prevChkLbl.style.gap = '6px';
      prevChkLbl.style.cursor = 'pointer';
      const prevChk = document.createElement('input');
      prevChk.type = 'checkbox';
      prevChk.checked = true;
      prevChkLbl.append(prevChk, document.createTextNode('プレビュー (チェック解除で元画像と比較)'));

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'opt-btn';
      resetBtn.textContent = '初期値に戻す';

      prevCtrlRow.append(prevChkLbl, resetBtn);
      previewWrap.append(previewCanvas, prevCtrlRow);
      container.appendChild(previewWrap);

      const updatePreview = () => {
        if (!prevChk.checked) {
          const pCtx = previewCanvas.getContext('2d');
          pCtx.clearRect(0, 0, pw, ph);
          pCtx.drawImage(srcThumb, 0, 0);
          return;
        }
        if (isFilter) {
          PE.Filters.renderFilterToCanvas(itemId, params, srcThumb, previewCanvas);
        } else {
          PE.Adjustments.renderPreview(itemId, params, srcThumb, previewCanvas);
        }
      };

      const schedulePreview = () => {
        clearTimeout(this._debounceId);
        this._debounceId = setTimeout(updatePreview, 35);
      };

      prevChk.addEventListener('change', updatePreview);

      // パラメータコントロール生成
      const form = document.createElement('div');
      form.className = 'form-grid';
      const controlSyncFns = [];

      for (const p of def.params) {
        const lbl = document.createElement('label');
        lbl.textContent = p.label;
        form.appendChild(lbl);

        const ctrlWrap = document.createElement('div');
        ctrlWrap.style.display = 'flex';
        ctrlWrap.style.alignItems = 'center';
        ctrlWrap.style.gap = '8px';

        if (p.type === 'range') {
          const rng = document.createElement('input');
          rng.type = 'range';
          rng.min = p.min;
          rng.max = p.max;
          rng.step = p.step;
          rng.value = params[p.key];
          rng.style.flex = '1';

          const num = document.createElement('input');
          num.type = 'number';
          num.className = 'opt-num-sm';
          num.min = p.min;
          num.max = p.max;
          num.step = p.step;
          num.value = params[p.key];

          rng.addEventListener('input', (e) => {
            params[p.key] = parseFloat(e.target.value);
            num.value = params[p.key];
            schedulePreview();
          });
          num.addEventListener('change', (e) => {
            const val = Utils.clamp(parseFloat(e.target.value) || 0, p.min, p.max);
            params[p.key] = val;
            num.value = val;
            rng.value = val;
            schedulePreview();
          });

          controlSyncFns.push(() => {
            rng.value = params[p.key];
            num.value = params[p.key];
          });
          ctrlWrap.append(rng, num);
          if (p.unit) {
            const u = document.createElement('span');
            u.textContent = p.unit;
            u.style.minWidth = '20px';
            ctrlWrap.appendChild(u);
          }
        } else if (p.type === 'select') {
          const sel = document.createElement('select');
          sel.style.flex = '1';
          for (const opt of p.options) {
            const o = document.createElement('option');
            o.value = opt.value;
            o.textContent = opt.label;
            if (opt.value === params[p.key]) o.selected = true;
            sel.appendChild(o);
          }
          sel.addEventListener('change', (e) => {
            params[p.key] = e.target.value;
            schedulePreview();
          });
          controlSyncFns.push(() => { sel.value = params[p.key]; });
          ctrlWrap.appendChild(sel);
        } else if (p.type === 'checkbox') {
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = !!params[p.key];
          cb.addEventListener('change', (e) => {
            params[p.key] = e.target.checked;
            schedulePreview();
          });
          controlSyncFns.push(() => { cb.checked = !!params[p.key]; });
          ctrlWrap.appendChild(cb);
        } else if (p.type === 'color') {
          const col = document.createElement('input');
          col.type = 'color';
          col.value = params[p.key];
          col.addEventListener('input', (e) => {
            params[p.key] = e.target.value;
            schedulePreview();
          });
          controlSyncFns.push(() => { col.value = params[p.key]; });
          ctrlWrap.appendChild(col);
        }

        form.appendChild(ctrlWrap);
      }

      resetBtn.addEventListener('click', () => {
        Object.assign(params, defaults);
        controlSyncFns.forEach((fn) => fn());
        updatePreview();
      });

      container.appendChild(form);
      updatePreview();

      const buttons = [
        { label: 'キャンセル', className: 'btn-secondary', onClick: () => PE.UI.MenuBar.closeModal() }
      ];

      if (!isFilter) {
        buttons.push({
          label: '調整レイヤーとして作成 (非破壊)',
          className: 'btn-secondary',
          onClick: () => {
            this.createAdjustmentLayer(doc, itemId, params, def.label.replace('...', ''));
            PE.UI.MenuBar.closeModal();
          }
        });
      }

      buttons.push({
        label: '適用 (OK)',
        className: 'btn-primary',
        onClick: () => {
          if (isFilter) {
            PE.Filters.applyToActiveLayer(itemId, params);
          } else {
            PE.Adjustments.applyToActiveLayer(itemId, params);
          }
          PE.UI.MenuBar.closeModal();
        }
      });

      PE.UI.MenuBar.openModal(def.label.replace('...', ''), container, buttons);
    }

    createAdjustmentLayer(doc, adjId, params, title) {
      if (!doc) return null;
      const layer = PE.State.addLayer(doc, {
        name: `調整: ${title}`,
        width: 1,
        height: 1,
        skipHistory: true
      });
      layer.type = 'adjustment';
      layer.adjustment = { id: adjId, params: { ...params } };
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, `調整レイヤー追加 (${title})`);
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return layer;
    }
  }

  PE.Dialogs = new PreviewDialogs();
})(window);
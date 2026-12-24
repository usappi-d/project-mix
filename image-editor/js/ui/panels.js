// image-editor/js/ui/panels.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Constants, Utils } = PE;

  const PANEL_ICONS = {
    eyeOn: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M1.5 7C3 4 5 2.8 7 2.8C9 2.8 11 4 12.5 7C11 10 9 11.2 7 11.2C5 11.2 3 10 1.5 7Z"/><circle cx="7" cy="7" r="1.8" fill="currentColor" stroke="none"/></svg>`,
    eyeOff: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="2.5" y="2.5" width="9" height="9" opacity="0.35"/></svg>`,
    folder: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M1.5 3.5H5.5L6.8 5H12.5V11.5H1.5V3.5Z"/></svg>`,
    adjIcon: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="7" cy="7" r="5"/><path d="M7 2A5 5 0 0 1 7 12Z" fill="currentColor"/></svg>`,
    lock: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="2.5" y="5.5" width="7" height="5"/><path d="M4 5.5V3.8A2 2 0 0 1 8 3.8V5.5"/></svg>`,
    lockTrans: `<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect x="1.5" y="1.5" width="4.5" height="4.5" opacity="0.7"/><rect x="6" y="6" width="4.5" height="4.5" opacity="0.7"/><rect x="6" y="1.5" width="4.5" height="4.5" opacity="0.2"/><rect x="1.5" y="6" width="4.5" height="4.5" opacity="0.2"/></svg>`,
    lockBrush: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M8.5 2L10 3.5L5.5 8L4 6.5L8.5 2Z"/><path d="M4 6.5C2.5 7 2 8.5 2 10C3.5 10 4.8 9.2 5.5 8"/></svg>`,
    lockMove: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M6 1.5V10.5M1.5 6H10.5"/></svg>`,
    maskAdd: `<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="1.5" y="2.5" width="11" height="9" fill="currentColor" fill-opacity="0.25"/><circle cx="7" cy="7" r="2.6" fill="#222222" stroke="currentColor"/></svg>`,
    clipDown: `<svg width="11" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M3 1.5V7.5H9.5"/><polyline points="7,5 9.5,7.5 7,10"/></svg>`,
    add: `<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="7" y1="2.5" x2="7" y2="11.5"/><line x1="2.5" y1="7" x2="11.5" y2="7"/></svg>`,
    dup: `<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="4.5" width="7" height="7"/><path d="M5 4.5V2.5H11.5V9H9.5"/></svg>`,
    trash: `<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2.5 3.5H11.5M5 3.5V2H9V3.5M4 3.5L4.5 12H9.5L10 3.5"/></svg>`,
    up: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="2.5,7.5 6,4 9.5,7.5"/></svg>`,
    down: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="2.5,4.5 6,8 9.5,4.5"/></svg>`,
    caretDown: `<svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor"><polygon points="2,3 8,3 5,7.5"/></svg>`,
    caretRight: `<svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor"><polygon points="3,2 7.5,5 3,8"/></svg>`
  };

  class PanelsUI {
    constructor() {
      this.navCanvas = null;
      this.navCtx = null;
      this._isDraggingNav = false;
    }

    init() {
      this._bindPanelTabs();
      this._bindSplitters();
      this._applySavedDockGeometry();

      this._buildNavigatorPanel();
      if (PE.ColorPanel) PE.ColorPanel.mount(document.getElementById('panel-color'));
      if (PE.Histogram) PE.Histogram.mount(document.getElementById('panel-histogram'));
      this._buildInfoPanel();
      this._buildAdjustmentsPanel();
      this._buildLayersPanel();
      this._buildHistoryPanel();
      this._buildActionsPanel();
      this._buildChannelsPanel();
      this._buildIntegrationPanel();

      Events.on('document:activated', () => this.refreshAll());
      Events.on('layers:changed', () => { this._renderLayerList(); this._renderLayersControls(); this._renderNavigator(); });
      Events.on('history:changed', () => this._renderHistoryList());
      Events.on('actions:changed', () => this._renderActionsPanel());
      Events.on('viewport:rendered', () => this._renderNavigator());
      Events.on('cursor:moved', (data) => this._updateInfoCursor(data));
      Events.on('samplers:updated', (data) => this._renderInfoSamplers(data?.samplers || []));
      Events.on('assets:updated', () => this._renderIntegrationPanel());
      Events.on('preferences:changed', () => this._applySavedDockGeometry());
      Events.on('language:changed', () => this.refreshAll());
      Events.on('workspace:reset', () => this._resetDockLayout());

      this.refreshAll();
    }

    refreshAll() {
      this._renderLayersControls();
      this._renderLayerList();
      this._renderHistoryList();
      this._renderActionsPanel();
      this._renderNavigator();
      this._updateInfoDocument();
      this._renderIntegrationPanel();
      if (PE.Measure) {
        const doc = PE.State.getActiveDocument();
        this._renderInfoSamplers(doc ? PE.Measure.samplers.filter((s) => s.docId === doc.id) : []);
      }
    }

    _bindPanelTabs() {
      const dock = document.getElementById('right-dock');
      if (!dock) return;
      dock.addEventListener('click', (e) => {
        const tab = e.target.closest('.panel-tab');
        if (!tab) return;
        const group = tab.closest('.panel-group');
        if (!group) return;
        const targetId = tab.dataset.panel;
        group.querySelectorAll('.panel-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        group.querySelectorAll('.panel-body').forEach((b) => b.classList.toggle('active', b.id === `panel-${targetId}`));
        if (targetId === 'histogram' && PE.Histogram) PE.Histogram.render(true);
      });
    }

    _applySavedDockGeometry() {
      const p = PE.Preferences?.data;
      if (!p) return;
      const dock = document.getElementById('right-dock');
      const topGroup = document.querySelector('.panel-group[data-group="top"]');
      if (dock) {
        const w = Utils.clamp(Number(p.rightDockWidth) || 340, 240, 520);
        dock.style.width = `${w}px`;
      }
      if (topGroup) {
        const h = Utils.clamp(Number(p.topPanelHeight) || 210, 130, 480);
        topGroup.style.height = `${h}px`;
      }
    }

    _bindSplitters() {
      const vSplitter = document.getElementById('right-splitter');
      const dock = document.getElementById('right-dock');
      if (vSplitter && dock) {
        let dragging = false, startX = 0, startW = 340;
        vSplitter.addEventListener('pointerdown', (e) => {
          dragging = true;
          startX = e.clientX;
          startW = dock.getBoundingClientRect().width;
          vSplitter.setPointerCapture(e.pointerId);
        });
        vSplitter.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          const isFlipped = !!PE.Preferences?.data?.workspaceFlipped;
          const delta = isFlipped ? (e.clientX - startX) : (startX - e.clientX);
          const nextW = Utils.clamp(Math.round(startW + delta), 240, 520);
          dock.style.width = `${nextW}px`;
        });
        const finishV = () => {
          if (!dragging) return;
          dragging = false;
          if (PE.Preferences) {
            PE.Preferences.data.rightDockWidth = Utils.clamp(Math.round(dock.getBoundingClientRect().width), 240, 520);
            PE.Preferences.save();
          }
        };
        vSplitter.addEventListener('pointerup', finishV);
        vSplitter.addEventListener('pointercancel', finishV);
      }

      const hSplitter = document.querySelector('.splitter-horizontal');
      const topGroup = document.querySelector('.panel-group[data-group="top"]');
      if (hSplitter && topGroup) {
        let draggingH = false, startY = 0, startH = 210;
        hSplitter.addEventListener('pointerdown', (e) => {
          draggingH = true;
          startY = e.clientY;
          startH = topGroup.getBoundingClientRect().height;
          hSplitter.setPointerCapture(e.pointerId);
        });
        hSplitter.addEventListener('pointermove', (e) => {
          if (!draggingH) return;
          const nextH = Utils.clamp(Math.round(startH + (e.clientY - startY)), 130, 480);
          topGroup.style.height = `${nextH}px`;
        });
        const finishH = () => {
          if (!draggingH) return;
          draggingH = false;
          if (PE.Preferences) {
            PE.Preferences.data.topPanelHeight = Utils.clamp(Math.round(topGroup.getBoundingClientRect().height), 130, 480);
            PE.Preferences.save();
          }
        };
        hSplitter.addEventListener('pointerup', finishH);
        hSplitter.addEventListener('pointercancel', finishH);
      }
    }

    _resetDockLayout() {
      if (PE.Preferences) {
        PE.Preferences.data.rightDockWidth = 340;
        PE.Preferences.data.topPanelHeight = 210;
        PE.Preferences.data.toolBarCols = 1;
        PE.Preferences.data.workspaceFlipped = false;
        PE.Preferences.save();
        PE.Preferences.applyAll();
      }
      const dock = document.getElementById('right-dock');
      const topGroup = document.querySelector('.panel-group[data-group="top"]');
      if (dock) dock.style.width = '340px';
      if (topGroup) topGroup.style.height = '210px';
    }

    _buildNavigatorPanel() {
      const el = document.getElementById('panel-navigator');
      if (!el) return;
      el.innerHTML = `<div class="nav-preview-wrap"><canvas id="navigator-canvas" width="220" height="120"></canvas></div><div class="nav-controls"><button id="nav-zoom-out" class="icon-btn" type="button" title="縮小">-</button><input id="nav-zoom-slider" type="range" min="5" max="800" value="100" title="ズーム倍率" /><button id="nav-zoom-in" class="icon-btn" type="button" title="拡大">+</button><span id="nav-zoom-label" class="tabular-nums" style="min-width:44px;text-align:right;font-weight:700;">100%</span></div>`;
      this.navCanvas = el.querySelector('#navigator-canvas');
      this.navCtx = this.navCanvas.getContext('2d');
      el.querySelector('#nav-zoom-out').addEventListener('click', () => { const d = PE.State.getActiveDocument(); if (d) PE.Renderer.zoomAt(d, d.viewport.zoom / 1.25); });
      el.querySelector('#nav-zoom-in').addEventListener('click', () => { const d = PE.State.getActiveDocument(); if (d) PE.Renderer.zoomAt(d, d.viewport.zoom * 1.25); });
      el.querySelector('#nav-zoom-slider').addEventListener('input', (e) => { const d = PE.State.getActiveDocument(); if (d) PE.Renderer.zoomAt(d, parseFloat(e.target.value) / 100); });
      this.navCanvas.addEventListener('pointerdown', (e) => { this._isDraggingNav = true; this._panFromNavigator(e); });
      global.addEventListener('pointermove', (e) => { if (this._isDraggingNav) this._panFromNavigator(e); });
      global.addEventListener('pointerup', () => { this._isDraggingNav = false; });
    }

    _panFromNavigator(e) {
      const doc = PE.State.getActiveDocument(); if (!doc || !this.navCanvas) return;
      const rect = this.navCanvas.getBoundingClientRect();
      const docX = Utils.clamp((e.clientX - rect.left) / rect.width, 0, 1) * doc.width;
      const docY = Utils.clamp((e.clientY - rect.top) / rect.height, 0, 1) * doc.height;
      doc.viewport.panX = (doc.width / 2 - docX) * doc.viewport.zoom;
      doc.viewport.panY = (doc.height / 2 - docY) * doc.viewport.zoom;
      Events.emit('viewport:changed', { doc }); PE.Renderer.requestRender();
    }

    _renderNavigator() {
      if (!this.navCtx || !this.navCanvas) return;
      const doc = PE.State.getActiveDocument(), cw = this.navCanvas.width, ch = this.navCanvas.height;
      this.navCtx.clearRect(0, 0, cw, ch);
      const slider = document.getElementById('nav-zoom-slider'), label = document.getElementById('nav-zoom-label');
      if (!doc) { if (label) label.textContent = '--'; return; }
      const pct = Math.round(doc.viewport.zoom * 100);
      if (slider) slider.value = Utils.clamp(pct, 5, 800);
      if (label) label.textContent = `${pct}%`;

      const scale = Math.min((cw - 8) / doc.width, (ch - 8) / doc.height), dw = doc.width * scale, dh = doc.height * scale, ox = (cw - dw) / 2, oy = (ch - dh) / 2;
      this.navCtx.fillStyle = '#ffffff'; this.navCtx.fillRect(ox, oy, dw, dh);
      if (PE.Renderer.compositeCanvas) this.navCtx.drawImage(PE.Renderer.compositeCanvas, ox, oy, dw, dh);
      const tl = PE.Renderer.screenToDoc(doc, 0, 0), br = PE.Renderer.screenToDoc(doc, PE.Renderer.viewWidth, PE.Renderer.viewHeight);
      this.navCtx.save(); this.navCtx.strokeStyle = '#e04f4f'; this.navCtx.lineWidth = 1.5;
      this.navCtx.strokeRect(ox + Math.min(tl.x, br.x) * scale, oy + Math.min(tl.y, br.y) * scale, Math.abs(br.x - tl.x) * scale, Math.abs(br.y - tl.y) * scale);
      this.navCtx.restore();
    }

    _buildInfoPanel() {
      const el = document.getElementById('panel-info');
      if (!el) return;
      el.innerHTML = `<div style="overflow-y:auto;height:100%;"><div class="info-grid"><div class="info-card"><div class="info-card-title">RGB カラー値</div><div id="info-rgb-val" class="tabular-nums">R: ---<br>G: ---<br>B: ---<br>A: ---</div></div><div class="info-card"><div class="info-card-title">座標 / Hex</div><div id="info-xy-val" class="tabular-nums">X: 0 px<br>Y: 0 px<br>Hex: ------</div></div><div class="info-card" style="grid-column:span 2;"><div class="info-card-title">ドキュメント仕様</div><div id="info-doc-spec" class="tabular-nums">--</div></div><div id="info-samplers-box" class="info-card hidden" style="grid-column:span 2;"><div class="info-card-title">カラーサンプラー (#1-#10)</div><div id="info-samplers-list" class="tabular-nums" style="font-size:10px;line-height:1.5;"></div></div></div></div>`;
    }

    _renderInfoSamplers(samplers) {
      const box = document.getElementById('info-samplers-box'), list = document.getElementById('info-samplers-list');
      if (!box || !list) return;
      if (!samplers || samplers.length === 0) { box.classList.add('hidden'); return; }
      box.classList.remove('hidden');
      list.innerHTML = samplers.map((s) => `#${s.id} (${s.x},${s.y}): R:${s.r} G:${s.g} B:${s.b}`).join('<br>');
    }

    _updateInfoCursor(data) {
      const rgbEl = document.getElementById('info-rgb-val'), xyEl = document.getElementById('info-xy-val');
      if (!rgbEl || !xyEl || !data) return;
      const { pos, rgba } = data;
      let hex = '------';
      if (rgba) {
        const toH = (n) => n.toString(16).padStart(2, '0').toUpperCase();
        hex = `#${toH(rgba.r)}${toH(rgba.g)}${toH(rgba.b)}`;
        rgbEl.innerHTML = `R: ${rgba.r}<br>G: ${rgba.g}<br>B: ${rgba.b}<br>A: ${rgba.a}`;
      } else rgbEl.innerHTML = `R: ---<br>G: ---<br>B: ---<br>A: ---`;
      xyEl.innerHTML = `X: ${pos.x} px<br>Y: ${pos.y} px<br>Hex: ${hex}`;
    }

    _updateInfoDocument() {
      const el = document.getElementById('info-doc-spec'); if (!el) return;
      const doc = PE.State.getActiveDocument();
      el.textContent = doc ? `${doc.width} x ${doc.height} px | ${doc.resolution} ppi | ${doc.colorMode} ${doc.bitDepth}bit` : 'アクティブなドキュメントはありません';
    }

    _buildAdjustmentsPanel() {
      const el = document.getElementById('panel-ext-adjustments'); if (!el) return;
      el.innerHTML = `<div style="padding:8px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;"><div style="font-size:11px;font-weight:700;color:var(--text-secondary);">色調補正プリセット</div><div id="adj-panel-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:4px;"></div></div>`;
      const grid = el.querySelector('#adj-panel-grid');
      for (const a of (PE.Adjustments ? PE.Adjustments.list() : [])) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'opt-btn';
        b.style.cssText = 'justify-content:flex-start;padding:4px 6px;overflow:hidden;';
        b.textContent = a.label.replace('...', '');
        b.addEventListener('click', () => PE.UI.MenuBar?._triggerAdjustment(a.id));
        grid.appendChild(b);
      }
    }

    _buildLayersPanel() {
      const el = document.getElementById('panel-layers'); if (!el) return;
      el.innerHTML = `
        <div class="layers-toolbar">
          <div class="layers-top-row">
            <select id="layer-blend-select" title="描画モード">${Constants.BLEND_MODES.map((m) => `<option value="${m.id}">${Utils.escapeHtml(m.label)}</option>`).join('')}</select>
            <div class="layers-opacity-box"><span>不透明度:</span><input id="layer-opacity-input" type="number" min="0" max="100" value="100" title="レイヤー不透明度 (%)" /><span>%</span></div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <div style="display:flex;align-items:center;gap:3px;">
              <span style="font-size:10px;color:var(--text-muted);font-weight:700;margin-right:2px;">ロック:</span>
              <button id="lock-btn-trans" class="icon-btn" type="button" title="透明ピクセルをロック">${PANEL_ICONS.lockTrans}</button>
              <button id="lock-btn-pixels" class="icon-btn" type="button" title="画像ピクセルをロック">${PANEL_ICONS.lockBrush}</button>
              <button id="lock-btn-pos" class="icon-btn" type="button" title="位置をロック">${PANEL_ICONS.lockMove}</button>
              <button id="lock-btn-all" class="icon-btn" type="button" title="すべてをロック">${PANEL_ICONS.lock}</button>
            </div>
            <div style="display:flex;align-items:center;gap:2px;">
              <button id="layer-move-up" class="icon-btn" type="button" title="前面へ">${PANEL_ICONS.up}</button>
              <button id="layer-move-down" class="icon-btn" type="button" title="背面へ">${PANEL_ICONS.down}</button>
            </div>
          </div>
        </div>
        <div id="layers-list" class="layers-list"></div>
        <div class="layers-footer">
          <button id="layer-btn-fx" class="opt-btn" type="button" style="height:21px;padding:0 6px;" title="レイヤースタイル">fx</button>
          <button id="layer-btn-mask" class="icon-btn" type="button" title="レイヤーマスク">${PANEL_ICONS.maskAdd}</button>
          <button id="layer-btn-clip" class="icon-btn" type="button" style="margin-right:auto;" title="クリッピングマスク">${PANEL_ICONS.clipDown}</button>
          <button id="layer-btn-group" class="icon-btn" type="button" title="グループ化">${PANEL_ICONS.folder}</button>
          <button id="layer-btn-dup" class="icon-btn" type="button" title="複製">${PANEL_ICONS.dup}</button>
          <button id="layer-btn-add" class="icon-btn" type="button" title="新規レイヤー">${PANEL_ICONS.add}</button>
          <button id="layer-btn-del" class="icon-btn" type="button" title="削除">${PANEL_ICONS.trash}</button>
        </div>
      `;

      el.querySelector('#layer-blend-select').addEventListener('change', (e) => {
        const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
        if (!doc || !layer) return;
        const m = Constants.BLEND_MODES.find((x) => x.id === e.target.value);
        if (m && !m.supported) Events.emit('extension:slot-requested', { slot: 'psb', source: `描画モード: ${m.label}` });
        layer.blendMode = e.target.value; doc.dirty = true;
        if (PE.History) PE.History.push(doc, `描画モード変更 (${m?.label || layer.blendMode})`);
        Events.emit('viewport:render-request', { doc });
      });

      const opInp = el.querySelector('#layer-opacity-input');
      opInp.addEventListener('input', (e) => {
        const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
        if (!doc || !layer) return;
        const val = parseInt(e.target.value, 10);
        if (Number.isNaN(val)) return;
        layer.opacity = Utils.clamp(val, 0, 100);
        PE.Renderer.requestRender();
      });
      opInp.addEventListener('change', (e) => {
        const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
        if (!doc || !layer) return;
        layer.opacity = Utils.clamp(parseInt(e.target.value, 10) || 0, 0, 100);
        e.target.value = layer.opacity;
        doc.dirty = true;
        if (PE.History) PE.History.push(doc, `不透明度変更 (${layer.opacity}%)`);
        Events.emit('viewport:render-request', { doc });
      });

      const toggleLock = (key) => {
        const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
        if (!doc || !layer) return;
        layer.locked = layer.locked || {}; layer.locked[key] = !layer.locked[key];
        this._renderLayersControls(); this._renderLayerList();
      };
      el.querySelector('#lock-btn-trans').addEventListener('click', () => toggleLock('transparent'));
      el.querySelector('#lock-btn-pixels').addEventListener('click', () => toggleLock('pixels'));
      el.querySelector('#lock-btn-pos').addEventListener('click', () => toggleLock('position'));
      el.querySelector('#lock-btn-all').addEventListener('click', () => toggleLock('all'));
      el.querySelector('#layer-move-up').addEventListener('click', () => { const d = PE.State.getActiveDocument(); if (d?.activeLayerId) PE.State.reorderLayer(d, d.activeLayerId, 1); });
      el.querySelector('#layer-move-down').addEventListener('click', () => { const d = PE.State.getActiveDocument(); if (d?.activeLayerId) PE.State.reorderLayer(d, d.activeLayerId, -1); });
      el.querySelector('#layer-btn-fx').addEventListener('click', () => this._openQuickStyleModal());
      el.querySelector('#layer-btn-mask').addEventListener('click', () => {
        const d = PE.State.getActiveDocument(), l = PE.State.getActiveLayer(d);
        if (!d || !l || !PE.CanvasOps) return;
        if (l.maskCanvas) this._openMaskManageModal(d, l);
        else PE.CanvasOps.addLayerMask(d, l, d.selection?.active ? 'from-selection' : 'reveal');
      });
      el.querySelector('#layer-btn-clip').addEventListener('click', () => { const d = PE.State.getActiveDocument(), l = PE.State.getActiveLayer(d); if (d && l && PE.CanvasOps) PE.CanvasOps.toggleClippingMask(d, l); });
      el.querySelector('#layer-btn-group').addEventListener('click', () => Events.emit('action:trigger', { action: 'layer-group' }));
      el.querySelector('#layer-btn-dup').addEventListener('click', () => PE.State.duplicateLayer());
      el.querySelector('#layer-btn-add').addEventListener('click', () => PE.State.addLayer());
      el.querySelector('#layer-btn-del').addEventListener('click', () => PE.State.removeLayer());
    }

    _renderLayersControls() {
      const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
      const blendSel = document.getElementById('layer-blend-select'), opInp = document.getElementById('layer-opacity-input');
      if (!blendSel || !opInp) return;
      if (!layer) { blendSel.disabled = true; opInp.disabled = true; return; }
      blendSel.disabled = false; opInp.disabled = false;
      blendSel.value = layer.blendMode || 'source-over';
      opInp.value = Math.round(layer.opacity ?? 100);
      const lk = layer.locked || {};
      const setL = (id, act) => {
        const b = document.getElementById(id); if (!b) return;
        b.style.backgroundColor = act ? 'var(--bg-surface-active)' : '';
        b.style.borderColor = act ? 'var(--border-focus)' : '';
        b.style.color = act ? '#ffffff' : '';
      };
      setL('lock-btn-trans', !!lk.transparent); setL('lock-btn-pixels', !!lk.pixels);
      setL('lock-btn-pos', !!lk.position); setL('lock-btn-all', !!lk.all);
    }

    _selectLayerFromRow(doc, layerId, e) {
      if (!doc) return;
      const curIds = Array.isArray(doc.selectedLayerIds) && doc.selectedLayerIds.length > 0
        ? doc.selectedLayerIds
        : (doc.activeLayerId ? [doc.activeLayerId] : []);

      if (e.shiftKey && doc.activeLayerId) {
        const idxA = doc.layers.findIndex((l) => l.id === doc.activeLayerId);
        const idxB = doc.layers.findIndex((l) => l.id === layerId);
        if (idxA !== -1 && idxB !== -1) {
          const lo = Math.min(idxA, idxB), hi = Math.max(idxA, idxB);
          doc.selectedLayerIds = doc.layers.slice(lo, hi + 1).map((l) => l.id);
        } else {
          doc.selectedLayerIds = [layerId];
        }
        doc.activeLayerId = layerId;
      } else if (e.ctrlKey || e.metaKey) {
        const set = new Set(curIds);
        if (set.has(layerId)) {
          if (set.size > 1) set.delete(layerId);
        } else {
          set.add(layerId);
        }
        doc.selectedLayerIds = [...set];
        doc.activeLayerId = set.has(layerId) ? layerId : doc.selectedLayerIds[doc.selectedLayerIds.length - 1];
      } else {
        doc.activeLayerId = layerId;
        doc.selectedLayerIds = [layerId];
      }

      const activeLayer = PE.State.getActiveLayer(doc);
      if (!activeLayer?.maskCanvas) doc.editingMask = false;
      this._renderLayersControls();
      this._renderLayerList();
      PE.Renderer.requestRender();
    }

    _renderLayerList() {
      const listEl = document.getElementById('layers-list'); if (!listEl) return;
      listEl.innerHTML = '';
      const doc = PE.State.getActiveDocument(); if (!doc) return;

      const selectedSet = new Set(
        Array.isArray(doc.selectedLayerIds) && doc.selectedLayerIds.length > 0
          ? doc.selectedLayerIds
          : (doc.activeLayerId ? [doc.activeLayerId] : [])
      );

      for (let i = doc.layers.length - 1; i >= 0; i--) {
        const layer = doc.layers[i];
        if (layer.parentId) {
          const parent = doc.layers.find((l) => l.id === layer.parentId);
          if (parent && parent.expanded === false) continue;
        }
        const isActive = layer.id === doc.activeLayerId;
        const isSelected = selectedSet.has(layer.id);
        const row = document.createElement('div');
        row.className = 'layer-row' + (isActive ? ' active' : (isSelected ? ' selected' : ''));
        if (layer.parentId) row.style.paddingLeft = '22px';

        const cDef = (Constants.LAYER_COLORS || []).find((c) => c.id === layer.colorLabel);
        if (cDef && cDef.id !== 'none') {
          row.style.borderLeft = `3px solid ${cDef.css}`;
        }

        const visBtn = document.createElement('button'); visBtn.type = 'button'; visBtn.className = 'layer-vis-btn';
        visBtn.title = layer.visible ? 'レイヤーを非表示にする' : 'レイヤーを表示する';
        visBtn.innerHTML = layer.visible ? PANEL_ICONS.eyeOn : PANEL_ICONS.eyeOff;
        visBtn.addEventListener('click', (e) => { e.stopPropagation(); layer.visible = !layer.visible; doc.dirty = true; Events.emit('layers:changed', { doc }); PE.Renderer.requestRender(); });
        row.appendChild(visBtn);

        if (layer.clipped) {
          const cIc = document.createElement('span'); cIc.innerHTML = PANEL_ICONS.clipDown;
          cIc.title = 'クリッピングマスク';
          cIc.style.cssText = 'display:inline-flex;color:var(--text-secondary);'; row.appendChild(cIc);
        }

        if (layer.type === 'group') {
          const expBtn = document.createElement('button'); expBtn.type = 'button'; expBtn.className = 'icon-btn'; expBtn.style.cssText = 'width:16px;height:16px;';
          expBtn.title = layer.expanded !== false ? 'グループを折りたたむ' : 'グループを展開';
          expBtn.innerHTML = layer.expanded !== false ? PANEL_ICONS.caretDown : PANEL_ICONS.caretRight;
          expBtn.addEventListener('click', (e) => { e.stopPropagation(); layer.expanded = layer.expanded === false; this._renderLayerList(); });
          const fld = document.createElement('span'); fld.style.cssText = 'display:inline-flex;color:var(--text-secondary);'; fld.innerHTML = PANEL_ICONS.folder;
          row.append(expBtn, fld);
        } else if (layer.type === 'adjustment') {
          const adjIc = document.createElement('span'); adjIc.style.cssText = 'display:inline-flex;padding:3px 6px;border:1px solid var(--border-control);background:var(--bg-surface-header);';
          adjIc.title = '調整レイヤー';
          adjIc.innerHTML = PANEL_ICONS.adjIcon; row.appendChild(adjIc);
        } else {
          const thumb = document.createElement('div'); thumb.className = 'layer-thumb';
          if (isActive && !doc.editingMask) thumb.style.outline = '1px solid #ffffff';
          const tc = document.createElement('canvas'); tc.width = 32; tc.height = 24;
          const scale = Math.min(32 / Math.max(1, layer.width), 24 / Math.max(1, layer.height)), dw = layer.width * scale, dh = layer.height * scale;
          tc.getContext('2d').drawImage(layer.canvas, (32 - dw) / 2, (24 - dh) / 2, dw, dh);
          thumb.appendChild(tc);
          thumb.addEventListener('click', (e) => {
            e.stopPropagation();
            if (e.ctrlKey || e.metaKey || e.shiftKey) { this._selectLayerFromRow(doc, layer.id, e); return; }
            doc.activeLayerId = layer.id; doc.selectedLayerIds = [layer.id]; doc.editingMask = false;
            this._renderLayersControls(); this._renderLayerList(); PE.Renderer.requestRender();
          });
          row.appendChild(thumb);

          if (layer.maskCanvas) {
            const mThumb = document.createElement('div'); mThumb.className = 'layer-thumb';
            mThumb.title = 'クリックでマスク編集 / 右クリックでマスク管理';
            mThumb.style.cssText = 'background-image:none;background-color:#111111;position:relative;' + (isActive && doc.editingMask ? 'outline:2px solid #5ea8f0;' : '');
            const mc = document.createElement('canvas'); mc.width = 32; mc.height = 24;
            const mCtx = mc.getContext('2d'); mCtx.fillStyle = '#000000'; mCtx.fillRect(0, 0, 32, 24);
            mCtx.drawImage(layer.maskCanvas, (32 - dw) / 2, (24 - dh) / 2, dw, dh);
            mThumb.appendChild(mc);
            if (layer.maskEnabled === false) {
              const dis = document.createElement('span'); dis.textContent = 'X';
              dis.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#e04f4f;font-weight:700;font-size:15px;';
              mThumb.appendChild(dis);
            }
            mThumb.addEventListener('click', (e) => {
              e.stopPropagation(); doc.activeLayerId = layer.id; doc.selectedLayerIds = [layer.id]; doc.editingMask = true;
              Events.emit('status:notice', { message: `マスク編集モード (${layer.name})` });
              this._renderLayersControls(); this._renderLayerList();
            });
            mThumb.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); doc.activeLayerId = layer.id; doc.selectedLayerIds = [layer.id]; this._openMaskManageModal(doc, layer); });
            row.appendChild(mThumb);
          }
        }

        const nameEl = document.createElement('div'); nameEl.className = 'layer-name'; nameEl.textContent = layer.name;
        nameEl.title = 'ダブルクリックで名前を変更';
        nameEl.addEventListener('dblclick', (e) => {
          e.stopPropagation();
          const inp = document.createElement('input'); inp.type = 'text'; inp.value = layer.name; inp.style.width = '100%';
          nameEl.innerHTML = ''; nameEl.appendChild(inp); inp.focus(); inp.select();
          const commit = () => { if (inp.value.trim()) layer.name = inp.value.trim(); this._renderLayerList(); };
          inp.addEventListener('blur', commit);
          inp.addEventListener('keydown', (ke) => { if (ke.key === 'Enter') commit(); if (ke.key === 'Escape') this._renderLayerList(); });
        });
        row.appendChild(nameEl);

        if (PE.Styles?.hasActiveStyles(layer)) {
          const fx = document.createElement('span'); fx.textContent = 'fx';
          fx.title = 'レイヤースタイルを編集';
          fx.style.cssText = 'font-size:10px;font-weight:700;padding:1px 4px;border:1px solid var(--border-control);background:var(--bg-surface-header);';
          fx.addEventListener('click', (e) => { e.stopPropagation(); doc.activeLayerId = layer.id; doc.selectedLayerIds = [layer.id]; this._openQuickStyleModal(); });
          row.appendChild(fx);
        }

        const lk = layer.locked || {};
        if (lk.all || lk.pixels || lk.position || lk.transparent) {
          const lockEl = document.createElement('span'); lockEl.className = 'layer-lock-icon'; lockEl.innerHTML = PANEL_ICONS.lock; lockEl.title = 'ロック中'; row.appendChild(lockEl);
        }
        row.addEventListener('click', (e) => this._selectLayerFromRow(doc, layer.id, e));
        listEl.appendChild(row);
      }
    }

    _openMaskManageModal(doc, layer) {
      if (!PE.UI.MenuBar || !PE.CanvasOps) return;
      const wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
      const makeBtn = (txt, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-secondary'; b.textContent = txt; b.addEventListener('click', () => { fn(); PE.UI.MenuBar.closeModal(); }); return b; };
      wrap.append(
        makeBtn(layer.maskEnabled === false ? 'レイヤーマスクを有効にする' : 'レイヤーマスクを無効にする', () => { layer.maskEnabled = layer.maskEnabled === false; Events.emit('layers:changed', { doc }); PE.Renderer.requestRender(); }),
        makeBtn('マスクの白黒を反転', () => PE.CanvasOps.invertLayerMask(doc, layer)),
        makeBtn('レイヤーマスクを適用 (確定結合)', () => PE.CanvasOps.applyLayerMask(doc, layer)),
        makeBtn('レイヤーマスクを削除', () => PE.CanvasOps.deleteLayerMask(doc, layer))
      );
      PE.UI.MenuBar.openModal(`マスク管理: ${layer.name}`, wrap, [{ label: '閉じる', className: 'btn-primary', onClick: () => PE.UI.MenuBar.closeModal() }]);
    }

    _openQuickStyleModal(focusStyleId = null) {
      const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group' || !PE.Styles || !PE.UI.MenuBar) return;
      const styles = PE.Styles.getLayerStyles(layer), defs = PE.Styles.list();
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;min-width:390px;';

      if (layer.isBackground) {
        const note = document.createElement('div');
        note.style.cssText = 'font-size:11px;padding:6px 8px;background:#3a3222;border:1px solid #75623a;color:#f0d8a8;';
        note.textContent = '※全面不透明の「背景」レイヤーでは外側の影・境界線が見えません。カラーオーバーレイや内側効果、または「サンプル図形」等の切り抜きレイヤーでお試しください。';
        wrap.appendChild(note);
      }

      for (const d of defs) {
        const cur = styles[d.id], card = document.createElement('div');
        const isFocus = focusStyleId === d.id;
        card.style.cssText = `border:1px solid ${isFocus ? 'var(--border-focus)' : 'var(--border-panel)'};padding:8px 10px;background:var(--bg-surface-header);`;
        const header = document.createElement('label'); header.style.cssText = 'display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!cur.enabled;
        cb.addEventListener('change', (e) => PE.Styles.updateStyle(doc, layer.id, d.id, { enabled: e.target.checked }, false));
        header.append(cb, document.createTextNode(d.label)); card.appendChild(header);

        const row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;font-size:11px;align-items:center;';
        const addNum = (lbl, key, min, max) => {
          const inp = document.createElement('input'); inp.type = 'number'; inp.className = 'opt-num-xs'; inp.min = min; inp.max = max; inp.value = cur[key];
          const applyVal = (raw) => {
            const p = parseInt(raw, 10);
            if (!Number.isNaN(p)) PE.Styles.updateStyle(doc, layer.id, d.id, { [key]: Utils.clamp(p, min, max) }, false);
          };
          inp.addEventListener('input', (e) => applyVal(e.target.value));
          inp.addEventListener('change', (e) => applyVal(e.target.value));
          const sp = document.createElement('span'); sp.textContent = lbl;
          sp.style.cursor = 'ew-resize';
          row.append(sp, inp);
        };
        const addCol = (lbl, key) => {
          const col = document.createElement('input'); col.type = 'color'; col.value = cur[key];
          col.addEventListener('input', (e) => PE.Styles.updateStyle(doc, layer.id, d.id, { [key]: e.target.value }, false));
          const sp = document.createElement('span'); sp.textContent = lbl;
          row.append(sp, col);
        };

        if ('color' in cur) addCol('色:', 'color');
        if ('startColor' in cur) addCol('開始色:', 'startColor');
        if ('endColor' in cur) addCol('終了色:', 'endColor');
        if ('size' in cur) addNum('サイズ:', 'size', 0, 100);
        if ('distance' in cur) addNum('距離:', 'distance', 0, 100);
        if ('angle' in cur) addNum('角度:', 'angle', -180, 180);
        if ('opacity' in cur) addNum('不透明度%:', 'opacity', 0, 100);

        if (row.childNodes.length > 0) card.appendChild(row);
        wrap.appendChild(card);
      }

      PE.UI.MenuBar.openModal(`レイヤースタイル: ${layer.name}`, wrap, [{
        label: '完了', className: 'btn-primary',
        onClick: () => { if (PE.History) PE.History.push(doc, `レイヤースタイル編集 (${layer.name})`); PE.UI.MenuBar.closeModal(); }
      }]);
    }

    _buildHistoryPanel() {
      const el = document.getElementById('panel-history'); if (!el) return;
      el.innerHTML = `<div id="history-list" class="history-list"></div><div class="layers-footer" style="justify-content:space-between;"><label class="opt-label" style="font-size:10px;" title="過去の状態に戻ってから別操作をしても元の履歴を保持"><input id="hist-nonlinear-chk" type="checkbox" ${PE.History?.allowNonLinear ? 'checked' : ''} /><span>非直線ヒストリー</span></label><div style="display:flex;gap:4px;"><button id="hist-btn-undo" class="opt-btn" type="button" style="height:21px;" title="取り消し (Ctrl+Z)">戻る</button><button id="hist-btn-redo" class="opt-btn" type="button" style="height:21px;" title="やり直し (Ctrl+Shift+Z)">進む</button></div></div>`;
      el.querySelector('#hist-nonlinear-chk').addEventListener('change', (e) => PE.History?.setNonLinear(e.target.checked));
      el.querySelector('#hist-btn-undo').addEventListener('click', () => PE.History.undo());
      el.querySelector('#hist-btn-redo').addEventListener('click', () => PE.History.redo());
    }

    _renderHistoryList() {
      const chk = document.getElementById('hist-nonlinear-chk');
      if (chk && PE.History) chk.checked = !!PE.History.allowNonLinear;
      const listEl = document.getElementById('history-list'); if (!listEl) return;
      listEl.innerHTML = '';
      const doc = PE.State.getActiveDocument(); if (!doc || !doc.history) return;
      doc.history.entries.forEach((entry, idx) => {
        const row = document.createElement('div');
        row.className = 'history-row' + (idx === doc.history.index ? ' active' : '') + (idx > doc.history.index ? ' future' : '');
        row.innerHTML = `<span class="tabular-nums" style="color:var(--text-muted);min-width:20px;">${idx + 1}.</span><span>${Utils.escapeHtml(entry.label)}</span>`;
        row.addEventListener('click', () => PE.History.jumpTo(doc, idx));
        listEl.appendChild(row);
      });
      listEl.scrollTop = listEl.scrollHeight;
    }

    _buildActionsPanel() {
      const batchInput = document.getElementById('hidden-batch-input');
      if (batchInput && !batchInput._boundBatch) {
        batchInput._boundBatch = true;
        batchInput.addEventListener('change', (e) => {
          if (e.target.files?.length > 0 && PE.Actions) {
            const fmt = PE.Preferences?.data.quickExportFormat || 'png';
            const mime = fmt === 'jpeg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
            PE.Actions.runBatchOnFiles(e.target.files, PE.Actions.activeActionId, mime, fmt);
            e.target.value = '';
          }
        });
      }
      this._renderActionsPanel();
    }

    _renderActionsPanel() {
      const el = document.getElementById('panel-actions');
      if (!el || !PE.Actions) return;
      const mgr = PE.Actions, active = mgr.getActiveAction();

      el.innerHTML = `
        <div style="padding:8px;display:flex;flex-direction:column;gap:6px;height:100%;overflow:hidden;">
          <div style="display:flex;gap:4px;">
            <select id="act-select" style="flex:1;"></select>
            <button id="act-new-btn" class="icon-btn" type="button" title="新規アクション">${PANEL_ICONS.add}</button>
            <button id="act-del-btn" class="icon-btn" type="button" title="削除">${PANEL_ICONS.trash}</button>
          </div>
          <div id="act-steps-list" style="flex:1;overflow-y:auto;border:1px solid var(--border-panel);background:var(--bg-input);padding:4px;"></div>
          <div style="display:flex;gap:4px;">
            <button id="act-rec-btn" class="opt-btn ${mgr.isRecording ? 'active' : ''}" type="button" style="flex:1;">${mgr.isRecording ? '記録停止' : '記録開始 (Rec)'}</button>
            <button id="act-play-btn" class="opt-btn" type="button" style="flex:1;">再生 (Play)</button>
          </div>
          <button id="act-batch-btn" class="opt-btn" type="button" style="width:100%;">複数画像へバッチ実行...</button>
        </div>
      `;

      const sel = el.querySelector('#act-select');
      for (const a of mgr.actions) {
        const o = document.createElement('option'); o.value = a.id; o.textContent = a.name;
        if (a.id === mgr.activeActionId) o.selected = true;
        sel.appendChild(o);
      }
      sel.addEventListener('change', (e) => { mgr.activeActionId = e.target.value; this._renderActionsPanel(); });

      const stepsEl = el.querySelector('#act-steps-list');
      if (!active || active.steps.length === 0) {
        stepsEl.innerHTML = `<div style="color:var(--text-muted);font-size:11px;padding:6px;">ステップがありません。「記録開始」を押してフィルターや色調補正を実行してください。</div>`;
      } else {
        active.steps.forEach((st, idx) => {
          const r = document.createElement('div');
          r.style.cssText = 'font-size:11px;padding:3px 6px;border-bottom:1px solid var(--border-subtle);';
          r.textContent = `${idx + 1}. [${st.type}] ${st.id}`;
          stepsEl.appendChild(r);
        });
      }

      el.querySelector('#act-new-btn').addEventListener('click', () => mgr.createAction());
      el.querySelector('#act-del-btn').addEventListener('click', () => { if (active) mgr.deleteAction(active.id); });
      el.querySelector('#act-rec-btn').addEventListener('click', () => mgr.toggleRecord());
      el.querySelector('#act-play-btn').addEventListener('click', () => mgr.playAction());
      el.querySelector('#act-batch-btn').addEventListener('click', () => document.getElementById('hidden-batch-input')?.click());
    }

    _buildChannelsPanel() {
      const el = document.getElementById('panel-ext-channels'); if (!el) return;
      el.innerHTML = `<div style="padding:8px;display:flex;flex-direction:column;gap:6px;"><div style="border:1px solid var(--border-panel);padding:6px 8px;background:var(--bg-surface-header);font-weight:700;">RGB 合成チャンネル</div><div style="border:1px solid var(--border-panel);padding:5px 8px;">レッド (R)</div><div style="border:1px solid var(--border-panel);padding:5px 8px;">グリーン (G)</div><div style="border:1px solid var(--border-panel);padding:5px 8px;">ブルー (B)</div><div class="ext-slot-box" style="margin:6px 0 0;"><div class="ext-title">CMYK / 特色チャンネル [拡張スロット]</div><div class="ext-desc">印刷用CMYK分版はネイティブ/ICC接続時に有効化されます。</div></div></div>`;
    }

    _buildIntegrationPanel() { this._renderIntegrationPanel(); }

    _renderIntegrationPanel() {
      const el = document.getElementById('panel-ext-timeline'); if (!el) return;
      const items = global.projectAssets ? global.projectAssets.getAssets() : [];
      el.innerHTML = `<div style="padding:8px;display:flex;flex-direction:column;gap:8px;height:100%;overflow:hidden;"><div style="display:flex;gap:6px;"><button id="integ-sync-doc" class="opt-btn" type="button" style="flex:1;">合成画像を登録</button><button id="integ-sync-layer" class="opt-btn" type="button" style="flex:1;">レイヤーを登録</button></div><div style="font-size:11px;color:var(--text-secondary);font-weight:600;">window.projectAssets 登録済み (${items.length}件)</div><div id="integ-assets-list" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:4px;"></div></div>`;
      el.querySelector('#integ-sync-doc').addEventListener('click', () => global.projectAssets?.syncActiveDocument());
      el.querySelector('#integ-sync-layer').addEventListener('click', () => global.projectAssets?.syncActiveLayer());
      const listEl = el.querySelector('#integ-assets-list');
      if (items.length === 0) { listEl.innerHTML = `<div style="color:var(--text-muted);font-size:11px;padding:8px;border:1px solid var(--border-panel);">登録済みアセットはありません。</div>`; return; }
      for (const item of items) {
        const card = document.createElement('div'); card.style.cssText = 'display:flex;align-items:center;gap:8px;padding:5px 6px;border:1px solid var(--border-panel);background:var(--bg-surface-header);';
        const img = document.createElement('img'); img.src = item.dataUrl; img.style.cssText = 'width:32px;height:24px;object-fit:contain;background:#1a1a1a;border:1px solid var(--border-control);';
        const info = document.createElement('div'); info.style.cssText = 'flex:1;min-width:0;';
        info.innerHTML = `<div style="font-size:11px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${Utils.escapeHtml(item.name)}</div><div class="tabular-nums" style="font-size:10px;color:var(--text-muted);">${Utils.escapeHtml(item.type)} | ${item.width}x${item.height}</div>`;
        card.append(img, info); listEl.appendChild(card);
      }
    }
  }

  PE.UI = PE.UI || {};
  PE.UI.Panels = new PanelsUI();
})(window);
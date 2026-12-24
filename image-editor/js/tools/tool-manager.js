// image-editor/js/tools/tool-manager.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  const RETOUCH_TOOLS = new Set([
    'clone-stamp', 'spot-healing', 'blur-tool', 'sharpen-tool', 'smudge-tool', 'dodge', 'burn', 'sponge'
  ]);

  const HANDLE_CURSORS = {
    tl: 'nwse-resize', br: 'nwse-resize',
    tr: 'nesw-resize', bl: 'nesw-resize',
    tc: 'ns-resize', bc: 'ns-resize',
    ml: 'ew-resize', mr: 'ew-resize',
    move: 'move', rotate: 'alias'
  };

  class SelectionEngine {
    ensure(doc) {
      if (!doc.selection) doc.selection = { active: false, maskCanvas: null, version: 0 };
      if (!doc.selection.maskCanvas || doc.selection.maskCanvas.width !== doc.width || doc.selection.maskCanvas.height !== doc.height) {
        const c = document.createElement('canvas'); c.width = doc.width; c.height = doc.height;
        doc.selection.maskCanvas = c;
        if (doc.selection.active) doc.selection.active = false;
      }
      return doc.selection;
    }

    commitMask(doc, newMaskCanvas, op = 'new', feather = 0) {
      const sel = this.ensure(doc), w = doc.width, h = doc.height;
      let processedNew = newMaskCanvas;
      if (feather > 0) {
        const fc = document.createElement('canvas'); fc.width = w; fc.height = h;
        const fCtx = fc.getContext('2d'); fCtx.filter = `blur(${feather}px)`; fCtx.drawImage(newMaskCanvas, 0, 0);
        processedNew = fc;
      }
      const curCtx = sel.maskCanvas.getContext('2d');
      if (op === 'new' || !sel.active) { curCtx.clearRect(0, 0, w, h); curCtx.drawImage(processedNew, 0, 0); }
      else if (op === 'add') { curCtx.globalCompositeOperation = 'source-over'; curCtx.drawImage(processedNew, 0, 0); }
      else if (op === 'subtract') { curCtx.globalCompositeOperation = 'destination-out'; curCtx.drawImage(processedNew, 0, 0); curCtx.globalCompositeOperation = 'source-over'; }
      else if (op === 'intersect') { curCtx.globalCompositeOperation = 'destination-in'; curCtx.drawImage(processedNew, 0, 0); curCtx.globalCompositeOperation = 'source-over'; }
      sel.active = this._hasAnySelectedPixels(sel.maskCanvas); sel.version++;
      if (sel.active) this._saveLastMask(doc, sel.maskCanvas);
      Events.emit('selection:changed', { doc, selection: sel });
    }

    selectAll(doc) {
      if (!doc) return;
      const c = document.createElement('canvas'); c.width = doc.width; c.height = doc.height;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, doc.width, doc.height);
      this.commitMask(doc, c, 'new', 0);
    }

    deselect(doc) {
      if (!doc || !doc.selection) return;
      if (doc.selection.active && doc.selection.maskCanvas) this._saveLastMask(doc, doc.selection.maskCanvas);
      doc.selection.maskCanvas?.getContext('2d').clearRect(0, 0, doc.width, doc.height);
      doc.selection.active = false; doc.selection.version++;
      Events.emit('selection:changed', { doc, selection: doc.selection });
    }

    reselect(doc) { if (doc && doc._lastSelectionMask) this.commitMask(doc, doc._lastSelectionMask, 'new', 0); }

    inverse(doc) {
      if (!doc) return;
      const sel = this.ensure(doc);
      const c = document.createElement('canvas'); c.width = doc.width; c.height = doc.height;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, doc.width, doc.height);
      if (sel.active) { ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(sel.maskCanvas, 0, 0); }
      this.commitMask(doc, c, 'new', 0);
    }

    _saveLastMask(doc, srcCanvas) {
      const copy = document.createElement('canvas'); copy.width = srcCanvas.width; copy.height = srcCanvas.height;
      copy.getContext('2d').drawImage(srcCanvas, 0, 0); doc._lastSelectionMask = copy;
    }

    _hasAnySelectedPixels(canvas) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 3; i < data.length; i += 16) if (data[i] >= 128) return true;
      for (let i = 3; i < data.length; i += 4) if (data[i] >= 128) return true;
      return false;
    }

    getSelectionBounds(doc) {
      const sel = doc?.selection;
      if (!sel || !sel.active || !sel.maskCanvas) return null;
      const w = doc.width, h = doc.height, data = sel.maskCanvas.getContext('2d').getImageData(0, 0, w, h).data;
      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] >= 128) {
          if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
      return maxX < minX ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
    }
  }

  class ToolManager {
    constructor() {
      this.canvasEl = null; this.stageEl = null;
      this.selEngine = new SelectionEngine();
      this.isSpacePanning = false; this.dragState = null; this.polySession = null;
      this._lastBrushDocPt = null; this._lastTelemetryTime = 0;
    }

    init() {
      this.canvasEl = document.getElementById('main-canvas');
      this.stageEl = document.getElementById('canvas-stage');
      if (!this.canvasEl || !this.stageEl) return;

      if (PE.Dialogs && !PE.Dialogs._inited) { PE.Dialogs._inited = true; PE.Dialogs.init(); }
      PE.Retouch?.ensureDefaults?.();

      this.canvasEl.addEventListener('pointerdown', (e) => this._onPointerDown(e));
      global.addEventListener('pointermove', (e) => this._onPointerMove(e));
      global.addEventListener('pointerup', (e) => this._onPointerUp(e));
      this.canvasEl.addEventListener('pointerleave', () => this._onCanvasLeave());
      this.canvasEl.addEventListener('dblclick', () => this._onDoubleClick());
      this.canvasEl.addEventListener('wheel', (e) => this._onWheel(e), { passive: false });
      this._bindRulerGuideCreation();

      Events.on('tool:changed', ({ toolId }) => {
        const doc = PE.State.getActiveDocument();
        if (PE.Transform?.isActive(doc) && toolId !== 'move') PE.Transform.commit();
        this._cancelPolySession();
        this._lastBrushDocPt = null;
        if (toolId === 'crop' && PE.Crop) PE.Crop.start();
        else if (PE.Crop?.session) PE.Crop.cancel();
        if (toolId === 'pen') {
          Events.emit('status:notice', { message: 'ペン: クリックで頂点 / ドラッグで曲線 / Shift:45° / Enter:選択化' });
        }
        this._updateCursor();
      });

      Events.on('document:activated', ({ doc }) => {
        if (PE.Transform?.session && (!doc || PE.Transform.session.docId !== doc.id)) PE.Transform.cancel();
        if (PE.Crop?.session && (!doc || PE.Crop.session.docId !== doc.id)) PE.Crop.cancel();
      });

      Events.on('action:trigger', (payload) => this._handleAction(payload));
      this._bindContextTaskBar();
      this._updateCursor();
    }

    getSelectedLayers(doc = PE.State.getActiveDocument()) {
      if (!doc) return [];
      const ids = Array.isArray(doc.selectedLayerIds) ? doc.selectedLayerIds : [];
      const valid = ids.map((id) => doc.layers.find((l) => l.id === id)).filter(Boolean);
      if (valid.length > 0) return valid;
      const active = PE.State.getActiveLayer(doc);
      return active ? [active] : [];
    }

    _bindRulerGuideCreation() {
      const startGuide = (orientation, e) => {
        const doc = PE.State.getActiveDocument(); if (!doc || !PE.Guides) return;
        const { sx, sy } = this._getStageCoords(e), docPt = PE.Renderer.screenToDoc(doc, sx, sy);
        this.dragState = { tool: 'guide-drag', guide: PE.Guides.addGuide(doc, orientation, orientation === 'h' ? docPt.y : docPt.x) };
      };
      document.getElementById('ruler-top')?.addEventListener('pointerdown', (e) => startGuide('h', e));
      document.getElementById('ruler-left')?.addEventListener('pointerdown', (e) => startGuide('v', e));
    }

    setSpacePanning(active) {
      if (this.isSpacePanning === active) return;
      this.isSpacePanning = active; this._updateCursor(); PE.Renderer.requestRender();
    }

    cancelCurrentInteraction() {
      const doc = PE.State.getActiveDocument();
      if (PE.Transform?.isActive(doc)) { PE.Transform.cancel(); return; }
      if (PE.Crop?.session) { PE.Crop.cancel(); PE.State.setActiveTool('move'); return; }
      this._cancelPolySession();
      if (PE.Paint?.activeStroke) PE.Paint.cancelStroke();
      if (doc) { doc._dragPreview = null; doc._penCursorPt = null; PE.Renderer.requestRender(); }
      this.dragState = null;
    }

    confirmPolySession() {
      const doc = PE.State.getActiveDocument();
      if (PE.Transform?.isActive(doc)) { PE.Transform.commit(); return; }
      if (PE.Crop?.session) { PE.Crop.commit(); return; }
      if (PE.State.activeTool === 'pen' && PE.Vector?.getActivePath(doc)) {
        const mode = PE.State.toolOptions.pen?.mode || 'path';
        if (mode === 'shape') PE.Vector.createShapeFromActivePath(doc);
        else if (mode === 'pixel') { PE.Vector.fillActivePath(doc); PE.Vector.deleteActivePath(doc); }
        else if (PE.Vector.pathToSelection(doc)) PE.Vector.deleteActivePath(doc);
        return;
      }
      if (this.polySession) this._finishPolySession();
    }

    popPolyPoint() {
      if (PE.State.activeTool === 'pen' && PE.Vector) {
        const doc = PE.State.getActiveDocument(), path = PE.Vector.getActivePath(doc);
        if (path && path.points.length > 0) {
          path.points.pop();
          if (path.points.length === 0) PE.Vector.deleteActivePath(doc); else PE.Renderer.requestRender();
        }
        return;
      }
      if (!this.polySession || this.polySession.points.length <= 1) return;
      this.polySession.points.pop();
      if (this.polySession.nodes?.length > 1) this.polySession.nodes.pop();
      const doc = PE.State.getActiveDocument();
      if (doc?._dragPreview) { doc._dragPreview.points = this.polySession.points; doc._dragPreview.nodes = this.polySession.nodes; PE.Renderer.requestRender(); }
    }

    _bindContextTaskBar() {
      document.getElementById('context-task-bar')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]'); if (!btn) return;
        const a = btn.dataset.action;
        if (a === 'fit-screen') PE.Renderer.fitToScreen();
        else if (a === 'actual-size') PE.Renderer.actualSize();
        else if (a === 'mirror-view') PE.Renderer.toggleMirrorView();
        else if (a === 'reset-rotation') PE.Renderer.resetRotation();
        else if (a === 'free-transform') PE.Transform?.start();
        else if (a === 'select-deselect') { const d = PE.State.getActiveDocument(); if (d) this.selEngine.deselect(d); }
        else if (a === 'ext-gen-fill') Events.emit('extension:slot-requested', { slot: 'ai', source: '生成塗りつぶし' });
      });
    }

    _getStageCoords(e) { const r = this.stageEl.getBoundingClientRect(); return { sx: e.clientX - r.left, sy: e.clientY - r.top }; }
    _getEffectiveTool() { return this.isSpacePanning ? 'hand' : PE.State.activeTool; }

    _resolveSelectionOperation(e) {
      const base = PE.State.toolOptions.selection?.operation || 'new';
      if (e.shiftKey && e.altKey) return 'intersect';
      if (e.shiftKey) return 'add';
      if (e.altKey) return 'subtract';
      return base;
    }

    _hitTestMoveBoxHandle(doc, docPt) {
      if (!PE.State.toolOptions.move?.showTransformControls) return null;
      const layer = PE.State.getActiveLayer(doc);
      if (!layer || layer.type === 'group' || !PE.Renderer.isLayerVisible(doc, layer)) return null;
      const hitR = 12 / doc.viewport.zoom, x = layer.x, y = layer.y, w = layer.width, h = layer.height;
      for (const [id, hx, hy] of [['tl', x, y], ['tc', x + w / 2, y], ['tr', x + w, y], ['mr', x + w, y + h / 2], ['br', x + w, y + h], ['bc', x + w / 2, y + h], ['bl', x, y + h], ['ml', x, y + h / 2]]) {
        if (Math.hypot(docPt.x - hx, docPt.y - hy) <= hitR) return id;
      }
      return null;
    }

    _onCanvasLeave() {
      const doc = PE.State.getActiveDocument();
      if (doc && doc._brushCursorPt) { doc._brushCursorPt = null; PE.Renderer.requestRender(); }
    }

    _onPointerDown(e) {
      const doc = PE.State.getActiveDocument(); if (!doc) return;
      const tool = e.button === 1 ? 'hand' : this._getEffectiveTool();
      if (e.button !== 0 && e.button !== 1) return;
      const { sx, sy } = this._getStageCoords(e), docPt = PE.Renderer.screenToDoc(doc, sx, sy);

      if (tool === 'hand') { this.dragState = { tool: 'hand', startSx: sx, startSy: sy, origPanX: doc.viewport.panX, origPanY: doc.viewport.panY }; this._updateCursor(true); return; }
      if (PE.Transform?.isActive(doc)) { if (PE.Transform.beginDrag(docPt, doc.viewport.zoom)) this.dragState = { tool: 'transform-session' }; return; }

      if (tool === 'move') {
        if (this._hitTestMoveBoxHandle(doc, docPt) && PE.Transform) {
          if (PE.Transform.start(doc) && PE.Transform.beginDrag(docPt, doc.viewport.zoom)) this.dragState = { tool: 'transform-session' };
          return;
        }
        const gHit = PE.Guides?.hitTestGuide(doc, docPt, doc.viewport.zoom);
        if (gHit) { this.dragState = { tool: 'guide-drag', guide: gHit }; return; }
        this._startMoveDrag(doc, docPt, e);
        return;
      }

      if (tool === 'ruler-tool' && PE.Measure) { this.dragState = { tool: 'ruler-tool', startPt: docPt }; PE.Measure.setRuler(doc, docPt.x, docPt.y, docPt.x, docPt.y); return; }
      if (tool === 'color-sampler' && PE.Measure) { PE.Measure.addSampler(doc, docPt); return; }
      if (tool === 'crop' && PE.Crop) { PE.Crop.start(doc); if (PE.Crop.beginDrag(docPt, doc.viewport.zoom)) this.dragState = { tool: 'crop-session' }; return; }

      if (tool === 'pen' && PE.Vector) {
        const penCfg = PE.State.toolOptions.pen || { mode: 'path', autoAddDelete: true };
        const handleHit = PE.Vector.hitTestHandle(doc, docPt, doc.viewport.zoom);
        if (handleHit) { this.dragState = { tool: 'pen-move-handle', hit: handleHit }; return; }

        const anchorHit = PE.Vector.hitTestAnchor(doc, docPt, doc.viewport.zoom);
        if (anchorHit) {
          if (e.altKey) { PE.Vector.removeOrResetAnchor(doc, anchorHit, e.shiftKey); return; }
          if (!anchorHit.path.closed && anchorHit.index === 0 && anchorHit.path.points.length >= 3) {
            anchorHit.path.closed = true;
            if (penCfg.mode === 'shape') { PE.Vector.createShapeFromActivePath(doc); return; }
            if (penCfg.mode === 'pixel') { PE.Vector.fillActivePath(doc); PE.Vector.deleteActivePath(doc); return; }
            Events.emit('paths:changed', { doc }); PE.Renderer.requestRender(); return;
          }
          this.dragState = { tool: 'pen-move-anchor', anchor: anchorHit.point, origPt: { x: anchorHit.point.x, y: anchorHit.point.y } };
          return;
        }

        if (penCfg.autoAddDelete || e.ctrlKey || e.metaKey || PE.Vector.getActivePath(doc)?.closed) {
          const inserted = PE.Vector.insertAnchorOnSegment(doc, docPt, doc.viewport.zoom);
          if (inserted) { this.dragState = { tool: 'pen-move-anchor', anchor: inserted, origPt: { x: inserted.x, y: inserted.y } }; return; }
        }

        let targetPt = docPt;
        const curPath = PE.Vector.getActivePath(doc);
        if (e.shiftKey && curPath && !curPath.closed && curPath.points.length > 0) {
          targetPt = PE.Vector.snapAngle45(curPath.points[curPath.points.length - 1], docPt);
        }
        const anchor = PE.Vector.addAnchor(doc, targetPt);
        this.dragState = { tool: 'pen-drag-handle', anchor };
        PE.Renderer.requestRender();
        return;
      }

      if (tool === 'shape' && PE.Vector) { this.dragState = { tool: 'shape-create', startPt: docPt, curPt: docPt }; return; }
      if (tool === 'text' && PE.Text) {
        const al = PE.State.getActiveLayer(doc);
        if (al && al.type === 'text' && docPt.x >= al.x && docPt.x <= al.x + al.width && docPt.y >= al.y && docPt.y <= al.y + al.height) PE.Text.openEditDialog(doc, al);
        else PE.Text.openCreateDialog(doc, docPt);
        return;
      }

      if (RETOUCH_TOOLS.has(tool) && PE.Retouch) {
        if (tool === 'clone-stamp' && e.altKey) { PE.Retouch.setCloneSource(doc, docPt); return; }
        if (PE.Retouch.beginStroke(doc, tool, docPt)) this.dragState = { tool: 'retouch-stroke' };
        return;
      }

      if (tool === 'lasso-poly' || tool === 'lasso-magnet') { this._handlePolyPointerDown(doc, tool, docPt, e); return; }
      if (tool === 'zoom') { this.dragState = { tool: 'zoom', mode: e.altKey ? (PE.State.toolOptions.zoom.mode === 'in' ? 'out' : 'in') : PE.State.toolOptions.zoom.mode, startSx: sx, startSy: sy, startZoom: doc.viewport.zoom, moved: false }; return; }
      if (tool === 'rotate') {
        const cx = (PE.Renderer.viewWidth || 1) / 2 + doc.viewport.panX, cy = (PE.Renderer.viewHeight || 1) / 2 + doc.viewport.panY;
        this.dragState = { tool: 'rotate', cx, cy, startAngle: Math.atan2(sy - cy, sx - cx), origRotation: doc.viewport.rotation };
        return;
      }
      if (tool === 'eyedropper' || ((tool === 'brush' || tool === 'pencil') && e.altKey)) {
        if (PE.Paint) { const setAsBg = tool === 'eyedropper' && e.altKey; PE.Paint.pickColor(doc, docPt, setAsBg); this.dragState = { tool: 'eyedropper', setAsBg }; }
        return;
      }
      if (tool === 'brush' || tool === 'pencil' || tool === 'eraser') {
        if (PE.Paint?.beginStroke(doc, tool, docPt, { shiftLineFrom: e.shiftKey ? this._lastBrushDocPt : null })) this.dragState = { tool: 'paint-stroke', paintTool: tool };
        return;
      }
      if (tool === 'eraser-magic') { PE.Paint?.magicErase(doc, docPt); return; }
      if (tool === 'paint-bucket') { PE.Paint?.paintBucketFill(doc, docPt); return; }
      if (tool === 'gradient') { this.dragState = { tool: 'gradient', startPt: docPt, endPt: docPt }; doc._dragPreview = { type: 'line', x1: docPt.x, y1: docPt.y, x2: docPt.x, y2: docPt.y }; PE.Renderer.requestRender(); return; }
      if (tool === 'marquee-row' || tool === 'marquee-col') { this.dragState = { tool, op: this._resolveSelectionOperation(e), docPt }; return; }
      if (tool === 'marquee-rect' || tool === 'marquee-ellipse') {
        const s = PE.State.toolOptions.selection || {};
        this.dragState = { tool, op: this._resolveSelectionOperation(e), startPt: docPt, curPt: docPt, style: s.marqueeStyle || 'normal', fixedW: s.width || 100, fixedH: s.height || 100 };
        return;
      }
      if (tool === 'lasso') { this.dragState = { tool: 'lasso', op: this._resolveSelectionOperation(e), points: [docPt] }; doc._dragPreview = { type: 'polyline', points: this.dragState.points }; PE.Renderer.requestRender(); return; }
      if (tool === 'select-object') { this.dragState = { tool: 'select-object', mode: PE.State.toolOptions.selection?.objectMode || 'rect', op: this._resolveSelectionOperation(e), startPt: docPt, points: [docPt] }; return; }
      if (tool === 'select-quick') {
        const s = PE.State.toolOptions.selection || {}, op = e.altKey ? 'subtract' : (s.operation === 'subtract' ? 'subtract' : 'add'), radius = Math.max(2, (s.quickBrushSize || 20) / 2);
        this.dragState = { tool: 'select-quick', op: s.operation === 'new' && !e.shiftKey && !e.altKey ? 'new' : op, radius, points: [docPt], accumMask: this._createBlankMask(doc) };
        this._sampleQuickBrushAt(doc, docPt, radius, this.dragState.accumMask); doc._dragPreview = { type: 'brush-stroke', points: [docPt], radius }; PE.Renderer.requestRender(); return;
      }
      if (tool === 'select-wand') this._runMagicWand(doc, docPt, this._resolveSelectionOperation(e));
    }

    _onPointerMove(e) {
      const doc = PE.State.getActiveDocument(); if (!doc) return;
      const { sx, sy } = this._getStageCoords(e), docPt = PE.Renderer.screenToDoc(doc, sx, sy);
      this._updateCursorTelemetry(doc, docPt, !!this.dragState);

      const curTool = this._getEffectiveTool();
      const isBrush = !(PE.Transform?.isActive(doc)) && (curTool === 'brush' || curTool === 'pencil' || curTool === 'eraser' || curTool === 'select-quick' || RETOUCH_TOOLS.has(curTool));
      const inside = sx >= 0 && sy >= 0 && sx <= (PE.Renderer.viewWidth || 0) && sy <= (PE.Renderer.viewHeight || 0);
      if (isBrush && inside) { doc._brushCursorPt = docPt; if (!this.dragState) PE.Renderer.requestRender(); }
      else if (doc._brushCursorPt) { doc._brushCursorPt = null; if (!this.dragState) PE.Renderer.requestRender(); }

      if (!this.dragState && inside) {
        if (PE.Transform?.isActive(doc)) this.canvasEl.style.cursor = HANDLE_CURSORS[PE.Transform.hitTest(docPt, doc.viewport.zoom)] || 'default';
        else if (curTool === 'move') {
          const hHit = this._hitTestMoveBoxHandle(doc, docPt), gHit = !hHit && PE.Guides ? PE.Guides.hitTestGuide(doc, docPt, doc.viewport.zoom) : null;
          this.canvasEl.style.cursor = hHit ? (HANDLE_CURSORS[hHit] || 'default') : gHit ? (gHit.orientation === 'v' ? 'ew-resize' : 'ns-resize') : 'default';
        }
      }

      if (curTool === 'pen' && PE.Vector && !this.dragState) {
        const curPath = PE.Vector.getActivePath(doc);
        if (e.shiftKey && curPath && !curPath.closed && curPath.points.length > 0) {
          doc._penCursorPt = PE.Vector.snapAngle45(curPath.points[curPath.points.length - 1], docPt);
        } else {
          doc._penCursorPt = docPt;
        }
        if (PE.State.toolOptions.pen?.rubberBand) PE.Renderer.requestRender();
      }
      if (this.polySession) {
        if (this.polySession.tool === 'lasso-magnet') this._onMagnetMove(doc, docPt);
        if (doc._dragPreview) { doc._dragPreview.cursorPt = docPt; PE.Renderer.requestRender(); }
      }

      if (!this.dragState) return;
      const ds = this.dragState;

      if (ds.tool === 'paint-stroke') { PE.Paint?.moveStroke(docPt); return; }
      if (ds.tool === 'retouch-stroke') { PE.Retouch?.moveStroke(docPt); return; }
      if (ds.tool === 'transform-session') { PE.Transform.moveDrag(docPt, e); return; }
      if (ds.tool === 'crop-session') { PE.Crop.moveDrag(docPt, e); return; }
      if (ds.tool === 'guide-drag') { ds.guide.pos = Math.round(ds.guide.orientation === 'v' ? docPt.x : docPt.y); PE.Renderer.requestRender(); return; }
      if (ds.tool === 'ruler-tool' && PE.Measure) { const ep = e.shiftKey ? this._snapAngle45(ds.startPt, docPt) : docPt; PE.Measure.setRuler(doc, ds.startPt.x, ds.startPt.y, ep.x, ep.y); return; }
      if (ds.tool === 'pen-move-handle' && PE.Vector) { PE.Vector.moveHandle(ds.hit, docPt, e.altKey, e.shiftKey); return; }
      if (ds.tool === 'pen-move-anchor' && PE.Vector) {
        const pt = (e.shiftKey && ds.origPt) ? PE.Vector.snapAngle45(ds.origPt, docPt) : docPt;
        ds.anchor.x = pt.x; ds.anchor.y = pt.y; PE.Renderer.requestRender(); return;
      }
      if (ds.tool === 'pen-drag-handle' && PE.Vector) { PE.Vector.updateLastAnchorHandles(ds.anchor, docPt, e.shiftKey); return; }

      if (ds.tool === 'shape-create') {
        let p1 = { ...docPt };
        if (e.shiftKey) { const dx = p1.x - ds.startPt.x, dy = p1.y - ds.startPt.y, side = Math.max(Math.abs(dx), Math.abs(dy)); p1 = { x: ds.startPt.x + (dx >= 0 ? side : -side), y: ds.startPt.y + (dy >= 0 ? side : -side) }; }
        ds.curPt = p1;
        const st = PE.State.toolOptions.shape?.shapeType;
        doc._dragPreview = st === 'line' ? { type: 'line', x1: ds.startPt.x, y1: ds.startPt.y, x2: p1.x, y2: p1.y } : { type: st === 'ellipse' ? 'ellipse' : 'rect', x: Math.min(ds.startPt.x, p1.x), y: Math.min(ds.startPt.y, p1.y), w: Math.abs(p1.x - ds.startPt.x), h: Math.abs(p1.y - ds.startPt.y) };
        PE.Renderer.requestRender(); return;
      }
      if (ds.tool === 'eyedropper') { PE.Paint?.pickColor(doc, docPt, ds.setAsBg); return; }
      if (ds.tool === 'gradient') { ds.endPt = e.shiftKey ? this._snapAngle45(ds.startPt, docPt) : { ...docPt }; doc._dragPreview = { type: 'line', x1: ds.startPt.x, y1: ds.startPt.y, x2: ds.endPt.x, y2: ds.endPt.y }; PE.Renderer.requestRender(); return; }
      if (ds.tool === 'hand') { doc.viewport.panX = ds.origPanX + (sx - ds.startSx); doc.viewport.panY = ds.origPanY + (sy - ds.startSy); Events.emit('viewport:changed', { doc }); PE.Renderer.requestRender(); return; }
      if (ds.tool === 'zoom') { const dx = sx - ds.startSx; if (Math.abs(dx) > 4) ds.moved = true; if (ds.moved && PE.State.toolOptions.zoom.scrubZoom) PE.Renderer.zoomAt(doc, ds.startZoom * Math.pow(1.01, dx), ds.startSx, ds.startSy); return; }
      if (ds.tool === 'rotate') { let deg = ds.origRotation + Utils.radToDeg(Math.atan2(sy - ds.cy, sx - ds.cx) - ds.startAngle); if (e.shiftKey) deg = Math.round(deg / 15) * 15; doc.viewport.rotation = Utils.normalizeAngle(deg); Events.emit('viewport:changed', { doc }); PE.Renderer.requestRender(); return; }
      if (ds.tool === 'move') {
        let dx = Math.round(docPt.x - ds.startPt.x), dy = Math.round(docPt.y - ds.startPt.y);
        if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        else if (PE.Guides && ds.targets.length === 1 && doc.snap) {
          const t = ds.targets[0], sn = PE.Guides.snapRect(doc, t.origX + dx, t.origY + dy, t.layer.width, t.layer.height);
          dx = sn.x - t.origX; dy = sn.y - t.origY;
        }
        for (const item of ds.targets) { item.layer.x = item.origX + dx; item.layer.y = item.origY + dy; }
        ds.moved = dx !== 0 || dy !== 0; PE.Renderer.requestRender(); return;
      }
      if (ds.tool === 'marquee-row' || ds.tool === 'marquee-col') { ds.docPt = docPt; return; }
      if (ds.tool === 'marquee-rect' || ds.tool === 'marquee-ellipse') { ds.curPt = docPt; const r = this._computeMarqueeRect(ds, e); doc._dragPreview = { type: ds.tool === 'marquee-ellipse' ? 'ellipse' : 'rect', x: r.x, y: r.y, w: r.w, h: r.h }; PE.Renderer.requestRender(); return; }
      if (ds.tool === 'lasso') { const last = ds.points[ds.points.length - 1]; if (Math.hypot(docPt.x - last.x, docPt.y - last.y) >= 2) { ds.points.push(docPt); doc._dragPreview = { type: 'polyline', points: ds.points }; PE.Renderer.requestRender(); } return; }
      if (ds.tool === 'select-object') {
        if (ds.mode === 'rect') { ds.rect = { x: Math.min(ds.startPt.x, docPt.x), y: Math.min(ds.startPt.y, docPt.y), w: Math.abs(docPt.x - ds.startPt.x), h: Math.abs(docPt.y - ds.startPt.y) }; doc._dragPreview = { type: 'rect', ...ds.rect }; }
        else { ds.points.push(docPt); doc._dragPreview = { type: 'polyline', points: ds.points }; }
        PE.Renderer.requestRender(); return;
      }
      if (ds.tool === 'select-quick') {
        const last = ds.points[ds.points.length - 1];
        if (Math.hypot(docPt.x - last.x, docPt.y - last.y) >= Math.max(2, ds.radius * 0.35)) {
          ds.points.push(docPt); this._sampleQuickBrushAt(doc, docPt, ds.radius, ds.accumMask); doc._dragPreview = { type: 'brush-stroke', points: [docPt], radius: ds.radius }; PE.Renderer.requestRender();
        }
      }
    }

    _onPointerUp(e) {
      if (!this.dragState) return;
      const doc = PE.State.getActiveDocument(), ds = this.dragState;
      this.dragState = null; this._updateCursor(false);
      if (!doc) return;
      doc._dragPreview = null;

      if (ds.tool === 'paint-stroke') { if (PE.Paint) this._lastBrushDocPt = PE.Paint.endStroke(); return; }
      if (ds.tool === 'retouch-stroke') { PE.Retouch?.endStroke(); return; }
      if (ds.tool === 'transform-session') { PE.Transform.endDrag(); return; }
      if (ds.tool === 'crop-session') { PE.Crop.endDrag(); return; }
      if (ds.tool === 'guide-drag') {
        const g = ds.guide;
        if ((g.orientation === 'v' && (g.pos < 0 || g.pos > doc.width)) || (g.orientation === 'h' && (g.pos < 0 || g.pos > doc.height))) doc.guides = doc.guides.filter((x) => x.id !== g.id);
        PE.Renderer.requestRender(); return;
      }
      if (['ruler-tool', 'pen-move-handle', 'pen-move-anchor', 'pen-drag-handle', 'eyedropper'].includes(ds.tool)) return;
      if (ds.tool === 'shape-create') { PE.Vector?.createShapeLayer(doc, ds.startPt, ds.curPt); PE.Renderer.requestRender(); return; }
      if (ds.tool === 'gradient') { PE.Paint?.applyGradient(doc, ds.startPt, ds.endPt); PE.Renderer.requestRender(); return; }
      if (ds.tool === 'zoom') { if (!ds.moved) PE.Renderer.zoomAt(doc, doc.viewport.zoom * (ds.mode === 'in' ? 1.5 : 1 / 1.5), ds.startSx, ds.startSy); return; }
      if (ds.tool === 'move') {
        PE.Guides?.clearSnapLines();
        if (ds.moved) { doc.dirty = true; if (PE.History) PE.History.push(doc, 'レイヤー移動'); Events.emit('layers:changed', { doc }); }
        PE.Renderer.requestRender(); return;
      }

      const feather = PE.State.toolOptions.selection?.feather || 0;
      if (ds.tool === 'marquee-row' || ds.tool === 'marquee-col') {
        const c = this._createBlankMask(doc), ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff';
        if (ds.tool === 'marquee-row') ctx.fillRect(0, Utils.clamp(Math.floor(ds.docPt.y), 0, doc.height - 1), doc.width, 1);
        else ctx.fillRect(Utils.clamp(Math.floor(ds.docPt.x), 0, doc.width - 1), 0, 1, doc.height);
        this.selEngine.commitMask(doc, c, ds.op, feather); return;
      }
      if (ds.tool === 'marquee-rect' || ds.tool === 'marquee-ellipse') {
        const r = this._computeMarqueeRect(ds, e);
        if (r.w < 1 || r.h < 1) { if (ds.op === 'new') this.selEngine.deselect(doc); else PE.Renderer.requestRender(); return; }
        const c = this._createBlankMask(doc), ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff';
        if (ds.tool === 'marquee-rect') ctx.fillRect(Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h));
        else { ctx.beginPath(); ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2); ctx.fill(); }
        this.selEngine.commitMask(doc, c, ds.op, feather); return;
      }
      if (ds.tool === 'lasso') {
        if (ds.points.length < 3) { if (ds.op === 'new') this.selEngine.deselect(doc); else PE.Renderer.requestRender(); return; }
        const c = this._createBlankMask(doc), ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(ds.points[0].x, ds.points[0].y);
        for (let i = 1; i < ds.points.length; i++) ctx.lineTo(ds.points[i].x, ds.points[i].y);
        ctx.closePath(); ctx.fill(); this.selEngine.commitMask(doc, c, ds.op, feather); return;
      }
      if (ds.tool === 'select-object') { this._runObjectSelect(doc, ds); return; }
      if (ds.tool === 'select-quick') this.selEngine.commitMask(doc, ds.accumMask, ds.op, 0);
    }

    _onDoubleClick() {
      const doc = PE.State.getActiveDocument();
      if (PE.Transform?.isActive(doc)) { PE.Transform.commit(); return; }
      if (PE.Crop?.session) { PE.Crop.commit(); return; }
      if (this.polySession) this._finishPolySession();
    }

    _onWheel(e) {
      e.preventDefault();
      const doc = PE.State.getActiveDocument(); if (!doc) return;
      const { sx, sy } = this._getStageCoords(e);
      PE.Renderer.zoomAt(doc, doc.viewport.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), sx, sy);
    }

    _snapAngle45(p0, p1) {
      const dx = p1.x - p0.x, dy = p1.y - p0.y, dist = Math.hypot(dx, dy), ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
      return { x: p0.x + Math.cos(ang) * dist, y: p0.y + Math.sin(ang) * dist };
    }

    _startMoveDrag(doc, docPt, e = {}) {
      const moveOpts = PE.State.toolOptions.move || {};
      let selected = this.getSelectedLayers(doc);
      if (moveOpts.autoSelect) {
        const hit = this._hitTestLayer(doc, docPt.x, docPt.y);
        if (hit) {
          const picked = (moveOpts.autoSelectMode === 'group' && hit.parentId) ? (doc.layers.find((l) => l.id === hit.parentId) || hit) : hit;
          const alreadySelected = selected.some((l) => l.id === picked.id);
          if (e.shiftKey) {
            const ids = new Set(selected.map((l) => l.id));
            if (ids.has(picked.id) && ids.size > 1) ids.delete(picked.id); else ids.add(picked.id);
            doc.selectedLayerIds = [...ids];
            doc.activeLayerId = picked.id;
            selected = this.getSelectedLayers(doc);
            Events.emit('layers:changed', { doc });
          } else if (!alreadySelected) {
            doc.activeLayerId = picked.id;
            doc.selectedLayerIds = [picked.id];
            selected = [picked];
            Events.emit('layers:changed', { doc });
          }
        }
      }
      const seen = new Set(), targets = [];
      for (const layer of selected) {
        if (layer.type === 'group') {
          for (const c of doc.layers) {
            if (c.parentId === layer.id && !seen.has(c.id) && !c.locked?.all && !c.locked?.position) {
              seen.add(c.id); targets.push({ layer: c, origX: c.x, origY: c.y });
            }
          }
        } else if (!seen.has(layer.id) && !layer.locked?.all && !layer.locked?.position) {
          seen.add(layer.id); targets.push({ layer, origX: layer.x, origY: layer.y });
        }
      }
      if (targets.length > 0) this.dragState = { tool: 'move', startPt: docPt, targets, moved: false };
    }

    _hitTestLayer(doc, dx, dy) {
      for (let i = doc.layers.length - 1; i >= 0; i--) {
        const l = doc.layers[i];
        if (l.type === 'group' || l.type === 'adjustment' || !PE.Renderer.isLayerVisible(doc, l)) continue;
        const lx = Math.floor(dx - l.x), ly = Math.floor(dy - l.y);
        if (lx >= 0 && ly >= 0 && lx < l.width && ly < l.height && l.canvas.getContext('2d').getImageData(lx, ly, 1, 1).data[3] > 10) return l;
      }
      return null;
    }

    _computeMarqueeRect(ds, e) {
      if (ds.style === 'fixedSize') return { x: ds.curPt.x, y: ds.curPt.y, w: Math.max(1, ds.fixedW), h: Math.max(1, ds.fixedH) };
      let dx = ds.curPt.x - ds.startPt.x, dy = ds.curPt.y - ds.startPt.y;
      if (ds.style === 'fixedRatio') {
        const ratio = ds.fixedW / Math.max(0.01, ds.fixedH);
        if (Math.abs(dx) / ratio > Math.abs(dy)) dy = (dy >= 0 ? 1 : -1) * (Math.abs(dx) / ratio);
        else dx = (dx >= 0 ? 1 : -1) * (Math.abs(dy) * ratio);
      } else if (e.shiftKey) {
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        dx = (dx >= 0 ? 1 : -1) * side; dy = (dy >= 0 ? 1 : -1) * side;
      }
      let x = dx >= 0 ? ds.startPt.x : ds.startPt.x + dx, y = dy >= 0 ? ds.startPt.y : ds.startPt.y + dy, w = Math.abs(dx), h = Math.abs(dy);
      if (e.altKey) { x = ds.startPt.x - w; y = ds.startPt.y - h; w *= 2; h *= 2; }
      return { x, y, w, h };
    }

    _handlePolyPointerDown(doc, tool, docPt, e) {
      if (!this.polySession) {
        this.polySession = { docId: doc.id, tool, op: this._resolveSelectionOperation(e), points: [docPt], nodes: [docPt], lastMagnetPt: docPt, edgeMap: tool === 'lasso-magnet' ? this._buildEdgeMap(doc) : null };
      } else {
        const first = this.polySession.points[0];
        if (this.polySession.points.length >= 3 && Math.hypot(docPt.x - first.x, docPt.y - first.y) <= 10) { this._finishPolySession(); return; }
        this.polySession.points.push(docPt); this.polySession.nodes.push(docPt); this.polySession.lastMagnetPt = docPt;
      }
      doc._dragPreview = { type: 'polyline', points: this.polySession.points, nodes: tool === 'lasso-magnet' ? this.polySession.nodes : null, cursorPt: docPt };
      PE.Renderer.requestRender();
    }

    _onMagnetMove(doc, docPt) {
      const ps = this.polySession; if (!ps || !ps.edgeMap) return;
      const selOpts = PE.State.toolOptions.selection || {}, stepDist = Math.max(4, Math.round(35 - (selOpts.magnetFrequency || 57) * 0.25));
      if (Math.hypot(docPt.x - ps.lastMagnetPt.x, docPt.y - ps.lastMagnetPt.y) < stepDist) return;
      const snapped = this._findStrongestEdgeNear(ps.edgeMap, doc.width, doc.height, docPt.x, docPt.y, Math.max(3, Math.round((selOpts.magnetWidth || 10) / 2)), (selOpts.magnetContrast || 10) * 1.5);
      ps.points.push(snapped); ps.nodes.push(snapped); ps.lastMagnetPt = snapped;
      doc._dragPreview = { type: 'polyline', points: ps.points, nodes: ps.nodes, cursorPt: docPt };
    }

    _finishPolySession() {
      const ps = this.polySession; this.polySession = null;
      const doc = PE.State.getActiveDocument(); if (!doc || !ps) return;
      doc._dragPreview = null;
      if (ps.points.length < 3) { PE.Renderer.requestRender(); return; }
      const c = this._createBlankMask(doc), ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(ps.points[0].x, ps.points[0].y);
      for (let i = 1; i < ps.points.length; i++) ctx.lineTo(ps.points[i].x, ps.points[i].y);
      ctx.closePath(); ctx.fill();
      this.selEngine.commitMask(doc, c, ps.op, PE.State.toolOptions.selection?.feather || 0);
    }

    _cancelPolySession() {
      this.polySession = null;
      const doc = PE.State.getActiveDocument();
      if (doc && doc._dragPreview) { doc._dragPreview = null; PE.Renderer.requestRender(); }
    }

    _buildEdgeMap(doc) {
      const w = doc.width, h = doc.height, src = PE.Renderer.composeDocument(doc).getContext('2d').getImageData(0, 0, w, h).data, mag = new Float32Array(w * h);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const l = (y * w + (x - 1)) * 4, r = (y * w + (x + 1)) * 4, t = ((y - 1) * w + x) * 4, b = ((y + 1) * w + x) * 4;
        const gx = Math.abs(src[r] - src[l]) + Math.abs(src[r + 1] - src[l + 1]) + Math.abs(src[r + 2] - src[l + 2]);
        const gy = Math.abs(src[b] - src[t]) + Math.abs(src[b + 1] - src[t + 1]) + Math.abs(src[b + 2] - src[t + 2]);
        mag[y * w + x] = Math.hypot(gx, gy) / 3;
      }
      return mag;
    }

    _findStrongestEdgeNear(edgeMap, w, h, cx, cy, r, minGrad) {
      let bx = Utils.clamp(Math.round(cx), 0, w - 1), by = Utils.clamp(Math.round(cy), 0, h - 1), best = minGrad;
      for (let dy = -r; dy <= r; dy++) {
        const y = Utils.clamp(Math.round(cy + dy), 0, h - 1);
        for (let dx = -r; dx <= r; dx++) {
          const x = Utils.clamp(Math.round(cx + dx), 0, w - 1);
          if (edgeMap[y * w + x] > best) { best = edgeMap[y * w + x]; bx = x; by = y; }
        }
      }
      return { x: bx, y: by };
    }

    _runMagicWand(doc, docPt, op) {
      const selOpts = PE.State.toolOptions.selection || {}, w = doc.width, h = doc.height;
      const sx = Utils.clamp(Math.floor(docPt.x), 0, w - 1), sy = Utils.clamp(Math.floor(docPt.y), 0, h - 1);
      const srcData = this._getSamplingData(doc, selOpts.sampleAllLayers); if (!srcData) return;
      const sr = selOpts.wandSampleSize === 'point' ? 0 : Math.floor((parseInt(selOpts.wandSampleSize, 10) || 1) / 2);
      const target = this._sampleAverageColor(srcData, w, h, sx, sy, sr), tolSq = (selOpts.wandTolerance ?? 32) ** 2 * 3.2;
      const maskCanvas = this._createBlankMask(doc), mCtx = maskCanvas.getContext('2d'), mImg = mCtx.createImageData(w, h), mData = mImg.data;
      const match = (i4) => ((srcData[i4] - target.r) ** 2 + (srcData[i4 + 1] - target.g) ** 2 + (srcData[i4 + 2] - target.b) ** 2 + (srcData[i4 + 3] - target.a) ** 2) <= tolSq;

      if (selOpts.wandContiguous !== false) {
        const visited = new Uint8Array(w * h), queue = new Int32Array(w * h); let head = 0, tail = 0;
        const start = sy * w + sx; queue[tail++] = start; visited[start] = 1;
        while (head < tail) {
          const p = queue[head++], px = p % w, py = (p / w) | 0, i4 = p * 4;
          if (!match(i4)) continue;
          mData[i4] = 255; mData[i4 + 1] = 255; mData[i4 + 2] = 255; mData[i4 + 3] = 255;
          if (px > 0 && !visited[p - 1]) { visited[p - 1] = 1; queue[tail++] = p - 1; }
          if (px < w - 1 && !visited[p + 1]) { visited[p + 1] = 1; queue[tail++] = p + 1; }
          if (py > 0 && !visited[p - w]) { visited[p - w] = 1; queue[tail++] = p - w; }
          if (py < h - 1 && !visited[p + w]) { visited[p + w] = 1; queue[tail++] = p + w; }
        }
      } else {
        for (let i = 0; i < w * h; i++) if (match(i * 4)) { const i4 = i * 4; mData[i4] = 255; mData[i4 + 1] = 255; mData[i4 + 2] = 255; mData[i4 + 3] = 255; }
      }
      mCtx.putImageData(mImg, 0, 0); this.selEngine.commitMask(doc, maskCanvas, op, 0);
    }

    _sampleQuickBrushAt(doc, docPt, radius, accumMask) {
      const selOpts = PE.State.toolOptions.selection || {}, w = doc.width, h = doc.height;
      const cx = Utils.clamp(Math.round(docPt.x), 0, w - 1), cy = Utils.clamp(Math.round(docPt.y), 0, h - 1);
      const srcData = this._getSamplingData(doc, selOpts.sampleAllLayers); if (!srcData) return;
      const target = this._sampleAverageColor(srcData, w, h, cx, cy, 2);
      const mCtx = accumMask.getContext('2d'), mImg = mCtx.getImageData(0, 0, w, h), mData = mImg.data, er = Math.round(radius * 2.2), tolSq = 45 * 45 * 3;
      for (let y = Math.max(0, cy - er); y <= Math.min(h - 1, cy + er); y++) for (let x = Math.max(0, cx - er); x <= Math.min(w - 1, cx + er); x++) {
        const dist = Math.hypot(x - cx, y - cy); if (dist > er) continue;
        const i4 = (y * w + x) * 4;
        if (dist <= radius * 0.75 || ((srcData[i4] - target.r) ** 2 + (srcData[i4 + 1] - target.g) ** 2 + (srcData[i4 + 2] - target.b) ** 2) <= tolSq) {
          mData[i4] = 255; mData[i4 + 1] = 255; mData[i4 + 2] = 255; mData[i4 + 3] = 255;
        }
      }
      mCtx.putImageData(mImg, 0, 0);
    }

    _runObjectSelect(doc, ds) {
      let bounds = ds.rect;
      if (ds.mode === 'lasso' && ds.points.length >= 3) {
        let minX = doc.width, minY = doc.height, maxX = 0, maxY = 0;
        for (const p of ds.points) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
        bounds = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
      }
      if (!bounds || bounds.w < 4 || bounds.h < 4) { PE.Renderer.requestRender(); return; }
      this._extractForegroundInBox(doc, bounds, ds.op, PE.State.toolOptions.selection?.sampleAllLayers);
    }

    _runSelectSubject(doc, mode) {
      if (mode === 'cloud') { Events.emit('extension:slot-requested', { slot: 'ai', source: '被写体を選択 (クラウド)' }); return; }
      this._extractForegroundInBox(doc, { x: 0, y: 0, w: doc.width, h: doc.height }, 'new', true);
    }

    _extractForegroundInBox(doc, box, op, allLayers) {
      const w = doc.width, h = doc.height;
      const x0 = Utils.clamp(Math.floor(box.x), 0, w - 1), y0 = Utils.clamp(Math.floor(box.y), 0, h - 1);
      const x1 = Utils.clamp(Math.ceil(box.x + box.w), 0, w - 1), y1 = Utils.clamp(Math.ceil(box.y + box.h), 0, h - 1);
      const srcData = this._getSamplingData(doc, allLayers); if (!srcData) return;
      let bgR = 0, bgG = 0, bgB = 0, bgA = 0, cnt = 0;
      for (let x = x0; x <= x1; x += 2) {
        const it = (y0 * w + x) * 4, ib = (y1 * w + x) * 4;
        bgR += srcData[it] + srcData[ib]; bgG += srcData[it + 1] + srcData[ib + 1]; bgB += srcData[it + 2] + srcData[ib + 2]; bgA += srcData[it + 3] + srcData[ib + 3]; cnt += 2;
      }
      if (cnt === 0) return;
      bgR /= cnt; bgG /= cnt; bgB /= cnt; bgA /= cnt;
      const maskCanvas = this._createBlankMask(doc), mCtx = maskCanvas.getContext('2d'), mImg = mCtx.createImageData(w, h), mData = mImg.data, thSq = 34 * 34 * 3;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i4 = (y * w + x) * 4;
        if (((srcData[i4] - bgR) ** 2 + (srcData[i4 + 1] - bgG) ** 2 + (srcData[i4 + 2] - bgB) ** 2 + (srcData[i4 + 3] - bgA) ** 2) > thSq) {
          mData[i4] = 255; mData[i4 + 1] = 255; mData[i4 + 2] = 255; mData[i4 + 3] = 255;
        }
      }
      mCtx.putImageData(mImg, 0, 0); this.selEngine.commitMask(doc, maskCanvas, op, 0);
    }

    _getSamplingData(doc, allLayers) {
      if (allLayers) return PE.Renderer.composeDocument(doc).getContext('2d').getImageData(0, 0, doc.width, doc.height).data;
      const layer = PE.State.getActiveLayer(doc); if (!layer || layer.type === 'group') return null;
      const tmp = document.createElement('canvas'); tmp.width = doc.width; tmp.height = doc.height;
      tmp.getContext('2d').drawImage(layer.canvas, layer.x, layer.y);
      return tmp.getContext('2d').getImageData(0, 0, doc.width, doc.height).data;
    }

    _sampleAverageColor(data, w, h, cx, cy, r) {
      let rr = 0, gg = 0, bb = 0, aa = 0, cnt = 0;
      for (let dy = -r; dy <= r; dy++) {
        const y = Utils.clamp(cy + dy, 0, h - 1);
        for (let dx = -r; dx <= r; dx++) {
          const i4 = (y * w + Utils.clamp(cx + dx, 0, w - 1)) * 4;
          rr += data[i4]; gg += data[i4 + 1]; bb += data[i4 + 2]; aa += data[i4 + 3]; cnt++;
        }
      }
      return { r: rr / cnt, g: gg / cnt, b: bb / cnt, a: aa / cnt };
    }

    _createBlankMask(doc) { const c = document.createElement('canvas'); c.width = doc.width; c.height = doc.height; return c; }

    _handleAction(payload) {
      const doc = PE.State.getActiveDocument(); if (!doc || !payload) return;
      const act = payload.action;
      if (act === 'select-all') this.selEngine.selectAll(doc);
      else if (act === 'select-deselect') this.selEngine.deselect(doc);
      else if (act === 'select-reselect') this.selEngine.reselect(doc);
      else if (act === 'select-inverse') this.selEngine.inverse(doc);
      else if (act === 'select-subject') this._runSelectSubject(doc, payload.mode);
      else if (act === 'layer-group') this._groupSelectedLayers(doc);
      else if (act && act.startsWith('align-')) this._alignSelectedLayers(doc, act, payload.alignTarget || 'canvas');
      else if (act === 'dist-h' || act === 'dist-v') this._distributeLayers(doc, act);
    }

    _alignSelectedLayers(doc, action, alignTarget) {
      const layers = this.getSelectedLayers(doc).filter((l) => l.type !== 'group' && l.type !== 'adjustment' && !l.locked?.all && !l.locked?.position);
      if (layers.length === 0) return;

      let ref = { x: 0, y: 0, w: doc.width, h: doc.height };
      if (alignTarget === 'selection') {
        const sb = this.selEngine.getSelectionBounds(doc);
        if (sb) ref = sb;
      } else if (layers.length >= 2) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const l of layers) {
          minX = Math.min(minX, l.x); minY = Math.min(minY, l.y);
          maxX = Math.max(maxX, l.x + l.width); maxY = Math.max(maxY, l.y + l.height);
        }
        ref = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
      }

      for (const layer of layers) {
        if (action === 'align-top') layer.y = ref.y;
        else if (action === 'align-v-center') layer.y = Math.round(ref.y + (ref.h - layer.height) / 2);
        else if (action === 'align-bottom') layer.y = ref.y + ref.h - layer.height;
        else if (action === 'align-left') layer.x = ref.x;
        else if (action === 'align-h-center') layer.x = Math.round(ref.x + (ref.w - layer.width) / 2);
        else if (action === 'align-right') layer.x = ref.x + ref.w - layer.width;
      }
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, 'レイヤーを整列');
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
    }

    _distributeLayers(doc, action) {
      const layers = this.getSelectedLayers(doc).filter((l) => l.type !== 'group' && l.type !== 'adjustment' && !l.locked?.all && !l.locked?.position);
      if (layers.length < 3) {
        Events.emit('status:notice', { message: '等間隔分布には3つ以上のレイヤーを選択してください (Ctrl+クリック)' });
        return;
      }
      if (action === 'dist-h') {
        layers.sort((a, b) => a.x - b.x);
        const minX = layers[0].x;
        const maxRight = Math.max(...layers.map((l) => l.x + l.width));
        const sumW = layers.reduce((acc, l) => acc + l.width, 0);
        const gap = (maxRight - minX - sumW) / (layers.length - 1);
        let cur = minX + layers[0].width + gap;
        for (let i = 1; i < layers.length - 1; i++) {
          layers[i].x = Math.round(cur);
          cur += layers[i].width + gap;
        }
      } else {
        layers.sort((a, b) => a.y - b.y);
        const minY = layers[0].y;
        const maxBottom = Math.max(...layers.map((l) => l.y + l.height));
        const sumH = layers.reduce((acc, l) => acc + l.height, 0);
        const gap = (maxBottom - minY - sumH) / (layers.length - 1);
        let cur = minY + layers[0].height + gap;
        for (let i = 1; i < layers.length - 1; i++) {
          layers[i].y = Math.round(cur);
          cur += layers[i].height + gap;
        }
      }
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, action === 'dist-h' ? '水平方向に等間隔分布' : '垂直方向に等間隔分布');
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
    }

    _groupSelectedLayers(doc) {
      const selected = this.getSelectedLayers(doc).filter((l) => l.type !== 'group');
      if (selected.length === 0) return;
      const group = PE.State._createRasterLayer({ name: `グループ ${doc.layers.filter((l) => l.type === 'group').length + 1}`, width: 1, height: 1 });
      group.type = 'group'; group.expanded = true;
      const topIdx = Math.max(...selected.map((l) => doc.layers.indexOf(l)));
      doc.layers.splice(topIdx + 1, 0, group);
      for (const l of selected) l.parentId = group.id;
      doc.activeLayerId = group.id;
      doc.selectedLayerIds = [group.id];
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, `グループ化 (${group.name})`);
      Events.emit('layers:changed', { doc });
    }

    _updateCursorTelemetry(doc, docPt, skipRgbRead) {
      const dx = Math.floor(docPt.x), dy = Math.floor(docPt.y), inside = dx >= 0 && dy >= 0 && dx < doc.width && dy < doc.height;
      PE.State.cursorDocPos = { x: dx, y: dy, inside };
      const now = Date.now();
      if (!skipRgbRead && inside && PE.Renderer.compositeCanvas && now - this._lastTelemetryTime > 80) {
        this._lastTelemetryTime = now;
        const p = PE.Renderer.compositeCanvas.getContext('2d').getImageData(dx, dy, 1, 1).data;
        PE.State.cursorRgba = { r: p[0], g: p[1], b: p[2], a: p[3] };
      } else if (!inside) PE.State.cursorRgba = null;
      Events.emit('cursor:moved', { pos: PE.State.cursorDocPos, rgba: PE.State.cursorRgba });
    }

    _updateCursor(grabbing = false) {
      if (!this.canvasEl) return;
      const tool = this._getEffectiveTool();
      if (tool === 'hand') this.canvasEl.style.cursor = grabbing ? 'grabbing' : 'grab';
      else if (tool === 'zoom') this.canvasEl.style.cursor = 'zoom-in';
      else if (tool === 'move') this.canvasEl.style.cursor = 'default';
      else if (tool === 'text') this.canvasEl.style.cursor = 'text';
      else if (tool === 'brush' || tool === 'pencil' || tool === 'eraser' || RETOUCH_TOOLS.has(tool)) this.canvasEl.style.cursor = 'none';
      else this.canvasEl.style.cursor = 'crosshair';
    }
  }

  PE.Tools = new ToolManager();
  PE.Selection = PE.Tools.selEngine;
})(window);
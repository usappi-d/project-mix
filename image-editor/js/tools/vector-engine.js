// image-editor/js/tools/vector-engine.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  class VectorEngine {
    ensureDefaults() {
      const opts = PE.State.toolOptions;
      if (!opts.pen) {
        opts.pen = { mode: 'path', rubberBand: true, autoAddDelete: true, strokeWidth: 3 };
      } else {
        if (!opts.pen.mode) opts.pen.mode = 'path';
        if (opts.pen.autoAddDelete === undefined) opts.pen.autoAddDelete = true;
        if (opts.pen.rubberBand === undefined) opts.pen.rubberBand = true;
        if (!opts.pen.strokeWidth) opts.pen.strokeWidth = 3;
      }
      if (!opts.shape) {
        opts.shape = {
          shapeType: 'rect', fillEnabled: true, fillColor: '#3574b8',
          strokeEnabled: true, strokeColor: '#ffffff', strokeWidth: 2,
          cornerRadius: 0, sides: 5, isStar: false, starRatio: 0.45
        };
      }
    }

    snapAngle45(originPt, targetPt) {
      const dx = targetPt.x - originPt.x;
      const dy = targetPt.y - originPt.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.001) return { x: targetPt.x, y: targetPt.y };
      const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
      return { x: originPt.x + Math.cos(ang) * dist, y: originPt.y + Math.sin(ang) * dist };
    }

    ensureDocPaths(doc) {
      if (!doc) return [];
      if (!doc.paths) doc.paths = [];
      return doc.paths;
    }

    getActivePath(doc) {
      if (!doc || !doc.paths || !doc.activePathId) return null;
      return doc.paths.find((p) => p.id === doc.activePathId) || null;
    }

    startNewPath(doc, pt) {
      this.ensureDocPaths(doc);
      const path = {
        id: Utils.uid('path'),
        name: `作業用パス ${doc.paths.length + 1}`,
        closed: false,
        points: [{ x: pt.x, y: pt.y, inDx: 0, inDy: 0, outDx: 0, outDy: 0 }]
      };
      doc.paths.push(path);
      doc.activePathId = path.id;
      Events.emit('paths:changed', { doc });
      return path;
    }

    addAnchor(doc, pt) {
      let path = this.getActivePath(doc);
      if (!path || path.closed) {
        path = this.startNewPath(doc, pt);
        return path.points[0];
      }
      const first = path.points[0];
      if (path.points.length >= 3 && Math.hypot(pt.x - first.x, pt.y - first.y) <= 10) {
        path.closed = true;
        Events.emit('paths:changed', { doc });
        PE.Renderer.requestRender();
        return first;
      }
      const anchor = { x: pt.x, y: pt.y, inDx: 0, inDy: 0, outDx: 0, outDy: 0 };
      path.points.push(anchor);
      Events.emit('paths:changed', { doc });
      return anchor;
    }

    updateLastAnchorHandles(anchor, dragPt, snap45 = false) {
      if (!anchor) return;
      const pt = snap45 ? this.snapAngle45(anchor, dragPt) : dragPt;
      anchor.outDx = pt.x - anchor.x;
      anchor.outDy = pt.y - anchor.y;
      anchor.inDx = -anchor.outDx;
      anchor.inDy = -anchor.outDy;
      PE.Renderer.requestRender();
    }

    hitTestHandle(doc, docPt, zoom) {
      const path = this.getActivePath(doc);
      if (!path) return null;
      const r = 8 / zoom;
      for (let i = 0; i < path.points.length; i++) {
        const p = path.points[i];
        if ((p.outDx !== 0 || p.outDy !== 0) && Math.hypot(docPt.x - (p.x + p.outDx), docPt.y - (p.y + p.outDy)) <= r) {
          return { path, index: i, point: p, side: 'out' };
        }
        if ((p.inDx !== 0 || p.inDy !== 0) && Math.hypot(docPt.x - (p.x + p.inDx), docPt.y - (p.y + p.inDy)) <= r) {
          return { path, index: i, point: p, side: 'in' };
        }
      }
      return null;
    }

    moveHandle(hit, docPt, breakSymmetry = false, snap45 = false) {
      if (!hit || !hit.point) return;
      const p = hit.point;
      const pt = snap45 ? this.snapAngle45(p, docPt) : docPt;
      const dx = pt.x - p.x;
      const dy = pt.y - p.y;
      if (hit.side === 'out') {
        p.outDx = dx; p.outDy = dy;
        if (!breakSymmetry) { p.inDx = -dx; p.inDy = -dy; }
      } else {
        p.inDx = dx; p.inDy = dy;
        if (!breakSymmetry) { p.outDx = -dx; p.outDy = -dy; }
      }
      PE.Renderer.requestRender();
    }

    hitTestAnchor(doc, docPt, zoom) {
      const path = this.getActivePath(doc);
      if (!path) return null;
      const r = 8 / zoom;
      for (let i = 0; i < path.points.length; i++) {
        const p = path.points[i];
        if (Math.hypot(docPt.x - p.x, docPt.y - p.y) <= r) return { path, index: i, point: p };
      }
      return null;
    }

    insertAnchorOnSegment(doc, docPt, zoom) {
      const path = this.getActivePath(doc);
      if (!path || path.points.length < 2) return null;
      const th = 8 / zoom;
      const pts = path.points;
      const segCount = path.closed ? pts.length : pts.length - 1;

      let bestSeg = -1, bestT = 0.5, bestDist = th;
      for (let i = 0; i < segCount; i++) {
        const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
        for (let k = 1; k < 24; k++) {
          const t = k / 24;
          const pt = this._evalCubic(p0, p1, t);
          const d = Math.hypot(docPt.x - pt.x, docPt.y - pt.y);
          if (d < bestDist) { bestDist = d; bestSeg = i; bestT = t; }
        }
      }
      if (bestSeg === -1) return null;

      const p0 = pts[bestSeg], p1 = pts[(bestSeg + 1) % pts.length];
      const t = bestT, u = 1 - t;
      const x0 = p0.x, y0 = p0.y;
      const x1 = p0.x + p0.outDx, y1 = p0.y + p0.outDy;
      const x2 = p1.x + p1.inDx, y2 = p1.y + p1.inDy;
      const x3 = p1.x, y3 = p1.y;

      const ax = x0 * u + x1 * t, ay = y0 * u + y1 * t;
      const bx = x1 * u + x2 * t, by = y1 * u + y2 * t;
      const cx = x2 * u + x3 * t, cy = y2 * u + y3 * t;
      const dx = ax * u + bx * t, dy = ay * u + by * t;
      const ex = bx * u + cx * t, ey = by * u + cy * t;
      const mx = dx * u + ex * t, my = dy * u + ey * t;

      p0.outDx = ax - p0.x; p0.outDy = ay - p0.y;
      p1.inDx = cx - p1.x; p1.inDy = cy - p1.y;
      const inserted = { x: mx, y: my, inDx: dx - mx, inDy: dy - my, outDx: ex - mx, outDy: ey - my };
      pts.splice(bestSeg + 1, 0, inserted);
      Events.emit('paths:changed', { doc });
      PE.Renderer.requestRender();
      return inserted;
    }

    _evalCubic(p0, p1, t) {
      const u = 1 - t;
      const x1 = p0.x + p0.outDx, y1 = p0.y + p0.outDy;
      const x2 = p1.x + p1.inDx, y2 = p1.y + p1.inDy;
      return {
        x: u * u * u * p0.x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * p1.x,
        y: u * u * u * p0.y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * p1.y
      };
    }

    removeOrResetAnchor(doc, hit, removeCompletely = false) {
      if (!hit || !hit.path) return;
      const pts = hit.path.points;
      if (removeCompletely && pts.length > 2) {
        pts.splice(hit.index, 1);
      } else {
        hit.point.inDx = 0; hit.point.inDy = 0;
        hit.point.outDx = 0; hit.point.outDy = 0;
      }
      Events.emit('paths:changed', { doc });
      PE.Renderer.requestRender();
    }

    deleteActivePath(doc = PE.State.getActiveDocument()) {
      if (!doc || !doc.paths || !doc.activePathId) return false;
      const idx = doc.paths.findIndex((p) => p.id === doc.activePathId);
      if (idx === -1) return false;
      doc.paths.splice(idx, 1);
      doc.activePathId = doc.paths.length > 0 ? doc.paths[doc.paths.length - 1].id : null;
      Events.emit('paths:changed', { doc });
      PE.Renderer.requestRender();
      return true;
    }

    tracePath2D(ctx, path) {
      if (!path || !path.points || path.points.length === 0) return;
      const pts = path.points;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1], cur = pts[i];
        ctx.bezierCurveTo(prev.x + prev.outDx, prev.y + prev.outDy, cur.x + cur.inDx, cur.y + cur.inDy, cur.x, cur.y);
      }
      if (path.closed && pts.length >= 2) {
        const last = pts[pts.length - 1], first = pts[0];
        ctx.bezierCurveTo(last.x + last.outDx, last.y + last.outDy, first.x + first.inDx, first.y + first.inDy, first.x, first.y);
        ctx.closePath();
      }
    }

    pathToSelection(doc = PE.State.getActiveDocument()) {
      const path = this.getActivePath(doc);
      if (!doc || !path || path.points.length < 3 || !PE.Selection) return false;
      const mask = document.createElement('canvas');
      mask.width = doc.width; mask.height = doc.height;
      const ctx = mask.getContext('2d');
      ctx.fillStyle = '#ffffff';
      this.tracePath2D(ctx, path);
      ctx.fill();
      PE.Selection.commitMask(doc, mask, 'new', 0);
      Events.emit('status:notice', { message: 'パスから選択範囲を作成しました' });
      return true;
    }

    cutoutSelectionFromPath(doc = PE.State.getActiveDocument()) {
      const path = this.getActivePath(doc);
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !path || path.points.length < 3 || !layer || layer.type === 'group' || layer.type === 'adjustment') {
        Events.emit('status:notice', { message: '3点以上のパスと切り抜き対象のラスタレイヤーが必要です。' });
        return false;
      }

      const mask = document.createElement('canvas');
      mask.width = doc.width; mask.height = doc.height;
      const mCtx = mask.getContext('2d');
      mCtx.fillStyle = '#ffffff';
      this.tracePath2D(mCtx, path);
      mCtx.fill();

      const out = document.createElement('canvas');
      out.width = layer.width; out.height = layer.height;
      const oCtx = out.getContext('2d');
      oCtx.drawImage(layer.canvas, 0, 0);
      oCtx.globalCompositeOperation = 'destination-in';
      oCtx.drawImage(mask, -layer.x, -layer.y);

      const newLayer = PE.State.addLayer(doc, {
        name: `切り抜き (${layer.name})`,
        width: layer.width,
        height: layer.height,
        x: layer.x,
        y: layer.y,
        skipHistory: true,
        drawCallback: (ctx) => ctx.drawImage(out, 0, 0)
      });

      layer.visible = false;
      this.deleteActivePath(doc);
      PE.Selection?.deselect(doc);
      doc.selectedLayerIds = [newLayer.id];
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, 'パスで選択範囲を切り抜き');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      Events.emit('status:notice', { message: 'パスで切り抜きレイヤーを作成しました' });
      return true;
    }

    createShapeFromActivePath(doc = PE.State.getActiveDocument()) {
      const path = this.getActivePath(doc);
      if (!doc || !path || path.points.length < 3) return null;
      this.ensureDefaults();

      const tmp = document.createElement('canvas');
      tmp.width = doc.width; tmp.height = doc.height;
      const tCtx = tmp.getContext('2d');
      tCtx.fillStyle = PE.State.fgColor || '#3574b8';
      this.tracePath2D(tCtx, path);
      tCtx.fill();

      const layer = PE.State.addLayer(doc, {
        name: 'ペンシェイプ',
        width: doc.width,
        height: doc.height,
        x: 0,
        y: 0,
        skipHistory: true,
        drawCallback: (ctx) => ctx.drawImage(tmp, 0, 0)
      });

      this.deleteActivePath(doc);
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, 'ペンシェイプ作成');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      return layer;
    }

    fillActivePath(doc = PE.State.getActiveDocument()) {
      const path = this.getActivePath(doc), layer = PE.State.getActiveLayer(doc);
      if (!doc || !path || !layer || layer.type === 'group' || layer.locked?.all || layer.locked?.pixels) return false;
      const ctx = layer.canvas.getContext('2d');
      ctx.save(); ctx.translate(-layer.x, -layer.y); ctx.fillStyle = PE.State.fgColor || '#000000';
      this.tracePath2D(ctx, path); ctx.fill(); ctx.restore();
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, 'パスを塗りつぶし');
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
      return true;
    }

    strokeActivePath(doc = PE.State.getActiveDocument()) {
      const path = this.getActivePath(doc), layer = PE.State.getActiveLayer(doc);
      if (!doc || !path || !layer || layer.type === 'group' || layer.locked?.all || layer.locked?.pixels) return false;
      const width = PE.State.toolOptions.pen?.strokeWidth || PE.State.toolOptions.brush?.size || 3;
      const ctx = layer.canvas.getContext('2d');
      ctx.save(); ctx.translate(-layer.x, -layer.y); ctx.strokeStyle = PE.State.fgColor || '#000000';
      ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      this.tracePath2D(ctx, path); ctx.stroke(); ctx.restore();
      doc.dirty = true;
      if (PE.History) PE.History.push(doc, 'パスを境界線で描く');
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
      return true;
    }

    renderActivePathOverlay(ctx, doc, zoom) {
      const path = this.getActivePath(doc);
      if (!path || path.points.length === 0) return;

      ctx.save();
      ctx.strokeStyle = '#3898ff'; ctx.lineWidth = 1.4 / zoom;
      this.tracePath2D(ctx, path); ctx.stroke();

      if (PE.State.activeTool === 'pen' && !path.closed && doc._penCursorPt && PE.State.toolOptions.pen?.rubberBand) {
        const last = path.points[path.points.length - 1];
        ctx.save(); ctx.setLineDash([4 / zoom, 3 / zoom]);
        ctx.beginPath(); ctx.moveTo(last.x, last.y);
        ctx.bezierCurveTo(last.x + last.outDx, last.y + last.outDy, doc._penCursorPt.x, doc._penCursorPt.y, doc._penCursorPt.x, doc._penCursorPt.y);
        ctx.stroke(); ctx.restore();
      }

      const s = 6 / zoom, hr = 4 / zoom;
      for (let i = 0; i < path.points.length; i++) {
        const p = path.points[i];
        if (p.inDx !== 0 || p.inDy !== 0 || p.outDx !== 0 || p.outDy !== 0) {
          ctx.strokeStyle = '#6eb4ff'; ctx.lineWidth = 1 / zoom;
          ctx.beginPath(); ctx.moveTo(p.x + p.inDx, p.y + p.inDy); ctx.lineTo(p.x + p.outDx, p.y + p.outDy); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2680eb';
          ctx.beginPath(); ctx.arc(p.x + p.inDx, p.y + p.inDy, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(p.x + p.outDx, p.y + p.outDy, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = i === 0 ? '#ffffff' : '#3898ff';
        ctx.strokeStyle = '#111111'; ctx.lineWidth = 1.2 / zoom;
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
      }
      ctx.restore();
    }

    createShapeLayer(doc, startPt, endPt) {
      this.ensureDefaults();
      if (!doc) return null;
      const cfg = PE.State.toolOptions.shape;
      const x = Math.round(Math.min(startPt.x, endPt.x)), y = Math.round(Math.min(startPt.y, endPt.y));
      const w = Math.round(Math.abs(endPt.x - startPt.x)), h = Math.round(Math.abs(endPt.y - startPt.y));
      if (w < 2 && h < 2) return null;

      const sw = cfg.strokeEnabled ? Math.max(0, Number(cfg.strokeWidth) || 0) : 0;
      const pad = Math.ceil(sw / 2) + 2;
      const names = { rect: '長方形シェイプ', ellipse: '楕円形シェイプ', triangle: '三角形シェイプ', polygon: '多角形シェイプ', line: 'ラインシェイプ' };

      const layer = PE.State.addLayer(doc, {
        name: names[cfg.shapeType] || 'シェイプ',
        width: Math.max(4, w + pad * 2), height: Math.max(4, h + pad * 2),
        x: x - pad, y: y - pad, skipHistory: true,
        drawCallback: (ctx) => this._drawShape(ctx, cfg, pad, pad, w, h, startPt.x - (x - pad), startPt.y - (y - pad), endPt.x - (x - pad), endPt.y - (y - pad))
      });

      if (PE.History) PE.History.push(doc, `シェイプ作成 (${layer.name})`);
      Events.emit('layers:changed', { doc }); PE.Renderer.requestRender();
      return layer;
    }

    _drawShape(ctx, cfg, x, y, w, h, lx0, ly0, lx1, ly1) {
      ctx.save(); ctx.beginPath();
      if (cfg.shapeType === 'rect') {
        const r = Utils.clamp(cfg.cornerRadius || 0, 0, Math.min(w, h) / 2);
        if (r > 0 && ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
      } else if (cfg.shapeType === 'ellipse') {
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      } else if (cfg.shapeType === 'triangle') {
        ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
      } else if (cfg.shapeType === 'polygon') {
        const sides = Math.max(3, Math.min(24, Math.round(cfg.sides || 5))), total = cfg.isStar ? sides * 2 : sides, ratio = cfg.isStar ? (cfg.starRatio || 0.45) : 1;
        for (let i = 0; i < total; i++) {
          const ang = (i / total) * Math.PI * 2 - Math.PI / 2, mult = cfg.isStar && i % 2 === 1 ? ratio : 1;
          const px = x + w / 2 + Math.cos(ang) * (w / 2) * mult, py = y + h / 2 + Math.sin(ang) * (h / 2) * mult;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else if (cfg.shapeType === 'line') {
        ctx.moveTo(lx0, ly0); ctx.lineTo(lx1, ly1);
      }
      if (cfg.fillEnabled && cfg.shapeType !== 'line') { ctx.fillStyle = cfg.fillColor || PE.State.fgColor || '#3574b8'; ctx.fill(); }
      if (cfg.strokeEnabled && (cfg.strokeWidth || 0) > 0) {
        ctx.strokeStyle = cfg.strokeColor || '#ffffff'; ctx.lineWidth = cfg.strokeWidth; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
      }
      ctx.restore();
    }
  }

  PE.Vector = new VectorEngine();
})(window);
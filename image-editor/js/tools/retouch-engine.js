// js/tools/retouch-engine.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  class RetouchEngine {
    constructor() {
      this.activeSession = null;
      this.cloneSource = { docId: null, x: 0, y: 0, valid: false };
      this._rafId = null;
      this._pendingMove = null;
    }

    ensureDefaults() {
      const opts = PE.State.toolOptions;
      if (!opts.cloneStamp) {
        opts.cloneStamp = { size: 28, hardness: 75, opacity: 100, aligned: true, sampleTarget: 'current' };
      }
      if (!opts.spotHealing) {
        opts.spotHealing = { size: 24, hardness: 80 };
      }
      if (!opts.blurTool) {
        opts.blurTool = { size: 26, strength: 50 };
      }
      if (!opts.sharpenTool) {
        opts.sharpenTool = { size: 26, strength: 40 };
      }
      if (!opts.smudgeTool) {
        opts.smudgeTool = { size: 26, strength: 55, fingerPainting: false };
      }
      if (!opts.dodgeBurn) {
        opts.dodgeBurn = { size: 30, hardness: 50, range: 'midtones', exposure: 25 };
      }
      if (!opts.sponge) {
        opts.sponge = { size: 30, hardness: 50, mode: 'saturate', flow: 35 };
      }
    }

    setCloneSource(doc, docPt) {
      if (!doc) return;
      this.cloneSource = {
        docId: doc.id,
        x: Math.round(docPt.x),
        y: Math.round(docPt.y),
        valid: true,
        offsetX: 0,
        offsetY: 0,
        hasOffset: false
      };
      Events.emit('status:notice', { message: `コピースタンプのソースを設定しました (${this.cloneSource.x}, ${this.cloneSource.y})` });
      PE.Renderer.requestRender();
    }

    beginStroke(doc, toolId, docPt) {
      this.ensureDefaults();
      const layer = PE.State.getActiveLayer(doc);
      if (!doc || !layer || layer.type === 'group') return false;
      if (layer.locked?.all || layer.locked?.pixels) {
        Events.emit('status:notice', { message: 'レイヤーがロックされているため実行できません。' });
        return false;
      }

      if (toolId === 'clone-stamp' && (!this.cloneSource.valid || this.cloneSource.docId !== doc.id)) {
        Events.emit('status:notice', { message: '先に Alt+クリック でコピー元の位置を指定してください。' });
        return false;
      }

      const w = layer.canvas.width;
      const h = layer.canvas.height;
      const ctx = layer.canvas.getContext('2d');

      // ソース用スナップショット（ストローク開始時の元画像）
      const sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = w;
      sourceCanvas.height = h;
      if (toolId === 'clone-stamp' && PE.State.toolOptions.cloneStamp.sampleTarget === 'all') {
        const composed = PE.Renderer.composeDocument(doc);
        sourceCanvas.getContext('2d').drawImage(composed, -layer.x, -layer.y);
      } else {
        sourceCanvas.getContext('2d').drawImage(layer.canvas, 0, 0);
      }

      const localPt = { x: docPt.x - layer.x, y: docPt.y - layer.y };
      if (toolId === 'clone-stamp') {
        const cs = this.cloneSource;
        const cfg = PE.State.toolOptions.cloneStamp;
        if (!cfg.aligned || !cs.hasOffset) {
          cs.offsetX = (cs.x - layer.x) - localPt.x;
          cs.offsetY = (cs.y - layer.y) - localPt.y;
          cs.hasOffset = true;
        }
      }

      this.activeSession = {
        doc,
        layer,
        toolId,
        w,
        h,
        ctx,
        sourceCanvas,
        lastPt: { ...localPt },
        smudgeBuffer: null
      };

      if (toolId === 'smudge-tool') {
        this._initSmudgeBuffer(localPt);
      } else {
        this._applyAt(localPt.x, localPt.y);
      }

      PE.Renderer.requestRender();
      return true;
    }

    moveStroke(docPt) {
      const s = this.activeSession;
      if (!s) return;
      this._pendingMove = { x: docPt.x - s.layer.x, y: docPt.y - s.layer.y };

      if (this._rafId === null) {
        this._rafId = global.requestAnimationFrame(() => {
          this._rafId = null;
          if (!this.activeSession || !this._pendingMove) return;
          const pt = this._pendingMove;
          this._pendingMove = null;
          this._stepLine(this.activeSession.lastPt, pt);
          this.activeSession.lastPt = pt;
          PE.Renderer.requestRender();
        });
      }
    }

    endStroke() {
      const s = this.activeSession;
      if (!s) return;
      if (this._rafId !== null) {
        global.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      if (this._pendingMove) {
        this._stepLine(s.lastPt, this._pendingMove);
        this._pendingMove = null;
      }

      const { doc, toolId } = s;
      this.activeSession = null;
      doc.dirty = true;

      const names = {
        'clone-stamp': 'コピースタンプ',
        'spot-healing': 'スポット修復ブラシ',
        'blur-tool': 'ぼかしツール',
        'sharpen-tool': 'シャープツール',
        'smudge-tool': '指先ツール',
        dodge: '覆い焼きツール',
        burn: '焼き込みツール',
        sponge: 'スポンジツール'
      };
      if (PE.History) PE.History.push(doc, names[toolId] || 'レタッチ');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
    }

    _getToolSize(toolId) {
      const o = PE.State.toolOptions;
      if (toolId === 'clone-stamp') return o.cloneStamp.size;
      if (toolId === 'spot-healing') return o.spotHealing.size;
      if (toolId === 'blur-tool') return o.blurTool.size;
      if (toolId === 'sharpen-tool') return o.sharpenTool.size;
      if (toolId === 'smudge-tool') return o.smudgeTool.size;
      if (toolId === 'dodge' || toolId === 'burn') return o.dodgeBurn.size;
      if (toolId === 'sponge') return o.sponge.size;
      return 24;
    }

    _stepLine(p0, p1) {
      const s = this.activeSession;
      const size = Math.max(2, this._getToolSize(s.toolId));
      const step = Math.max(2, size * 0.22);
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.5) return;

      const count = Math.ceil(dist / step);
      for (let i = 1; i <= count; i++) {
        const t = i / count;
        this._applyAt(p0.x + dx * t, p0.y + dy * t);
      }
    }

    _applyAt(lx, ly) {
      const s = this.activeSession;
      const tool = s.toolId;
      const size = Math.max(2, this._getToolSize(tool));
      const r = size / 2;

      if (tool === 'clone-stamp') {
        this._applyCloneStamp(lx, ly, r);
      } else if (tool === 'spot-healing') {
        this._applySpotHealing(lx, ly, r);
      } else if (tool === 'blur-tool' || tool === 'sharpen-tool') {
        this._applyLocalKernel(lx, ly, r, tool === 'sharpen-tool');
      } else if (tool === 'smudge-tool') {
        this._applySmudge(lx, ly, r);
      } else if (tool === 'dodge' || tool === 'burn' || tool === 'sponge') {
        this._applyToneRetouch(lx, ly, r, tool);
      }
    }

    _applyCloneStamp(lx, ly, r) {
      const s = this.activeSession;
      const cfg = PE.State.toolOptions.cloneStamp;
      const srcX = lx + this.cloneSource.offsetX;
      const srcY = ly + this.cloneSource.offsetY;
      const dim = Math.ceil(r * 2) + 2;

      const patch = document.createElement('canvas');
      patch.width = dim;
      patch.height = dim;
      const pCtx = patch.getContext('2d');

      pCtx.drawImage(s.sourceCanvas, srcX - dim / 2, srcY - dim / 2, dim, dim, 0, 0, dim, dim);
      pCtx.globalCompositeOperation = 'destination-in';
      const grad = pCtx.createRadialGradient(dim / 2, dim / 2, r * (cfg.hardness / 100) * 0.85, dim / 2, dim / 2, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      pCtx.fillStyle = grad;
      pCtx.fillRect(0, 0, dim, dim);

      s.ctx.save();
      s.ctx.globalAlpha = Utils.clamp((cfg.opacity || 100) / 100, 0, 1);
      s.ctx.drawImage(patch, lx - dim / 2, ly - dim / 2);
      s.ctx.restore();
    }

    _applySpotHealing(lx, ly, r) {
      const s = this.activeSession;
      const x0 = Utils.clamp(Math.floor(lx - r - 3), 0, s.w - 1);
      const y0 = Utils.clamp(Math.floor(ly - r - 3), 0, s.h - 1);
      const x1 = Utils.clamp(Math.ceil(lx + r + 3), 0, s.w);
      const y1 = Utils.clamp(Math.ceil(ly + r + 3), 0, s.h);
      const pw = x1 - x0;
      const ph = y1 - y0;
      if (pw <= 2 || ph <= 2) return;

      const img = s.ctx.getImageData(x0, y0, pw, ph);
      const d = img.data;

      // 円の外周リング平均色を取得し、滑らかに内挿してキズを消す
      let bgR = 0, bgG = 0, bgB = 0, cnt = 0;
      for (let py = 0; py < ph; py++) {
        for (let px = 0; px < pw; px++) {
          const dist = Math.hypot((x0 + px) - lx, (y0 + py) - ly);
          if (dist >= r && dist <= r + 3) {
            const i4 = (py * pw + px) * 4;
            if (d[i4 + 3] > 20) {
              bgR += d[i4]; bgG += d[i4 + 1]; bgB += d[i4 + 2];
              cnt++;
            }
          }
        }
      }
      if (cnt === 0) return;
      bgR /= cnt; bgG /= cnt; bgB /= cnt;

      for (let py = 0; py < ph; py++) {
        for (let px = 0; px < pw; px++) {
          const dist = Math.hypot((x0 + px) - lx, (y0 + py) - ly);
          if (dist > r) continue;
          const falloff = Math.pow(1 - dist / r, 0.7);
          const i4 = (py * pw + px) * 4;
          const grain = (Math.random() - 0.5) * 6;
          d[i4] = Utils.clamp(d[i4] * (1 - falloff) + (bgR + grain) * falloff, 0, 255);
          d[i4 + 1] = Utils.clamp(d[i4 + 1] * (1 - falloff) + (bgG + grain) * falloff, 0, 255);
          d[i4 + 2] = Utils.clamp(d[i4 + 2] * (1 - falloff) + (bgB + grain) * falloff, 0, 255);
        }
      }
      s.ctx.putImageData(img, x0, y0);
    }

    _applyLocalKernel(lx, ly, r, isSharpen) {
      const s = this.activeSession;
      const x0 = Utils.clamp(Math.floor(lx - r), 0, s.w - 1);
      const y0 = Utils.clamp(Math.floor(ly - r), 0, s.h - 1);
      const x1 = Utils.clamp(Math.ceil(lx + r), 0, s.w);
      const y1 = Utils.clamp(Math.ceil(ly + r), 0, s.h);
      const pw = x1 - x0;
      const ph = y1 - y0;
      if (pw <= 3 || ph <= 3) return;

      const img = s.ctx.getImageData(x0, y0, pw, ph);
      const src = new Uint8ClampedArray(img.data);
      const d = img.data;
      const str = isSharpen
        ? (PE.State.toolOptions.sharpenTool.strength / 100) * 0.6
        : (PE.State.toolOptions.blurTool.strength / 100) * 0.85;

      for (let py = 1; py < ph - 1; py++) {
        for (let px = 1; px < pw - 1; px++) {
          const dist = Math.hypot((x0 + px) - lx, (y0 + py) - ly);
          if (dist > r) continue;
          const w = (1 - dist / r) * str;
          const i4 = (py * pw + px) * 4;
          const il = i4 - 4, ir = i4 + 4, it = i4 - pw * 4, ib = i4 + pw * 4;

          for (let c = 0; c < 3; c++) {
            const avg = (src[il + c] + src[ir + c] + src[it + c] + src[ib + c]) * 0.25;
            if (isSharpen) {
              const val = src[i4 + c] + (src[i4 + c] - avg) * w * 2.2;
              d[i4 + c] = Utils.clamp(val, 0, 255);
            } else {
              d[i4 + c] = Utils.clamp(src[i4 + c] * (1 - w) + avg * w, 0, 255);
            }
          }
        }
      }
      s.ctx.putImageData(img, x0, y0);
    }

    _initSmudgeBuffer(pt) {
      const s = this.activeSession;
      const r = Math.max(2, this._getToolSize('smudge-tool') / 2);
      const dim = Math.ceil(r * 2);
      const buf = document.createElement('canvas');
      buf.width = dim;
      buf.height = dim;
      const bCtx = buf.getContext('2d');
      if (PE.State.toolOptions.smudgeTool.fingerPainting) {
        bCtx.fillStyle = PE.State.fgColor || '#000000';
        bCtx.beginPath();
        bCtx.arc(dim / 2, dim / 2, r, 0, Math.PI * 2);
        bCtx.fill();
      } else {
        bCtx.drawImage(s.ctx.canvas, pt.x - dim / 2, pt.y - dim / 2, dim, dim, 0, 0, dim, dim);
      }
      s.smudgeBuffer = buf;
    }

    _applySmudge(lx, ly, r) {
      const s = this.activeSession;
      if (!s.smudgeBuffer) return;
      const str = Utils.clamp((PE.State.toolOptions.smudgeTool.strength || 55) / 100, 0.05, 0.95);
      const dim = s.smudgeBuffer.width;

      // マスク付きで前のピクセルを現在位置へブレンド
      const stamp = document.createElement('canvas');
      stamp.width = dim;
      stamp.height = dim;
      const stCtx = stamp.getContext('2d');
      stCtx.drawImage(s.smudgeBuffer, 0, 0);
      stCtx.globalCompositeOperation = 'destination-in';
      const grad = stCtx.createRadialGradient(dim / 2, dim / 2, 0, dim / 2, dim / 2, r);
      grad.addColorStop(0, `rgba(0,0,0,${str})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      stCtx.fillStyle = grad;
      stCtx.fillRect(0, 0, dim, dim);

      s.ctx.drawImage(stamp, lx - dim / 2, ly - dim / 2);

      // 次のステップ用に現在位置を一部吸い取る
      const bCtx = s.smudgeBuffer.getContext('2d');
      bCtx.globalAlpha = 0.55;
      bCtx.drawImage(s.ctx.canvas, lx - dim / 2, ly - dim / 2, dim, dim, 0, 0, dim, dim);
      bCtx.globalAlpha = 1;
    }

    _applyToneRetouch(lx, ly, r, tool) {
      const s = this.activeSession;
      const x0 = Utils.clamp(Math.floor(lx - r), 0, s.w - 1);
      const y0 = Utils.clamp(Math.floor(ly - r), 0, s.h - 1);
      const x1 = Utils.clamp(Math.ceil(lx + r), 0, s.w);
      const y1 = Utils.clamp(Math.ceil(ly + r), 0, s.h);
      const pw = x1 - x0;
      const ph = y1 - y0;
      if (pw <= 0 || ph <= 0) return;

      const img = s.ctx.getImageData(x0, y0, pw, ph);
      const d = img.data;
      const isSponge = tool === 'sponge';
      const cfg = isSponge ? PE.State.toolOptions.sponge : PE.State.toolOptions.dodgeBurn;
      const factor = (isSponge ? cfg.flow : cfg.exposure) / 100;

      for (let py = 0; py < ph; py++) {
        for (let px = 0; px < pw; px++) {
          const dist = Math.hypot((x0 + px) - lx, (y0 + py) - ly);
          if (dist > r) continue;
          const falloff = (1 - dist / r) * factor;
          const i4 = (py * pw + px) * 4;
          if (d[i4 + 3] === 0) continue;

          if (isSponge) {
            const avg = (d[i4] + d[i4 + 1] + d[i4 + 2]) / 3;
            const mult = cfg.mode === 'saturate' ? (1 + falloff * 0.65) : Math.max(0, 1 - falloff * 0.85);
            d[i4] = Utils.clamp(avg + (d[i4] - avg) * mult, 0, 255);
            d[i4 + 1] = Utils.clamp(avg + (d[i4 + 1] - avg) * mult, 0, 255);
            d[i4 + 2] = Utils.clamp(avg + (d[i4 + 2] - avg) * mult, 0, 255);
          } else {
            const lum = (0.299 * d[i4] + 0.587 * d[i4 + 1] + 0.114 * d[i4 + 2]) / 255;
            let rangeW = 1;
            if (cfg.range === 'shadows') rangeW = Math.max(0.15, 1 - lum * 1.2);
            else if (cfg.range === 'highlights') rangeW = Math.max(0.15, lum * 1.2);
            else rangeW = 1 - Math.abs(lum - 0.5) * 0.6;

            const delta = falloff * rangeW * 55 * (tool === 'dodge' ? 1 : -1);
            d[i4] = Utils.clamp(d[i4] + delta, 0, 255);
            d[i4 + 1] = Utils.clamp(d[i4 + 1] + delta, 0, 255);
            d[i4 + 2] = Utils.clamp(d[i4 + 2] + delta, 0, 255);
          }
        }
      }
      s.ctx.putImageData(img, x0, y0);
    }
  }

  PE.Retouch = new RetouchEngine();
})(window);
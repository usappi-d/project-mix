// image-editor/js/ui/optionbar.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils, Constants } = PE;

  const OPT_ICONS = {
    opNew: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="3" y="3" width="8" height="8" fill="currentColor" fill-opacity="0.3"/></svg>`,
    opAdd: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2 2H8V6H12V12H6V8H2V2Z" fill="currentColor" fill-opacity="0.3"/></svg>`,
    opSub: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="2" y="2" width="7" height="7" fill="currentColor" fill-opacity="0.3"/><rect x="5" y="5" width="7" height="7" stroke-dasharray="1.5 1.5"/></svg>`,
    opInt: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="2" y="2" width="7" height="7" opacity="0.5"/><rect x="5" y="5" width="7" height="7" opacity="0.5"/><rect x="5" y="5" width="4" height="4" fill="currentColor" fill-opacity="0.65"/></svg>`,
    alignTop: `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="1" y="1.5" width="12" height="1.4"/><rect x="3" y="4" width="3" height="7"/><rect x="8" y="4" width="3" height="5"/></svg>`,
    alignVCenter: `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="1" y="6.3" width="12" height="1.4"/><rect x="3" y="2.5" width="3" height="9"/><rect x="8" y="4" width="3" height="6"/></svg>`,
    alignBottom: `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="1" y="11" width="12" height="1.4"/><rect x="3" y="3" width="3" height="7"/><rect x="8" y="5" width="3" height="5"/></svg>`,
    alignLeft: `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="1.5" y="1" width="1.4" height="12"/><rect x="4" y="3" width="7" height="3"/><rect x="4" y="8" width="5" height="3"/></svg>`,
    alignHCenter: `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="6.3" y="1" width="1.4" height="12"/><rect x="2.5" y="3" width="9" height="3"/><rect x="4" y="8" width="6" height="3"/></svg>`,
    alignRight: `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="11" y="1" width="1.4" height="12"/><rect x="3" y="3" width="7" height="3"/><rect x="5" y="8" width="5" height="3"/></svg>`,
    distH: `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="2" y="2" width="1.2" height="10"/><rect x="10.8" y="2" width="1.2" height="10"/><rect x="5" y="4" width="4" height="6"/></svg>`,
    distV: `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="2" y="2" width="10" height="1.2"/><rect x="2" y="10.8" width="10" height="1.2"/><rect x="4" y="5" width="6" height="4"/></svg>`,
    swapWH: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M1.5 3.5H10M8 1.5L10 3.5L8 5.5M10.5 8.5H2M4 6.5L2 8.5L4 10.5"/></svg>`,
    gradLinear: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.1"><rect x="1.5" y="2.5" width="11" height="9"/><line x1="4" y1="2.5" x2="4" y2="11.5" opacity="0.8"/><line x1="7" y1="2.5" x2="7" y2="11.5" opacity="0.45"/><line x1="10" y1="2.5" x2="10" y2="11.5" opacity="0.2"/></svg>`,
    gradRadial: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.1"><rect x="1.5" y="2.5" width="11" height="9"/><circle cx="7" cy="7" r="3" opacity="0.7"/><circle cx="7" cy="7" r="1.2" fill="currentColor"/></svg>`,
    gradAngle: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.1"><rect x="1.5" y="2.5" width="11" height="9"/><line x1="7" y1="7" x2="12.5" y2="3.5"/><line x1="7" y1="7" x2="12.5" y2="10.5" opacity="0.4"/></svg>`,
    gradReflected: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.1"><rect x="1.5" y="2.5" width="11" height="9"/><line x1="7" y1="2.5" x2="7" y2="11.5" stroke-width="2"/><line x1="4.5" y1="2.5" x2="4.5" y2="11.5" opacity="0.5"/><line x1="9.5" y1="2.5" x2="9.5" y2="11.5" opacity="0.5"/></svg>`,
    gradDiamond: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.1"><rect x="1.5" y="2.5" width="11" height="9"/><polygon points="7,3.5 10.5,7 7,10.5 3.5,7" fill="currentColor" fill-opacity="0.35"/></svg>`,
    shapeRect: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="3" width="10" height="8"/></svg>`,
    shapeEllipse: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><ellipse cx="7" cy="7" rx="5" ry="4"/></svg>`,
    shapeTriangle: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><polygon points="7,2 12,11.5 2,11.5"/></svg>`,
    shapePolygon: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><polygon points="7,1.8 12,5.3 10.1,11.5 3.9,11.5 2,5.3"/></svg>`,
    shapeLine: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="2.5" y1="11.5" x2="11.5" y2="2.5"/></svg>`
  };

  const TOOL_NAMES = {
    move: '移動ツール', 'marquee-rect': '長方形選択', 'marquee-ellipse': '楕円形選択',
    'marquee-row': '1行選択', 'marquee-col': '1列選択', lasso: 'なげなわ',
    'lasso-poly': '多角形選択', 'lasso-magnet': 'マグネット選択', 'select-object': 'オブジェクト選択',
    'select-quick': 'クイック選択', 'select-wand': '自動選択', crop: '切り抜き',
    eyedropper: 'スポイト', 'color-sampler': 'カラーサンプラー', 'ruler-tool': 'ものさしツール',
    'spot-healing': 'スポット修復', brush: 'ブラシ', pencil: '鉛筆', 'clone-stamp': 'コピースタンプ',
    eraser: '消しゴム', 'eraser-magic': 'マジック消しゴム', gradient: 'グラデーション',
    'paint-bucket': '塗りつぶし', 'blur-tool': 'ぼかしツール', 'sharpen-tool': 'シャープツール',
    'smudge-tool': '指先ツール', dodge: '覆い焼き', burn: '焼き込み', sponge: 'スポンジ',
    pen: 'ペン', text: '文字', shape: 'シェイプ', hand: '手のひら', rotate: '画面回転', zoom: 'ズーム'
  };

  class OptionBarUI {
    constructor() { this.container = null; }

    _t(str) {
      return PE.I18n ? PE.I18n.translateText(str) : str;
    }

    _isEn() {
      return PE.I18n?.lang === 'en';
    }

    init() {
      this.container = document.getElementById('option-bar');
      if (!this.container) return;
      this._ensureOptionDefaults();
      this.render();

      Events.on('tool:changed', () => this.render());
      Events.on('tool:options-changed', ({ toolId }) => { if (toolId === PE.State.activeTool) this.render(); });
      Events.on('layers:changed', () => { if (PE.State.activeTool === 'text') this.render(); });
      Events.on('transform:changed', () => this.render());
      Events.on('crop:changed', () => { if (PE.State.activeTool === 'crop') this._syncCropInputs(); });
      Events.on('measure:updated', (m) => { if (PE.State.activeTool === 'ruler-tool') this._updateRulerReadout(m); });
      Events.on('samplers:updated', () => { if (PE.State.activeTool === 'color-sampler') this.render(); });
      Events.on('language:changed', () => this.render());
      Events.on('viewport:changed', () => {
        if (PE.State.activeTool === 'rotate') {
          const inp = document.getElementById('opt-rotate-angle'), doc = PE.State.getActiveDocument();
          if (inp && doc) inp.value = Math.round(doc.viewport.rotation);
        }
      });
    }

    _ensureOptionDefaults() {
      if (PE.Paint?.ensureDefaults) PE.Paint.ensureDefaults();
      if (PE.Retouch?.ensureDefaults) PE.Retouch.ensureDefaults();
      if (PE.Crop?.ensureOptions) PE.Crop.ensureOptions();
      if (PE.Vector?.ensureDefaults) PE.Vector.ensureDefaults();
      if (PE.Text?.ensureDefaults) PE.Text.ensureDefaults();
      const opts = PE.State.toolOptions;
      if (!opts.move) opts.move = { autoSelect: true, autoSelectMode: 'layer', showTransformControls: true, alignTarget: 'canvas' };
      else if (!opts.move.alignTarget) opts.move.alignTarget = 'canvas';
      if (!opts.selection) {
        opts.selection = {
          operation: 'new', feather: 0, antiAlias: true, marqueeStyle: 'normal', width: 100, height: 100,
          magnetWidth: 10, magnetContrast: 10, magnetFrequency: 57, objectMode: 'rect', sampleAllLayers: false,
          quickBrushSize: 20, wandSampleSize: 'point', wandTolerance: 32, wandContiguous: true
        };
      }
    }

    render() {
      if (!this.container) return;
      this._ensureOptionDefaults();
      const doc = PE.State.getActiveDocument();
      if (PE.Transform?.isActive(doc)) { this._renderTransformOptions(); return; }

      const toolId = PE.State.activeTool;
      const displayName = this._t(TOOL_NAMES[toolId] || toolId);
      const iconHtml = PE.UI.ToolbarIcons?.[toolId] || '';
      this.container.innerHTML = '';

      const badge = document.createElement('div');
      badge.className = 'opt-tool-badge';
      badge.innerHTML = `${iconHtml}<span>${Utils.escapeHtml(displayName)}</span>`;
      this.container.appendChild(badge);

      const map = {
        move: () => this._renderMoveOptions(),
        'marquee-rect': () => this._renderMarqueeOptions(false),
        'marquee-ellipse': () => this._renderMarqueeOptions(true),
        'marquee-row': () => this._renderSingleLineMarqueeOptions(),
        'marquee-col': () => this._renderSingleLineMarqueeOptions(),
        lasso: () => this._renderLassoOptions(),
        'lasso-poly': () => this._renderLassoOptions(),
        'lasso-magnet': () => this._renderMagnetLassoOptions(),
        'select-object': () => this._renderObjectSelectOptions(),
        'select-quick': () => this._renderQuickSelectOptions(),
        'select-wand': () => this._renderWandOptions(),
        crop: () => this._renderCropOptions(),
        eyedropper: () => this._renderEyedropperOptions(),
        'color-sampler': () => this._renderSamplerOptions(),
        'ruler-tool': () => this._renderRulerOptions(),
        'spot-healing': () => this._renderSpotHealingOptions(),
        'clone-stamp': () => this._renderCloneStampOptions(),
        'blur-tool': () => this._renderBlurSharpenOptions('blur-tool'),
        'sharpen-tool': () => this._renderBlurSharpenOptions('sharpen-tool'),
        'smudge-tool': () => this._renderSmudgeOptions(),
        dodge: () => this._renderDodgeBurnOptions(),
        burn: () => this._renderDodgeBurnOptions(),
        sponge: () => this._renderSpongeOptions(),
        brush: () => this._renderBrushOptions(),
        pencil: () => this._renderPencilOptions(),
        eraser: () => this._renderEraserOptions(),
        'eraser-magic': () => this._renderMagicEraserOptions(),
        gradient: () => this._renderGradientOptions(),
        'paint-bucket': () => this._renderPaintBucketOptions(),
        pen: () => this._renderPenOptions(),
        text: () => this._renderTextOptions(),
        shape: () => this._renderShapeOptions(),
        hand: () => this._renderHandOptions(),
        zoom: () => this._renderZoomOptions(),
        rotate: () => this._renderRotateOptions()
      };
      (map[toolId] || (() => this._renderStubOptions()))();
    }

    _renderRulerOptions() {
      const m = PE.Measure ? PE.Measure.getRulerMetrics() : null;
      const readout = document.createElement('div');
      readout.id = 'opt-ruler-readout';
      readout.className = 'opt-group tabular-nums';
      this.container.appendChild(readout);
      this._updateRulerReadout(m);
      this.container.append(
        this._createDivider(),
        this._makeActionBtn(this._t('レイヤーの角度補正'), () => PE.Measure && PE.Measure.straightenActiveLayer()),
        this._makeActionBtn(this._t('クリア'), () => PE.Measure && PE.Measure.clearRuler())
      );
    }

    _updateRulerReadout(m) {
      const el = document.getElementById('opt-ruler-readout');
      if (!el) return;
      el.textContent = m
        ? `X:${m.x}  Y:${m.y}  W:${m.w}  H:${m.h}  A:${m.angle}°  L1:${m.length}px`
        : this._t('ドラッグして2点間の距離・角度を計測');
    }

    _renderSamplerOptions() {
      const doc = PE.State.getActiveDocument();
      const cnt = (PE.Measure && doc) ? PE.Measure.samplers.filter((s) => s.docId === doc.id).length : 0;
      const info = document.createElement('span');
      info.className = 'opt-group tabular-nums';
      info.textContent = this._t(`登録数: ${cnt} / 10 (情報パネルで数値比較)`);
      this.container.append(
        info, this._createDivider(),
        this._makeActionBtn(this._t('すべてをクリア'), () => PE.Measure && PE.Measure.clearSamplers())
      );
    }

    _renderSpotHealingOptions() {
      const cfg = PE.State.toolOptions.spotHealing;
      this.container.append(this._num('サイズ:', cfg.size, 1, 500, 1, 'px', (v) => { cfg.size = v; }), this._num('硬さ:', cfg.hardness, 0, 100, 5, '%', (v) => { cfg.hardness = v; }));
    }

    _renderCloneStampOptions() {
      const cfg = PE.State.toolOptions.cloneStamp;
      this.container.append(
        this._num('サイズ:', cfg.size, 1, 500, 1, 'px', (v) => { cfg.size = v; }),
        this._num('硬さ:', cfg.hardness, 0, 100, 5, '%', (v) => { cfg.hardness = v; }),
        this._num('不透明度:', cfg.opacity, 1, 100, 1, '%', (v) => { cfg.opacity = v; }),
        this._chk('調整', cfg.aligned, (v) => { cfg.aligned = v; }),
        this._sel('サンプル:', [['current', '現在のレイヤー'], ['all', 'すべてのレイヤー']], cfg.sampleTarget, (v) => { cfg.sampleTarget = v; }),
        this._createDivider()
      );
      const hint = document.createElement('span'); hint.className = 'opt-group'; hint.textContent = this._t('Alt+クリックでソース指定');
      this.container.appendChild(hint);
    }

    _renderBlurSharpenOptions(toolId) {
      const cfg = toolId === 'sharpen-tool' ? PE.State.toolOptions.sharpenTool : PE.State.toolOptions.blurTool;
      this.container.append(this._num('サイズ:', cfg.size, 1, 500, 1, 'px', (v) => { cfg.size = v; }), this._num('強さ:', cfg.strength, 1, 100, 5, '%', (v) => { cfg.strength = v; }));
    }

    _renderSmudgeOptions() {
      const cfg = PE.State.toolOptions.smudgeTool;
      this.container.append(this._num('サイズ:', cfg.size, 1, 500, 1, 'px', (v) => { cfg.size = v; }), this._num('強さ:', cfg.strength, 1, 100, 5, '%', (v) => { cfg.strength = v; }), this._chk('指先ペイント', cfg.fingerPainting, (v) => { cfg.fingerPainting = v; }));
    }

    _renderDodgeBurnOptions() {
      const cfg = PE.State.toolOptions.dodgeBurn;
      this.container.append(
        this._num('サイズ:', cfg.size, 1, 500, 1, 'px', (v) => { cfg.size = v; }),
        this._sel('範囲:', [['shadows', 'シャドウ'], ['midtones', '中間調'], ['highlights', 'ハイライト']], cfg.range, (v) => { cfg.range = v; }),
        this._num('露光量:', cfg.exposure, 1, 100, 5, '%', (v) => { cfg.exposure = v; })
      );
    }

    _renderSpongeOptions() {
      const cfg = PE.State.toolOptions.sponge;
      this.container.append(
        this._num('サイズ:', cfg.size, 1, 500, 1, 'px', (v) => { cfg.size = v; }),
        this._sel('モード:', [['saturate', '彩度を上げる'], ['desaturate', '彩度を下げる']], cfg.mode, (v) => { cfg.mode = v; }),
        this._num('流量:', cfg.flow, 1, 100, 5, '%', (v) => { cfg.flow = v; })
      );
    }

    _renderPenOptions() {
      PE.Vector?.ensureDefaults?.();
      const cfg = PE.State.toolOptions.pen;
      const isEn = this._isEn();
      const cutBtn = this._makeActionBtn(isEn ? 'Cut Out Selection' : '選択範囲にして切り抜く', () => PE.Vector?.cutoutSelectionFromPath());
      cutBtn.title = isEn ? 'Turn closed path into a cut-out layer' : '閉じたパスを選択範囲にして切り抜きレイヤー化';
      this.container.append(
        this._selRaw(isEn ? 'Mode:' : 'モード:', [
          ['path', isEn ? 'Path' : 'パス'],
          ['shape', isEn ? 'Shape' : 'シェイプ'],
          ['pixel', isEn ? 'Pixel' : 'ピクセル']
        ], cfg.mode || 'path', (v) => { cfg.mode = v; this.render(); }),
        this._chkRaw(isEn ? 'Auto Add/Delete' : '自動追加/削除', cfg.autoAddDelete !== false, (v) => { cfg.autoAddDelete = v; }),
        this._chk('ラバーバンド', cfg.rubberBand !== false, (v) => { cfg.rubberBand = v; PE.Renderer.requestRender(); }),
        this._num('線幅:', cfg.strokeWidth || 3, 1, 200, 1, 'px', (v) => { cfg.strokeWidth = v; }),
        this._createDivider(),
        cutBtn,
        this._makeActionBtn(isEn ? 'Make Shape' : 'シェイプ作成', () => PE.Vector?.createShapeFromActivePath()),
        this._makeActionBtn(this._t('選択範囲を作成'), () => PE.Vector?.pathToSelection()),
        this._makeActionBtn(this._t('パスを塗りつぶし'), () => PE.Vector?.fillActivePath()),
        this._makeActionBtn(this._t('境界線で描く'), () => PE.Vector?.strokeActivePath()),
        this._makeActionBtn(this._t('パスを削除'), () => PE.Vector?.deleteActivePath()),
        this._createDivider()
      );
      const hint = document.createElement('span');
      hint.className = 'opt-group';
      hint.style.color = 'var(--text-muted)';
      hint.textContent = isEn ? 'Click: Point | Drag: Curve | Shift: 45°' : 'クリック:点 | ドラッグ:曲線 | Shift:45°';
      this.container.appendChild(hint);
    }

    _renderTextOptions() {
      const cfg = PE.State.toolOptions.text;
      this.container.append(
        this._sel('向き:', [['horizontal', '横書き'], ['vertical', '縦書き']], cfg.orientation, (v) => { cfg.orientation = v; }),
        this._sel('フォント:', [['Yu Gothic UI, Meiryo, sans-serif', 'ゴシック'], ['Yu Mincho, MS PMincho, serif', '明朝'], ['Inter, Segoe UI, Arial, sans-serif', 'Inter/Arial'], ['Consolas, monospace', '等幅']], cfg.fontFamily, (v) => { cfg.fontFamily = v; }),
        this._num('サイズ:', cfg.fontSize, 6, 500, 1, 'px', (v) => { cfg.fontSize = v; }),
        this._sel('ワープ:', [['none', 'なし'], ['arc', '円弧'], ['flag', '旗'], ['wave', '波形'], ['bulge', '膨張']], cfg.warpStyle, (v) => { cfg.warpStyle = v; })
      );
      const doc = PE.State.getActiveDocument(), layer = PE.State.getActiveLayer(doc);
      if (layer && layer.type === 'text' && PE.Text) {
        this.container.appendChild(this._createDivider());
        const b = this._makeActionBtn(this._t('選択テキストを編集...'), () => PE.Text.openEditDialog(doc, layer));
        b.classList.add('active');
        this.container.appendChild(b);
      }
    }

    _renderShapeOptions() {
      const cfg = PE.State.toolOptions.shape;
      const types = [
        { id: 'rect', title: '長方形', icon: OPT_ICONS.shapeRect }, { id: 'ellipse', title: '楕円形', icon: OPT_ICONS.shapeEllipse },
        { id: 'triangle', title: '三角形', icon: OPT_ICONS.shapeTriangle }, { id: 'polygon', title: '多角形/星', icon: OPT_ICONS.shapePolygon },
        { id: 'line', title: 'ライン', icon: OPT_ICONS.shapeLine }
      ];
      const seg = document.createElement('div'); seg.className = 'opt-segmented';
      for (const t of types) {
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'opt-seg-btn' + (cfg.shapeType === t.id ? ' active' : '');
        b.title = this._t(t.title); b.innerHTML = t.icon;
        b.addEventListener('click', () => { cfg.shapeType = t.id; this.render(); });
        seg.appendChild(b);
      }
      this.container.append(seg, this._createDivider());
      if (cfg.shapeType !== 'line') {
        this.container.appendChild(this._chk('塗り:', cfg.fillEnabled, (v) => { cfg.fillEnabled = v; }));
        const fc = document.createElement('input'); fc.type = 'color'; fc.value = cfg.fillColor || '#3574b8';
        fc.addEventListener('input', (e) => { cfg.fillColor = e.target.value; });
        this.container.appendChild(fc);
      }
      this.container.appendChild(this._chk('境界線:', cfg.strokeEnabled, (v) => { cfg.strokeEnabled = v; }));
      const sc = document.createElement('input'); sc.type = 'color'; sc.value = cfg.strokeColor || '#ffffff';
      sc.addEventListener('input', (e) => { cfg.strokeColor = e.target.value; });
      this.container.append(sc, this._num('太さ:', cfg.strokeWidth, 0, 100, 1, 'px', (v) => { cfg.strokeWidth = v; }));
      if (cfg.shapeType === 'rect') this.container.appendChild(this._num('角丸:', cfg.cornerRadius, 0, 200, 1, 'px', (v) => { cfg.cornerRadius = v; }));
      else if (cfg.shapeType === 'polygon') this.container.append(this._num('辺数:', cfg.sides, 3, 24, 1, '', (v) => { cfg.sides = v; }), this._chk('星形', cfg.isStar, (v) => { cfg.isStar = v; }));
    }

    _renderTransformOptions() {
      const s = PE.Transform.session;
      this.container.innerHTML = '';
      const badge = document.createElement('div'); badge.className = 'opt-tool-badge'; badge.innerHTML = `<span>${Utils.escapeHtml(this._t('自由変形 (Ctrl+T)'))}</span>`;
      const wf = this._num('W:', Math.round(s.w), 1, 16384, 1, 'px', (v) => {
        if (s.keepAspect) {
          s.h = Math.max(1, Math.round(v / (s.w / Math.max(1, s.h))));
          const hi = document.getElementById('opt-tx-h'); if (hi) hi.value = s.h;
        }
        s.w = v; PE.Renderer.requestRender();
      }, 'opt-num-sm');
      wf.querySelector('input').id = 'opt-tx-w';
      const hf = this._num('H:', Math.round(s.h), 1, 16384, 1, 'px', (v) => {
        if (s.keepAspect) {
          s.w = Math.max(1, Math.round(v * (s.w / Math.max(1, s.h))));
          const wi = document.getElementById('opt-tx-w'); if (wi) wi.value = s.w;
        }
        s.h = v; PE.Renderer.requestRender();
      }, 'opt-num-sm');
      hf.querySelector('input').id = 'opt-tx-h';

      this.container.append(
        badge,
        this._num('X:', Math.round(s.cx), -16384, 16384, 1, 'px', (v) => { s.cx = v; PE.Renderer.requestRender(); }, 'opt-num-sm'),
        this._num('Y:', Math.round(s.cy), -16384, 16384, 1, 'px', (v) => { s.cy = v; PE.Renderer.requestRender(); }, 'opt-num-sm'),
        wf, hf,
        this._chk('縦横比維持', s.keepAspect, (v) => { s.keepAspect = v; }),
        this._num('回転:', Math.round(s.rotation), -180, 180, 1, '°', (v) => { s.rotation = Utils.normalizeAngle(v); PE.Renderer.requestRender(); }),
        this._createDivider(),
        this._makeActionBtn(this._t('水平反転'), () => PE.Transform.flip(true)),
        this._makeActionBtn(this._t('垂直反転'), () => PE.Transform.flip(false)),
        this._createDivider(),
        this._makeActionBtn(this._t('キャンセル (Esc)'), () => PE.Transform.cancel())
      );
      const ok = this._makeActionBtn(this._t('確定 (Enter)'), () => PE.Transform.commit()); ok.classList.add('active');
      this.container.appendChild(ok);
    }

    _renderCropOptions() {
      const cfg = PE.Crop.ensureOptions(), s = PE.Crop.session;
      this.container.appendChild(this._sel('比率:', [['free', '比率なし'], ['original', '元の比率'], ['1:1', '1:1'], ['4:5', '4:5'], ['5:7', '5:7'], ['2:3', '2:3'], ['16:9', '16:9']], cfg.ratioPreset, (v) => { cfg.ratioPreset = v; PE.Crop.applyRatioPreset(); this.render(); }));
      if (s) {
        const wf = this._num('幅:', s.w, 1, 16384, 1, 'px', (v) => { s.w = v; PE.Renderer.requestRender(); }, 'opt-num-sm'); wf.querySelector('input').id = 'opt-crop-w';
        const hf = this._num('高さ:', s.h, 1, 16384, 1, 'px', (v) => { s.h = v; PE.Renderer.requestRender(); }, 'opt-num-sm'); hf.querySelector('input').id = 'opt-crop-h';
        this.container.append(wf, hf);
      }
      this.container.append(
        this._createDivider(),
        this._sel('ガイド:', [['thirds', '三分割法'], ['grid', 'グリッド'], ['diagonal', '対角線'], ['golden', '黄金比'], ['none', '非表示']], cfg.overlay, (v) => { cfg.overlay = v; PE.Renderer.requestRender(); }),
        this._chk('切り抜いたピクセルを削除', cfg.deleteCropped, (v) => { cfg.deleteCropped = v; }),
        this._createDivider(),
        this._makeActionBtn(this._t('キャンセル (Esc)'), () => { PE.Crop.cancel(); PE.State.setActiveTool('move'); })
      );
      const ok = this._makeActionBtn(this._t('実行 (Enter)'), () => PE.Crop.commit()); ok.classList.add('active');
      this.container.appendChild(ok);
    }

    _syncCropInputs() {
      const s = PE.Crop?.session; if (!s) return;
      const wi = document.getElementById('opt-crop-w'), hi = document.getElementById('opt-crop-h');
      if (wi) wi.value = Math.round(s.w); if (hi) hi.value = Math.round(s.h);
    }

    _appendSymmetryControls() {
      const sym = PE.State.toolOptions.symmetry || { mode: 'none', segments: 6 };
      this.container.append(this._createDivider(), this._sel('対称:', [['none', 'オフ'], ['vertical', '垂直'], ['horizontal', '水平'], ['dual', '2軸'], ['mandala', 'マンダラ']], sym.mode, (v) => { sym.mode = v; PE.Renderer.requestRender(); this.render(); }));
      if (sym.mode === 'mandala') this.container.appendChild(this._num('分割:', sym.segments, 3, 16, 1, '', (v) => { sym.segments = v; PE.Renderer.requestRender(); }));
    }

    _renderEyedropperOptions() {
      const cfg = PE.State.toolOptions.eyedropper;
      this.container.append(
        this._sel('サイズ:', [['point', 'ポイント'], ['3', '3×3'], ['5', '5×5'], ['11', '11×11'], ['31', '31×31']], cfg.sampleSize, (v) => { cfg.sampleSize = v; }),
        this._sel('対象:', [['all', 'すべて'], ['current', '現在レイヤー']], cfg.sampleTarget, (v) => { cfg.sampleTarget = v; })
      );
    }

    _renderBrushOptions() {
      const cfg = PE.State.toolOptions.brush;
      this.container.append(
        this._num('サイズ:', cfg.size, 1, 500, 1, 'px', (v) => { cfg.size = v; }),
        this._num('硬さ:', cfg.hardness, 0, 100, 5, '%', (v) => { cfg.hardness = v; }),
        this._createDivider(), this._blendSel(cfg.blendMode, (v) => { cfg.blendMode = v; }),
        this._num('不透明度:', cfg.opacity, 1, 100, 1, '%', (v) => { cfg.opacity = v; }),
        this._num('流量:', cfg.flow, 1, 100, 1, '%', (v) => { cfg.flow = v; }),
        this._num('スムージング:', cfg.smoothing, 0, 100, 5, '%', (v) => { cfg.smoothing = v; })
      );
      this._appendSymmetryControls();
    }

    _renderPencilOptions() {
      const cfg = PE.State.toolOptions.pencil;
      this.container.append(
        this._num('サイズ:', cfg.size, 1, 500, 1, 'px', (v) => { cfg.size = v; }),
        this._createDivider(), this._blendSel(cfg.blendMode, (v) => { cfg.blendMode = v; }),
        this._num('不透明度:', cfg.opacity, 1, 100, 1, '%', (v) => { cfg.opacity = v; }),
        this._chk('自動消去', cfg.autoErase, (v) => { cfg.autoErase = v; })
      );
      this._appendSymmetryControls();
    }

    _renderEraserOptions() {
      const cfg = PE.State.toolOptions.eraser;
      this.container.append(
        this._sel('モード:', [['brush', 'ブラシ'], ['pencil', '鉛筆'], ['block', 'ブロック']], cfg.mode, (v) => { cfg.mode = v; this.render(); }),
        this._num('サイズ:', cfg.size, 1, 500, 1, 'px', (v) => { cfg.size = v; })
      );
      if (cfg.mode === 'brush') this.container.appendChild(this._num('硬さ:', cfg.hardness, 0, 100, 5, '%', (v) => { cfg.hardness = v; }));
      this.container.append(this._createDivider(), this._num('不透明度:', cfg.opacity, 1, 100, 1, '%', (v) => { cfg.opacity = v; }), this._num('流量:', cfg.flow, 1, 100, 1, '%', (v) => { cfg.flow = v; }));
      this._appendSymmetryControls();
    }

    _renderMagicEraserOptions() {
      const cfg = PE.State.toolOptions.magicEraser;
      this.container.append(this._num('許容値:', cfg.tolerance, 0, 255, 1, '', (v) => { cfg.tolerance = v; }), this._chk('隣接', cfg.contiguous, (v) => { cfg.contiguous = v; }), this._chk('全レイヤー', cfg.sampleAllLayers, (v) => { cfg.sampleAllLayers = v; }), this._num('不透明度:', cfg.opacity, 1, 100, 1, '%', (v) => { cfg.opacity = v; }));
    }

    _renderGradientOptions() {
      const cfg = PE.State.toolOptions.gradient;
      this.container.appendChild(this._sel('形式:', [['fg-bg', '描画色→背景色'], ['fg-trans', '描画色→透明']], cfg.preset, (v) => { cfg.preset = v; }));
      const types = [{ id: 'linear', title: '線形', icon: OPT_ICONS.gradLinear }, { id: 'radial', title: '円形', icon: OPT_ICONS.gradRadial }, { id: 'angle', title: '角度', icon: OPT_ICONS.gradAngle }, { id: 'reflected', title: '反射', icon: OPT_ICONS.gradReflected }, { id: 'diamond', title: 'ひし形', icon: OPT_ICONS.gradDiamond }];
      const seg = document.createElement('div'); seg.className = 'opt-segmented';
      for (const t of types) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'opt-seg-btn' + (cfg.type === t.id ? ' active' : '');
        b.title = this._t(t.title); b.innerHTML = t.icon; b.addEventListener('click', () => { cfg.type = t.id; this.render(); });
        seg.appendChild(b);
      }
      this.container.append(seg, this._createDivider(), this._blendSel(cfg.blendMode, (v) => { cfg.blendMode = v; }), this._num('不透明度:', cfg.opacity, 1, 100, 1, '%', (v) => { cfg.opacity = v; }), this._chk('逆方向', cfg.reverse, (v) => { cfg.reverse = v; }));
    }

    _renderPaintBucketOptions() {
      const cfg = PE.State.toolOptions.paintBucket;
      this.container.append(this._blendSel(cfg.blendMode, (v) => { cfg.blendMode = v; }), this._num('不透明度:', cfg.opacity, 1, 100, 1, '%', (v) => { cfg.opacity = v; }), this._num('許容値:', cfg.tolerance, 0, 255, 1, '', (v) => { cfg.tolerance = v; }), this._chk('隣接', cfg.contiguous, (v) => { cfg.contiguous = v; }), this._chk('全レイヤー', cfg.sampleAllLayers, (v) => { cfg.sampleAllLayers = v; }));
    }

    _renderMoveOptions() {
      const opts = PE.State.toolOptions.move;
      const layerLbl = this._isEn() ? 'Layer' : 'レイヤー';
      const groupLbl = this._isEn() ? 'Group' : 'グループ';
      this.container.append(
        this._chk('自動選択:', opts.autoSelect, (v) => { opts.autoSelect = v; }),
        this._selRaw('', [['layer', layerLbl], ['group', groupLbl]], opts.autoSelectMode, (v) => { opts.autoSelectMode = v; }),
        this._chk('バウンディングボックス', opts.showTransformControls, (v) => { opts.showTransformControls = v; Events.emit('viewport:render-request', {}); }),
        this._createDivider()
      );
      const aligns = [
        ['align-top', '上端', OPT_ICONS.alignTop], ['align-v-center', '垂直中央', OPT_ICONS.alignVCenter], ['align-bottom', '下端', OPT_ICONS.alignBottom],
        ['align-left', '左端', OPT_ICONS.alignLeft], ['align-h-center', '水平中央', OPT_ICONS.alignHCenter], ['align-right', '右端', OPT_ICONS.alignRight],
        ['dist-v', '垂直等間隔', OPT_ICONS.distV], ['dist-h', '水平等間隔', OPT_ICONS.distH]
      ];
      const seg = document.createElement('div'); seg.className = 'opt-segmented';
      for (const [id, title, ic] of aligns) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'opt-seg-btn'; b.title = this._t(title); b.innerHTML = ic;
        b.addEventListener('click', () => Events.emit('action:trigger', { action: id, alignTarget: opts.alignTarget }));
        seg.appendChild(b);
      }
      this.container.append(seg, this._sel('整列先:', [['canvas', 'キャンバス'], ['selection', '選択範囲']], opts.alignTarget, (v) => { opts.alignTarget = v; }));
    }

    _featherNum(val, fn) {
      return this._numRaw(this._isEn() ? 'Feather:' : 'ぼかし:', val, 0, 250, 1, 'px', fn);
    }

    _renderMarqueeOptions(hasAA) {
      const sel = PE.State.toolOptions.selection;
      this.container.append(this._opSeg(), this._createDivider(), this._featherNum(sel.feather, (v) => { sel.feather = v; }));
      if (hasAA) this.container.appendChild(this._chk('アンチエイリアス', sel.antiAlias, (v) => { sel.antiAlias = v; }));
      this.container.appendChild(this._createDivider(), this._sel('スタイル:', [['normal', '標準'], ['fixedRatio', '比率固定'], ['fixedSize', '固定']], sel.marqueeStyle, (v) => { sel.marqueeStyle = v; this.render(); }));
      const locked = sel.marqueeStyle !== 'normal', unit = sel.marqueeStyle === 'fixedSize' ? 'px' : '';
      const wf = this._num('幅:', sel.width, 1, 16384, 1, unit, (v) => { sel.width = v; }, 'opt-num-sm');
      const hf = this._num('高さ:', sel.height, 1, 16384, 1, unit, (v) => { sel.height = v; }, 'opt-num-sm');
      wf.querySelector('input').disabled = !locked; hf.querySelector('input').disabled = !locked;
      const sw = document.createElement('button'); sw.type = 'button'; sw.className = 'icon-btn'; sw.disabled = !locked; sw.innerHTML = OPT_ICONS.swapWH;
      sw.title = this._isEn() ? 'Swap Width and Height' : '幅と高さを入れ替え';
      sw.addEventListener('click', () => { const t = sel.width; sel.width = sel.height; sel.height = t; this.render(); });
      this.container.append(wf, sw, hf, this._createDivider(), this._makeActionBtn(this._t('選択とマスク...'), () => Events.emit('action:trigger', { action: 'select-and-mask' })));
    }

    _renderSingleLineMarqueeOptions() { const sel = PE.State.toolOptions.selection; this.container.append(this._opSeg(), this._createDivider(), this._featherNum(sel.feather, (v) => { sel.feather = v; })); }
    _renderLassoOptions() { const sel = PE.State.toolOptions.selection; this.container.append(this._opSeg(), this._createDivider(), this._featherNum(sel.feather, (v) => { sel.feather = v; }), this._chk('アンチエイリアス', sel.antiAlias, (v) => { sel.antiAlias = v; })); }
    _renderMagnetLassoOptions() {
      const sel = PE.State.toolOptions.selection;
      this.container.append(this._opSeg(), this._createDivider(), this._featherNum(sel.feather, (v) => { sel.feather = v; }), this._num('幅:', sel.magnetWidth, 1, 256, 1, 'px', (v) => { sel.magnetWidth = v; }), this._num('コントラスト:', sel.magnetContrast, 1, 100, 1, '%', (v) => { sel.magnetContrast = v; }), this._num('頻度:', sel.magnetFrequency, 0, 100, 1, '', (v) => { sel.magnetFrequency = v; }));
    }
    _renderObjectSelectOptions() {
      const sel = PE.State.toolOptions.selection;
      this.container.append(this._opSeg(), this._createDivider(), this._sel('モード:', [['rect', '長方形'], ['lasso', 'なげなわ']], sel.objectMode, (v) => { sel.objectMode = v; }), this._chk('全レイヤー', sel.sampleAllLayers, (v) => { sel.sampleAllLayers = v; }), this._createDivider(), this._subjectCtrl());
    }
    _renderQuickSelectOptions() {
      const sel = PE.State.toolOptions.selection;
      this.container.append(this._opSeg(['new', 'add', 'subtract']), this._createDivider(), this._num('サイズ:', sel.quickBrushSize, 1, 500, 1, 'px', (v) => { sel.quickBrushSize = v; }), this._chk('全レイヤー', sel.sampleAllLayers, (v) => { sel.sampleAllLayers = v; }), this._createDivider(), this._subjectCtrl());
    }
    _renderWandOptions() {
      const sel = PE.State.toolOptions.selection;
      this.container.append(this._opSeg(), this._createDivider(), this._sel('サンプル:', [['point', 'ポイント'], ['3', '3×3'], ['5', '5×5'], ['11', '11×11'], ['31', '31×31']], sel.wandSampleSize, (v) => { sel.wandSampleSize = v; }), this._num('許容値:', sel.wandTolerance, 0, 255, 1, '', (v) => { sel.wandTolerance = v; }), this._chk('隣接', sel.wandContiguous, (v) => { sel.wandContiguous = v; }), this._chk('全レイヤー', sel.sampleAllLayers, (v) => { sel.sampleAllLayers = v; }), this._createDivider(), this._subjectCtrl());
    }

    _renderHandOptions() { this.container.append(this._makeActionBtn('100%', () => PE.Renderer.actualSize()), this._makeActionBtn(this._t('画面サイズに合わせる'), () => PE.Renderer.fitToScreen()), this._makeActionBtn(this._t('画面全体を埋める'), () => PE.Renderer.fillScreen())); }
    _renderZoomOptions() {
      const opts = PE.State.toolOptions.zoom;
      const bIn = this._makeActionBtn(this._t('+ 拡大'), () => { opts.mode = 'in'; this.render(); }); if (opts.mode === 'in') bIn.classList.add('active');
      const bOut = this._makeActionBtn(this._t('- 縮小'), () => { opts.mode = 'out'; this.render(); }); if (opts.mode === 'out') bOut.classList.add('active');
      this.container.append(bIn, bOut, this._createDivider(), this._chk('スクラブズーム', opts.scrubZoom, (v) => { opts.scrubZoom = v; }), this._createDivider(), this._makeActionBtn('100%', () => PE.Renderer.actualSize()), this._makeActionBtn(this._t('画面サイズに合わせる'), () => PE.Renderer.fitToScreen()));
    }
    _renderRotateOptions() {
      const doc = PE.State.getActiveDocument();
      const f = this._num('角度:', doc ? Math.round(doc.viewport.rotation) : 0, -180, 180, 1, '°', (v) => {
        const d = PE.State.getActiveDocument(); if (!d) return;
        d.viewport.rotation = Utils.normalizeAngle(v); Events.emit('viewport:changed', { doc: d }); PE.Renderer.requestRender();
      }, 'opt-num-sm');
      f.querySelector('input').id = 'opt-rotate-angle';
      this.container.append(f, this._makeActionBtn(this._t('表示をリセット'), () => PE.Renderer.resetRotation()));
    }
    _renderStubOptions() { const g = document.createElement('div'); g.className = 'opt-group'; g.textContent = this._t('後続工程で有効化されます'); this.container.appendChild(g); }

    _opSeg(allowed = ['new', 'add', 'subtract', 'intersect']) {
      const sel = PE.State.toolOptions.selection;
      if (!allowed.includes(sel.operation)) sel.operation = allowed[0];
      const defs = [['new', '新規', OPT_ICONS.opNew], ['add', '追加 (Shift)', OPT_ICONS.opAdd], ['subtract', '削除 (Alt)', OPT_ICONS.opSub], ['intersect', '交差 (Shift+Alt)', OPT_ICONS.opInt]].filter(([id]) => allowed.includes(id));
      const seg = document.createElement('div'); seg.className = 'opt-segmented';
      for (const [id, title, ic] of defs) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'opt-seg-btn' + (sel.operation === id ? ' active' : '');
        b.title = this._t(title); b.innerHTML = ic; b.addEventListener('click', () => { sel.operation = id; this.render(); });
        seg.appendChild(b);
      }
      return seg;
    }

    _subjectCtrl() {
      const g = document.createElement('div'); g.className = 'opt-group';
      const s = document.createElement('select');
      s.innerHTML = `<option value="device">${Utils.escapeHtml(this._t('デバイス'))}</option><option value="cloud">${Utils.escapeHtml(this._t('クラウド [拡張]'))}</option>`;
      const b = this._makeActionBtn(this._t('被写体を選択'), () => Events.emit('action:trigger', { action: 'select-subject', mode: s.value }));
      g.append(b, s); return g;
    }

    _blendSel(val, fn) { return this._sel('モード:', Constants.BLEND_MODES.map((m) => [m.id, m.label]), val, fn); }
    _selRaw(label, items, val, fn) {
      const g = document.createElement('div'); g.className = 'opt-group';
      if (label) { const sp = document.createElement('span'); sp.textContent = label; g.appendChild(sp); }
      const s = document.createElement('select');
      for (const [v, t] of items) { const o = document.createElement('option'); o.value = v; o.textContent = t; if (v === val) o.selected = true; s.appendChild(o); }
      s.addEventListener('change', (e) => fn(e.target.value));
      g.appendChild(s); return g;
    }
    _sel(label, items, val, fn) {
      return this._selRaw(label ? this._t(label) : '', items.map(([v, t]) => [v, this._t(t)]), val, fn);
    }
    _chkRaw(label, val, fn) {
      const l = document.createElement('label'); l.className = 'opt-label';
      const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!val;
      c.addEventListener('change', (e) => fn(e.target.checked));
      l.append(c, document.createTextNode(label)); return l;
    }
    _chk(label, val, fn) {
      return this._chkRaw(this._t(label), val, fn);
    }
    _numRaw(label, val, min, max, step, unit, fn, cls = 'opt-num-xs') {
      const g = document.createElement('div'); g.className = 'opt-group';
      const sp = document.createElement('span'); sp.textContent = label;
      sp.title = this._isEn() ? 'Drag horizontally to adjust' : '左右にドラッグして数値変更';
      const i = document.createElement('input'); i.type = 'number'; i.className = cls; i.value = val; i.min = min; i.max = max; i.step = step;
      const applyNum = (raw, isCommit) => {
        const parsed = parseFloat(raw);
        if (Number.isNaN(parsed)) { if (!isCommit) return; }
        const v = Utils.clamp(Number.isNaN(parsed) ? 0 : parsed, min, max);
        if (isCommit) i.value = v;
        fn(v);
        PE.Renderer?.requestRender();
      };
      i.addEventListener('input', (e) => applyNum(e.target.value, false));
      i.addEventListener('change', (e) => applyNum(e.target.value, true));
      g.append(sp, i);
      if (unit) { const u = document.createElement('span'); u.textContent = unit; g.appendChild(u); }
      return g;
    }
    _num(label, val, min, max, step, unit, fn, cls = 'opt-num-xs') {
      return this._numRaw(this._t(label), val, min, max, step, unit, fn, cls);
    }
    _createDivider() { const d = document.createElement('span'); d.className = 'opt-divider'; return d; }
    _makeActionBtn(label, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'opt-btn'; b.textContent = label; b.addEventListener('click', fn); return b; }
  }

  PE.UI = PE.UI || {};
  PE.UI.OptionBar = new OptionBarUI();
})(window);
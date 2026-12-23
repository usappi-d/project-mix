// image-editor/js/ui/toolbar.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events } = PE;

  const ICONS = {
    colsTwo: `<svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" stroke-width="1.3"><polyline points="4,2 7,5 4,8"/><polyline points="8,2 11,5 8,8"/></svg>`,
    colsOne: `<svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" stroke-width="1.3"><polyline points="6,2 3,5 6,8"/><polyline points="10,2 7,5 10,8"/></svg>`,
    move: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3.5 2.5L9.5 14L11 9.5L15.5 8L3.5 2.5Z" fill="currentColor" stroke="none"/><path d="M13 11.5V16.5M10.5 14H15.5" stroke-width="1.4"/></svg>`,
    'marquee-rect': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 2"><rect x="3" y="4" width="12" height="10"/></svg>`,
    'marquee-ellipse': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 2"><ellipse cx="9" cy="9" rx="6.5" ry="5"/></svg>`,
    'marquee-row': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><line x1="2" y1="8" x2="16" y2="8" stroke-dasharray="2 1.5"/><line x1="2" y1="10.5" x2="16" y2="10.5" stroke-dasharray="2 1.5"/></svg>`,
    'marquee-col': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><line x1="8" y1="2" x2="8" y2="16" stroke-dasharray="2 1.5"/><line x1="10.5" y1="2" x2="10.5" y2="16" stroke-dasharray="2 1.5"/></svg>`,
    lasso: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M13.5 8.5C14.5 5.5 12 3.5 8.5 3.5C5 3.5 2.8 5.8 3.2 8.5C3.6 11 6.5 12 9 11.8C11.5 11.6 12.8 10.5 13.5 8.5Z"/><path d="M7.5 11.8C6.8 13.5 5.8 14.8 4.5 15.5"/></svg>`,
    'lasso-poly': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><polygon points="4,4 14,3.5 15,10.5 9.5,12.5 5,11"/><path d="M6.5 12L4.5 15.5"/></svg>`,
    'lasso-magnet': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4.5 4.5V9.5C4.5 12 6.5 14 9 14C11.5 14 13.5 12 13.5 9.5V4.5" stroke-width="2"/><line x1="3.5" y1="6.5" x2="5.5" y2="6.5"/><line x1="12.5" y1="6.5" x2="14.5" y2="6.5"/></svg>`,
    'select-object': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="3" width="9" height="9" stroke-dasharray="2.5 2"/><path d="M9.5 9.5L15 11.5L12.5 12.5L11.5 15L9.5 9.5Z" fill="currentColor" stroke="none"/></svg>`,
    'select-quick': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M13 3L15 5L8 12L6 10L13 3Z"/><path d="M6 10C4.5 10.5 3.5 12 3.5 14C5.5 14 7 13 7.5 11.5"/><path d="M4 5A5 5 0 0 1 9 2.5" stroke-dasharray="2 2"/></svg>`,
    'select-wand': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><line x1="3.5" y1="14.5" x2="11.5" y2="6.5" stroke-width="2"/><line x1="12.5" y1="2.5" x2="12.5" y2="4.5"/><line x1="12.5" y1="7.5" x2="12.5" y2="9.5"/><line x1="9" y1="6" x2="11" y2="6"/><line x1="14" y1="6" x2="16" y2="6"/></svg>`,
    crop: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5.5 2.5V12.5H15.5"/><path d="M2.5 5.5H12.5V15.5"/></svg>`,
    eyedropper: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M11.5 3.5L14.5 6.5L12.5 8.5L9.5 5.5L11.5 3.5Z" fill="currentColor" stroke="none"/><path d="M10.5 6.5L4.5 12.5L3.5 15L6 14L12 8"/></svg>`,
    'color-sampler': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M11 3L14 6L12 8L9 5L11 3Z" fill="currentColor" stroke="none"/><path d="M10 6L4.5 11.5L3.5 14L6 13L11.5 7.5"/><circle cx="13" cy="13" r="2.5"/><line x1="13" y1="9.5" x2="13" y2="16.5"/><line x1="9.5" y1="13" x2="16.5" y2="13"/></svg>`,
    'ruler-tool': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="6" width="13" height="6" transform="rotate(-35 9 9)"/><line x1="6" y1="10.5" x2="7.5" y2="12"/><line x1="8.5" y1="8.8" x2="10" y2="10.3"/><line x1="11" y1="7" x2="12.5" y2="8.5"/></svg>`,
    'spot-healing': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="3" y="6.5" width="12" height="5" rx="2.2" transform="rotate(-45 9 9)"/><circle cx="8" cy="8" r="0.7" fill="currentColor"/><circle cx="10" cy="10" r="0.7" fill="currentColor"/></svg>`,
    brush: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M13.5 3L15 4.5L8.5 11L7 9.5L13.5 3Z" fill="currentColor" stroke="none"/><path d="M7 9.5C5 10 4 11.5 3.5 14C6 14 7.5 13 8.5 11"/></svg>`,
    pencil: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M12.5 3L15 5.5L6.5 14L3.5 14.5L4 11.5L12.5 3Z"/><line x1="10.5" y1="5" x2="13" y2="7.5"/></svg>`,
    'clone-stamp': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M7 3.5A2 2 0 1 1 11 3.5C11 5 9.8 5.8 9.8 8.5H8.2C8.2 5.8 7 5 7 3.5Z"/><rect x="3.5" y="9" width="11" height="3.5"/><line x1="3" y1="14.5" x2="15" y2="14.5"/></svg>`,
    eraser: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M6.5 14.5H15"/><path d="M4.5 11L10.5 4.5L14.5 8.5L8.5 14.5H5.5L3.5 12.5L4.5 11Z"/></svg>`,
    'eraser-magic': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 11.5L9.5 5.5L13 9L7.5 14.5H5L3.5 13L4 11.5Z"/><line x1="14" y1="2.5" x2="14" y2="4.5"/><line x1="12.5" y1="3.5" x2="15.5" y2="3.5"/></svg>`,
    gradient: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="4" width="12" height="10"/><line x1="6" y1="4" x2="6" y2="14" opacity="0.7"/><line x1="9" y1="4" x2="9" y2="14" opacity="0.45"/><line x1="12" y1="4" x2="12" y2="14" opacity="0.2"/></svg>`,
    'paint-bucket': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4.5 9L9 4.5L13.5 9L9 13.5L4.5 9Z"/><path d="M13.5 9.5C14.8 11 15.2 12.2 14.8 13.2C14.4 14 13.4 14 13 13.2C12.6 12.3 13 11 13.5 9.5Z" fill="currentColor" stroke="none"/><path d="M6.5 7V4.5A2 2 0 0 1 10.5 4.5V6"/></svg>`,
    'blur-tool': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M9 3C9 3 4.5 8.5 4.5 11.2A4.5 4.5 0 0 0 13.5 11.2C13.5 8.5 9 3 9 3Z"/></svg>`,
    'sharpen-tool': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><polygon points="9,3.5 14.5,14 3.5,14"/></svg>`,
    'smudge-tool': `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M8 9.5V3.8A1 1 0 0 1 10 3.8V9.5L12.5 9.8C13.5 10 14 10.8 13.8 12.5C13.5 14.5 12 15.5 9.5 15.5C7 15.5 5.5 14 5 11.5L4.2 9A0.9 0.9 0 0 1 5.8 8.3L8 10.2"/></svg>`,
    dodge: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11.5" cy="6.5" r="3" fill="currentColor"/><line x1="3.5" y1="14.5" x2="9.3" y2="8.7"/></svg>`,
    burn: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5 10.5C5 8 7 6.5 9.5 6.5H12.5C13.5 6.5 13.5 8 12.5 8.5L9.5 9L12.5 10.5C13.5 11 13 12.5 11.5 12.5H7.5C6 12.5 5 11.8 5 10.5Z"/></svg>`,
    sponge: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3.5" y="5" width="11" height="8" rx="1.5"/><circle cx="7" cy="8.5" r="0.8" fill="currentColor"/><circle cx="11" cy="8" r="0.8" fill="currentColor"/><circle cx="9" cy="10.8" r="0.8" fill="currentColor"/></svg>`,
    pen: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M9 2.5L13.5 9L11 13H7L4.5 9L9 2.5Z"/><line x1="9" y1="2.5" x2="9" y2="8"/><circle cx="9" cy="8.5" r="1.2" fill="currentColor"/><line x1="6.5" y1="15" x2="11.5" y2="15"/></svg>`,
    text: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 4.5H14M9 4.5V14.5M7 14.5H11"/></svg>`,
    shape: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="4.5" width="11" height="9"/></svg>`,
    hand: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M6.5 9V4.5A.8.8 0 0 1 8 4.5V8.5M8 8.5V3.5A.8.8 0 0 1 9.6 3.5V8.5M9.6 8.5V4A.8.8 0 0 1 11.2 4V9M11.2 9V5.5A.8.8 0 0 1 12.8 5.5V11C12.8 13.5 11.2 15 8.8 15C6.8 15 5.4 13.8 4.6 11.8L3.4 9.2A.8.8 0 0 1 4.8 8.4L6.5 10.5"/></svg>`,
    rotate: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M13.8 7A5.5 5.5 0 1 0 14 11.5"/><polyline points="11.5,7 14.2,7.2 14.5,4.5"/><rect x="7" y="7" width="4" height="4" stroke-width="1.2"/></svg>`,
    zoom: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="4.5"/><line x1="11.3" y1="11.3" x2="15" y2="15"/></svg>`,
    swap: `<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 3H9.5M7.5 1L9.5 3L7.5 5M10 9H2.5M4.5 7L2.5 9L4.5 11"/></svg>`,
    resetColors: `<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="4" y="4" width="6.5" height="6.5" fill="#ffffff" stroke="#888888"/><rect x="1.5" y="1.5" width="6.5" height="6.5" fill="#000000" stroke="#e2e2e2"/></svg>`,
    quickMask: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="3" width="12" height="10"/><circle cx="8" cy="8" r="3" stroke-dasharray="2 1.5"/></svg>`
  };

  const TOOL_SLOTS = [
    { groupId: 'move-group', tools: [{ id: 'move', label: '移動ツール', shortcut: 'V', implemented: true }] },
    {
      groupId: 'marquee-group',
      tools: [
        { id: 'marquee-rect', label: '長方形選択ツール', shortcut: 'M', implemented: true },
        { id: 'marquee-ellipse', label: '楕円形選択ツール', shortcut: 'M', implemented: true },
        { id: 'marquee-row', label: '1行選択ツール', shortcut: '', implemented: true },
        { id: 'marquee-col', label: '1列選択ツール', shortcut: '', implemented: true }
      ]
    },
    {
      groupId: 'lasso-group',
      tools: [
        { id: 'lasso', label: 'なげなわツール', shortcut: 'L', implemented: true },
        { id: 'lasso-poly', label: '多角形選択ツール', shortcut: 'L', implemented: true },
        { id: 'lasso-magnet', label: 'マグネット選択ツール', shortcut: 'L', implemented: true }
      ]
    },
    {
      groupId: 'magic-select-group',
      tools: [
        { id: 'select-object', label: 'オブジェクト選択ツール', shortcut: 'W', implemented: true },
        { id: 'select-quick', label: 'クイック選択ツール', shortcut: 'W', implemented: true },
        { id: 'select-wand', label: '自動選択ツール', shortcut: 'W', implemented: true }
      ]
    },
    { type: 'divider' },
    { groupId: 'crop-group', tools: [{ id: 'crop', label: '切り抜きツール', shortcut: 'C', implemented: true }] },
    {
      groupId: 'eyedropper-group',
      tools: [
        { id: 'eyedropper', label: 'スポイトツール', shortcut: 'I', implemented: true },
        { id: 'color-sampler', label: 'カラーサンプラーツール', shortcut: 'I', implemented: true },
        { id: 'ruler-tool', label: 'ものさしツール', shortcut: 'I', implemented: true }
      ]
    },
    { groupId: 'heal-group', tools: [{ id: 'spot-healing', label: 'スポット修復ブラシツール', shortcut: 'J', implemented: true }] },
    {
      groupId: 'brush-group',
      tools: [
        { id: 'brush', label: 'ブラシツール', shortcut: 'B', implemented: true },
        { id: 'pencil', label: '鉛筆ツール', shortcut: 'B', implemented: true }
      ]
    },
    { groupId: 'stamp-group', tools: [{ id: 'clone-stamp', label: 'コピースタンプツール', shortcut: 'S', implemented: true }] },
    {
      groupId: 'eraser-group',
      tools: [
        { id: 'eraser', label: '消しゴムツール', shortcut: 'E', implemented: true },
        { id: 'eraser-magic', label: 'マジック消しゴムツール', shortcut: 'E', implemented: true }
      ]
    },
    {
      groupId: 'gradient-group',
      tools: [
        { id: 'gradient', label: 'グラデーションツール', shortcut: 'G', implemented: true },
        { id: 'paint-bucket', label: '塗りつぶしツール', shortcut: 'G', implemented: true }
      ]
    },
    {
      groupId: 'blur-smudge-group',
      tools: [
        { id: 'blur-tool', label: 'ぼかしツール', shortcut: '', implemented: true },
        { id: 'sharpen-tool', label: 'シャープツール', shortcut: '', implemented: true },
        { id: 'smudge-tool', label: '指先ツール', shortcut: '', implemented: true }
      ]
    },
    {
      groupId: 'dodge-burn-group',
      tools: [
        { id: 'dodge', label: '覆い焼きツール', shortcut: 'O', implemented: true },
        { id: 'burn', label: '焼き込みツール', shortcut: 'O', implemented: true },
        { id: 'sponge', label: 'スポンジツール', shortcut: 'O', implemented: true }
      ]
    },
    { type: 'divider' },
    { groupId: 'pen-group', tools: [{ id: 'pen', label: 'ペンツール (ベジェパス)', shortcut: 'P', implemented: true }] },
    { groupId: 'text-group', tools: [{ id: 'text', label: '文字ツール (横書き/縦書き)', shortcut: 'T', implemented: true }] },
    { groupId: 'shape-group', tools: [{ id: 'shape', label: 'シェイプツール', shortcut: 'U', implemented: true }] },
    { type: 'divider' },
    {
      groupId: 'hand-group',
      tools: [
        { id: 'hand', label: '手のひらツール', shortcut: 'H', implemented: true },
        { id: 'rotate', label: '画面回転ツール', shortcut: 'R', implemented: true }
      ]
    },
    { groupId: 'zoom-group', tools: [{ id: 'zoom', label: 'ズームツール', shortcut: 'Z', implemented: true }] }
  ];

  class ToolbarUI {
    constructor() {
      this.container = null;
      this.activeInGroup = new Map();
      this.flyoutEl = null;
      this.flyoutGroupId = null;
      this.longPressTimer = null;
      this.fgInput = null;
      this.bgInput = null;
      this._boundDocClick = this._onDocumentClick.bind(this);
    }

    init() {
      this.container = document.getElementById('tool-bar');
      if (!this.container) return;
      for (const slot of TOOL_SLOTS) {
        if (slot.tools && slot.tools.length > 0) this.activeInGroup.set(slot.groupId, slot.tools[0].id);
      }
      this._createColorPickers();
      this.render();
      Events.on('tool:changed', ({ toolId }) => { this._syncGroupForTool(toolId); this.render(); });
      Events.on('colors:changed', () => this._updateSwatches());
      Events.on('quickmask:changed', () => this._updateQuickMaskBtn());
      Events.on('preferences:changed', () => this.render());
      Events.on('language:changed', () => { this._closeFlyout(); this.render(); });
      document.addEventListener('pointerdown', this._boundDocClick);
    }

    _t(str) {
      return PE.I18n ? PE.I18n.translateText(str) : str;
    }

    getToolMeta(toolId) {
      for (const slot of TOOL_SLOTS) {
        if (!slot.tools) continue;
        const found = slot.tools.find((t) => t.id === toolId);
        if (found) return found;
      }
      return null;
    }

    selectByShortcut(shortcutKey, cycle = false) {
      const key = shortcutKey.toUpperCase();
      const matchingSlots = TOOL_SLOTS.filter((s) => s.tools && s.tools.some((t) => t.shortcut === key));
      if (matchingSlots.length === 0) return false;
      const slot = matchingSlots[0];
      const candidates = slot.tools.filter((t) => t.shortcut === key);
      const currentActive = PE.State.activeTool;
      if (cycle && candidates.some((t) => t.id === currentActive)) {
        const nextTool = candidates[(candidates.findIndex((t) => t.id === currentActive) + 1) % candidates.length];
        this.activeInGroup.set(slot.groupId, nextTool.id);
        PE.State.setActiveTool(nextTool.id);
      } else {
        PE.State.setActiveTool(this.activeInGroup.get(slot.groupId) || candidates[0].id);
      }
      return true;
    }

    _syncGroupForTool(toolId) {
      for (const slot of TOOL_SLOTS) {
        if (slot.tools && slot.tools.some((t) => t.id === toolId)) { this.activeInGroup.set(slot.groupId, toolId); break; }
      }
    }

    _createColorPickers() {
      this.fgInput = document.createElement('input'); this.fgInput.type = 'color'; this.fgInput.className = 'hidden';
      this.fgInput.value = PE.State.fgColor; this.fgInput.addEventListener('input', (e) => PE.State.setFgColor(e.target.value));
      this.bgInput = document.createElement('input'); this.bgInput.type = 'color'; this.bgInput.className = 'hidden';
      this.bgInput.value = PE.State.bgColor; this.bgInput.addEventListener('input', (e) => PE.State.setBgColor(e.target.value));
      document.body.append(this.fgInput, this.bgInput);
    }

    render() {
      if (!this.container) return;
      const isTwoCols = PE.Preferences?.data?.toolBarCols === 2;
      this.container.classList.toggle('two-cols', isTwoCols);
      this.container.innerHTML = '';
      const currentTool = PE.State.activeTool;

      const colsBtn = document.createElement('button');
      colsBtn.type = 'button';
      colsBtn.className = 'toolbar-cols-toggle';
      colsBtn.title = this._t(isTwoCols ? 'ツールバーを1列表示にする' : 'ツールバーを2列表示にする');
      colsBtn.innerHTML = isTwoCols ? ICONS.colsOne : ICONS.colsTwo;
      colsBtn.addEventListener('click', () => {
        if (!PE.Preferences) return;
        PE.Preferences.data.toolBarCols = PE.Preferences.data.toolBarCols === 2 ? 1 : 2;
        PE.Preferences.save();
        PE.Preferences.applyAll();
      });
      this.container.appendChild(colsBtn);

      for (const slot of TOOL_SLOTS) {
        if (slot.type === 'divider') {
          const div = document.createElement('div'); div.className = 'tool-divider';
          this.container.appendChild(div);
          continue;
        }
        const repId = this.activeInGroup.get(slot.groupId) || slot.tools[0].id;
        const tool = slot.tools.find((t) => t.id === repId) || slot.tools[0];
        const hasMultiple = slot.tools.length > 1;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tool-btn' + (tool.id === currentTool ? ' active' : '') + (!tool.implemented ? ' is-stub' : '');
        btn.dataset.toolId = tool.id;
        btn.title = `${this._t(tool.label)}${tool.shortcut ? ` (${tool.shortcut})` : ''}${hasMultiple ? ` ${this._t('[右下三角クリックで切替]')}` : ''}`;
        btn.innerHTML = ICONS[tool.id] || ICONS.shape;

        if (hasMultiple) {
          const hitCorner = document.createElement('span');
          hitCorner.title = this._t('サブツールを選択');
          hitCorner.style.cssText = 'position:absolute;right:0;bottom:0;width:11px;height:11px;cursor:pointer;z-index:3;';
          const arrow = document.createElement('span'); arrow.className = 'tool-flyout-arrow';
          hitCorner.appendChild(arrow);
          hitCorner.addEventListener('pointerdown', (e) => { e.stopPropagation(); clearTimeout(this.longPressTimer); });
          hitCorner.addEventListener('click', (e) => {
            e.stopPropagation(); e.preventDefault();
            if (this.flyoutEl && this.flyoutGroupId === slot.groupId) this._closeFlyout();
            else this._openFlyout(slot, btn);
          });
          btn.appendChild(hitCorner);
        }

        btn.addEventListener('click', () => { PE.State.setActiveTool(tool.id); this._closeFlyout(); });
        if (hasMultiple) {
          btn.addEventListener('contextmenu', (e) => { e.preventDefault(); this._openFlyout(slot, btn); });
          btn.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            clearTimeout(this.longPressTimer);
            this.longPressTimer = setTimeout(() => this._openFlyout(slot, btn), 340);
          });
          btn.addEventListener('pointerup', () => clearTimeout(this.longPressTimer));
          btn.addEventListener('pointerleave', () => clearTimeout(this.longPressTimer));
        }
        this.container.appendChild(btn);
      }

      const swatchWrap = document.createElement('div'); swatchWrap.className = 'swatch-widget';
      const swapBtn = document.createElement('button'); swapBtn.type = 'button'; swapBtn.className = 'swatch-mini-btn swatch-swap';
      swapBtn.title = this._t('入れ替え (X)'); swapBtn.innerHTML = ICONS.swap; swapBtn.addEventListener('click', () => PE.State.swapColors());
      const resetBtn = document.createElement('button'); resetBtn.type = 'button'; resetBtn.className = 'swatch-mini-btn swatch-reset';
      resetBtn.title = this._t('初期設定 (D)'); resetBtn.innerHTML = ICONS.resetColors; resetBtn.addEventListener('click', () => PE.State.resetColors());
      const fgBox = document.createElement('div'); fgBox.className = 'swatch-fg'; fgBox.id = 'tb-swatch-fg'; fgBox.title = this._t('描画色');
      fgBox.addEventListener('click', () => { this.fgInput.value = PE.State.fgColor; this.fgInput.click(); });
      const bgBox = document.createElement('div'); bgBox.className = 'swatch-bg'; bgBox.id = 'tb-swatch-bg'; bgBox.title = this._t('背景色');
      bgBox.addEventListener('click', () => { this.bgInput.value = PE.State.bgColor; this.bgInput.click(); });
      swatchWrap.append(swapBtn, resetBtn, bgBox, fgBox);
      this.container.appendChild(swatchWrap);

      const qmBtn = document.createElement('button');
      qmBtn.type = 'button'; qmBtn.id = 'tb-quick-mask-btn'; qmBtn.className = 'tool-btn'; qmBtn.style.marginTop = '4px';
      qmBtn.title = this._t('クイックマスク (Q)'); qmBtn.innerHTML = ICONS.quickMask;
      qmBtn.addEventListener('click', () => {
        PE.State.quickMaskMode = !PE.State.quickMaskMode;
        Events.emit('quickmask:changed', { active: !!PE.State.quickMaskMode });
        Events.emit('viewport:render-request', {});
      });
      this.container.appendChild(qmBtn);
      this._updateSwatches();
      this._updateQuickMaskBtn();
    }

    _openFlyout(slot, anchorBtn) {
      this._closeFlyout();
      const rect = anchorBtn.getBoundingClientRect();
      const flyout = document.createElement('div');
      flyout.className = 'tool-flyout';
      for (const tool of slot.tools) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'tool-flyout-item' + (tool.id === PE.State.activeTool ? ' active' : '');
        item.innerHTML = `<span>${ICONS[tool.id] || ''}</span><span>${PE.Utils.escapeHtml(this._t(tool.label))}</span><span class="tool-flyout-shortcut">${tool.shortcut || ''}</span>`;
        item.addEventListener('click', () => { this.activeInGroup.set(slot.groupId, tool.id); PE.State.setActiveTool(tool.id); this._closeFlyout(); });
        flyout.appendChild(item);
      }
      document.body.appendChild(flyout);

      const fw = flyout.offsetWidth || 210;
      const fh = flyout.offsetHeight || 120;
      const left = (rect.right + 2 + fw > global.innerWidth - 4)
        ? Math.max(4, rect.left - fw - 2)
        : rect.right + 2;
      const top = Math.max(4, Math.min(rect.top, global.innerHeight - fh - 6));
      flyout.style.left = `${left}px`;
      flyout.style.top = `${top}px`;

      this.flyoutEl = flyout;
      this.flyoutGroupId = slot.groupId;
    }

    _closeFlyout() {
      if (this.flyoutEl) { this.flyoutEl.remove(); this.flyoutEl = null; this.flyoutGroupId = null; }
    }

    _onDocumentClick(e) {
      if (this.flyoutEl && !this.flyoutEl.contains(e.target)) this._closeFlyout();
    }

    _updateSwatches() {
      const fgEl = document.getElementById('tb-swatch-fg'), bgEl = document.getElementById('tb-swatch-bg');
      if (fgEl) fgEl.style.backgroundColor = PE.State.fgColor;
      if (bgEl) bgEl.style.backgroundColor = PE.State.bgColor;
    }

    _updateQuickMaskBtn() {
      const btn = document.getElementById('tb-quick-mask-btn');
      if (btn) btn.classList.toggle('active', !!PE.State.quickMaskMode);
    }
  }

  PE.UI = PE.UI || {};
  PE.UI.Toolbar = new ToolbarUI();
  PE.UI.ToolbarIcons = ICONS;
})(window);
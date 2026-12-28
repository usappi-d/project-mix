// editor-3d/js/editors/outliner.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;

  let searchQuery = '';

  function typeBadge(type) {
    const map = {
      mesh: '[M]',
      light: '[L]',
      camera: '[C]',
      curve: '[S]',
      text: '[T]',
      empty: '[E]',
      armature: '[A]'
    };
    return map[type] || '[O]';
  }

  function render() {
    const container = document.getElementById('outliner-area-body');
    if (!container) return;
    const s = State.get();
    const q = searchQuery.trim().toLowerCase();

    let html = '';
    for (const col of s.collections) {
      const isRoot = col.id === 'col_scene';
      html += `
        <div class="e3d-outliner-row" data-col-id="${col.id}" style="padding-left:${isRoot ? 6 : 16}px;font-weight:700;">
          <span>${isRoot ? 'Scene Collection' : `+ ${Utils.escapeHtml(col.name)}`}</span>
          <span class="e3d-label-muted">${col.visible ? 'V' : '-'}</span>
        </div>`;

      const objs = s.objectOrder
        .map((id) => s.objects[id])
        .filter((o) => o && (isRoot ? false : (o.collectionId || 'col_default') === col.id));

      for (const obj of objs) {
        if (q && !obj.name.toLowerCase().includes(q)) continue;
        const isSel = s.selectedIds.includes(obj.id);
        const isAct = s.activeId === obj.id;
        const cls = `e3d-outliner-row${isSel ? ' is-selected' : ''}${isAct ? ' is-active' : ''}`;
        html += `
          <div class="${cls}" data-obj-id="${obj.id}" style="padding-left:28px;">
            <span style="display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden;">
              <span class="e3d-label-muted" style="font-family:var(--e3d-font-mono);">${typeBadge(obj.type)}</span>
              <span class="e3d-outliner-name" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${Utils.escapeHtml(obj.name)}</span>
            </span>
            <span style="display:flex;align-items:center;gap:4px;">
              <button type="button" class="e3d-hdr-btn" data-toggle="selectable" data-id="${obj.id}" title="${I18n.getLang() === 'ja' ? '選択可否' : 'Selectable'}">${obj.selectable ? 'S' : '-'}</button>
              <button type="button" class="e3d-hdr-btn" data-toggle="visible" data-id="${obj.id}" title="${I18n.getLang() === 'ja' ? '表示/非表示' : 'Hide in Viewport'}">${obj.visible ? 'O' : 'x'}</button>
              <button type="button" class="e3d-hdr-btn" data-toggle="renderable" data-id="${obj.id}" title="${I18n.getLang() === 'ja' ? 'レンダー有効' : 'Render'}">${obj.renderable ? 'R' : '-'}</button>
            </span>
          </div>`;
      }
    }
    container.innerHTML = html;

    // Bind row selection & rename
    container.querySelectorAll('[data-obj-id]').forEach((row) => {
      const id = row.getAttribute('data-obj-id');
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-toggle]')) return;
        State.selectObject(id, e.shiftKey);
      });
      row.addEventListener('dblclick', (e) => {
        if (e.target.closest('[data-toggle]')) return;
        const obj = State.get().objects[id];
        if (!obj) return;
        const nextName = window.prompt(I18n.getLang() === 'ja' ? '新しい名前' : 'Rename Object', obj.name);
        if (nextName && nextName.trim()) {
          State.pushUndo('Rename Object');
          obj.name = nextName.trim();
          Events.emit('scene:changed');
          render();
        }
      });
    });

    // Bind restriction toggles
    container.querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        const prop = btn.getAttribute('data-toggle');
        const obj = State.get().objects[id];
        if (!obj) return;
        State.pushUndo(`Toggle ${prop}`);
        obj[prop] = !obj[prop];
        Events.emit('object:changed', { ids: [id] });
        render();
      });
    });
  }

  const Outliner = {
    init() {
      const searchEl = document.getElementById('e3d-outliner-search');
      if (searchEl) {
        searchEl.addEventListener('input', () => {
          searchQuery = searchEl.value;
          render();
        });
      }

      const newColBtn = document.getElementById('e3d-btn-new-collection');
      if (newColBtn) {
        newColBtn.addEventListener('click', () => {
          const s = State.get();
          State.pushUndo('New Collection');
          const col = {
            id: Utils.uid('col'),
            name: `Collection.${String(s.collections.length).padStart(3, '0')}`,
            parentId: 'col_scene',
            visible: true,
            color: 'none'
          };
          s.collections.push(col);
          render();
        });
      }

      Events.on('scene:changed', render);
      Events.on('selection:changed', render);
      Events.on('state:restored', render);
      Events.on('object:changed', render);
      Events.on('i18n:changed', render);
      render();
    },
    render
  };

  E3D.Outliner = Outliner;
})(window.Editor3D);
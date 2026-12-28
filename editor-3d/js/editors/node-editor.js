// editor-3d/js/editors/node-editor.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;

  let container = null;
  let canvas = null;
  let currentKind = 'shader'; // 'shader' | 'geonodes' | 'compositor'
  let draggingNode = null;
  let dragOffset = { x: 0, y: 0 };

  const defaultTrees = {
    geonodes: {
      nodes: [
        { id: 'gn_in',  type: 'Group Input',     x: 60,  y: 90,  color: '#4a7a4a' },
        { id: 'gn_sub', type: 'Subdivide Mesh',  x: 240, y: 90,  color: '#3a5d8a' },
        { id: 'gn_out', type: 'Group Output',    x: 440, y: 90,  color: '#7a3a3a' }
      ],
      links: [
        { from: 'gn_in', to: 'gn_sub' },
        { from: 'gn_sub', to: 'gn_out' }
      ]
    },
    compositor: {
      nodes: [
        { id: 'cp_in',   type: 'Render Layers', x: 60,  y: 90,  color: '#7a3a3a' },
        { id: 'cp_glr',  type: 'Glare (Fog Glow)', x: 240, y: 90, color: '#584b82' },
        { id: 'cp_out',  type: 'Composite',     x: 440, y: 90,  color: '#7a3a3a' }
      ],
      links: [
        { from: 'cp_in', to: 'cp_glr' },
        { from: 'cp_glr', to: 'cp_out' }
      ]
    }
  };

  function getActiveTree() {
    if (currentKind === 'shader') {
      const obj = State.getActiveObject();
      const mat = State.getMaterial(obj && obj.materialId);
      return mat;
    }
    return defaultTrees[currentKind];
  }

  function addNode(typeName) {
    const tree = getActiveTree();
    if (!tree || !tree.nodes) return;
    State.pushUndo(`Add Node ${typeName}`);
    tree.nodes.push({
      id: Utils.uid('node'),
      type: typeName,
      x: 180 + Math.random() * 80,
      y: 60 + Math.random() * 60,
      color: '#46586e',
      params: {}
    });
    draw();
  }

  function draw() {
    if (!canvas) return;
    const w = canvas.clientWidth || 500;
    const h = canvas.clientHeight || 160;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1d1d1d';
    ctx.fillRect(0, 0, w, h);

    // Subtle node grid
    ctx.strokeStyle = '#252525';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const tree = getActiveTree();
    if (!tree || !tree.nodes) return;

    // Draw Bezier noodles
    ctx.strokeStyle = '#9db4cc';
    ctx.lineWidth = 2;
    for (const lk of tree.links || []) {
      const a = tree.nodes.find((n) => n.id === lk.from);
      const b = tree.nodes.find((n) => n.id === lk.to);
      if (!a || !b) continue;
      const x1 = a.x + 140, y1 = a.y + 34;
      const x2 = b.x, y2 = b.y + 34;
      const cp = Math.max(40, Math.abs(x2 - x1) * 0.5);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.bezierCurveTo(x1 + cp, y1, x2 - cp, y2, x2, y2);
      ctx.stroke();
    }

    // Draw Nodes
    for (const n of tree.nodes) {
      const nw = 140, nh = 64;
      ctx.fillStyle = '#2c2c2c';
      ctx.fillRect(n.x, n.y, nw, nh);
      ctx.fillStyle = n.color || '#3574b8';
      ctx.fillRect(n.x, n.y, nw, 20);
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 1;
      ctx.strokeRect(n.x, n.y, nw, nh);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.type, n.x + 8, n.y + 10, nw - 16);

      // Sockets
      ctx.fillStyle = '#48a848';
      ctx.beginPath(); ctx.arc(n.x, n.y + 34, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(n.x + nw, n.y + 34, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  const NodeEditor = {
    mount(targetEl, kind = 'shader') {
      currentKind = kind;
      container = targetEl;
      if (!container) return;
      const isJa = I18n.getLang() === 'ja';
      const addList = kind === 'shader'
        ? ['Noise Texture', 'Color Ramp', 'Bump', 'Mix', 'Image Texture']
        : (kind === 'geonodes'
          ? ['Set Position', 'Extrude Mesh', 'Transform Geometry', 'Distribute Points']
          : ['Blur', 'Color Balance', 'Mix', 'Glare']);

      const opts = addList.map((t) => `<option value="${t}">${t}</option>`).join('');
      container.innerHTML = `
        <div style="display:flex;flex-direction:column;height:100%;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:3px 6px;background:var(--e3d-bg-header);border-bottom:1px solid var(--e3d-border);">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="e3d-label-muted">${kind.toUpperCase()} NODES</span>
              <select id="e3d-node-add-sel" class="e3d-select e3d-select-compact">${opts}</select>
              <button type="button" id="e3d-node-add-btn" class="e3d-btn e3d-btn-compact">+ ${I18n.t('common.add')}</button>
            </div>
            ${kind === 'geonodes' ? `<button type="button" id="e3d-gn-ext" class="e3d-btn e3d-btn-compact">${isJa ? '[拡張] シミュレーションベイク' : '[Ext] Bake GeoNodes'}</button>` : ''}
          </div>
          <canvas id="e3d-node-canvas" class="e3d-canvas" style="flex:1;"></canvas>
        </div>`;

      canvas = container.querySelector('#e3d-node-canvas');
      container.querySelector('#e3d-node-add-btn')?.addEventListener('click', () => {
        const sel = container.querySelector('#e3d-node-add-sel');
        if (sel) addNode(sel.value);
      });
      container.querySelector('#e3d-gn-ext')?.addEventListener('click', () => {
        if (E3D.Extensions) E3D.Extensions.openSlot('geonodes_bake');
      });

      canvas.addEventListener('mousedown', (e) => {
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const tree = getActiveTree();
        if (!tree) return;
        for (let i = tree.nodes.length - 1; i >= 0; i -= 1) {
          const n = tree.nodes[i];
          if (mx >= n.x && mx <= n.x + 140 && my >= n.y && my <= n.y + 64) {
            draggingNode = n;
            dragOffset = { x: mx - n.x, y: my - n.y };
            return;
          }
        }
      });

      window.addEventListener('mousemove', (e) => {
        if (!draggingNode || !canvas) return;
        const rect = canvas.getBoundingClientRect();
        draggingNode.x = e.clientX - rect.left - dragOffset.x;
        draggingNode.y = e.clientY - rect.top - dragOffset.y;
        draw();
      });

      window.addEventListener('mouseup', () => {
        draggingNode = null;
      });

      draw();
    },
    draw,
    init() {
      Events.on('selection:changed', draw);
      Events.on('material:changed', draw);
      window.addEventListener('resize', draw);
    }
  };

  E3D.NodeEditor = NodeEditor;
})(window.Editor3D);
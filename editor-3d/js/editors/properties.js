// editor-3d/js/editors/properties.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;

  const TABS = [
    { id: 'render',      i18n: 'props.tab.render',      svg: '<circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="2" fill="currentColor"/>' },
    { id: 'output',      i18n: 'props.tab.output',      svg: '<rect x="3" y="3" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 6h10" stroke="currentColor" stroke-width="1.3"/>' },
    { id: 'scene',       i18n: 'props.tab.scene',       svg: '<polygon points="8,2 14,13 2,13" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
    { id: 'world',       i18n: 'props.tab.world',       svg: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.4"/><ellipse cx="8" cy="8" rx="2.5" ry="5.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2.5 8h11" stroke="currentColor" stroke-width="1.2"/>' },
    { id: 'object',      i18n: 'props.tab.object',      svg: '<rect x="3" y="3" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
    { id: 'modifiers',   i18n: 'props.tab.modifiers',   svg: '<path d="M10 2l4 4-6 6-4-4z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2 14l3-3" stroke="currentColor" stroke-width="1.6"/>' },
    { id: 'physics',     i18n: 'props.tab.physics',     svg: '<circle cx="8" cy="8" r="2.2" fill="currentColor"/><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 2"/>' },
    { id: 'constraints', i18n: 'props.tab.constraints', svg: '<circle cx="5.5" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="10.5" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
    { id: 'data',        i18n: 'props.tab.data',        svg: '<polygon points="8,2 13,5 13,11 8,14 3,11 3,5" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
    { id: 'material',    i18n: 'props.tab.material',    svg: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 2.5A5.5 5.5 0 0 1 13.5 8H8z" fill="currentColor"/>' }
  ];

  const EYEDROPPER_SVG = '<svg class="e3d-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 2.5l3 3-1.8 1.8-1-1-5.2 5.2-2.5.8.8-2.5 5.2-5.2-1-1z" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';

  function ja() {
    return I18n.getLang() === 'ja';
  }

  function scrubInput(bindPath, value, step = 0.05, min = '', max = '', def = '') {
    const valStr = Utils.formatNumber(Number(value) || 0, 3);
    const defAttr = def !== '' ? `data-default="${def}"` : '';
    return `<input type="text" class="e3d-input e3d-scrub" data-bind="${bindPath}" data-scrub-step="${step}" data-min="${min}" data-max="${max}" ${defAttr} value="${valStr}">`;
  }

  function vec3Row(label, bindPrefix, arr, step = 0.05, def = 0) {
    return `
      <div class="e3d-prop-row">
        <span class="e3d-prop-label">${label}</span>
        <div class="e3d-vec3">
          <div class="e3d-vec3-cell"><span class="e3d-vec3-tag axis-x">X</span>${scrubInput(`${bindPrefix}.0`, arr[0], step, '', '', def)}</div>
          <div class="e3d-vec3-cell"><span class="e3d-vec3-tag axis-y">Y</span>${scrubInput(`${bindPrefix}.1`, arr[1], step, '', '', def)}</div>
          <div class="e3d-vec3-cell"><span class="e3d-vec3-tag axis-z">Z</span>${scrubInput(`${bindPrefix}.2`, arr[2], step, '', '', def)}</div>
        </div>
      </div>`;
  }

  function renderPanel(title, bodyHtml) {
    return `
      <div class="e3d-panel-box">
        <div class="e3d-panel-head"><span>${title}</span><span>v</span></div>
        <div class="e3d-panel-body">${bodyHtml}</div>
      </div>`;
  }

  function renderObjectTab(obj) {
    if (!obj) return `<div class="e3d-panel-body"><span class="e3d-label-muted">${ja() ? 'オブジェクトが選択されていません' : 'No Active Object'}</span></div>`;
    return [
      renderPanel(ja() ? 'トランスフォーム' : 'Transform', `
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '名前' : 'Name'}</span>
          <input type="text" class="e3d-input" data-bind="active.name" value="${Utils.escapeHtml(obj.name)}">
        </div>
        ${vec3Row(ja() ? '位置' : 'Location', 'active.location', obj.location, 0.05, 0)}
        ${vec3Row(ja() ? '回転' : 'Rotation', 'active.rotation', obj.rotation, 1.0, 0)}
        ${vec3Row(ja() ? 'スケール' : 'Scale', 'active.scale', obj.scale, 0.02, 1)}
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '回転モード' : 'Mode'}</span>
          <select class="e3d-select" data-bind="active.rotationMode">
            <option value="XYZ" ${obj.rotationMode === 'XYZ' ? 'selected' : ''}>XYZ Euler</option>
            <option value="ZYX" ${obj.rotationMode === 'ZYX' ? 'selected' : ''}>ZYX Euler</option>
            <option value="YXZ" ${obj.rotationMode === 'YXZ' ? 'selected' : ''}>YXZ Euler</option>
          </select>
        </div>
      `),
      renderPanel(ja() ? 'ビューポート表示' : 'Viewport Display', `
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '表示カラー' : 'Color'}</span>
          <input type="color" class="e3d-input" data-bind="active.displayColor" value="${obj.displayColor || '#b8b8b8'}" style="padding:1px;width:100%;">
        </div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'シェーディング' : 'Shading'}</span>
          <div style="display:flex;gap:4px;">
            <button type="button" class="e3d-btn e3d-btn-compact ${obj.shadeSmooth ? 'e3d-btn-primary' : ''}" data-op="shade_smooth">${ja() ? 'スムーズ' : 'Smooth'}</button>
            <button type="button" class="e3d-btn e3d-btn-compact ${!obj.shadeSmooth ? 'e3d-btn-primary' : ''}" data-op="shade_flat">${ja() ? 'フラット' : 'Flat'}</button>
          </div>
        </div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'キーフレーム' : 'Keyframes'}</span>
          <button type="button" class="e3d-btn e3d-btn-compact" data-op="insert_key">${ja() ? 'LocRotScale 記録 [I]' : 'Insert LocRotScale [I]'}</button>
        </div>
      `)
    ].join('');
  }

  function meshObjOptions(excludeId, selectedId) {
    return `<option value="">--</option>` + Object.values(State.get().objects)
      .filter((o) => o.type === 'mesh' && o.id !== excludeId)
      .map((o) => `<option value="${o.id}" ${selectedId === o.id ? 'selected' : ''}>${Utils.escapeHtml(o.name)}</option>`)
      .join('');
  }

  function targetPickerRow(label, mod, keyName, excludeId, selectedId) {
    return `
      <div class="e3d-prop-row"><span class="e3d-prop-label">${label}</span>
        <div style="display:flex;gap:3px;align-items:center;">
          <select class="e3d-select" data-mod-sel="${mod.id}.${keyName}" style="flex:1;min-width:0;">${meshObjOptions(excludeId, selectedId)}</select>
          <button type="button" class="e3d-btn e3d-btn-icon" data-mod-pick="${mod.id}.${keyName}"
                  title="${ja() ? 'スポイト: 3Dビュー上で対象オブジェクトをクリックして選択' : 'Eyedropper: Click target in 3D View'}">${EYEDROPPER_SVG}</button>
        </div>
      </div>`;
  }

  function renderModifierParams(obj, mod) {
    const p = mod.params || {}, bind = `mod.${mod.id}`;
    switch (mod.type) {
      case 'array':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '個数' : 'Count'}</span>${scrubInput(`${bind}.count`, p.count || 3, 1, 1, 50)}</div>
                ${vec3Row(ja() ? '相対オフセット' : 'Rel Offset', `${bind}.relativeOffset`, p.relativeOffset || [1.1, 0, 0], 0.05)}`;
      case 'mirror':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '反転軸' : 'Axis'}</span>
                  <div style="display:flex;gap:8px;">
                    <label><input type="checkbox" data-mod-chk="${mod.id}.axisX" ${p.axisX ? 'checked' : ''}> X</label>
                    <label><input type="checkbox" data-mod-chk="${mod.id}.axisY" ${p.axisY ? 'checked' : ''}> Y</label>
                    <label><input type="checkbox" data-mod-chk="${mod.id}.axisZ" ${p.axisZ ? 'checked' : ''}> Z</label>
                  </div></div>`;
      case 'solidify':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '厚み' : 'Thickness'}</span>${scrubInput(`${bind}.thickness`, p.thickness, 0.01, -5, 5)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'オフセット' : 'Offset'}</span>${scrubInput(`${bind}.offset`, p.offset, 0.05, -1, 1)}</div>`;
      case 'subdivision':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '分割レベル' : 'Levels'}</span>${scrubInput(`${bind}.levels`, p.levels || 1, 1, 0, 3)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '方式' : 'Mode'}</span>
                  <select class="e3d-select" data-mod-sel="${mod.id}.mode">
                    <option value="catmull" ${p.mode !== 'simple' ? 'selected' : ''}>Catmull-Clark</option>
                    <option value="simple" ${p.mode === 'simple' ? 'selected' : ''}>${ja() ? 'シンプル' : 'Simple'}</option>
                  </select></div>`;
      case 'bevel': return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '幅' : 'Amount'}</span>${scrubInput(`${bind}.amount`, p.amount || 0.1, 0.01, 0.01, 0.45)}</div>`;
      case 'wireframe': return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '太さ' : 'Thickness'}</span>${scrubInput(`${bind}.thickness`, p.thickness || 0.04, 0.005, 0.005, 0.5)}</div>`;
      case 'weld': return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '結合距離' : 'Distance'}</span>${scrubInput(`${bind}.distance`, p.distance || 0.01, 0.005, 0.0001, 2)}</div>`;
      case 'decimate': return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '削減比率' : 'Ratio'}</span>${scrubInput(`${bind}.ratio`, p.ratio || 0.5, 0.02, 0.05, 1.0)}</div>`;
      case 'remesh_voxel': return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'ボクセルサイズ' : 'Voxel Size'}</span>${scrubInput(`${bind}.voxelSize`, p.voxelSize || 0.25, 0.02, 0.05, 2.0)}</div>`;
      case 'screw':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '回転角度' : 'Angle'}</span>${scrubInput(`${bind}.angle`, p.angle ?? 360, 5, -1440, 1440)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '螺旋移動' : 'Screw'}</span>${scrubInput(`${bind}.screw`, p.screw || 0, 0.05, -20, 20)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '分割数' : 'Steps'}</span>${scrubInput(`${bind}.steps`, p.steps || 12, 1, 3, 48)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '回転軸' : 'Axis'}</span>
                  <select class="e3d-select" data-mod-sel="${mod.id}.axis"><option value="X" ${p.axis==='X'?'selected':''}>X</option><option value="Y" ${p.axis==='Y'?'selected':''}>Y</option><option value="Z" ${!p.axis||p.axis==='Z'?'selected':''}>Z</option></select></div>`;
      case 'skin': return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '太さ半径' : 'Radius'}</span>${scrubInput(`${bind}.radius`, p.radius || 0.15, 0.01, 0.02, 2.0)}</div>`;
      case 'build':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '開始フレーム' : 'Start Frame'}</span>${scrubInput(`${bind}.startFrame`, p.startFrame || 1, 1, 1, 500)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '長さ' : 'Length'}</span>${scrubInput(`${bind}.length`, p.length || 50, 1, 1, 500)}</div>`;
      case 'mask':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '閾値 (Z)' : 'Threshold'}</span>${scrubInput(`${bind}.threshold`, p.threshold || 0, 0.05, -10, 10)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '反転' : 'Invert'}</span><input type="checkbox" data-mod-chk="${mod.id}.invert" ${p.invert ? 'checked' : ''}></div>`;
      case 'simple_deform':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '変形モード' : 'Mode'}</span>
                  <select class="e3d-select" data-mod-sel="${mod.id}.mode">
                    <option value="twist" ${p.mode==='twist'?'selected':''}>${ja()?'ねじり (Twist)':'Twist'}</option>
                    <option value="bend" ${p.mode==='bend'?'selected':''}>${ja()?'曲げ (Bend)':'Bend'}</option>
                    <option value="taper" ${p.mode==='taper'?'selected':''}>${ja()?'先細り (Taper)':'Taper'}</option>
                    <option value="stretch" ${p.mode==='stretch'?'selected':''}>${ja()?'伸縮 (Stretch)':'Stretch'}</option>
                  </select></div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '角度' : 'Angle'}</span>${scrubInput(`${bind}.angle`, p.angle || 45, 1, -360, 360)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '係数' : 'Factor'}</span>${scrubInput(`${bind}.factor`, p.factor || 0.5, 0.02, -5, 5)}</div>`;
      case 'smooth':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '係数' : 'Factor'}</span>${scrubInput(`${bind}.factor`, p.factor || 0.5, 0.02, 0, 1)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '反復回数' : 'Repeat'}</span>${scrubInput(`${bind}.repeat`, p.repeat || 2, 1, 1, 8)}</div>`;
      case 'laplacian_smooth':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'ラムダ' : 'Lambda'}</span>${scrubInput(`${bind}.lambda`, p.lambda || 0.4, 0.02, 0, 1)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '反復回数' : 'Repeat'}</span>${scrubInput(`${bind}.repeat`, p.repeat || 2, 1, 1, 8)}</div>`;
      case 'displace':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '強さ' : 'Strength'}</span>${scrubInput(`${bind}.strength`, p.strength || 0.25, 0.02, -5, 5)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'スケール' : 'Scale'}</span>${scrubInput(`${bind}.scale`, p.scale || 2.0, 0.05, 0.1, 20)}</div>`;
      case 'wave':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '高さ' : 'Height'}</span>${scrubInput(`${bind}.height`, p.height || 0.25, 0.02, -3, 3)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '波長' : 'Width'}</span>${scrubInput(`${bind}.width`, p.width || 1.5, 0.05, 0.1, 10)}</div>`;
      case 'ocean':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '波高' : 'Choppiness'}</span>${scrubInput(`${bind}.choppiness`, p.choppiness || 0.4, 0.02, 0, 3)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'スケール' : 'Scale'}</span>${scrubInput(`${bind}.scale`, p.scale || 1.2, 0.05, 0.1, 10)}</div>`;
      case 'explode':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '進行度' : 'Progress'}</span>${scrubInput(`${bind}.progress`, p.progress || 0.35, 0.02, 0, 2)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '拡散量' : 'Spread'}</span>${scrubInput(`${bind}.spread`, p.spread || 1.5, 0.05, 0, 10)}</div>`;
      case 'cast':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '係数' : 'Factor'}</span>${scrubInput(`${bind}.factor`, p.factor || 0.6, 0.02, 0, 1)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '半径' : 'Radius'}</span>${scrubInput(`${bind}.radius`, p.radius || 1.2, 0.05, 0.1, 10)}</div>`;
      case 'lattice':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">Taper X</span>${scrubInput(`${bind}.taperX`, p.taperX ?? 1.0, 0.02, 0.1, 3)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">Taper Y</span>${scrubInput(`${bind}.taperY`, p.taperY ?? 1.0, 0.02, 0.1, 3)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">Skew Z</span>${scrubInput(`${bind}.skewZ`, p.skewZ || 0, 0.02, -3, 3)}</div>`;
      case 'curve': return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '湾曲強度' : 'Strength'}</span>${scrubInput(`${bind}.strength`, p.strength || 0.6, 0.02, -3, 3)}</div>`;
      case 'shrinkwrap':
        return `${targetPickerRow(ja() ? 'ターゲット' : 'Target', mod, 'targetId', obj.id, p.targetId)}
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'オフセット' : 'Offset'}</span>${scrubInput(`${bind}.offset`, p.offset || 0.02, 0.01, -1, 1)}</div>`;
      case 'hook':
        return `${targetPickerRow(ja() ? 'ターゲット' : 'Object', mod, 'targetId', obj.id, p.targetId)}
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '強さ' : 'Strength'}</span>${scrubInput(`${bind}.strength`, p.strength || 0.5, 0.02, 0, 1)}</div>
                <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '影響半径' : 'Radius'}</span>${scrubInput(`${bind}.radius`, p.radius || 1.5, 0.05, 0.1, 10)}</div>`;
      case 'boolean':
        return `<div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '演算方法' : 'Operation'}</span>
                  <select class="e3d-select" data-mod-sel="${mod.id}.operation">
                    <option value="difference" ${!p.operation||p.operation==='difference'?'selected':''}>${ja()?'差 (くり抜き)':'Difference'}</option>
                    <option value="union" ${p.operation==='union'?'selected':''}>${ja()?'和 (合体)':'Union'}</option>
                    <option value="intersect" ${p.operation==='intersect'?'selected':''}>${ja()?'積 (交差部分)':'Intersect'}</option>
                  </select></div>
                ${targetPickerRow(ja() ? '対象オブジェクト' : 'Object', mod, 'targetId', obj.id, p.targetId)}
                <div class="e3d-label-muted" style="white-space:normal;line-height:1.35;">
                  ${ja() ? '※ スポイトボタンを押してから 3D ビューで対象をクリックすると選択欄に入ります。' : '* Click eyedropper then pick an object in 3D View.'}
                </div>`;
      default:
        return `<span class="e3d-label-muted">${ja() ? '自動評価モディファイア' : 'Automatic modifier'}</span>`;
    }
  }

  function renderModifiersTab(obj) {
    if (!obj || obj.type !== 'mesh') {
      return `<div class="e3d-panel-body"><span class="e3d-label-muted">${ja() ? 'メッシュを選択してください' : 'Select a Mesh object'}</span></div>`;
    }
    const catalog = E3D.Modifiers ? E3D.Modifiers.CATALOG : [];
    const options = `<option value="">-- ${ja() ? 'モディファイアを追加 (選択で即追加)' : 'Add Modifier...'} --</option>`
      + catalog.map((m) => `<option value="${m.type}">${ja() ? m.labelJa : m.labelEn}</option>`).join('');
    const stackHtml = (obj.modifiers || []).map((mod) => `
      <div class="e3d-panel-box">
        <div class="e3d-panel-head" style="cursor:default;">
          <span style="display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;">
            <input type="checkbox" data-mod-enable="${mod.id}" ${mod.enabled !== false ? 'checked' : ''}>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${Utils.escapeHtml(mod.name)}</span>
          </span>
          <span style="display:flex;gap:2px;flex-shrink:0;">
            <button type="button" class="e3d-btn e3d-btn-icon" data-mod-act="up" data-id="${mod.id}">^</button>
            <button type="button" class="e3d-btn e3d-btn-icon" data-mod-act="down" data-id="${mod.id}">v</button>
            <button type="button" class="e3d-btn e3d-btn-compact" data-mod-act="apply" data-id="${mod.id}">${I18n.t('common.apply')}</button>
            <button type="button" class="e3d-btn e3d-btn-icon" data-mod-act="remove" data-id="${mod.id}">X</button>
          </span>
        </div>
        <div class="e3d-panel-body">${renderModifierParams(obj, mod)}</div>
      </div>`).join('');

    return `
      <div class="e3d-panel-body" style="border-bottom:1px solid var(--border-subtle);">
        <select id="e3d-add-mod-select" class="e3d-select" style="width:100%;">${options}</select>
      </div>
      ${stackHtml || `<div class="e3d-panel-body"><span class="e3d-label-muted">${ja() ? 'モディファイアなし' : 'No Modifiers'}</span></div>`}`;
  }

  function renderMaterialTab(obj) {
    if (!obj || obj.type !== 'mesh') {
      return `<div class="e3d-panel-body"><span class="e3d-label-muted">${ja() ? 'メッシュを選択してください' : 'Select a Mesh object'}</span></div>`;
    }
    const s = State.get(), mat = State.getMaterial(obj.materialId);
    const matOpts = Object.values(s.materials).map((m) => `<option value="${m.id}" ${m.id === mat.id ? 'selected' : ''}>${Utils.escapeHtml(m.name)}</option>`).join('');
    const assets = E3D.Persistence ? E3D.Persistence.getProjectAssets() : [];
    const assetOpts = `<option value="">-- ${ja() ? 'なし' : 'None'} --</option>` + assets.map((a) => `<option value="${a.id}" ${mat.mapAssetId === a.id ? 'selected' : ''}>${Utils.escapeHtml(a.name)}</option>`).join('');

    return [
      renderPanel(ja() ? 'マテリアルスロット' : 'Material Slot', `
        <div style="display:flex;gap:4px;">
          <select class="e3d-select" data-bind="active.materialId" style="flex:1;">${matOpts}</select>
          <button type="button" id="e3d-btn-new-mat" class="e3d-btn">+</button>
        </div>
      `),
      renderPanel(ja() ? 'プリンシプル BSDF' : 'Principled BSDF', `
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'ベースカラー' : 'Base Color'}</span>
          <input type="color" class="e3d-input" data-mat-bind="baseColor" value="${mat.baseColor}" style="padding:1px;width:100%;">
        </div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'テクスチャ画像' : 'Texture Map'}</span>
          <select class="e3d-select" data-mat-bind="mapAssetId">${assetOpts}</select>
        </div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'メタリック' : 'Metallic'}</span>${scrubInput('mat.metallic', mat.metallic, 0.01, 0, 1, 0)}</div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '粗さ (Roughness)' : 'Roughness'}</span>${scrubInput('mat.roughness', mat.roughness, 0.01, 0, 1, 0.5)}</div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '屈折率 (IOR)' : 'IOR'}</span>${scrubInput('mat.ior', mat.ior, 0.01, 1, 3, 1.45)}</div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'アルファ (透過)' : 'Alpha'}</span>${scrubInput('mat.alpha', mat.alpha, 0.01, 0, 1, 1)}</div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '伝播 (ガラス)' : 'Transmission'}</span>${scrubInput('mat.transmission', mat.transmission, 0.01, 0, 1, 0)}</div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">Thin Wall (5.2+)</span><input type="checkbox" data-mat-chk="thinWall" ${mat.thinWall ? 'checked' : ''}></div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'クリアコート' : 'Coat Weight'}</span>${scrubInput('mat.coatWeight', mat.coatWeight, 0.01, 0, 1, 0)}</div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '放射カラー' : 'Emission'}</span>
          <input type="color" class="e3d-input" data-mat-bind="emissionColor" value="${mat.emissionColor}" style="padding:1px;width:100%;">
        </div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '放射強さ' : 'Emit Strength'}</span>${scrubInput('mat.emissionStrength', mat.emissionStrength, 0.05, 0, 50, 0)}</div>
      `)
    ].join('');
  }

  function renderRenderAndWorldTab(tabId) {
    const s = State.get();
    if (tabId === 'render') {
      return [
        renderPanel(ja() ? 'レンダーエンジン' : 'Render Engine', `
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'エンジン' : 'Engine'}</span>
            <select class="e3d-select" data-bind="render.engine">
              <option value="eevee" ${s.render.engine === 'eevee' ? 'selected' : ''}>EEVEE (WebGL)</option>
              <option value="cycles_ext" ${s.render.engine === 'cycles_ext' ? 'selected' : ''}>Cycles [拡張]</option>
              <option value="workbench" ${s.render.engine === 'workbench' ? 'selected' : ''}>Workbench</option>
            </select>
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'サンプル数' : 'Samples'}</span>${scrubInput('render.samples', s.render.samples, 1, 1, 4096, 32)}</div>
          <div style="display:flex;gap:4px;margin-top:4px;">
            <button type="button" class="e3d-btn e3d-btn-primary" data-op="render_image" style="flex:1;">${ja() ? 'レンダリング実行 [F12]' : 'Render Image [F12]'}</button>
            <button type="button" class="e3d-btn" data-op="cycles_slot">${ja() ? '[拡張] Cycles' : '[Ext] Cycles'}</button>
          </div>
        `),
        renderPanel(ja() ? 'カラーマネジメント (5.0+)' : 'Color Management (5.0+)', `
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '作業色空間' : 'Working Space'}</span>
            <select class="e3d-select" data-bind="render.workingSpace">
              <option value="Linear Rec.709" ${!s.render.workingSpace || s.render.workingSpace === 'Linear Rec.709' ? 'selected' : ''}>Linear Rec.709</option>
              <option value="Linear Rec.2020" ${s.render.workingSpace === 'Linear Rec.2020' ? 'selected' : ''}>Linear Rec.2020</option>
              <option value="ACEScg" ${s.render.workingSpace === 'ACEScg' ? 'selected' : ''}>ACEScg</option>
            </select>
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'ビュー変換' : 'View Transform'}</span>
            <select class="e3d-select" data-bind="render.viewTransform">
              <option value="AgX" ${s.render.viewTransform === 'AgX' ? 'selected' : ''}>AgX</option>
              <option value="ACES 2.0" ${s.render.viewTransform === 'ACES 2.0' ? 'selected' : ''}>ACES 2.0</option>
              <option value="ACES 1.3" ${s.render.viewTransform === 'ACES 1.3' ? 'selected' : ''}>ACES 1.3</option>
              <option value="Filmic" ${s.render.viewTransform === 'Filmic' ? 'selected' : ''}>Filmic</option>
              <option value="Khronos PBR Neutral" ${s.render.viewTransform === 'Khronos PBR Neutral' ? 'selected' : ''}>Khronos PBR Neutral</option>
              <option value="Standard" ${s.render.viewTransform === 'Standard' ? 'selected' : ''}>Standard</option>
            </select>
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '露出' : 'Exposure'}</span>${scrubInput('render.exposure', s.render.exposure, 0.05, -10, 10, 0)}</div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'ガンマ' : 'Gamma'}</span>${scrubInput('render.gamma', s.render.gamma, 0.02, 0.1, 5, 1)}</div>
        `)
      ].join('');
    }
    if (tabId === 'output') {
      return renderPanel(ja() ? '出力フォーマット' : 'Output Format', `
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '解像度 X' : 'Res X'}</span>${scrubInput('render.resolutionX', s.render.resolutionX, 4, 64, 7680, 1920)}</div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '解像度 Y' : 'Res Y'}</span>${scrubInput('render.resolutionY', s.render.resolutionY, 4, 64, 4320, 1080)}</div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'フレームレート' : 'FPS'}</span>${scrubInput('timeline.fps', s.timeline.fps, 1, 1, 120, 24)}</div>
      `);
    }
    if (tabId === 'world') {
      return renderPanel(ja() ? 'ワールド環境・背景 (World)' : 'World Surface', `
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '背景色' : 'Color'}</span>
          <input type="color" class="e3d-input" data-bind="world.bgColor" value="${s.world.bgColor}" style="padding:1px;width:100%;">
        </div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '明るさ (強さ)' : 'Strength'}</span>${scrubInput('world.bgStrength', s.world.bgStrength, 0.05, 0, 20, 1)}</div>
        <div class="e3d-label-muted" style="white-space:normal;line-height:1.4;">
          ${ja() ? '※ 背景色と環境光全体の明るさを設定します（強さ 0 だと真っ黒になります）。' : '* Sets background color and ambient light strength.'}
        </div>
        <button type="button" class="e3d-btn e3d-btn-compact" data-op="reset_world">${ja() ? '標準背景にリセット' : 'Reset World'}</button>
      `);
    }
    if (tabId === 'scene') {
      return renderPanel(ja() ? '単位系 (Units)' : 'Scene Units', `
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '単位系' : 'Unit System'}</span>
          <select class="e3d-select" data-bind="units.system">
            <option value="metric" ${s.units.system === 'metric' ? 'selected' : ''}>${ja() ? 'メートル法' : 'Metric'}</option>
            <option value="imperial" ${s.units.system === 'imperial' ? 'selected' : ''}>${ja() ? 'ヤード・ポンド法' : 'Imperial'}</option>
            <option value="none" ${s.units.system === 'none' ? 'selected' : ''}>${ja() ? 'なし' : 'None'}</option>
          </select>
        </div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '単位スケール' : 'Unit Scale'}</span>${scrubInput('units.scale', s.units.scale, 0.01, 0.001, 1000, 1)}</div>
      `);
    }
    return '';
  }

  function renderDataPhysicsConstraintsTab(tabId, obj) {
    if (!obj) return `<div class="e3d-panel-body"><span class="e3d-label-muted">${ja() ? 'アクティブオブジェクトなし' : 'No Active Object'}</span></div>`;
    if (tabId === 'data') {
      if (obj.type === 'light') {
        const d = obj.data || {};
        return renderPanel(ja() ? 'ライト設定 (4.5+ 色温度・露出対応)' : 'Light Data', `
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '種類' : 'Type'}</span>
            <select class="e3d-select" data-data-bind="lightType">
              <option value="point" ${d.lightType === 'point' ? 'selected' : ''}>${ja() ? 'ポイント (点光源)' : 'Point'}</option>
              <option value="sun" ${d.lightType === 'sun' ? 'selected' : ''}>${ja() ? 'サン (太陽光)' : 'Sun'}</option>
              <option value="spot" ${d.lightType === 'spot' ? 'selected' : ''}>${ja() ? 'スポット' : 'Spot'}</option>
            </select>
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'カラー' : 'Color'}</span>
            <input type="color" class="e3d-input" data-data-bind="color" value="${d.color || '#ffffff'}" style="padding:1px;width:100%;">
          </div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '色温度使用' : 'Use Temp'}</span><input type="checkbox" data-data-chk="useTemp" ${d.useTemp ? 'checked' : ''}></div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '色温度 (K)' : 'Temp (K)'}</span>${scrubInput('data.temperature', d.temperature || 5500, 50, 1500, 12000, 5500)}</div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? 'パワー (W)' : 'Power (W)'}</span>${scrubInput('data.power', d.power || 1000, 10, 0, 50000, 1000)}</div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '露出 (EV)' : 'Exposure'}</span>${scrubInput('data.exposure', d.exposure || 0, 0.1, -6, 6, 0)}</div>
        `);
      }
      if (obj.type === 'camera') {
        const d = obj.data || {};
        return renderPanel(ja() ? 'カメラ光学' : 'Camera Lens', `
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '焦点距離 (mm)' : 'Focal Length'}</span>${scrubInput('data.focalLength', d.focalLength || 50, 0.5, 5, 300, 50)}</div>
          <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '絞り (F値)' : 'F-Stop'}</span>${scrubInput('data.fstop', d.fstop || 2.8, 0.1, 0.5, 32, 2.8)}</div>
        `);
      }
      if (obj.type === 'mesh') {
        const sks = obj.shapeKeys || [];
        const skHtml = sks.map((sk, idx) => `
          <div class="e3d-prop-row">
            <span class="e3d-prop-label">${Utils.escapeHtml(sk.name)}</span>
            ${idx === 0 ? `<span class="e3d-label-muted">${ja() ? 'ベース形状' : 'Basis'}</span>` : scrubInput(`shapekey.${idx}.value`, sk.value, 0.02, 0, 1, 0)}
          </div>`).join('');
        return renderPanel(ja() ? 'シェイプキー' : 'Shape Keys', `
          ${skHtml}
          <button type="button" class="e3d-btn e3d-btn-compact" data-op="add_shapekey">${ja() ? '+ シェイプキー追加' : '+ Add Shape Key'}</button>
        `);
      }
    }
    if (tabId === 'constraints') {
      const list = (obj.constraints || []).map((c) => `
        <div class="e3d-outliner-row">
          <span>${Utils.escapeHtml(c.type)} -> ${Utils.escapeHtml(c.targetId || 'None')}</span>
          <button type="button" class="e3d-btn e3d-btn-icon" data-con-del="${c.id}">X</button>
        </div>`).join('');
      return renderPanel(ja() ? 'オブジェクトコンストレイント' : 'Object Constraints', `
        <div style="display:flex;gap:4px;">
          <select id="e3d-add-con-type" class="e3d-select" style="flex:1;">
            <option value="copy_location">${ja() ? '位置コピー' : 'Copy Location'}</option>
            <option value="copy_rotation">${ja() ? '回転コピー' : 'Copy Rotation'}</option>
            <option value="track_to">${ja() ? 'トラック (注視)' : 'Track To'}</option>
            <option value="limit_location">${ja() ? '位置制限' : 'Limit Location'}</option>
          </select>
          <button type="button" id="e3d-btn-add-con" class="e3d-btn">${I18n.t('common.add')}</button>
        </div>
        ${list}
      `);
    }
    if (tabId === 'physics') {
      const ph = obj.physics || {};
      return renderPanel(ja() ? '物理演算スロット' : 'Physics Simulation', `
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '剛体 (Rigid Body)' : 'Rigid Body'}</span><input type="checkbox" data-phys-chk="rigidBody" ${ph.rigidBody ? 'checked' : ''}></div>
        <div class="e3d-prop-row"><span class="e3d-prop-label">${ja() ? '質量 (kg)' : 'Mass (kg)'}</span>${scrubInput('phys.mass', ph.mass || 1.0, 0.1, 0.01, 1000, 1)}</div>
        <button type="button" class="e3d-btn" data-op="physics_bake_ext">${ja() ? '[拡張] 流体/クロス高精細ベイク' : '[Ext] Heavy Fluid / Cloth Bake'}</button>
      `);
    }
    return '';
  }

  function syncLiveTransformInputs() {
    const contentEl = document.getElementById('e3d-props-content'), obj = State.getActiveObject();
    if (!contentEl || !obj || State.get().activePropTab !== 'object') return;
    ['location', 'rotation', 'scale'].forEach((prop) => {
      for (let i = 0; i < 3; i += 1) {
        const el = contentEl.querySelector(`[data-bind="active.${prop}.${i}"]`);
        if (el && document.activeElement !== el) el.value = Utils.formatNumber(obj[prop][i], 3);
      }
    });
  }

  function applyBindingValue(bind, rawVal) {
    const s = State.get(), obj = State.getActiveObject();
    const numVal = typeof rawVal === 'number' ? rawVal : Utils.parseExpression(rawVal, 0);

    if (bind.startsWith('active.')) {
      if (!obj) return;
      const parts = bind.split('.');
      if (parts[1] === 'location' || parts[1] === 'rotation' || parts[1] === 'scale') {
        obj[parts[1]][Number(parts[2])] = numVal; Events.emit('object:changed', { ids: [obj.id] });
      } else if (parts[1] === 'name') {
        obj.name = String(rawVal); Events.emit('scene:changed');
      } else if (parts[1] === 'displayColor' || parts[1] === 'rotationMode' || parts[1] === 'materialId') {
        obj[parts[1]] = String(rawVal); Events.emit('object:rebuilt', { id: obj.id });
      }
    } else if (bind.startsWith('mat.')) {
      if (!obj) return;
      const mat = State.getMaterial(obj.materialId); mat[bind.slice(4)] = numVal;
      Events.emit('material:changed', { materialId: mat.id });
    } else if (bind.startsWith('mod.')) {
      if (!obj) return;
      const [, modId, paramKey, idx] = bind.split('.');
      const mod = obj.modifiers.find((m) => m.id === modId);
      if (!mod) return;
      if (idx !== undefined && Array.isArray(mod.params[paramKey])) mod.params[paramKey][Number(idx)] = numVal;
      else mod.params[paramKey] = numVal;
      Events.emit('object:rebuilt', { id: obj.id });
    } else if (bind.startsWith('render.')) {
      s.render[bind.slice(7)] = typeof rawVal === 'string' && isNaN(Number(rawVal)) ? rawVal : numVal; Events.emit('render:changed');
    } else if (bind.startsWith('world.')) {
      const key = bind.slice(6);
      if (key === 'bgColor') {
        s.world.bgColor = String(rawVal);
        if (!s.world.bgStrength || s.world.bgStrength <= 0) {
          s.world.bgStrength = 1.0; const strIn = document.querySelector('[data-bind="world.bgStrength"]'); if (strIn) strIn.value = '1';
        }
      } else s.world[key] = numVal;
      Events.emit('world:changed');
    } else if (bind.startsWith('units.')) {
      s.units[bind.slice(6)] = bind === 'units.scale' ? numVal : String(rawVal);
    } else if (bind.startsWith('timeline.')) {
      s.timeline[bind.slice(9)] = numVal;
    } else if (bind.startsWith('data.') && obj) {
      obj.data[bind.slice(5)] = numVal; Events.emit('material:changed', {});
    } else if (bind.startsWith('shapekey.') && obj && E3D.Rigging) {
      E3D.Rigging.setShapeKeyValue(obj.id, Number(bind.split('.')[1]), numVal);
    } else if (bind.startsWith('phys.') && obj) {
      obj.physics[bind.slice(5)] = numVal;
    }
  }

  function render() {
    const tabsEl = document.getElementById('e3d-props-tabs'), contentEl = document.getElementById('e3d-props-content'), ctxEl = document.getElementById('e3d-props-context');
    if (!tabsEl || !contentEl) return;
    const s = State.get(), active = State.getActiveObject();
    if (ctxEl) ctxEl.textContent = `${s.projectName.replace('.pm3d', '')} > ${active ? active.name : (ja() ? 'シーン' : 'Scene')}`;

    tabsEl.innerHTML = TABS.map((t) => `
      <button type="button" class="e3d-prop-tab-btn ${s.activePropTab === t.id ? 'is-active' : ''}" data-prop-tab="${t.id}" title="${I18n.t(t.i18n)}">
        ${E3D.Utils.svgIcon(t.svg)}
      </button>`).join('');

    tabsEl.querySelectorAll('[data-prop-tab]').forEach((btn) => {
      btn.addEventListener('click', () => { s.activePropTab = btn.getAttribute('data-prop-tab'); render(); });
    });

    let body = '';
    const tab = s.activePropTab;
    if (tab === 'object') body = renderObjectTab(active);
    else if (tab === 'modifiers') body = renderModifiersTab(active);
    else if (tab === 'material') body = renderMaterialTab(active);
    else if (['render', 'output', 'world', 'scene'].includes(tab)) body = renderRenderAndWorldTab(tab);
    else body = renderDataPhysicsConstraintsTab(tab, active);

    contentEl.innerHTML = body;

    contentEl.querySelectorAll('[data-bind]').forEach((el) => {
      const bind = el.getAttribute('data-bind');
      if (el.type === 'color') el.addEventListener('input', () => applyBindingValue(bind, el.value));
      el.addEventListener('change', () => { State.pushUndo(`Edit ${bind}`); applyBindingValue(bind, el.value); });
    });

    contentEl.querySelectorAll('[data-mat-bind]').forEach((el) => {
      const k = el.getAttribute('data-mat-bind');
      el.addEventListener('input', () => { if (!active) return; const mat = State.getMaterial(active.materialId); mat[k] = el.value; Events.emit('material:changed', { materialId: mat.id }); });
    });

    contentEl.querySelectorAll('[data-mat-chk]').forEach((chk) => {
      chk.addEventListener('change', () => { if (!active) return; const mat = State.getMaterial(active.materialId); mat[chk.getAttribute('data-mat-chk')] = chk.checked; Events.emit('material:changed', { materialId: mat.id }); });
    });

    contentEl.querySelectorAll('[data-data-bind]').forEach((el) => {
      const k = el.getAttribute('data-data-bind');
      const handler = () => { if (!active) return; active.data[k] = el.value; Events.emit('object:rebuilt', { id: active.id }); };
      if (el.type === 'color') el.addEventListener('input', handler);
      el.addEventListener('change', () => { State.pushUndo(`Edit ${k}`); handler(); });
    });

    contentEl.querySelectorAll('[data-data-chk]').forEach((chk) => {
      chk.addEventListener('change', () => { if (active) { active.data[chk.getAttribute('data-data-chk')] = chk.checked; Events.emit('material:changed', {}); } });
    });

    // Immediately add modifier as soon as user selects one from dropdown
    contentEl.querySelector('#e3d-add-mod-select')?.addEventListener('change', (e) => {
      const val = e.target.value;
      if (active && val && E3D.Modifiers) E3D.Modifiers.addModifier(active.id, val);
    });

    contentEl.querySelectorAll('[data-mod-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!active || !E3D.Modifiers) return;
        const act = btn.getAttribute('data-mod-act'), id = btn.getAttribute('data-id');
        if (act === 'remove') E3D.Modifiers.removeModifier(active.id, id);
        if (act === 'apply') E3D.Modifiers.applyModifier(active.id, id);
        if (act === 'up') E3D.Modifiers.moveModifier(active.id, id, -1);
        if (act === 'down') E3D.Modifiers.moveModifier(active.id, id, 1);
      });
    });

    contentEl.querySelectorAll('[data-mod-enable]').forEach((chk) => {
      chk.addEventListener('change', () => {
        if (!active) return;
        const mod = active.modifiers.find((m) => m.id === chk.getAttribute('data-mod-enable'));
        if (mod) { mod.enabled = chk.checked; Events.emit('object:rebuilt', { id: active.id }); }
      });
    });

    contentEl.querySelectorAll('[data-mod-chk]').forEach((chk) => {
      chk.addEventListener('change', () => {
        if (!active) return;
        const [modId, key] = chk.getAttribute('data-mod-chk').split('.');
        const mod = active.modifiers.find((m) => m.id === modId);
        if (mod) { mod.params[key] = chk.checked; Events.emit('object:rebuilt', { id: active.id }); }
      });
    });

    contentEl.querySelectorAll('[data-mod-sel]').forEach((sel) => {
      sel.addEventListener('change', () => {
        if (!active) return;
        const [modId, key] = sel.getAttribute('data-mod-sel').split('.');
        const mod = active.modifiers.find((m) => m.id === modId);
        if (mod) { mod.params[key] = sel.value; Events.emit('object:rebuilt', { id: active.id }); }
      });
    });

    contentEl.querySelectorAll('[data-mod-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!active || !E3D.Viewport3D?.startObjectPicker) return;
        const [modId, key] = btn.getAttribute('data-mod-pick').split('.');
        btn.classList.add('e3d-btn-primary');
        E3D.Viewport3D.startObjectPicker(active.id, (pickedId) => {
          const mod = active.modifiers.find((m) => m.id === modId);
          if (mod && pickedId) {
            State.pushUndo('Pick Modifier Target');
            mod.params[key] = pickedId;
            Events.emit('object:rebuilt', { id: active.id });
          }
          render();
        });
      });
    });

    contentEl.querySelector('#e3d-btn-new-mat')?.addEventListener('click', () => {
      if (!active) return;
      State.pushUndo('New Material');
      const id = Utils.uid('mat');
      s.materials[id] = State.createDefaultMaterial(id, `Material.${Object.keys(s.materials).length}`);
      active.materialId = id;
      Events.emit('material:changed', { materialId: id });
      render();
    });

    contentEl.querySelector('#e3d-btn-add-con')?.addEventListener('click', () => {
      const sel = contentEl.querySelector('#e3d-add-con-type');
      if (active && sel && E3D.Rigging) { E3D.Rigging.addConstraint(active.id, sel.value); render(); }
    });

    contentEl.querySelectorAll('[data-con-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (active && E3D.Rigging) { E3D.Rigging.removeConstraint(active.id, btn.getAttribute('data-con-del')); render(); }
      });
    });

    contentEl.querySelectorAll('[data-op]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const op = btn.getAttribute('data-op');
        if (op === 'shade_smooth' && E3D.Primitives) E3D.Primitives.setShadeSmooth(true);
        if (op === 'shade_flat' && E3D.Primitives) E3D.Primitives.setShadeSmooth(false);
        if (op === 'insert_key' && E3D.Timeline) E3D.Timeline.insertKeyframes('locrotscale');
        if (op === 'render_image' && E3D.Exporters) E3D.Exporters.renderStillImage();
        if (op === 'cycles_slot' && E3D.Extensions) E3D.Extensions.openSlot('cycles');
        if (op === 'physics_bake_ext' && E3D.Extensions) E3D.Extensions.openSlot('physics_bake');
        if (op === 'add_shapekey' && active && E3D.Rigging) { E3D.Rigging.addShapeKey(active.id); render(); }
        if (op === 'reset_world') { State.pushUndo('Reset World'); s.world.bgColor = '#2c2c2c'; s.world.bgStrength = 1.0; Events.emit('world:changed'); }
        render();
      });
    });
  }

  const Properties = {
    init() {
      Events.on('selection:changed', render);
      Events.on('object:changed', ({ live }) => { if (live) syncLiveTransformInputs(); else render(); });
      Events.on('state:restored', render);
      Events.on('properties:refresh', render);
      Events.on('i18n:changed', render);
      Events.on('scrub:update', ({ el, value }) => { const bind = el.getAttribute('data-bind'); if (bind) applyBindingValue(bind, value); });
      render();
    },
    render
  };

  E3D.Properties = Properties;
})(window.Editor3D);
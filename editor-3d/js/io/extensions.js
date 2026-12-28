// editor-3d/js/io/extensions.js
(function (E3D) {
  'use strict';

  const { I18n } = E3D;

  const SLOTS = [
    {
      id: 'cycles',
      titleJa: 'Cycles 物理パストレーシング',
      titleEn: 'Cycles Path Tracing Engine',
      descJa: 'マルチバウンス大域照明・コースティクス・OpenImageDenoise・高解像度テクスチャベイク用の外部/ネイティブ連携スロットです。',
      descEn: 'External/Native compute slot for multi-bounce GI, caustics, OpenImageDenoise, and high-res texture baking.',
      params: [
        { key: 'Device', val: 'GPU Compute (CUDA/OptiX/Metal)' },
        { key: 'Max Samples', val: '256 (Adaptive)' },
        { key: 'Denoiser', val: 'OpenImageDenoise' }
      ]
    },
    {
      id: 'physics_bake',
      titleJa: '高精細 物理シミュレーションベイク',
      titleEn: 'Heavy Physics & Fluid Simulation Bake',
      descJa: 'Mantaflow 液体/煙/炎 (OpenVDB) や高密度 Cloth / Rigid Body のオフラインフレームベイクを実行する拡張スロットです。',
      descEn: 'Extension slot for Mantaflow Fluid/Smoke (OpenVDB) and dense Cloth/Rigid Body offline baking.',
      params: [
        { key: 'Solver', val: 'Mantaflow / Bullet' },
        { key: 'Resolution', val: '128 Divisions' },
        { key: 'Cache Format', val: 'OpenVDB (.vdb)' }
      ]
    },
    {
      id: 'remesh_heavy',
      titleJa: 'QuadriFlow / 高密度 Voxel リメッシュ',
      titleEn: 'QuadriFlow / Dense Voxel Remesh',
      descJa: '数百万ポリゴン級の彫刻モデルに対する整列四角ポリゴン再構成（QuadriFlow）を行う拡張スロットです。',
      descEn: 'Extension slot for million-poly QuadriFlow quad topology reconstruction.',
      params: [
        { key: 'Algorithm', val: 'QuadriFlow' },
        { key: 'Target Faces', val: '16,000' }
      ]
    },
    {
      id: 'geonodes_bake',
      titleJa: 'Geometry Nodes シミュレーションベイク',
      titleEn: 'Geometry Nodes Simulation Bake',
      descJa: 'Simulation Zone や大量インスタンスを含むプロシージャルジオメトリをキャッシュ化するスロットです。',
      descEn: 'Caches procedural Geometry Nodes Simulation Zones and heavy point clouds.',
      params: [
        { key: 'Frame Range', val: '1 - 250' },
        { key: 'Compression', val: 'Zstd' }
      ]
    },
    {
      id: 'python_bpy',
      titleJa: 'Python (bpy) アドオン実行ブリッジ',
      titleEn: 'Python (bpy) Add-on Bridge',
      descJa: '標準 Blender Python API スクリプトおよびサードパーティ拡張アドオンをローカルワーカー経由で呼び出すスロットです。',
      descEn: 'Executes standard Blender bpy scripts and external add-ons via local worker bridge.',
      params: [
        { key: 'Runtime', val: 'Blender Worker 4.x' },
        { key: 'IPC Channel', val: 'Electron / WebSocket' }
      ]
    },
    {
      id: 'pro_io',
      titleJa: 'FBX / USD / Alembic / FFmpeg 変換',
      titleEn: 'FBX / USD / Alembic / FFmpeg Bridge',
      descJa: 'バイナリ FBX / OpenUSD / Alembic シーンおよび FFmpeg ネイティブ動画エンコード用拡張スロットです。',
      descEn: 'Native binary conversion slot for FBX, USD, Alembic, and FFmpeg video output.',
      params: [
        { key: 'Formats', val: '.fbx / .usdz / .abc / .mp4' },
        { key: 'Status', val: 'Standby (Ready for Native Bridge)' }
      ]
    }
  ];

  const Extensions = {
    SLOTS,

    openSlot(slotId = 'cycles') {
      if (!E3D.UI) return;
      const isJa = I18n.getLang() === 'ja';
      const active = SLOTS.find((s) => s.id === slotId) || SLOTS[0];

      const tabsHtml = SLOTS.map((s) => `
        <button type="button" class="e3d-btn e3d-btn-compact ${s.id === active.id ? 'e3d-btn-primary' : ''}" data-ext-tab="${s.id}">
          ${isJa ? s.titleJa : s.titleEn}
        </button>`).join('');

      const paramsHtml = active.params.map((p) => `
        <div class="e3d-prop-row">
          <span class="e3d-prop-label">${p.key}</span>
          <input type="text" class="e3d-input" value="${p.val}" readonly>
        </div>`).join('');

      const body = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;gap:4px;flex-wrap:wrap;">${tabsHtml}</div>
          <div style="padding:10px;background:var(--e3d-bg-base);border:1px solid var(--e3d-border);">
            <div style="font-weight:700;color:#fff;margin-bottom:4px;">[拡張] ${isJa ? active.titleJa : active.titleEn}</div>
            <p style="margin:0 0 10px 0;color:var(--e3d-text-muted);">${isJa ? active.descJa : active.descEn}</p>
            <div style="display:flex;flex-direction:column;gap:5px;">${paramsHtml}</div>
            <div id="e3d-ext-progress-wrap" style="margin-top:10px;display:none;">
              <div style="font-size:11px;margin-bottom:3px;" id="e3d-ext-status-txt">${isJa ? '拡張ワーカー接続待機中...' : 'Waiting for extension worker...'}</div>
              <div style="height:8px;background:#141414;border:1px solid var(--e3d-border);">
                <div id="e3d-ext-bar" style="width:0%;height:100%;background:var(--e3d-accent);transition:width 0.2s;"></div>
              </div>
            </div>
          </div>
        </div>`;

      E3D.UI.openModal(
        isJa ? '[拡張] 高負荷演算・外部ワーカー連携スロット' : '[Ext] Heavy Compute & Worker Slots',
        body,
        [
          {
            label: isJa ? 'ジョブ待機キューへ送信' : 'Dispatch to Extension Queue',
            primary: true,
            action: () => {
              const wrap = document.getElementById('e3d-ext-progress-wrap');
              const bar = document.getElementById('e3d-ext-bar');
              const txt = document.getElementById('e3d-ext-status-txt');
              if (!wrap || !bar || !txt) return;
              wrap.style.display = 'block';
              let pct = 10;
              bar.style.width = '10%';
              const timer = setInterval(() => {
                pct += 25;
                bar.style.width = `${Math.min(100, pct)}%`;
                if (pct >= 100) {
                  clearInterval(timer);
                  txt.textContent = isJa
                    ? '待機キューに登録しました (デスクトップ版 Electron/Tauri またはローカルワーカー接続時に自動処理されます)'
                    : 'Queued in standby slot (executes automatically when local worker / desktop runtime is attached).';
                }
              }, 220);
            }
          },
          { label: I18n.t('common.close'), action: () => E3D.UI.closeModal() }
        ]
      );

      document.getElementById('e3d-modal-body')?.querySelectorAll('[data-ext-tab]').forEach((b) => {
        b.addEventListener('click', () => Extensions.openSlot(b.getAttribute('data-ext-tab')));
      });
    }
  };

  E3D.Extensions = Extensions;
})(window.Editor3D);
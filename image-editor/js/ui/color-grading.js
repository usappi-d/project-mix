// js/ui/color-grading.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Utils } = PE;

  /**
   * 本格トーンカーブグラフ / レベルヒストグラム / DaVinci Resolve風 3ウェイカラーホイールUI
   */
  class ColorGradingUI {
    /**
     * 1. インタラクティブ・トーンカーブグラフ
     */
    createCurvesEditor(srcCanvas, params, onChange) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

      const topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;gap:6px;align-items:center;';
      const chSel = document.createElement('select');
      chSel.innerHTML = `<option value="rgb">RGB 全体</option><option value="r">レッド (R)</option><option value="g">グリーン (G)</option><option value="b">ブルー (B)</option>`;
      chSel.value = params.channel || 'rgb';

      const presetSel = document.createElement('select');
      presetSel.style.flex = '1';
      presetSel.innerHTML = `
        <option value="">-- カーブプリセット --</option>
        <option value="linear">リニア (初期値)</option>
        <option value="s-curve">S字コントラスト</option>
        <option value="matte">マット調 (黒持ち上げ)</option>
        <option value="bright">明るく</option>
        <option value="dark">暗く</option>
      `;

      const ptInfo = document.createElement('span');
      ptInfo.className = 'tabular-nums';
      ptInfo.style.cssText = 'font-size:11px;color:var(--text-secondary);min-width:96px;text-align:right;';
      ptInfo.textContent = '左クリック追加 / 右クリック削除';
      topRow.append(chSel, presetSel, ptInfo);

      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 256;
      canvas.style.cssText = 'width:256px;height:256px;align-self:center;background:#1a1a1a;border:1px solid var(--border-control);cursor:crosshair;';

      const histBins = this._computeHistogram(srcCanvas);

      const getActivePointsKey = () => {
        const c = chSel.value;
        return c === 'r' ? 'pointsR' : c === 'g' ? 'pointsG' : c === 'b' ? 'pointsB' : 'pointsRGB';
      };

      const draw = (dragIdx = -1) => {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, 256, 256);

        // ヒストグラム背景
        const ch = chSel.value;
        const bins = ch === 'r' ? histBins.r : ch === 'g' ? histBins.g : ch === 'b' ? histBins.b : histBins.l;
        const maxB = Math.max(1, ...bins);
        ctx.fillStyle = ch === 'r' ? 'rgba(200,60,60,0.28)' : ch === 'g' ? 'rgba(60,200,80,0.28)' : ch === 'b' ? 'rgba(70,130,220,0.28)' : 'rgba(200,200,200,0.22)';
        ctx.beginPath(); ctx.moveTo(0, 256);
        for (let i = 0; i < 256; i++) ctx.lineTo(i, 256 - Math.min(256, (bins[i] / maxB) * 256 * 1.4));
        ctx.lineTo(255, 256); ctx.closePath(); ctx.fill();

        // 4x4 グリッド＆斜め基準線
        ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let g = 64; g < 256; g += 64) { ctx.moveTo(g, 0); ctx.lineTo(g, 256); ctx.moveTo(0, g); ctx.lineTo(256, g); }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(0, 255); ctx.lineTo(255, 0); ctx.stroke();

        // カーブ本体
        const pts = params[getActivePointsKey()];
        const lut = PE.Adjustments.buildCurveLUT(pts);
        ctx.strokeStyle = ch === 'r' ? '#ff6b6b' : ch === 'g' ? '#51cf66' : ch === 'b' ? '#4dabf7' : '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x < 256; x++) {
          const y = 255 - lut[x];
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // 制御点
        pts.forEach((pt, idx) => {
          const px = pt[0], py = 255 - pt[1];
          ctx.fillStyle = idx === dragIdx ? '#5ea8f0' : '#ffffff';
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 1.5;
          ctx.fillRect(px - 4, py - 4, 8, 8);
          ctx.strokeRect(px - 4, py - 4, 8, 8);
        });
      };

      let dragIdx = -1;
      const toCoord = (e) => {
        const rect = canvas.getBoundingClientRect();
        return {
          x: Utils.clamp(Math.round(((e.clientX - rect.left) / rect.width) * 255), 0, 255),
          y: Utils.clamp(Math.round((1 - (e.clientY - rect.top) / rect.height) * 255), 0, 255)
        };
      };

      canvas.addEventListener('pointerdown', (e) => {
        const key = getActivePointsKey(), pts = params[key], c = toCoord(e);
        const hitIdx = pts.findIndex((pt) => Math.hypot(pt[0] - c.x, pt[1] - c.y) <= 10);

        if (e.button === 2) {
          if (hitIdx > 0 && hitIdx < pts.length - 1) {
            pts.splice(hitIdx, 1); draw(); onChange();
          }
          return;
        }
        if (hitIdx !== -1) {
          dragIdx = hitIdx;
        } else {
          pts.push([c.x, c.y]);
          pts.sort((a, b) => a[0] - b[0]);
          dragIdx = pts.findIndex((pt) => pt[0] === c.x && pt[1] === c.y);
          onChange();
        }
        canvas.setPointerCapture(e.pointerId);
        draw(dragIdx);
      });

      canvas.addEventListener('pointermove', (e) => {
        if (dragIdx === -1) return;
        const pts = params[getActivePointsKey()], c = toCoord(e);
        if (dragIdx === 0) pts[0][1] = c.y;
        else if (dragIdx === pts.length - 1) pts[pts.length - 1][1] = c.y;
        else {
          pts[dragIdx][0] = Utils.clamp(c.x, pts[dragIdx - 1][0] + 1, pts[dragIdx + 1][0] - 1);
          pts[dragIdx][1] = c.y;
        }
        ptInfo.textContent = `入力:${pts[dragIdx][0]}  出力:${pts[dragIdx][1]}`;
        draw(dragIdx);
        onChange();
      });

      canvas.addEventListener('pointerup', () => { dragIdx = -1; draw(); });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      chSel.addEventListener('change', () => { params.channel = chSel.value; draw(); });
      presetSel.addEventListener('change', (e) => {
        const key = getActivePointsKey(), v = e.target.value;
        if (v === 'linear') params[key] = [[0, 0], [255, 255]];
        else if (v === 's-curve') params[key] = [[0, 0], [64, 48], [192, 210], [255, 255]];
        else if (v === 'matte') params[key] = [[0, 28], [72, 68], [255, 245]];
        else if (v === 'bright') params[key] = [[0, 0], [128, 165], [255, 255]];
        else if (v === 'dark') params[key] = [[0, 0], [128, 92], [255, 255]];
        presetSel.value = '';
        draw(); onChange();
      });

      draw();
      wrap.append(topRow, canvas);
      wrap.syncExternal = () => { chSel.value = params.channel || 'rgb'; draw(); };
      return wrap;
    }

    /**
     * 2. DaVinci Resolve風 3ウェイ・カラーホイール (Lift / Gamma / Gain)
     */
    createThreeWayWheelsEditor(params, onChange) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:repeat(3, 1fr);gap:10px;';

      const wheels = [
        { title: 'シャドウ (Lift)', hKey: 'shadowHue', sKey: 'shadowSat', lKey: 'shadowLift' },
        { title: '中間調 (Gamma)', hKey: 'midHue', sKey: 'midSat', lKey: 'midGamma' },
        { title: 'ハイライト (Gain)', hKey: 'highHue', sKey: 'highSat', lKey: 'highGain' }
      ];

      const redrawFns = [];

      for (const wDef of wheels) {
        const col = document.createElement('div');
        col.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px;background:var(--bg-surface-header);border:1px solid var(--border-panel);';

        const hdr = document.createElement('div');
        hdr.style.cssText = 'width:100%;display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;';
        const rst = document.createElement('button');
        rst.type = 'button'; rst.className = 'opt-btn'; rst.style.cssText = 'height:18px;padding:0 5px;font-size:10px;'; rst.textContent = 'R';
        hdr.append(document.createTextNode(wDef.title), rst);

        const cv = document.createElement('canvas');
        cv.width = 112; cv.height = 112;
        cv.style.cssText = 'width:112px;height:112px;cursor:crosshair;';

        const lumRng = document.createElement('input');
        lumRng.type = 'range'; lumRng.min = -50; lumRng.max = 50; lumRng.step = 1; lumRng.value = params[wDef.lKey] || 0;
        lumRng.style.width = '100%';
        const lumVal = document.createElement('span');
        lumVal.className = 'tabular-nums'; lumVal.style.fontSize = '10px';
        lumVal.textContent = `輝度: ${params[wDef.lKey] || 0}`;

        const drawWheel = () => {
          const ctx = cv.getContext('2d'), cx = 56, cy = 56, rad = 50;
          ctx.clearRect(0, 0, 112, 112);

          // 色相環グラデーション描画
          for (let a = 0; a < 360; a += 3) {
            const a0 = Utils.degToRad(a - 2), a1 = Utils.degToRad(a + 2);
            const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
            g.addColorStop(0, '#808080');
            g.addColorStop(1, `hsl(${a}, 100%, 50%)`);
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, rad, a0, a1); ctx.closePath(); ctx.fill();
          }

          ctx.strokeStyle = '#555555'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();

          // 中心クロス
          ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 6, cy); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx, cy + 6); ctx.stroke();

          // 現在ターゲット位置
          const ang = Utils.degToRad(params[wDef.hKey] || 0);
          const dist = ((params[wDef.sKey] || 0) / 100) * rad;
          const px = cx + Math.cos(ang) * dist, py = cy + Math.sin(ang) * dist;
          ctx.strokeStyle = '#000000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.stroke();
        };

        let dragging = false;
        const pick = (e) => {
          const rect = cv.getBoundingClientRect();
          const dx = ((e.clientX - rect.left) / rect.width) * 112 - 56;
          const dy = ((e.clientY - rect.top) / rect.height) * 112 - 56;
          let deg = Utils.radToDeg(Math.atan2(dy, dx));
          if (deg < 0) deg += 360;
          params[wDef.hKey] = Math.round(deg);
          params[wDef.sKey] = Utils.clamp(Math.round((Math.hypot(dx, dy) / 50) * 100), 0, 100);
          drawWheel(); onChange();
        };

        cv.addEventListener('pointerdown', (e) => { dragging = true; cv.setPointerCapture(e.pointerId); pick(e); });
        cv.addEventListener('pointermove', (e) => { if (dragging) pick(e); });
        cv.addEventListener('pointerup', () => { dragging = false; });

        lumRng.addEventListener('input', (e) => {
          params[wDef.lKey] = parseInt(e.target.value, 10) || 0;
          lumVal.textContent = `輝度: ${params[wDef.lKey]}`;
          onChange();
        });

        rst.addEventListener('click', () => {
          params[wDef.hKey] = 0; params[wDef.sKey] = 0; params[wDef.lKey] = 0;
          lumRng.value = 0; lumVal.textContent = '輝度: 0';
          drawWheel(); onChange();
        });

        drawWheel();
        redrawFns.push(() => { lumRng.value = params[wDef.lKey] || 0; lumVal.textContent = `輝度: ${params[wDef.lKey] || 0}`; drawWheel(); });
        col.append(hdr, cv, lumRng, lumVal);
        wrap.appendChild(col);
      }

      wrap.syncExternal = () => redrawFns.forEach((fn) => fn());
      return wrap;
    }

    /**
     * 3. レベル補正用ヒストグラムグラフ
     */
    createLevelsHistogramBanner(srcCanvas) {
      const bins = this._computeHistogram(srcCanvas).l;
      const maxB = Math.max(1, ...bins);
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 76;
      cv.style.cssText = 'width:100%;height:76px;background:#1a1a1a;border:1px solid var(--border-control);';
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#cfcfcf';
      ctx.beginPath(); ctx.moveTo(0, 76);
      for (let i = 0; i < 256; i++) ctx.lineTo(i, 76 - Math.min(76, (bins[i] / maxB) * 76 * 1.4));
      ctx.lineTo(255, 76); ctx.closePath(); ctx.fill();
      return cv;
    }

    _computeHistogram(canvas) {
      const r = new Uint32Array(256), g = new Uint32Array(256), b = new Uint32Array(256), l = new Uint32Array(256);
      if (!canvas) return { r, g, b, l };
      const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 10) continue;
        r[d[i]]++; g[d[i + 1]]++; b[d[i + 2]]++;
        l[Math.min(255, Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]))]++;
      }
      return { r, g, b, l };
    }
  }

  PE.ColorGrading = new ColorGradingUI();
})(window);
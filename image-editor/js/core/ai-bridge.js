// image-editor/js/core/ai-bridge.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;
  const AI_STORAGE_KEY = 'projectmix_ai_cfg_v1';

  class AIBridge {
    constructor() {
      this.config = {
        provider: 'pollinations-classic', // 'pollinations-classic' | 'pollinations-gen'
        apiKey: '',
        model: 'flux',
        lastPrompt: 'a vibrant sunset over calm ocean, cinematic lighting'
      };
      this._load();
      this._abortCtrl = null;
    }

    _load() {
      try {
        const raw = global.localStorage?.getItem(AI_STORAGE_KEY);
        if (raw) Object.assign(this.config, JSON.parse(raw));
      } catch (e) { /* ignore */ }
    }

    _save() {
      try { global.localStorage?.setItem(AI_STORAGE_KEY, JSON.stringify(this.config)); } catch (e) { /* ignore */ }
    }

    _isEn() {
      return PE.I18n?.lang === 'en';
    }

    init() {
      this._syncBadge();
      const badge = document.getElementById('ext-slot-badge');
      if (badge) {
        badge.style.cursor = 'pointer';
        badge.addEventListener('click', () => this.openDialog('Pollinations AI'));
      }
      Events.on('language:changed', () => this._syncBadge());
    }

    _syncBadge() {
      const badge = document.getElementById('ext-slot-badge');
      if (!badge) return;
      const isEn = this._isEn();
      badge.textContent = isEn ? 'AI: Pollinations (Free)' : 'AI: Pollinations (無料)';
      badge.title = isEn
        ? 'Click to open Pollinations AI Image Generator (No key required)'
        : 'クリックで Pollinations AI 画像生成を開く（登録・キー不要）';
    }

    _calcTargetSize(doc) {
      let rw = 1024, rh = 1024;
      let bounds = null;
      if (doc) {
        bounds = doc.selection?.active && PE.Selection ? PE.Selection.getSelectionBounds(doc) : null;
        rw = bounds ? bounds.w : doc.width;
        rh = bounds ? bounds.h : doc.height;
      }
      const maxDim = this.config.provider === 'pollinations-classic' ? 768 : 1024;
      const scale = Math.min(1, maxDim / Math.max(1, rw, rh));
      const round8 = (n) => Math.max(64, Math.round((n * scale) / 8) * 8);
      return { w: round8(rw), h: round8(rh), bounds };
    }

    openDialog(sourceTitle = '') {
      if (!PE.UI.MenuBar) return;
      const isEn = this._isEn();
      const doc = PE.State.getActiveDocument();
      const { w, h, bounds } = this._calcTargetSize(doc);

      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:10px;min-width:430px;';

      const note = document.createElement('div');
      note.style.cssText = 'font-size:11px;padding:7px 9px;background:var(--bg-surface-header);border:1px solid var(--border-panel);color:var(--text-secondary);line-height:1.45;';
      note.textContent = isEn
        ? 'Uses Pollinations.ai. Classic mode needs no account or API key (max 768px, ~1 image / 45s per IP). English prompts give best results.'
        : 'Pollinations.ai を使用します。キー不要モードは登録不要で動作します（長辺768pxまで・約45秒に1枚）。英語プロンプト推奨です。';

      const form = document.createElement('div');
      form.className = 'form-grid';
      form.innerHTML = `
        <label>${isEn ? 'Provider:' : '接続モード:'}</label>
        <select id="ai-provider">
          <option value="pollinations-classic">${isEn ? 'Pollinations Classic (No Key / Free)' : 'Pollinations Classic (登録・キー不要)'}</option>
          <option value="pollinations-gen">${isEn ? 'Pollinations Gen API (Optional Key)' : 'Pollinations Gen API (キー指定)'}</option>
        </select>
        <label id="ai-key-lbl">${isEn ? 'API Key:' : 'APIキー:'}</label>
        <input id="ai-apikey" type="text" value="${Utils.escapeHtml(this.config.apiKey || '')}" placeholder="sk_... (optional)" />
        <label id="ai-model-lbl">${isEn ? 'Model:' : 'モデル:'}</label>
        <select id="ai-model">
          <option value="flux">flux</option>
          <option value="zimage">zimage</option>
          <option value="turbo">turbo</option>
        </select>
        <label>${isEn ? 'Size (px):' : '生成サイズ (px):'}</label>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="ai-w" type="number" min="64" max="1024" step="8" value="${w}" style="width:76px;" />
          <span>x</span>
          <input id="ai-h" type="number" min="64" max="1024" step="8" value="${h}" style="width:76px;" />
        </div>
        <label>${isEn ? 'Seed:' : 'シード値:'}</label>
        <input id="ai-seed" type="text" placeholder="${isEn ? 'Blank = Random' : '空欄ならランダム'}" />
        <label>${isEn ? 'Placement:' : '配置方法:'}</label>
        <label style="display:inline-flex;align-items:center;gap:5px;color:var(--text-primary);">
          <input id="ai-fit" type="checkbox" checked />
          <span>${bounds ? (isEn ? 'Clip & fit to active selection' : '選択範囲の形に合わせて配置') : (isEn ? 'Fit to document canvas' : 'キャンバスサイズに合わせる')}</span>
        </label>
      `;

      const promptLbl = document.createElement('div');
      promptLbl.style.cssText = 'font-size:11px;font-weight:700;color:var(--text-secondary);';
      promptLbl.textContent = isEn ? 'Prompt (English recommended):' : 'プロンプト（英語推奨）:';

      const promptTa = document.createElement('textarea');
      promptTa.rows = 3;
      promptTa.value = this.config.lastPrompt || '';
      promptTa.placeholder = 'a serene mountain lake at dawn, anime illustration, high detail';
      promptTa.style.cssText = 'width:100%;background:var(--bg-input);color:var(--text-primary);border:1px solid var(--border-control);padding:6px 8px;font-family:inherit;font-size:12px;';

      const statusBox = document.createElement('div');
      statusBox.style.cssText = 'font-size:11px;min-height:18px;color:var(--text-secondary);';
      if (sourceTitle) {
        statusBox.textContent = isEn ? `Source: ${sourceTitle}` : `呼び出し元: ${sourceTitle}`;
      }

      const provSel = form.querySelector('#ai-provider');
      const keyInp = form.querySelector('#ai-apikey');
      const keyLbl = form.querySelector('#ai-key-lbl');
      const modelSel = form.querySelector('#ai-model');
      const modelLbl = form.querySelector('#ai-model-lbl');
      const wInp = form.querySelector('#ai-w');
      const hInp = form.querySelector('#ai-h');

      provSel.value = this.config.provider || 'pollinations-classic';
      modelSel.value = this.config.model || 'flux';

      const syncModeFields = () => {
        const isGen = provSel.value === 'pollinations-gen';
        keyInp.style.display = isGen ? '' : 'none';
        keyLbl.style.display = isGen ? '' : 'none';
        modelSel.style.display = isGen ? '' : 'none';
        modelLbl.style.display = isGen ? '' : 'none';
        const maxD = isGen ? 1024 : 768;
        wInp.max = String(maxD);
        hInp.max = String(maxD);
        if (parseInt(wInp.value, 10) > maxD) wInp.value = String(maxD);
        if (parseInt(hInp.value, 10) > maxD) hInp.value = String(maxD);
      };
      provSel.addEventListener('change', syncModeFields);
      syncModeFields();

      wrap.append(note, form, promptLbl, promptTa, statusBox);

      const closeAndAbort = () => {
        if (this._abortCtrl) {
          this._abortCtrl.abort();
          this._abortCtrl = null;
        }
        PE.UI.MenuBar.closeModal();
      };

      PE.UI.MenuBar.openModal(
        isEn ? 'AI Image Generation (Pollinations)' : 'AI画像生成 (Pollinations)',
        wrap,
        [
          { label: isEn ? 'Cancel' : 'キャンセル', className: 'btn-secondary', onClick: closeAndAbort },
          {
            label: isEn ? 'Generate' : '生成',
            className: 'btn-primary',
            onClick: async () => {
              const prompt = promptTa.value.trim();
              if (!prompt) {
                statusBox.style.color = '#f08080';
                statusBox.textContent = isEn ? 'Please enter a prompt.' : 'プロンプトを入力してください。';
                return;
              }
              this.config.provider = provSel.value;
              this.config.apiKey = keyInp.value.trim();
              this.config.model = modelSel.value;
              this.config.lastPrompt = prompt;
              this._save();

              if (this.config.provider === 'pollinations-gen' && !this.config.apiKey) {
                statusBox.style.color = '#f08080';
                statusBox.textContent = isEn ? 'API Key is required for Gen API mode.' : 'Gen API モードでは APIキーが必要です。';
                return;
              }

              const gw = Utils.clamp(parseInt(wInp.value, 10) || 512, 64, this.config.provider === 'pollinations-classic' ? 768 : 1024);
              const gh = Utils.clamp(parseInt(hInp.value, 10) || 512, 64, this.config.provider === 'pollinations-classic' ? 768 : 1024);
              const seedRaw = form.querySelector('#ai-seed').value.trim();
              const seed = seedRaw !== '' ? seedRaw : String(Math.floor(Math.random() * 1000000000));
              const fitTarget = form.querySelector('#ai-fit').checked;

              const genBtn = document.querySelector('#modal-footer .btn-primary');
              if (genBtn) genBtn.disabled = true;
              statusBox.style.color = '#7eb8f0';
              statusBox.textContent = isEn ? 'Generating image... (usually 5-25s)' : '画像を生成中...（通常5〜25秒ほどかかります）';

              try {
                const img = await this._generateImage({ prompt, width: gw, height: gh, seed });
                this._applyGeneratedImage(img, prompt, fitTarget);
                PE.UI.MenuBar.closeModal();
              } catch (err) {
                if (err.name === 'AbortError') return;
                if (genBtn) genBtn.disabled = false;
                statusBox.style.color = '#f08080';
                statusBox.textContent = err.message || (isEn ? 'Generation failed.' : '画像生成に失敗しました。');
              }
            }
          }
        ]
      );
      setTimeout(() => promptTa.focus(), 40);
    }

    async _generateImage({ prompt, width, height, seed }) {
      if (this._abortCtrl) this._abortCtrl.abort();
      this._abortCtrl = new AbortController();
      const signal = this._abortCtrl.signal;
      const isEn = this._isEn();
      const enc = encodeURIComponent(prompt);

      let url = '';
      const headers = {};
      if (this.config.provider === 'pollinations-gen') {
        url = `https://gen.pollinations.ai/image/${enc}?model=${encodeURIComponent(this.config.model || 'flux')}&width=${width}&height=${height}&seed=${encodeURIComponent(seed)}&nologo=true`;
        headers.Authorization = `Bearer ${this.config.apiKey}`;
      } else {
        url = `https://image.pollinations.ai/prompt/${enc}?width=${width}&height=${height}&seed=${encodeURIComponent(seed)}&nologo=true`;
      }

      try {
        const res = await global.fetch(url, { mode: 'cors', headers, signal });
        if (res.status === 429) {
          throw new Error(isEn ? 'Rate limit reached (HTTP 429). Please wait ~45 seconds and retry.' : '利用制限中です (HTTP 429)。約45秒待ってから再実行してください。');
        }
        if (res.status === 401 || res.status === 402 || res.status === 403) {
          throw new Error(isEn ? `Authentication or quota error (HTTP ${res.status}).` : `認証またはクォータエラーです (HTTP ${res.status})。`);
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const blob = await res.blob();
        if (!blob.type.startsWith('image/')) {
          throw new Error(isEn ? 'Server did not return an image.' : '画像データが返却されませんでした。');
        }
        return await this._loadImageFromBlob(blob);
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        if (this.config.provider === 'pollinations-classic' && err instanceof TypeError) {
          return await this._loadImageDirect(url, isEn);
        }
        throw err;
      } finally {
        this._abortCtrl = null;
      }
    }

    _loadImageFromBlob(blob) {
      return new Promise((resolve, reject) => {
        const objUrl = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(objUrl); resolve(img); };
        img.onerror = () => { URL.revokeObjectURL(objUrl); reject(new Error('Image decode failed')); };
        img.src = objUrl;
      });
    }

    _loadImageDirect(url, isEn) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(isEn
          ? 'Connection failed or rate limited (~45s cooldown). Please try again shortly.'
          : '通信失敗または45秒制限中です。少し時間を置いて再度お試しください。'));
        img.src = url;
      });
    }

    _applyGeneratedImage(img, prompt, fitTarget) {
      const isEn = this._isEn();
      let doc = PE.State.getActiveDocument();
      if (!doc) {
        doc = PE.State.createDocument({
          name: 'AI Generated',
          width: img.naturalWidth || 768,
          height: img.naturalHeight || 768,
          backgroundType: 'transparent'
        });
      }

      const sel = doc.selection;
      const bounds = (fitTarget && sel?.active && PE.Selection) ? PE.Selection.getSelectionBounds(doc) : null;
      const layerName = `AI: ${prompt.slice(0, 22)}`;

      if (bounds) {
        PE.State.addLayer(doc, {
          name: layerName,
          width: bounds.w,
          height: bounds.h,
          x: bounds.x,
          y: bounds.y,
          skipHistory: true,
          drawCallback: (ctx) => {
            ctx.drawImage(img, 0, 0, bounds.w, bounds.h);
            ctx.save();
            ctx.globalCompositeOperation = 'destination-in';
            ctx.drawImage(sel.maskCanvas, -bounds.x, -bounds.y);
            ctx.restore();
          }
        });
      } else if (fitTarget) {
        PE.State.addLayer(doc, {
          name: layerName,
          width: doc.width,
          height: doc.height,
          x: 0,
          y: 0,
          skipHistory: true,
          drawCallback: (ctx) => ctx.drawImage(img, 0, 0, doc.width, doc.height)
        });
      } else {
        const lw = img.naturalWidth || 512;
        const lh = img.naturalHeight || 512;
        PE.State.addLayer(doc, {
          name: layerName,
          width: lw,
          height: lh,
          x: Math.round((doc.width - lw) / 2),
          y: Math.round((doc.height - lh) / 2),
          skipHistory: true,
          drawCallback: (ctx) => ctx.drawImage(img, 0, 0)
        });
      }

      doc.dirty = true;
      if (PE.History) PE.History.push(doc, isEn ? 'AI Generate' : 'AI画像生成');
      Events.emit('layers:changed', { doc });
      PE.Renderer.requestRender();
      Events.emit('status:notice', { message: isEn ? `AI image added: ${layerName}` : `AI画像を生成しました: ${layerName}` });
    }
  }

  PE.AIBridge = new AIBridge();
  document.addEventListener('DOMContentLoaded', () => PE.AIBridge.init());
})(window);
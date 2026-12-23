// image-editor/js/core/ai-bridge.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;
  const AI_STORAGE_KEY = 'projectmix_ai_cfg_v2';
  const CLASSIC_COOLDOWN_MS = 45000;

  const PRESETS = {
    custom: { labelJa: 'カスタム (入力そのまま)', labelEn: 'Custom (Use prompt as-is)', prompt: '' },
    genFill: { labelJa: '背景・選択範囲を補完生成', labelEn: 'Generative Fill / Scene', prompt: 'seamless natural background continuation, high detail, photorealistic' },
    styleTransfer: { labelJa: 'スタイル変換 / 絵画化 [画像参照]', labelEn: 'Style Transfer / Artistic [Img2Img]', prompt: 'oil painting style, rich brush strokes, dramatic lighting, masterpiece' },
    renderEffect: { labelJa: '炎 / ツリー / 装飾素材を生成', labelEn: 'Render Flame / Tree / Frame', prompt: 'bright glowing realistic fire flames isolated on pure black background' },
    enhance: { labelJa: '高画質化・ディテール強化 [画像参照]', labelEn: 'Enhance / Restore Details [Img2Img]', prompt: 'sharp focus, clean details, noise reduction, high resolution photography' },
    relight: { labelJa: '被写体・ライティング調整 [画像参照]', labelEn: 'Relight / Atmospheric [Img2Img]', prompt: 'cinematic studio lighting, soft rim light, crisp subject isolation' }
  };

  class AIBridge {
    constructor() {
      this.config = {
        provider: 'pollinations-classic', // 'pollinations-classic' | 'pollinations-gen' | 'openai-compat' | 'sd-webui' | 'custom-json'
        apiKey: '',
        endpointUrl: '',
        model: 'flux',
        customModel: 'gpt-image-1',
        autoTranslateJa: true,
        lastPrompt: 'a vibrant sunset over calm ocean, cinematic lighting',
        lastClassicGenAt: 0
      };
      this._load();
      this._abortCtrl = null;
      this._timerId = null;
    }

    _load() {
      try {
        const raw = global.localStorage?.getItem(AI_STORAGE_KEY) || global.localStorage?.getItem('projectmix_ai_cfg_v1');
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
        badge.addEventListener('click', () => this.openDialog('AI Generator'));
      }
      Events.on('language:changed', () => this._syncBadge());
    }

    _syncBadge() {
      const badge = document.getElementById('ext-slot-badge');
      if (!badge) return;
      const isEn = this._isEn();
      badge.textContent = isEn ? 'AI: Pollinations (Free)' : 'AI: Pollinations (無料)';
      badge.title = isEn
        ? 'Click to open AI Image Generator & API Settings'
        : 'クリックで AI画像生成・各種API連携パネルを開く';
    }

    _inferPresetKey(sourceTitle) {
      const s = String(sourceTitle || '');
      if (/炎|フレーム|ツリー|Flame|Tree/i.test(s)) return 'renderEffect';
      if (/ニューラル|ギャラリー|ゆがみ|Neural|Gallery|Liquify/i.test(s)) return 'styleTransfer';
      if (/Camera Raw|レンズ|広角|Lens|Angle/i.test(s)) return 'enhance';
      if (/被写体|Subject/i.test(s)) return 'relight';
      if (/生成塗りつぶし|Gen Fill/i.test(s)) return 'genFill';
      return 'custom';
    }

    _calcTargetSize(doc) {
      let rw = 1024, rh = 1024, bounds = null;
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

    _getClassicRemainSec() {
      if (!this.config.lastClassicGenAt) return 0;
      const diff = (this.config.lastClassicGenAt + CLASSIC_COOLDOWN_MS) - Date.now();
      return diff > 0 ? Math.ceil(diff / 1000) : 0;
    }

    openDialog(sourceTitle = '') {
      if (!PE.UI.MenuBar) return;
      if (this._timerId) { clearInterval(this._timerId); this._timerId = null; }

      const isEn = this._isEn();
      const doc = PE.State.getActiveDocument();
      const { w, h, bounds } = this._calcTargetSize(doc);
      const initPreset = this._inferPresetKey(sourceTitle);

      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:9px;min-width:450px;';

      const cooldownBox = document.createElement('div');
      cooldownBox.style.cssText = 'display:none;font-size:11px;font-weight:700;padding:5px 8px;background:#3a2d1f;border:1px solid #8a6434;color:#ffd089;';

      const form = document.createElement('div');
      form.className = 'form-grid';
      form.innerHTML = `
        <label>${isEn ? 'AI Provider:' : 'AI接続先:'}</label>
        <select id="ai-provider">
          <option value="pollinations-classic">${isEn ? 'Pollinations Classic (No Key / Free)' : 'Pollinations Classic (登録・キー不要 / 無料)'}</option>
          <option value="pollinations-gen">${isEn ? 'Pollinations Gen API (API Key)' : 'Pollinations Gen API (キー指定)'}</option>
          <option value="openai-compat">${isEn ? 'OpenAI-Compatible Image API (Universal)' : 'OpenAI互換 画像API (汎用クラウドAI)'}</option>
          <option value="sd-webui">${isEn ? 'Local Stable Diffusion WebUI (A1111/Forge)' : 'ローカル Stable Diffusion WebUI (A1111/Forge)'}</option>
          <option value="custom-json">${isEn ? 'Custom API / Cloudflare Worker (JSON POST)' : 'カスタムAPI / Cloudflare Worker (汎用POST)'}</option>
        </select>

        <label id="ai-url-lbl">${isEn ? 'Endpoint URL:' : '接続先URL:'}</label>
        <input id="ai-url" type="text" value="${Utils.escapeHtml(this.config.endpointUrl || '')}" placeholder="https://api.openai.com/v1/images/generations" />

        <label id="ai-key-lbl">${isEn ? 'API Key:' : 'APIキー:'}</label>
        <input id="ai-apikey" type="password" value="${Utils.escapeHtml(this.config.apiKey || '')}" placeholder="sk-... / Bearer Token" />

        <label id="ai-model-lbl">${isEn ? 'Model:' : 'モデル:'}</label>
        <div id="ai-model-wrap" style="display:flex;gap:4px;">
          <select id="ai-model-sel" style="flex:1;">
            <option value="flux">flux</option>
            <option value="zimage">zimage</option>
            <option value="turbo">turbo</option>
            <option value="gptimage">gptimage</option>
          </select>
          <input id="ai-model-inp" type="text" value="${Utils.escapeHtml(this.config.customModel || 'gpt-image-1')}" placeholder="gpt-image-1 / flux / custom" style="flex:1;" />
        </div>

        <label>${isEn ? 'Preset:' : '用途プリセット:'}</label>
        <select id="ai-preset">
          ${Object.entries(PRESETS).map(([k, v]) => `<option value="${k}" ${k === initPreset ? 'selected' : ''}>${Utils.escapeHtml(isEn ? v.labelEn : v.labelJa)}</option>`).join('')}
        </select>

        <label>${isEn ? 'Size (px):' : '生成サイズ (px):'}</label>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="ai-w" type="number" min="64" max="2048" step="8" value="${w}" style="width:76px;" />
          <span>x</span>
          <input id="ai-h" type="number" min="64" max="2048" step="8" value="${h}" style="width:76px;" />
        </div>

        <label>${isEn ? 'Seed:' : 'シード値:'}</label>
        <input id="ai-seed" type="text" placeholder="${isEn ? 'Blank = Random' : '空欄ならランダム'}" />

        <label>${isEn ? 'Options:' : 'オプション:'}</label>
        <div style="display:flex;flex-direction:column;gap:4px;">
          <label style="display:inline-flex;align-items:center;gap:5px;color:var(--text-primary);">
            <input id="ai-fit" type="checkbox" checked />
            <span>${bounds ? (isEn ? 'Clip & fit to active selection' : '選択範囲の形に合わせて配置') : (isEn ? 'Fit to document canvas' : 'キャンバスサイズに合わせる')}</span>
          </label>
          <label id="ai-img2img-row" style="display:inline-flex;align-items:center;gap:5px;color:var(--text-primary);">
            <input id="ai-img2img" type="checkbox" ${initPreset === 'styleTransfer' || initPreset === 'enhance' || initPreset === 'relight' ? 'checked' : ''} />
            <span>${isEn ? 'Send current canvas image (Img2Img / Inpaint)' : '現在のキャンバス画像をベースに送る (Img2Img)'}</span>
          </label>
          <label style="display:inline-flex;align-items:center;gap:5px;color:var(--text-primary);">
            <input id="ai-auto-ja" type="checkbox" ${this.config.autoTranslateJa !== false ? 'checked' : ''} />
            <span>${isEn ? 'Auto-translate Japanese prompt to English' : '日本語プロンプトを自動で英語翻訳して送信'}</span>
          </label>
        </div>
      `;

      const promptLbl = document.createElement('div');
      promptLbl.style.cssText = 'font-size:11px;font-weight:700;color:var(--text-secondary);';
      promptLbl.textContent = isEn ? 'Prompt (Japanese or English):' : 'プロンプト（日本語でも英語でも入力可）:';

      const promptTa = document.createElement('textarea');
      promptTa.rows = 3;
      promptTa.value = (initPreset !== 'custom' && PRESETS[initPreset]?.prompt) ? PRESETS[initPreset].prompt : (this.config.lastPrompt || '');
      promptTa.placeholder = isEn ? 'Describe what you want to generate or edit...' : '例: 青空と白い入道雲、アニメ背景風、高精細';
      promptTa.style.cssText = 'width:100%;background:var(--bg-input);color:var(--text-primary);border:1px solid var(--border-control);padding:6px 8px;font-family:inherit;font-size:12px;';

      const statusBox = document.createElement('div');
      statusBox.style.cssText = 'font-size:11px;min-height:18px;color:var(--text-secondary);line-height:1.4;';
      if (sourceTitle) statusBox.textContent = isEn ? `Feature: ${sourceTitle}` : `呼び出し元: ${sourceTitle}`;

      const provSel = form.querySelector('#ai-provider');
      const urlLbl = form.querySelector('#ai-url-lbl');
      const urlInp = form.querySelector('#ai-url');
      const keyLbl = form.querySelector('#ai-key-lbl');
      const keyInp = form.querySelector('#ai-apikey');
      const modelLbl = form.querySelector('#ai-model-lbl');
      const modelWrap = form.querySelector('#ai-model-wrap');
      const modelSel = form.querySelector('#ai-model-sel');
      const modelInp = form.querySelector('#ai-model-inp');
      const presetSel = form.querySelector('#ai-preset');
      const img2imgRow = form.querySelector('#ai-img2img-row');
      const img2imgChk = form.querySelector('#ai-img2img');
      const wInp = form.querySelector('#ai-w');
      const hInp = form.querySelector('#ai-h');

      provSel.value = this.config.provider || 'pollinations-classic';
      modelSel.value = this.config.model || 'flux';

      const updateCooldownUI = () => {
        if (provSel.value !== 'pollinations-classic') {
          cooldownBox.style.display = 'none';
          return;
        }
        const rem = this._getClassicRemainSec();
        if (rem > 0) {
          cooldownBox.style.display = '';
          cooldownBox.textContent = isEn
            ? `Pollinations Classic cooldown: ${rem}s remaining`
            : `Pollinations Classic 再生成まであと ${rem}秒`;
        } else {
          cooldownBox.style.display = 'none';
          cooldownBox.textContent = '';
        }
      };

      const syncProviderFields = () => {
        const pv = provSel.value;
        const showUrl = pv === 'openai-compat' || pv === 'sd-webui' || pv === 'custom-json';
        const showKey = pv === 'pollinations-gen' || pv === 'openai-compat' || pv === 'custom-json';
        const showModel = pv !== 'pollinations-classic';
        const supportsImg2Img = pv === 'openai-compat' || pv === 'sd-webui' || pv === 'custom-json';

        urlLbl.style.display = showUrl ? '' : 'none';
        urlInp.style.display = showUrl ? '' : 'none';
        keyLbl.style.display = showKey ? '' : 'none';
        keyInp.style.display = showKey ? '' : 'none';
        modelLbl.style.display = showModel ? '' : 'none';
        modelWrap.style.display = showModel ? 'flex' : 'none';
        modelSel.style.display = pv === 'pollinations-gen' ? '' : 'none';
        modelInp.style.display = (pv === 'openai-compat' || pv === 'custom-json' || pv === 'sd-webui') ? '' : 'none';
        img2imgRow.style.opacity = supportsImg2Img ? '1' : '0.45';
        img2imgChk.disabled = !supportsImg2Img;

        if (pv === 'sd-webui' && !urlInp.value) urlInp.value = 'http://127.0.0.1:7860';
        else if (pv === 'openai-compat' && !urlInp.value) urlInp.value = 'https://api.openai.com/v1/images/generations';

        if (pv === 'sd-webui') urlInp.placeholder = 'http://127.0.0.1:7860';
        else if (pv === 'custom-json') urlInp.placeholder = 'https://your-worker.workers.dev';
        else urlInp.placeholder = 'https://api.openai.com/v1/images/generations';

        const maxD = pv === 'pollinations-classic' ? 768 : 2048;
        wInp.max = String(maxD);
        hInp.max = String(maxD);
        if (parseInt(wInp.value, 10) > maxD) wInp.value = String(maxD);
        if (parseInt(hInp.value, 10) > maxD) hInp.value = String(maxD);
        updateCooldownUI();
      };

      provSel.addEventListener('change', syncProviderFields);
      presetSel.addEventListener('change', () => {
        const p = PRESETS[presetSel.value];
        if (p && p.prompt) promptTa.value = p.prompt;
      });
      syncProviderFields();

      wrap.append(cooldownBox, form, promptLbl, promptTa, statusBox);

      const cleanupTimer = () => {
        if (this._timerId) { clearInterval(this._timerId); this._timerId = null; }
      };

      const closeAndAbort = () => {
        cleanupTimer();
        if (this._abortCtrl) { this._abortCtrl.abort(); this._abortCtrl = null; }
        PE.UI.MenuBar.closeModal();
      };

      this._timerId = global.setInterval(() => {
        const overlay = document.getElementById('modal-overlay');
        if (!document.body.contains(wrap) || !overlay || overlay.classList.contains('hidden')) {
          cleanupTimer();
          return;
        }
        updateCooldownUI();
      }, 500);

      PE.UI.MenuBar.openModal(
        isEn ? 'AI Generation & API Bridge' : 'AI画像生成 / 外部API連携',
        wrap,
        [
          { label: isEn ? 'Cancel' : 'キャンセル', className: 'btn-secondary', onClick: closeAndAbort },
          {
            label: isEn ? 'Generate' : '生成',
            className: 'btn-primary',
            onClick: async () => {
              const rawPrompt = promptTa.value.trim();
              if (!rawPrompt) {
                statusBox.style.color = '#f08080';
                statusBox.textContent = isEn ? 'Please enter a prompt.' : 'プロンプトを入力してください。';
                return;
              }

              this.config.provider = provSel.value;
              this.config.endpointUrl = urlInp.value.trim();
              this.config.apiKey = keyInp.value.trim();
              this.config.model = modelSel.value;
              this.config.customModel = modelInp.value.trim();
              this.config.autoTranslateJa = form.querySelector('#ai-auto-ja').checked;
              this.config.lastPrompt = rawPrompt;
              this._save();

              if (this.config.provider === 'pollinations-gen' && !this.config.apiKey) {
                statusBox.style.color = '#f08080';
                statusBox.textContent = isEn ? 'API Key is required for Gen API mode.' : 'Gen API モードでは APIキーが必要です。';
                return;
              }
              if ((this.config.provider === 'openai-compat' || this.config.provider === 'custom-json' || this.config.provider === 'sd-webui') && !this.config.endpointUrl) {
                statusBox.style.color = '#f08080';
                statusBox.textContent = isEn ? 'Please enter an Endpoint URL.' : '接続先URLを入力してください。';
                return;
              }

              const maxD = this.config.provider === 'pollinations-classic' ? 768 : 2048;
              const gw = Utils.clamp(parseInt(wInp.value, 10) || 512, 64, maxD);
              const gh = Utils.clamp(parseInt(hInp.value, 10) || 512, 64, maxD);
              const seedRaw = form.querySelector('#ai-seed').value.trim();
              const seed = seedRaw !== '' ? seedRaw : String(Math.floor(Math.random() * 1000000000));
              const fitTarget = form.querySelector('#ai-fit').checked;
              const useImg2Img = !img2imgChk.disabled && img2imgChk.checked;

              const genBtn = document.querySelector('#modal-footer .btn-primary');
              if (genBtn) genBtn.disabled = true;

              if (this._abortCtrl) this._abortCtrl.abort();
              this._abortCtrl = new AbortController();
              const signal = this._abortCtrl.signal;

              try {
                let finalPrompt = rawPrompt;
                if (this.config.autoTranslateJa && /[\u3040-\u30ff\u4e00-\u9faf]/.test(rawPrompt)) {
                  statusBox.style.color = '#7eb8f0';
                  statusBox.textContent = isEn ? 'Translating Japanese prompt...' : '日本語プロンプトを英語へ変換中...';
                  const tr = await this._translatePromptJaToEn(rawPrompt, signal);
                  finalPrompt = tr.prompt;
                  if (tr.translated) {
                    statusBox.textContent = isEn ? `Generating (${finalPrompt})...` : `英語変換完了「${finalPrompt}」-> 画像生成中...`;
                  }
                } else {
                  statusBox.style.color = '#7eb8f0';
                  statusBox.textContent = isEn ? 'Generating image... (usually 5-25s)' : '画像を生成中...（通常5〜25秒ほどかかります）';
                }

                const img = await this._runProvider({
                  prompt: finalPrompt, width: gw, height: gh, seed, useImg2Img, doc, signal
                });
                cleanupTimer();
                this._applyGeneratedImage(img, rawPrompt, fitTarget);
                PE.UI.MenuBar.closeModal();
              } catch (err) {
                if (err.name === 'AbortError') return;
                if (genBtn) genBtn.disabled = false;
                updateCooldownUI();
                statusBox.style.color = '#f08080';
                statusBox.textContent = err.message || (isEn ? 'Generation failed.' : '画像生成に失敗しました。');
              } finally {
                this._abortCtrl = null;
              }
            }
          }
        ]
      );
      setTimeout(() => promptTa.focus(), 40);
    }

    async _translatePromptJaToEn(text, signal) {
      try {
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 480))}&langpair=ja|en`;
        const res = await global.fetch(url, { mode: 'cors', signal });
        if (!res.ok) return { prompt: text, translated: false };
        const json = await res.json();
        const out = json?.responseData?.translatedText;
        if (out && typeof out === 'string' && out.trim()) {
          return { prompt: out.trim(), translated: true };
        }
      } catch (e) {
        if (e.name === 'AbortError') throw e;
      }
      return { prompt: text, translated: false };
    }

    _captureCanvasPayload(doc) {
      if (!doc || !PE.Renderer?.compositeCanvas) return { imageDataUrl: null, maskDataUrl: null };
      const imageDataUrl = PE.Renderer.compositeCanvas.toDataURL('image/png');
      const maskDataUrl = (doc.selection?.active && doc.selection.maskCanvas)
        ? doc.selection.maskCanvas.toDataURL('image/png')
        : null;
      return { imageDataUrl, maskDataUrl };
    }

    async _runProvider({ prompt, width, height, seed, useImg2Img, doc, signal }) {
      const pv = this.config.provider;
      const isEn = this._isEn();

      if (pv === 'pollinations-classic' || pv === 'pollinations-gen') {
        const enc = encodeURIComponent(prompt);
        const headers = {};
        const url = pv === 'pollinations-gen'
          ? `https://gen.pollinations.ai/image/${enc}?model=${encodeURIComponent(this.config.model || 'flux')}&width=${width}&height=${height}&seed=${encodeURIComponent(seed)}&nologo=true`
          : `https://image.pollinations.ai/prompt/${enc}?width=${width}&height=${height}&seed=${encodeURIComponent(seed)}&nologo=true`;
        if (pv === 'pollinations-gen') headers.Authorization = `Bearer ${this.config.apiKey}`;

        try {
          const res = await global.fetch(url, { mode: 'cors', headers, signal });
          if (pv === 'pollinations-classic') {
            this.config.lastClassicGenAt = Date.now();
            this._save();
          }
          if (res.status === 429) {
            throw new Error(isEn ? 'Rate limit reached (HTTP 429). Please wait for the cooldown timer.' : '利用制限中です (HTTP 429)。タイマーが消えるまでお待ちください。');
          }
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const blob = await res.blob();
          if (!blob.type.startsWith('image/')) throw new Error(isEn ? 'Non-image response received.' : '画像データが返却されませんでした。');
          return await this._loadImageFromBlob(blob);
        } catch (err) {
          if (err.name === 'AbortError') throw err;
          if (pv === 'pollinations-classic' && err instanceof TypeError) {
            this.config.lastClassicGenAt = Date.now();
            this._save();
            return await this._loadImageDirect(url, isEn);
          }
          throw err;
        }
      }

      if (pv === 'sd-webui') {
        const base = this.config.endpointUrl.replace(/\/+$/, '');
        const { imageDataUrl, maskDataUrl } = useImg2Img ? this._captureCanvasPayload(doc) : { imageDataUrl: null, maskDataUrl: null };
        const useImgEndpoint = useImg2Img && imageDataUrl;
        const body = useImgEndpoint
          ? {
              prompt, width, height, seed: parseInt(seed, 10) || -1, steps: 20, denoising_strength: maskDataUrl ? 0.75 : 0.55,
              init_images: [imageDataUrl],
              ...(maskDataUrl ? { mask: maskDataUrl, inpainting_fill: 1, inpaint_full_res: true } : {})
            }
          : { prompt, width, height, seed: parseInt(seed, 10) || -1, steps: 20 };
        const res = await global.fetch(`${base}/sdapi/v1/${useImgEndpoint ? 'img2img' : 'txt2img'}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal
        });
        if (!res.ok) throw new Error(`SD WebUI HTTP ${res.status}`);
        const json = await res.json();
        const b64 = json?.images?.[0];
        if (!b64) throw new Error('SD WebUI returned no image.');
        return await this._loadImageFromSrc(b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}`);
      }

      if (pv === 'openai-compat') {
        const url = this.config.endpointUrl;
        const headers = {};
        if (this.config.apiKey) headers.Authorization = `Bearer ${this.config.apiKey}`;
        const model = this.config.customModel || 'gpt-image-1';
        const { imageDataUrl, maskDataUrl } = useImg2Img ? this._captureCanvasPayload(doc) : { imageDataUrl: null, maskDataUrl: null };

        let res;
        if (useImg2Img && imageDataUrl && /\/edits/i.test(url)) {
          const fd = new FormData();
          fd.append('prompt', prompt);
          fd.append('model', model);
          fd.append('size', `${width}x${height}`);
          fd.append('image', await (await global.fetch(imageDataUrl)).blob(), 'image.png');
          if (maskDataUrl) fd.append('mask', await (await global.fetch(maskDataUrl)).blob(), 'mask.png');
          res = await global.fetch(url, { method: 'POST', headers, body: fd, signal });
        } else {
          headers['Content-Type'] = 'application/json';
          const payload = { model, prompt, n: 1, size: `${width}x${height}`, response_format: 'b64_json' };
          if (useImg2Img && imageDataUrl) payload.image = imageDataUrl;
          res = await global.fetch(url, { method: 'POST', headers, body: JSON.stringify(payload), signal });
        }
        if (!res.ok) throw new Error(`API HTTP ${res.status}`);
        return await this._parseGenericResponse(res);
      }

      // custom-json (Cloudflare Workers AI / 任意Webhook)
      const headers = { 'Content-Type': 'application/json' };
      if (this.config.apiKey) headers.Authorization = `Bearer ${this.config.apiKey}`;
      const { imageDataUrl, maskDataUrl } = useImg2Img ? this._captureCanvasPayload(doc) : { imageDataUrl: null, maskDataUrl: null };
      const res = await global.fetch(this.config.endpointUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt,
          model: this.config.customModel || undefined,
          width,
          height,
          seed: parseInt(seed, 10) || undefined,
          imageDataUrl,
          maskDataUrl
        }),
        signal
      });
      if (!res.ok) throw new Error(`Custom API HTTP ${res.status}`);
      return await this._parseGenericResponse(res);
    }

    async _parseGenericResponse(res) {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.startsWith('image/')) {
        return await this._loadImageFromBlob(await res.blob());
      }
      const json = await res.json();
      const b64 = json?.data?.[0]?.b64_json || json?.image_base64 || json?.b64_json || json?.result?.image || (typeof json?.image === 'string' && !json.image.startsWith('http') ? json.image : null);
      if (b64) {
        return await this._loadImageFromSrc(b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}`);
      }
      const url = json?.data?.[0]?.url || json?.url || (typeof json?.image === 'string' && json.image.startsWith('http') ? json.image : null);
      if (url) {
        const imgRes = await global.fetch(url, { mode: 'cors' });
        if (imgRes.ok) return await this._loadImageFromBlob(await imgRes.blob());
        return await this._loadImageDirect(url, this._isEn());
      }
      throw new Error(this._isEn() ? 'Unsupported API response format.' : 'APIレスポンスから画像を取り出せませんでした。');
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

    _loadImageFromSrc(src) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Image decode failed'));
        img.src = src;
      });
    }

    _loadImageDirect(url, isEn) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(isEn
          ? 'Connection failed or rate limited (~45s cooldown).'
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
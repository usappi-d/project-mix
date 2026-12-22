// js/tools/actions-engine.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Utils } = PE;

  /**
   * アクション記録・再生 ＆ バッチ処理エンジン
   */
  class ActionsManager {
    constructor() {
      this.actions = [
        {
          id: 'act_sepia_tone',
          name: 'セピア写真仕上げ (プリセット)',
          steps: [
            { type: 'adjustment', id: 'desaturate', params: {} },
            { type: 'adjustment', id: 'photo-filter', params: { preset: 'sepia', density: 45, preserveLuminosity: true } },
            { type: 'adjustment', id: 'brightness-contrast', params: { brightness: 4, contrast: 18 } }
          ]
        },
        {
          id: 'act_mono_dramatic',
          name: 'ハイコントラスト白黒 (プリセット)',
          steps: [
            { type: 'adjustment', id: 'black-white', params: { reds: 50, yellows: 70, greens: 30, cyans: 40, blues: 10, magentas: 60, tint: false } },
            { type: 'adjustment', id: 'levels', params: { channel: 'rgb', inBlack: 18, inGamma: 1.0, inWhite: 238, outBlack: 0, outWhite: 255 } }
          ]
        },
        {
          id: 'act_soft_glow',
          name: 'ソフトフォーカス強調 (プリセット)',
          steps: [
            { type: 'filter', id: 'sharpen-basic', params: {} },
            { type: 'adjustment', id: 'vibrance', params: { vibrance: 35, saturation: 10 } }
          ]
        }
      ];
      this.activeActionId = this.actions[0].id;
      this.isRecording = false;
      this._hooked = false;
    }

    init() {
      if (this._hooked) return;
      this._hooked = true;

      // フィルターと色調補正の実行をフックして自動記録
      if (PE.Filters && PE.Filters.applyToActiveLayer) {
        const origFilter = PE.Filters.applyToActiveLayer.bind(PE.Filters);
        PE.Filters.applyToActiveLayer = (filterId, params = {}, options = {}) => {
          const ok = origFilter(filterId, params, options);
          if (ok && this.isRecording && !options.fromAction) {
            this.recordStep({ type: 'filter', id: filterId, params: { ...params } });
          }
          return ok;
        };
      }

      if (PE.Adjustments && PE.Adjustments.applyToActiveLayer) {
        const origAdj = PE.Adjustments.applyToActiveLayer.bind(PE.Adjustments);
        PE.Adjustments.applyToActiveLayer = (adjId, params = {}, options = {}) => {
          const ok = origAdj(adjId, params, options);
          if (ok && this.isRecording && !options.fromAction) {
            this.recordStep({ type: 'adjustment', id: adjId, params: { ...params } });
          }
          return ok;
        };
      }
    }

    getActiveAction() {
      return this.actions.find((a) => a.id === this.activeActionId) || null;
    }

    createAction(name) {
      const act = {
        id: Utils.uid('act'),
        name: name || `アクション ${this.actions.length + 1}`,
        steps: []
      };
      this.actions.push(act);
      this.activeActionId = act.id;
      Events.emit('actions:changed', { actions: this.actions });
      return act;
    }

    deleteAction(actionId) {
      const idx = this.actions.findIndex((a) => a.id === actionId);
      if (idx === -1) return false;
      this.actions.splice(idx, 1);
      if (this.activeActionId === actionId) {
        this.activeActionId = this.actions[0]?.id || null;
      }
      Events.emit('actions:changed', { actions: this.actions });
      return true;
    }

    toggleRecord() {
      if (!this.isRecording && !this.getActiveAction()) {
        this.createAction('カスタムアクション');
      }
      this.isRecording = !this.isRecording;
      Events.emit('actions:changed', { actions: this.actions });
      Events.emit('status:notice', {
        message: this.isRecording ? 'アクションの記録を開始しました' : 'アクションの記録を停止しました'
      });
    }

    recordStep(step) {
      const act = this.getActiveAction();
      if (!act) return;
      act.steps.push(step);
      Events.emit('actions:changed', { actions: this.actions });
    }

    playAction(actionId = this.activeActionId, options = {}) {
      const act = this.actions.find((a) => a.id === actionId);
      const doc = PE.State.getActiveDocument();
      if (!act || !doc || act.steps.length === 0) return false;

      const wasRecording = this.isRecording;
      this.isRecording = false;

      for (const step of act.steps) {
        if (step.type === 'filter' && PE.Filters) {
          PE.Filters.applyToActiveLayer(step.id, step.params, { skipHistory: true, fromAction: true });
        } else if (step.type === 'adjustment' && PE.Adjustments) {
          PE.Adjustments.applyToActiveLayer(step.id, step.params, { skipHistory: true, fromAction: true });
        }
      }

      this.isRecording = wasRecording;
      if (!options.skipHistory && PE.History) {
        PE.History.push(doc, `アクション再生: ${act.name}`);
      }
      Events.emit('layers:changed', { doc });
      Events.emit('status:notice', { message: `アクションを再生しました: ${act.name}` });
      return true;
    }

    async runBatchOnFiles(files, actionId, mimeType = 'image/png', ext = 'png') {
      if (!files || files.length === 0 || !PE.FileIO) return;
      let count = 0;
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const doc = await PE.FileIO.loadImageFile(file);
        if (!doc) continue;
        this.playAction(actionId, { skipHistory: true });
        PE.FileIO.exportActiveDocument(mimeType, ext);
        global.projectAssets?.syncActiveDocument();
        PE.State.closeDocument(doc.id);
        count++;
      }
      Events.emit('status:notice', { message: `バッチ処理完了: ${count}件の画像を書き出しました` });
    }
  }

  PE.Actions = new ActionsManager();
})(window);
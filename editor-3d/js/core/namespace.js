// editor-3d/js/core/namespace.js
(function (global) {
  'use strict';

  const Editor3D = global.Editor3D || {};

  // Simple synchronous EventBus
  const listeners = new Map();
  const Events = {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => Events.off(event, fn);
    },
    once(event, fn) {
      const wrap = (payload) => {
        Events.off(event, wrap);
        fn(payload);
      };
      return Events.on(event, wrap);
    },
    off(event, fn) {
      const set = listeners.get(event);
      if (set) set.delete(fn);
    },
    emit(event, payload) {
      const set = listeners.get(event);
      if (!set) return;
      for (const fn of Array.from(set)) {
        try {
          fn(payload);
        } catch (err) {
          console.error('[E3D.Events]', event, err);
        }
      }
    }
  };

  // Constants matching Blender specification
  const CONST = {
    MODES: ['object', 'edit', 'sculpt', 'vertex_paint', 'weight_paint', 'texture_paint', 'pose'],
    MESH_SUBMODES: ['vertex', 'edge', 'face'],
    SHADING_MODES: ['wireframe', 'solid', 'material', 'rendered'],
    ORIENTATIONS: ['global', 'local', 'normal', 'view', 'cursor'],
    PIVOTS: ['median', 'bbox', 'cursor', 'individual', 'active'],
    SNAP_TARGETS: ['increment', 'vertex', 'edge', 'face'],
    FALLOFFS: ['smooth', 'sphere', 'root', 'sharp', 'linear', 'constant'],
    WORKSPACES: {
      layout:      { secondary: false, bottom: 'timeline',   mode: 'object',        shading: 'solid' },
      modeling:    { secondary: false, bottom: 'none',       mode: 'edit',          shading: 'solid' },
      sculpting:   { secondary: false, bottom: 'none',       mode: 'sculpt',        shading: 'solid' },
      uv:          { secondary: 'uv',    bottom: 'none',       mode: 'edit',          shading: 'solid' },
      texpaint:    { secondary: 'image', bottom: 'none',       mode: 'texture_paint', shading: 'material' },
      shading:     { secondary: 'image', bottom: 'shader',     mode: 'object',        shading: 'material' },
      animation:   { secondary: false, bottom: 'dopesheet',  mode: 'object',        shading: 'solid' },
      rendering:   { secondary: 'image', bottom: 'none',       mode: 'object',        shading: 'rendered' },
      compositing: { secondary: 'image', bottom: 'compositor', mode: 'object',        shading: 'rendered' },
      geonodes:    { secondary: false, bottom: 'geonodes',   mode: 'object',        shading: 'solid' }
    },
    UNIT_SCALES: {
      km: 1000, m: 1, cm: 0.01, mm: 0.001, um: 0.000001,
      ft: 0.3048, in: 0.0254, yd: 0.9144
    }
  };

  // Utilities
  let idCounter = 1;
  const Utils = {
    uid(prefix = 'id') {
      idCounter += 1;
      return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
    },
    clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    },
    lerp(a, b, t) {
      return a + (b - a) * t;
    },
    degToRad(d) {
      return (d * Math.PI) / 180;
    },
    radToDeg(r) {
      return (r * 180) / Math.PI;
    },
    deepClone(obj) {
      if (typeof structuredClone === 'function') {
        try { return structuredClone(obj); } catch (_) { /* fallback */ }
      }
      return JSON.parse(JSON.stringify(obj));
    },
    // Parse numeric expressions & length units (e.g. "10cm + 5mm", "pi/4", "2*3.5")
    parseExpression(raw, fallback = 0) {
      if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
      let str = String(raw || '').trim();
      if (!str) return fallback;
      str = str.replace(/\bpi\b/gi, String(Math.PI));
      str = str.replace(/(\d+(?:\.\d+)?)\s*(km|cm|mm|um|m|ft|in|yd)\b/gi, (_, num, unit) => {
        const factor = CONST.UNIT_SCALES[unit.toLowerCase()] || 1;
        return `(${num}*${factor})`;
      });
      if (!/^[0-9+\-*/().\s]+$/.test(str)) return fallback;
      try {
        const val = Function(`"use strict"; return (${str});`)();
        return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
      } catch (_) {
        return fallback;
      }
    },
    formatNumber(num, decimals = 3) {
      if (!Number.isFinite(num)) return '0';
      const rounded = Math.abs(num) < 1e-6 ? 0 : num;
      return Number(rounded.toFixed(decimals)).toString();
    },
    // Safe SVG icon builder (no emoji)
    svgIcon(pathData, viewBox = '0 0 16 16') {
      return `<svg class="e3d-svg" viewBox="${viewBox}" aria-hidden="true">${pathData}</svg>`;
    },
    escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  };

  Editor3D.version = '1.0.0';
  Editor3D.Events = Events;
  Editor3D.CONST = CONST;
  Editor3D.Utils = Utils;

  global.Editor3D = Editor3D;
  global.E3D = Editor3D;
})(window);
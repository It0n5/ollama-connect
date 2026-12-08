/**
 * OllamaConnect — Universal Drop-In Ollama Connector
 * Version: 1.1.0
 *
 * A single-file, zero-dependency module that gives any web project
 * a polished Ollama integration with model management, health checks,
 * vector DB support, and advanced inference controls.
 * 
 * Usage:
 *   <script src="ollama-connect.js"></script>
 *   <script>const ollama = new OllamaConnect();</script>
 * 
 * Or as an ES module, through the small wrapper file:
 *   import OllamaConnect from './ollama-connect.mjs';
 *   const ollama = new OllamaConnect({ port: 11434 });
 *
 * Without a page (Node 18+, a worker), no panel is drawn and the same API works.
 *
 * @see README.md for the configuration, methods and events
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OllamaConnect = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ═══════════════════════════════════════════════════════════════
  // §1 — STYLES (injected into <style> on first instantiation)
  // ═══════════════════════════════════════════════════════════════

  const STYLES = `
    /* ── OllamaConnect Theme Variables ── */
    :root, [data-oc-theme="light"] {
      --oc-bg-primary: #fdfdfd;
      --oc-bg-secondary: #f2f2f4;
      --oc-bg-tertiary: #e5e5ea;
      --oc-bg-input: #ffffff;
      --oc-text-primary: #1a1a1e;
      --oc-text-secondary: #5c5c66;
      --oc-text-tertiary: #8e8e93;
      --oc-text-inverse: #ffffff;
      --oc-border: #d1d1d6;
      --oc-border-focus: #3a7bd5;
      --oc-accent: #3a7bd5;
      --oc-accent-hover: #2e6bc4;
      --oc-accent-subtle: rgba(58,123,213,0.08);
      --oc-success: #30a452;
      --oc-success-bg: rgba(48,164,82,0.1);
      --oc-warning: #e08a00;
      --oc-warning-bg: rgba(224,138,0,0.1);
      --oc-error: #d63031;
      --oc-error-bg: rgba(214,48,49,0.1);
      --oc-radius-sm: 6px;
      --oc-radius: 10px;
      --oc-radius-lg: 14px;
      --oc-shadow: 0 8px 32px rgba(0,0,0,0.08), 0 2px 8px rgba(0,0,0,0.04);
      --oc-shadow-lg: 0 16px 48px rgba(0,0,0,0.12), 0 4px 12px rgba(0,0,0,0.06);
      --oc-font: "IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      --oc-font-mono: "IBM Plex Mono", "Fira Code", "Consolas", monospace;
      --oc-panel-width: 370px;
      --oc-z-index: 10000;
      --oc-transition: 200ms cubic-bezier(0.25, 0.46, 0.45, 0.94);
      --oc-header-bg: linear-gradient(135deg, #3a7bd5 0%, #2e6bc4 100%);
    }

    [data-oc-theme="dark"] {
      --oc-bg-primary: #18181b;
      --oc-bg-secondary: #222225;
      --oc-bg-tertiary: #2c2c30;
      --oc-bg-input: #1e1e22;
      --oc-text-primary: #ececef;
      --oc-text-secondary: #9d9da5;
      --oc-text-tertiary: #6b6b73;
      --oc-border: #333338;
      --oc-border-focus: #5a9cf5;
      --oc-accent: #5a9cf5;
      --oc-accent-hover: #6dacf7;
      --oc-accent-subtle: rgba(90,156,245,0.1);
      --oc-success: #3ec964;
      --oc-success-bg: rgba(62,201,100,0.12);
      --oc-warning: #f0a020;
      --oc-warning-bg: rgba(240,160,32,0.12);
      --oc-error: #f04040;
      --oc-error-bg: rgba(240,64,64,0.12);
      --oc-shadow: 0 8px 32px rgba(0,0,0,0.3), 0 2px 8px rgba(0,0,0,0.2);
      --oc-shadow-lg: 0 16px 48px rgba(0,0,0,0.4), 0 4px 12px rgba(0,0,0,0.25);
      --oc-header-bg: linear-gradient(135deg, #2a5a9e 0%, #1e4a8a 100%);
    }

    /* Fonts loaded via <link> in injectStyles() */

    /* ── Panel Container ── */
    .oc-panel {
      position: fixed;
      z-index: var(--oc-z-index);
      width: var(--oc-panel-width);
      max-height: calc(100vh - 40px);
      display: flex;
      flex-direction: column;
      font-family: var(--oc-font);
      font-size: 13px;
      line-height: 1.5;
      color: var(--oc-text-primary);
      background: var(--oc-bg-primary);
      border: 1px solid var(--oc-border);
      border-radius: var(--oc-radius-lg);
      box-shadow: var(--oc-shadow-lg);
      overflow: hidden;
      transition: all var(--oc-transition);
    }
    .oc-panel.oc-inline {
      position: relative;
      max-height: none;
      border-radius: var(--oc-radius);
      box-shadow: var(--oc-shadow);
    }
    .oc-panel.oc-pos-top-right { top: 20px; right: 20px; }
    .oc-panel.oc-pos-top-left { top: 20px; left: 20px; }
    .oc-panel.oc-pos-bottom-right { bottom: 20px; right: 20px; }
    .oc-panel.oc-pos-bottom-left { bottom: 20px; left: 20px; }

    /* ── Minimized State ── */
    .oc-panel.oc-minimized {
      width: 44px;
      height: 44px;
      border-radius: 22px;
      cursor: pointer;
      overflow: hidden;
    }
    .oc-panel.oc-minimized .oc-header-content,
    .oc-panel.oc-minimized .oc-tabs,
    .oc-panel.oc-minimized .oc-body,
    .oc-panel.oc-minimized .oc-footer {
      display: none;
    }

    /* ── Minimized Icon ── */
    .oc-mini-icon {
      display: none;
      width: 44px;
      height: 44px;
      align-items: center;
      justify-content: center;
      background: var(--oc-header-bg);
      cursor: pointer;
    }
    .oc-panel.oc-minimized .oc-mini-icon { display: flex; }
    .oc-panel:not(.oc-minimized) .oc-mini-icon { display: none; }
    .oc-mini-dot {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: var(--oc-success);
      border: 2px solid rgba(255,255,255,0.4);
      transition: background var(--oc-transition);
    }
    .oc-mini-dot.oc-status-error { background: var(--oc-error); }
    .oc-mini-dot.oc-status-warn { background: var(--oc-warning); }

    /* ── Header ── */
    .oc-header {
      display: flex;
      align-items: center;
      background: var(--oc-header-bg);
      color: #fff;
      padding: 0;
      flex-shrink: 0;
    }
    .oc-header-content {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 10px 14px;
    }
    .oc-header-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .oc-status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--oc-success);
      flex-shrink: 0;
      transition: background var(--oc-transition);
    }
    .oc-status-dot.oc-status-error { background: #ff6b6b; }
    .oc-status-dot.oc-status-warn { background: #ffd43b; }
    .oc-header-title {
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.3px;
    }
    .oc-header-version {
      font-size: 10px;
      opacity: 0.6;
      font-family: var(--oc-font-mono);
    }
    .oc-header-actions {
      display: flex;
      gap: 2px;
    }
    .oc-header-btn {
      background: none;
      border: none;
      color: #fff;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
      cursor: pointer;
      opacity: 0.7;
      transition: all var(--oc-transition);
      font-size: 16px;
    }
    .oc-header-btn:hover { opacity: 1; background: rgba(255,255,255,0.15); }

    /* ── Tab Bar ── */
    .oc-tabs {
      display: flex;
      background: var(--oc-bg-secondary);
      border-bottom: 1px solid var(--oc-border);
      flex-shrink: 0;
      overflow-x: auto;
    }
    .oc-tabs::-webkit-scrollbar { display: none; }
    .oc-tab {
      flex: 1;
      padding: 8px 6px;
      background: none;
      border: none;
      border-bottom: 2px solid transparent;
      color: var(--oc-text-tertiary);
      font-family: var(--oc-font);
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      transition: all var(--oc-transition);
      white-space: nowrap;
      text-align: center;
    }
    .oc-tab:hover { color: var(--oc-text-secondary); }
    .oc-tab.oc-active {
      color: var(--oc-accent);
      border-bottom-color: var(--oc-accent);
    }

    /* ── Body (scrollable content area) ── */
    .oc-body {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      min-height: 0;
    }
    .oc-body::-webkit-scrollbar { width: 5px; }
    .oc-body::-webkit-scrollbar-track { background: transparent; }
    .oc-body::-webkit-scrollbar-thumb {
      background: var(--oc-border);
      border-radius: 3px;
    }

    /* ── Tab Panels ── */
    .oc-tab-panel { display: none; padding: 14px; }
    .oc-tab-panel.oc-active { display: block; }

    /* ── Form Controls ── */
    .oc-field {
      margin-bottom: 12px;
    }
    .oc-label {
      display: block;
      font-size: 11px;
      font-weight: 500;
      color: var(--oc-text-secondary);
      margin-bottom: 4px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .oc-input, .oc-select, .oc-textarea {
      width: 100%;
      padding: 8px 10px;
      background: var(--oc-bg-input);
      border: 1px solid var(--oc-border);
      border-radius: var(--oc-radius-sm);
      color: var(--oc-text-primary);
      font-family: var(--oc-font-mono);
      font-size: 12px;
      transition: border-color var(--oc-transition);
      box-sizing: border-box;
    }
    .oc-input:focus, .oc-select:focus, .oc-textarea:focus {
      outline: none;
      border-color: var(--oc-border-focus);
      box-shadow: 0 0 0 3px var(--oc-accent-subtle);
    }
    .oc-textarea {
      min-height: 72px;
      resize: vertical;
      font-family: var(--oc-font);
      font-size: 13px;
    }
    .oc-select {
      cursor: pointer;
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236b6b73' d='M3 4.5L6 8l3-3.5'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 10px center;
      padding-right: 30px;
    }

    /* ── Buttons ── */
    .oc-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 14px;
      border: none;
      border-radius: var(--oc-radius-sm);
      font-family: var(--oc-font);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: all var(--oc-transition);
    }
    .oc-btn-primary {
      background: var(--oc-accent);
      color: var(--oc-text-inverse);
    }
    .oc-btn-primary:hover { background: var(--oc-accent-hover); }
    .oc-btn-secondary {
      background: var(--oc-bg-tertiary);
      color: var(--oc-text-primary);
    }
    .oc-btn-secondary:hover { background: var(--oc-border); }
    .oc-btn-sm { padding: 4px 10px; font-size: 11px; }
    .oc-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .oc-btn-block { width: 100%; }
    .oc-btn-icon {
      background: none;
      border: 1px solid var(--oc-border);
      color: var(--oc-text-secondary);
      width: 30px;
      height: 30px;
      padding: 0;
      border-radius: var(--oc-radius-sm);
    }
    .oc-btn-icon:hover {
      background: var(--oc-bg-tertiary);
      color: var(--oc-text-primary);
    }

    /* ── Status Badge ── */
    .oc-status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 12px;
      border-radius: var(--oc-radius-sm);
      font-size: 12px;
      font-weight: 500;
      width: 100%;
      box-sizing: border-box;
      margin-bottom: 12px;
    }
    .oc-status-badge.oc-ok {
      background: var(--oc-success-bg);
      color: var(--oc-success);
    }
    .oc-status-badge.oc-fail {
      background: var(--oc-error-bg);
      color: var(--oc-error);
    }
    .oc-status-badge.oc-loading {
      background: var(--oc-warning-bg);
      color: var(--oc-warning);
    }

    /* ── Model Card ── */
    .oc-model-info {
      background: var(--oc-bg-secondary);
      border: 1px solid var(--oc-border);
      border-radius: var(--oc-radius-sm);
      padding: 10px 12px;
      margin-top: 8px;
    }
    .oc-model-info-row {
      display: flex;
      justify-content: space-between;
      padding: 3px 0;
      font-size: 11px;
    }
    .oc-model-info-label {
      color: var(--oc-text-tertiary);
      font-weight: 500;
    }
    .oc-model-info-value {
      color: var(--oc-text-primary);
      font-family: var(--oc-font-mono);
    }

    /* ── Slider + Input Combo ── */
    .oc-slider-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .oc-slider {
      flex: 1;
      -webkit-appearance: none;
      appearance: none;
      height: 4px;
      border-radius: 2px;
      background: var(--oc-bg-tertiary);
      outline: none;
    }
    .oc-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: var(--oc-accent);
      cursor: pointer;
      border: 2px solid var(--oc-bg-primary);
      box-shadow: 0 1px 4px rgba(0,0,0,0.2);
    }
    .oc-slider-value {
      width: 52px;
      text-align: center;
      flex-shrink: 0;
    }

    /* ── Toggle Switch ── */
    .oc-toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 0;
    }
    .oc-toggle-label {
      font-size: 12px;
      color: var(--oc-text-primary);
    }
    .oc-toggle {
      position: relative;
      width: 36px;
      height: 20px;
      flex-shrink: 0;
    }
    .oc-toggle input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    .oc-toggle-track {
      position: absolute;
      cursor: pointer;
      inset: 0;
      background: var(--oc-bg-tertiary);
      border-radius: 10px;
      transition: background var(--oc-transition);
    }
    .oc-toggle-track::after {
      content: '';
      position: absolute;
      left: 2px;
      top: 2px;
      width: 16px;
      height: 16px;
      background: white;
      border-radius: 50%;
      box-shadow: 0 1px 3px rgba(0,0,0,0.15);
      transition: transform var(--oc-transition);
    }
    .oc-toggle input:checked + .oc-toggle-track {
      background: var(--oc-accent);
    }
    .oc-toggle input:checked + .oc-toggle-track::after {
      transform: translateX(16px);
    }

    /* ── Diagnostics ── */
    .oc-diag-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 8px 0;
      border-bottom: 1px solid var(--oc-bg-tertiary);
    }
    .oc-diag-item:last-child { border-bottom: none; }
    .oc-diag-icon {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      margin-top: 1px;
      font-size: 13px;
      line-height: 18px;
      text-align: center;
    }
    .oc-diag-content { flex: 1; min-width: 0; }
    .oc-diag-name {
      font-size: 12px;
      font-weight: 500;
      color: var(--oc-text-primary);
    }
    .oc-diag-msg {
      font-size: 11px;
      color: var(--oc-text-secondary);
    }
    .oc-diag-fix {
      margin-top: 4px;
      padding: 6px 8px;
      background: var(--oc-bg-secondary);
      border-radius: var(--oc-radius-sm);
      font-size: 11px;
      font-family: var(--oc-font-mono);
      color: var(--oc-text-secondary);
      white-space: pre-wrap;
      word-break: break-all;
    }
    .oc-diag-latency {
      font-family: var(--oc-font-mono);
      font-size: 10px;
      color: var(--oc-text-tertiary);
      flex-shrink: 0;
    }

    /* ── Section Divider ── */
    .oc-divider {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 14px 0 10px;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: var(--oc-text-tertiary);
    }
    .oc-divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--oc-border);
    }

    /* ── Footer ── */
    .oc-footer {
      padding: 8px 14px;
      border-top: 1px solid var(--oc-border);
      font-size: 10px;
      color: var(--oc-text-tertiary);
      font-family: var(--oc-font-mono);
      background: var(--oc-bg-secondary);
      flex-shrink: 0;
    }

    /* ── Spinner ── */
    .oc-spinner {
      display: inline-block;
      width: 14px;
      height: 14px;
      border: 2px solid var(--oc-border);
      border-top-color: var(--oc-accent);
      border-radius: 50%;
      animation: oc-spin 0.6s linear infinite;
    }
    @keyframes oc-spin { to { transform: rotate(360deg); } }

    /* ── Progress Bar ── */
    .oc-progress {
      width: 100%;
      height: 4px;
      background: var(--oc-bg-tertiary);
      border-radius: 2px;
      overflow: hidden;
      margin: 6px 0;
    }
    .oc-progress-bar {
      height: 100%;
      background: var(--oc-accent);
      border-radius: 2px;
      transition: width 200ms ease;
    }

    /* ── Fade-in animation ── */
    .oc-panel:not(.oc-minimized) {
      animation: oc-fade-in 0.2s ease;
    }
    @keyframes oc-fade-in {
      from { opacity: 0; transform: translateY(-8px) scale(0.97); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }

    /* ── Pull modal overlay ── */
    .oc-pull-overlay {
      position: absolute;
      inset: 0;
      background: rgba(0,0,0,0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10;
      backdrop-filter: blur(2px);
    }
    .oc-pull-dialog {
      background: var(--oc-bg-primary);
      border-radius: var(--oc-radius);
      padding: 16px;
      width: 280px;
      box-shadow: var(--oc-shadow-lg);
    }

    /* ── Model select row ── */
    .oc-model-row {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .oc-model-row .oc-select { flex: 1; }
  `;

  let stylesInjected = false;
  function injectStyles(webFonts = true) {
    if (stylesInjected) return;
    // IBM Plex from Google Fonts, unless the host page turned that off (webFonts: false);
    // the panel then uses the system font.
    if (webFonts && !document.querySelector('link[href*="IBM+Plex"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap';
      document.head.appendChild(link);
    }
    const style = document.createElement('style');
    style.id = 'ollama-connect-styles';
    style.textContent = STYLES;
    document.head.appendChild(style);
    stylesInjected = true;
  }

  // ═══════════════════════════════════════════════════════════════
  // §2 — ERROR CLASS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Custom error class for all OllamaConnect errors.
   * Includes HTTP status code and the endpoint that failed.
   * @extends Error
   */
  class OllamaConnectError extends Error {
    /**
     * @param {string} message - Human-readable error description
     * @param {number} code - HTTP status code or custom code (see below)
     * @param {string} endpoint - The API endpoint that failed, e.g. "/api/generate"
     * 
     * Custom codes:
     *   0    = Network error (fetch failed entirely)
     *   408  = Timeout
     *   503  = Ollama unreachable
     *   1001 = No model selected
     *   1002 = Vector DB not configured
     *   1003 = Embedding model not available
     */
    constructor(message, code = 0, endpoint = '') {
      super(message);
      this.name = 'OllamaConnectError';
      this.code = code;
      this.endpoint = endpoint;
    }
  }


  // ═══════════════════════════════════════════════════════════════
  // §3 — EVENT BUS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Minimal event emitter mixin.
   * @mixin
   */
  const EventBus = {
    _initEvents() {
      this._listeners = {};
    },

    /**
     * Subscribe to an event.
     * @param {string} event - Event name (e.g. 'ready', 'health-change', 'model-changed')
     * @param {Function} fn - Callback receiving the event payload
     * @returns {Function} Unsubscribe function — call it to remove this listener
     */
    on(event, fn) {
      (this._listeners[event] = this._listeners[event] || []).push(fn);
      return () => this.off(event, fn);
    },

    /**
     * Unsubscribe from an event.
     * @param {string} event
     * @param {Function} fn
     */
    off(event, fn) {
      const list = this._listeners[event];
      if (list) this._listeners[event] = list.filter(f => f !== fn);
    },

    /**
     * Emit an event to all subscribers.
     * @param {string} event
     * @param {*} payload
     */
    _emit(event, payload) {
      const list = this._listeners[event];
      if (list) list.forEach(fn => { try { fn(payload); } catch (e) { console.error(`[OC] Event handler error (${event}):`, e); } });
    }
  };


  // ═══════════════════════════════════════════════════════════════
  // §3b — UTILITIES
  // ═══════════════════════════════════════════════════════════════

  /**
   * Fetch with manual AbortController timeout.
   * (AbortSignal.timeout() isn't supported in all browsers)
   * @param {string} url
   * @param {Object} opts - fetch options
   * @param {number} timeoutMs
   * @returns {Promise<Response>}
   */
  async function fetchWithTimeout(url, opts = {}, timeoutMs = 5000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, { ...opts, signal: controller.signal });
      clearTimeout(id);
      return resp;
    } catch (err) {
      clearTimeout(id);
      throw err;
    }
  }

  /**
   * Debug logger — only outputs when config.debug === true.
   * Prefixes all messages with [OC].
   */
  function makeLogger(config) {
    return {
      log: (...args) => { if (config.debug) console.log('[OC]', ...args); },
      warn: (...args) => { if (config.debug) console.warn('[OC]', ...args); },
      error: (...args) => { console.error('[OC]', ...args); }, // always log errors
      group: (label) => { if (config.debug) console.group('[OC] ' + label); },
      groupEnd: () => { if (config.debug) console.groupEnd(); },
      table: (data) => { if (config.debug) console.table(data); },
    };
  }
  // ═══════════════════════════════════════════════════════════════

  /** @type {OllamaConnectConfig} */
  const DEFAULT_CONFIG = {
    // Connection
    host: 'http://localhost',
    port: 11434,
    basePath: '/api',
    timeout: 30000,
    headers: {},

    // Model defaults
    defaultModel: '',
    embeddingModel: '',   // model for embed() and RAG; falls back to the selected model
    modelFilter: [],
    autoLoadModels: true,

    // Inference defaults
    systemPrompt: '',
    contextWindow: 4096,
    temperature: 0.7,
    topP: 0.9,
    topK: 40,
    repeatPenalty: 1.1,
    maxTokens: -1,
    stream: true,
    format: '',

    // Vector DB / RAG
    enableVectorDB: false,
    vectorDB: null,
    ragTopK: 5,
    ragPromptTemplate: 'Use the following context to answer the question.\n\nContext:\n{{context}}\n\nQuestion: {{query}}',

    // UI
    theme: 'auto',
    showAdvanced: false,
    position: 'top-right',
    containerId: '',
    showDiagnostics: true,
    minimized: false,
    webFonts: true,       // load IBM Plex from Google Fonts for the panel

    // Health
    healthInterval: 15000,
    autoReconnect: true,
    maxRetries: 5,
    retryDelay: 3000,

    // Debug
    debug: false,

    // Callbacks
    onReady: null,
    onError: null,
    onModelChange: null,
    onHealthChange: null,
    onStreamChunk: null,
  };

  /**
   * Deep-merge user config over defaults. Only copies known keys.
   * @param {Object} userConfig
   * @returns {Object} Merged config
   */
  function mergeConfig(userConfig) {
    const cfg = { ...DEFAULT_CONFIG };
    for (const key of Object.keys(DEFAULT_CONFIG)) {
      if (userConfig.hasOwnProperty(key)) {
        cfg[key] = userConfig[key];
      }
    }
    // Normalize host: strip trailing slash
    cfg.host = cfg.host.replace(/\/+$/, '');
    return cfg;
  }


  // ═══════════════════════════════════════════════════════════════
  // §5 — VECTOR DB ADAPTERS
  // ═══════════════════════════════════════════════════════════════

  /**
   * In-memory vector store. Good for prototyping and small datasets.
   * Similarity search uses cosine similarity.
   */
  class MemoryVectorDB {
    constructor() {
      /** @type {{ id: string, vector: number[], text: string, metadata: Object }[]} */
      this._items = [];
    }
    async init() { /* no-op */ }
    async add(items) {
      this._items.push(...items);
    }
    async query(queryVector, topK = 5) {
      const scored = this._items.map(item => ({
        id: item.id,
        text: item.text,
        metadata: item.metadata,
        score: cosineSimilarity(queryVector, item.vector),
      }));
      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, topK);
    }
    async count() { return this._items.length; }
    async clear() { this._items = []; }
  }

  /**
   * IndexedDB-backed vector store. Persistent across page reloads.
   */
  class IndexedDBVectorDB {
    /**
     * @param {string} dbName - Database name (allows multiple independent stores)
     */
    constructor(dbName = 'ollama-connect-vectors') {
      this._dbName = dbName;
      this._storeName = 'vectors';
      this._db = null;
    }
    async init() {
      if (this._db) return;
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(this._dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(this._storeName)) {
            db.createObjectStore(this._storeName, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => { this._db = req.result; resolve(); };
        req.onerror = () => reject(req.error);
      });
    }
    async add(items) {
      const tx = this._db.transaction(this._storeName, 'readwrite');
      const store = tx.objectStore(this._storeName);
      for (const item of items) store.put(item);
      return new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
    }
    async query(queryVector, topK = 5) {
      const all = await this._getAll();
      const scored = all.map(item => ({
        id: item.id,
        text: item.text,
        metadata: item.metadata,
        score: cosineSimilarity(queryVector, item.vector),
      }));
      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, topK);
    }
    async count() {
      return new Promise((res, rej) => {
        const tx = this._db.transaction(this._storeName, 'readonly');
        const req = tx.objectStore(this._storeName).count();
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      });
    }
    async clear() {
      const tx = this._db.transaction(this._storeName, 'readwrite');
      tx.objectStore(this._storeName).clear();
      return new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
    }
    async _getAll() {
      return new Promise((res, rej) => {
        const tx = this._db.transaction(this._storeName, 'readonly');
        const req = tx.objectStore(this._storeName).getAll();
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      });
    }
  }

  /** The origin of the page using the connector, for CORS advice. */
  function pageOrigin() {
    const origin = typeof location !== 'undefined' ? location.origin : '';
    return origin && origin !== 'null' ? origin : 'http://localhost:8000';
  }

  /** Escape text for use in HTML, including inside a quoted attribute. */
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /**
   * Cosine similarity between two vectors.
   * @param {number[]} a
   * @param {number[]} b
   * @returns {number} Similarity score between -1 and 1
   */
  function cosineSimilarity(a, b) {
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    const mag = Math.sqrt(magA) * Math.sqrt(magB);
    return mag === 0 ? 0 : dot / mag;
  }

  /**
   * Split text into chunks for embedding.
   * @param {string} text
   * @param {Object} opts
   * @param {number} [opts.maxChunkSize=512] - Max characters per chunk
   * @param {number} [opts.overlap=50] - Character overlap between chunks
   * @returns {string[]}
   */
  function chunkText(text, { maxChunkSize = 512, overlap = 50 } = {}) {
    // First split by double newline (paragraphs)
    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim());
    const chunks = [];
    for (const para of paragraphs) {
      if (para.length <= maxChunkSize) {
        chunks.push(para.trim());
      } else {
        // Split long paragraphs by sentences
        // Sentences, including a last one with no closing punctuation. A single
        // "sentence" longer than a chunk (a table, a URL list) is cut by length.
        const sentences = (para.match(/[^.!?]+(?:[.!?]+|$)/g) || [para])
          .flatMap(sn => sn.length <= maxChunkSize ? [sn] : sn.match(new RegExp(`[\\s\\S]{1,${maxChunkSize}}`, 'g')));
        let current = '';
        for (const sentence of sentences) {
          if ((current + sentence).length > maxChunkSize && current) {
            chunks.push(current.trim());
            // Keep overlap from end of previous chunk
            const overlapText = overlap > 0 ? current.slice(-overlap) : '';
            current = overlapText + sentence;
          } else {
            current += sentence;
          }
        }
        if (current.trim()) chunks.push(current.trim());
      }
    }
    return chunks;
  }


  // ═══════════════════════════════════════════════════════════════
  // §6 — DIAGNOSTICS ENGINE
  // ═══════════════════════════════════════════════════════════════

  /**
   * Runs a full suite of diagnostic tests against the Ollama server.
   * Each test returns { test, status, message, fix?, latencyMs? }
   */
  class DiagnosticsEngine {
    /** @param {OllamaConnect} connector */
    constructor(connector) {
      this._oc = connector;
    }

    /**
     * Run all diagnostic tests in sequence.
     * @returns {Promise<DiagnosticResult[]>}
     */
    async runAll() {
      const results = [];
      const tests = [
        this._testPortOpen,
        this._testCors,
        this._testApiVersion,
        this._testApiTags,
        this._testModelLoad,
        this._testInference,
        this._testStreaming,
        this._testEmbeddings,
        this._testLatencyBench,
      ];
      for (const test of tests) {
        try {
          results.push(await test.call(this));
        } catch (e) {
          results.push({
            test: test.name.replace('_test', ''),
            status: 'fail',
            message: `Unexpected error: ${e.message}`,
          });
        }
      }
      return results;
    }

    async _testPortOpen() {
      const url = this._oc._buildUrl('/');
      const start = performance.now();
      try {
        await fetchWithTimeout(url, { method: 'GET' }, 5000);
        const ms = Math.round(performance.now() - start);
        return { test: 'Port Open', status: 'pass', message: `Connected in ${ms}ms`, latencyMs: ms };
      } catch (e) {
        return {
          test: 'Port Open', status: 'fail',
          message: `Cannot reach ${url} — ${e.message}`,
          fix: 'Ollama may not be running.\n\nStart it:\n  ollama serve\n\nOr with Docker:\n  docker run -p 11434:11434 ollama/ollama',
        };
      }
    }

    async _testCors() {
      const url = this._oc._buildUrl('/');
      try {
        await fetchWithTimeout(url, { method: 'GET' }, 5000);
        // If we got here in a browser context, CORS is OK
        // (browser would have blocked the fetch if CORS failed)
        return { test: 'CORS Headers', status: 'pass', message: 'CORS is properly configured' };
      } catch (e) {
        if (e.message && (e.message.includes('CORS') || e.message.includes('NetworkError') || e.name === 'TypeError')) {
          return {
            test: 'CORS Headers', status: 'fail',
            message: 'Browser blocked the request (CORS)',
            fix: `Tell Ollama to accept requests from this page (${pageOrigin()}):\n\nLinux/Mac:\n  OLLAMA_ORIGINS=${pageOrigin()} ollama serve\n\nDocker:\n  docker run -e OLLAMA_ORIGINS=${pageOrigin()} -p 11434:11434 ollama/ollama\n\nWindows (PowerShell):\n  $env:OLLAMA_ORIGINS="${pageOrigin()}"\n  ollama serve\n\nOLLAMA_ORIGINS=* allows every website, which is simpler but less safe.`,
          };
        }
        return { test: 'CORS Headers', status: 'warn', message: `Inconclusive: ${e.message}` };
      }
    }

    async _testApiVersion() {
      try {
        const resp = await this._oc._request('/');
        const version = await this._oc._fetchVersion();
        const isOllama = version || (resp?._raw && resp._raw.toLowerCase().includes('ollama'));
        if (isOllama) {
          return { test: 'API Version', status: 'pass', message: version ? `Ollama v${version}` : 'Ollama detected' };
        }
        return { test: 'API Version', status: 'warn', message: 'Response received but could not confirm Ollama' };
      } catch (e) {
        return {
          test: 'API Version', status: 'fail',
          message: 'Could not read version info',
          fix: 'The endpoint may not be an Ollama server.\nCheck host and port in Connection settings.',
        };
      }
    }

    async _testApiTags() {
      try {
        const data = await this._oc._request('/tags');
        const count = data?.models?.length || 0;
        if (count === 0) {
          return {
            test: 'Models Available', status: 'warn',
            message: '0 models installed',
            fix: 'Pull a model:\n  ollama pull llama3.2\n  ollama pull mistral\n  ollama pull phi3\n  ollama pull nomic-embed-text',
          };
        }
        return { test: 'Models Available', status: 'pass', message: `${count} model(s) found` };
      } catch (e) {
        return {
          test: 'Models Available', status: 'fail',
          message: `Tags endpoint failed: ${e.message}`,
          fix: 'Check that Ollama is running and the API path is correct (default: /api).',
        };
      }
    }

    async _testModelLoad() {
      const model = this._oc.getSelectedModel();
      if (!model) {
        return { test: 'Model Load', status: 'warn', message: 'No model selected', fix: 'Select a model from the Models tab.' };
      }
      try {
        await this._oc.showModel(model);
        return { test: 'Model Load', status: 'pass', message: `"${model}" is available` };
      } catch (e) {
        return {
          test: 'Model Load', status: 'fail',
          message: `Cannot load "${model}"`,
          fix: `The model may have been deleted.\n  ollama pull ${model}`,
        };
      }
    }

    async _testInference() {
      const model = this._oc.getSelectedModel();
      if (!model) return { test: 'Inference', status: 'warn', message: 'Skipped — no model selected' };
      const start = performance.now();
      try {
        await this._oc._request('/generate', {
          method: 'POST',
          body: { model, prompt: 'Hi', stream: false, options: { num_predict: 5 } },
        });
        const ms = Math.round(performance.now() - start);
        return { test: 'Inference', status: 'pass', message: `Response in ${ms}ms`, latencyMs: ms };
      } catch (e) {
        return {
          test: 'Inference', status: 'fail',
          message: `Inference failed: ${e.message}`,
          fix: 'The model may be too large for your hardware.\nTry a smaller model or reduce context window.',
        };
      }
    }

    async _testStreaming() {
      const model = this._oc.getSelectedModel();
      if (!model) return { test: 'Streaming', status: 'warn', message: 'Skipped — no model selected' };
      try {
        const stream = await this._oc._request('/generate', {
          method: 'POST',
          body: { model, prompt: 'Say ok', stream: true, options: { num_predict: 3 } },
          stream: true,
        });
        const reader = stream.getReader();
        const { value } = await reader.read();
        reader.cancel().catch(() => {}); // one chunk is enough; stop the server generating
        if (value) {
          return { test: 'Streaming', status: 'pass', message: 'Streaming works' };
        }
        return { test: 'Streaming', status: 'warn', message: 'Stream returned no data' };
      } catch (e) {
        return {
          test: 'Streaming', status: 'fail',
          message: `Streaming failed: ${e.message}`,
          fix: 'If behind nginx/cloudflare, disable response buffering:\n  proxy_buffering off;',
        };
      }
    }

    async _testEmbeddings() {
      if (!this._oc.config.enableVectorDB) {
        return { test: 'Embeddings', status: 'warn', message: 'Skipped — Vector DB not enabled' };
      }
      try {
        await this._oc.embed('test');
        return { test: 'Embeddings', status: 'pass', message: 'Embedding generation works' };
      } catch (e) {
        return {
          test: 'Embeddings', status: 'fail',
          message: `Embeddings failed: ${e.message}`,
          fix: 'Use a dedicated embedding model:\n  ollama pull nomic-embed-text\nThen set embeddingModel: "nomic-embed-text" in the configuration.',
        };
      }
    }

    async _testLatencyBench() {
      const times = [];
      for (let i = 0; i < 3; i++) {
        const start = performance.now();
        try {
          await fetchWithTimeout(this._oc._buildUrl('/'), {}, 5000);
          times.push(performance.now() - start);
        } catch { times.push(Infinity); }
      }
      const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
      if (avg === Infinity) return { test: 'Latency Benchmark', status: 'fail', message: 'Could not measure latency' };
      const status = avg < 100 ? 'pass' : avg < 500 ? 'warn' : 'fail';
      return {
        test: 'Latency Benchmark', status,
        message: `Average: ${avg}ms`,
        latencyMs: avg,
        ...(avg >= 500 ? { fix: 'High latency detected. Consider running Ollama locally for better performance.' } : {}),
      };
    }
  }


  // ═══════════════════════════════════════════════════════════════
  // §7 — MAIN CLASS: OllamaConnect
  // ═══════════════════════════════════════════════════════════════

  class OllamaConnect {

    /**
     * Create and initialize the connector.
     * @param {OllamaConnectConfig} [config={}] - See "Configuration" in the README
     * @example
     *   const ollama = new OllamaConnect(); // stock defaults
     *   const ollama = new OllamaConnect({ host: "http://192.0.2.10", defaultModel: "llama3.2" });
     */
    constructor(config = {}) {
      this._initEvents();
      this.config = mergeConfig(config);
      this._log = makeLogger(this.config);
      this._models = [];
      this._selectedModel = this.config.defaultModel;
      this._serverVersion = '';
      this._connected = false;
      this._healthTimer = null;
      this._retryCount = 0;
      this._diagEngine = new DiagnosticsEngine(this);
      this._panel = null;
      this._destroyed = false;

      this._log.log('Config:', JSON.stringify({
        host: this.config.host,
        port: this.config.port,
        basePath: this.config.basePath,
        defaultModel: this.config.defaultModel,
        theme: this.config.theme,
        position: this.config.position,
      }));

      // Restore persisted config overrides
      this._restorePersistedConfig();

      // Auto-init (catch to prevent unhandled promise rejection on file:// or network errors)
      this.init().catch(err => {
        console.warn('[OllamaConnect] Init error (non-fatal):', err.message);
        this._emit('error', { message: err.message, code: 0, endpoint: 'init' });
      });
    }

    // ── Lifecycle ──────────────────────────────────────────

    /**
     * Initialize: inject styles, render UI, health check, load models.
     * Called automatically by constructor.
     * @returns {Promise<void>}
     */
    async init() {
      if (this._destroyed) return;
      this._log.log('Initializing...');
      // Without a document (Node, a worker) there is no panel; the API works the same.
      if (typeof document !== 'undefined') {
        injectStyles(this.config.webFonts);
        this._resolveTheme();
        this._renderPanel();
      }
      this._bindCallbacks();
      if (this.config.enableVectorDB && !this.config.vectorDB) this.config.vectorDB = new MemoryVectorDB();
      this._log.log('UI rendered, running health check...');

      // Health check (non-blocking — UI renders regardless)
      let health = { ok: false };
      try {
        health = await this.healthCheck();
        if (health.ok && this.config.autoLoadModels) {
          await this.listModels();
        }
      } catch (err) {
        console.warn('[OllamaConnect] Health check failed:', err.message);
        this._updateStatusUI({ ok: false, error: err.message });
      }

      // Start health interval
      this._startHealthLoop();

      this._emit('ready', { connected: health.ok, models: this._models });
    }

    /**
     * Tear down: remove UI, stop timers, clean up listeners.
     */
    destroy() {
      this._destroyed = true;
      if (this._healthTimer) clearInterval(this._healthTimer);
      if (this._retryTimer) clearTimeout(this._retryTimer);
      if (this._themeQuery) this._themeQuery.removeEventListener('change', this._themeListener);
      if (this._panel && this._panel.parentNode) {
        this._panel.parentNode.removeChild(this._panel);
      }
      this._listeners = {};
    }


    // ── URL / Request Helpers ─────────────────────────────

    /**
     * Build full URL for an Ollama endpoint.
     * @param {string} endpoint - e.g. "/tags", "/generate", "/"
     * @returns {string}
     */
    _buildUrl(endpoint) {
      const base = `${this.config.host}:${this.config.port}`;
      if (endpoint === '/') return base + '/';
      return `${base}${this.config.basePath}${endpoint}`;
    }

    /**
     * Internal fetch wrapper with timeout, error handling, and optional streaming.
     * @param {string} endpoint
     * @param {Object} [options]
     * @param {string} [options.method='GET']
     * @param {Object|null} [options.body=null]
     * @param {boolean} [options.stream=false]
     * @param {AbortSignal} [options.signal] - Lets the caller cancel the request
     * @param {number} [options.timeout] - Milliseconds; defaults to config.timeout
     * @returns {Promise<Object|ReadableStream>}
     */
    async _request(endpoint, { method = 'GET', body = null, stream = false, signal = null, timeout = null } = {}) {
      const url = this._buildUrl(endpoint);
      this._log.log(`${method} ${url}`, body ? JSON.stringify(body).slice(0, 200) : '');
      const controller = new AbortController();
      const timeoutMs = timeout || (endpoint === '/' ? Math.min(this.config.timeout, 8000) : this.config.timeout);
      let timedOut = false;
      const timeoutId = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
      const onCallerAbort = () => controller.abort();
      if (signal) {
        if (signal.aborted) controller.abort();
        else signal.addEventListener('abort', onCallerAbort, { once: true });
      }

      try {
        const resp = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json', ...this.config.headers },
          body: body ? JSON.stringify(body) : null,
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        this._log.log(`← ${resp.status} ${resp.statusText} (${endpoint})`);

        if (!resp.ok) {
          const errBody = await resp.text().catch(() => '');
          this._log.error(`API Error: ${resp.status} ${errBody}`);
          let detail = errBody;
          try { detail = JSON.parse(errBody).error || errBody; } catch { /* not JSON */ }
          throw new OllamaConnectError(`Ollama ${resp.status}: ${detail}`, resp.status, endpoint);
        }
        // A stream stays open after this returns, so the caller's signal has to stay connected:
        // aborting it then ends the stream (see _processStream).
        if (stream) return resp.body;
        if (signal) signal.removeEventListener('abort', onCallerAbort);

        // Handle both JSON and plain text responses
        const text = await resp.text();
        this._log.log(`Response body (${endpoint}):`, text.slice(0, 300));
        try {
          return JSON.parse(text);
        } catch {
          // Plain text response — wrap it so callers get a consistent object
          return { _raw: text };
        }
      } catch (err) {
        clearTimeout(timeoutId);
        if (signal) signal.removeEventListener('abort', onCallerAbort);
        if (err instanceof OllamaConnectError) { this._log.error(`Request failed (${endpoint}):`, err.message); throw err; }
        if (err.name === 'AbortError' && !timedOut) { throw new OllamaConnectError('Request cancelled', 499, endpoint); }
        if (err.name === 'AbortError') { this._log.error(`Timeout (${endpoint}) after ${timeoutMs}ms`); throw new OllamaConnectError('Request timed out', 408, endpoint); }
        this._log.error(`Network error (${endpoint}):`, err.name, err.message);
        throw new OllamaConnectError(err.message, 0, endpoint);
      }
    }

    /**
     * Process NDJSON stream from Ollama generate/chat endpoints.
     * @param {ReadableStream} stream
     * @yields {Object} Each parsed JSON line
     */
    async *_processStream(stream, endpoint = '') {
      const reader = stream.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const parse = (line) => {
        let parsed;
        try { parsed = JSON.parse(line); } catch { this._log.warn('Skipped a line that was not JSON:', line.slice(0, 120)); return null; }
        // Ollama reports a failure part-way through as a line of its own.
        if (parsed && parsed.error) throw new OllamaConnectError(String(parsed.error), 0, endpoint);
        this._emit('stream-chunk', parsed);
        return parsed;
      };
      try {
        while (true) {
          let step;
          try { step = await reader.read(); }
          catch (err) { throw new OllamaConnectError(err.name === 'AbortError' ? 'Request cancelled' : err.message, err.name === 'AbortError' ? 499 : 0, endpoint); }
          if (step.done) break;
          buffer += decoder.decode(step.value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop();
          for (const line of lines) {
            if (!line.trim()) continue;
            const parsed = parse(line);
            if (parsed) yield parsed;
          }
        }
        if (buffer.trim()) {
          const parsed = parse(buffer);
          if (parsed) yield parsed;
        }
      } finally {
        // Reached when the stream ends and also when the caller stops reading early.
        // Cancelling closes the connection, which is how Ollama knows to stop generating.
        reader.cancel().catch(() => {});
      }
    }

    /** The server's version string, or '' when it does not say. */
    async _fetchVersion() {
      try {
        const data = await this._request('/version', { timeout: 5000 });
        return typeof data?.version === 'string' ? data.version : '';
      } catch { return ''; }
    }


    // ── Connection ────────────────────────────────────────

    /**
     * Test connection to Ollama server.
     * @returns {Promise<{ ok: boolean, version?: string, latencyMs?: number, error?: string }>}
     */
    async healthCheck() {
      this._log.log('Health check starting...');
      const start = performance.now();
      try {
        const data = await this._request('/');
        const latencyMs = Math.round(performance.now() - start);
        this._connected = true;
        this._retryCount = 0;

        // "/" answers with the plain text "Ollama is running"; the version has its own endpoint.
        this._serverVersion = data?.version || await this._fetchVersion();
        this._log.log(`Health OK — version: "${this._serverVersion}", raw: "${data?._raw || ''}", latency: ${latencyMs}ms`);

        const result = { ok: true, version: this._serverVersion, latencyMs };
        this._lastHealth = result;
        this._emit('health-change', result);
        this._updateStatusUI(result);
        return result;
      } catch (err) {
        this._connected = false;
        const result = { ok: false, error: err.message, code: err.code };
        this._emit('health-change', result);
        this._emit('error', { message: err.message, code: err.code, endpoint: '/' });
        this._updateStatusUI(result);
        return result;
      }
    }

    /**
     * Update config at runtime and re-check health.
     * @param {Partial<OllamaConnectConfig>} newConfig
     */
    updateConfig(newConfig) {
      const oldConfig = { ...this.config };
      this.config = mergeConfig({ ...this.config, ...newConfig });
      this._persistConfig();
      for (const key of Object.keys(newConfig)) {
        this._emit('config-changed', { key, oldValue: oldConfig[key], newValue: this.config[key] });
      }
      // If connection params changed, re-check health
      if (newConfig.host || newConfig.port || newConfig.basePath) {
        this.healthCheck().then(h => { if (h.ok) this.listModels(); }).catch(() => {});
      }
    }

    /**
     * Get current resolved config.
     * @returns {OllamaConnectConfig}
     */
    getConfig() {
      return { ...this.config };
    }


    // ── Models ────────────────────────────────────────────

    /**
     * Fetch available models from Ollama.
     * @returns {Promise<Object[]>} Array of model info objects
     */
    async listModels() {
      this._log.log('Fetching model list...');
      try {
        const data = await this._request('/tags');
        let models = data?.models || [];
        this._log.log(`Raw models response: ${models.length} model(s)`, models.map(m => m.name));

        // Apply filter if set
        if (this.config.modelFilter.length > 0) {
          models = models.filter(m =>
            this.config.modelFilter.some(f => {
              if (f.includes('*')) {
                // "*" matches anything; every other character is taken literally.
                const re = new RegExp('^' + f.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
                return re.test(m.name);
              }
              return m.name === f || m.name.startsWith(f + ':');
            })
          );
        }

        // Sort alphabetically
        models.sort((a, b) => a.name.localeCompare(b.name));
        this._models = models;

        // Auto-select
        if (!this._selectedModel && models.length > 0) {
          this._selectedModel = models[0].name;
        }

        this._emit('models-loaded', { models });
        this._updateModelsUI();
        if (this._connected && this._lastHealth) this._updateStatusUI(this._lastHealth); // refresh the model count
        return models;
      } catch (err) {
        this._emit('error', { message: err.message, code: err.code, endpoint: '/tags' });
        return [];
      }
    }

    /**
     * Get detailed info about a specific model.
     * @param {string} modelName
     * @returns {Promise<Object>}
     */
    async showModel(modelName) {
      // Current servers read "model"; older ones read "name".
      return this._request('/show', { method: 'POST', body: { model: modelName, name: modelName } });
    }

    /** @returns {string} Currently selected model name */
    getSelectedModel() { return this._selectedModel; }

    /**
     * Programmatically select a model.
     * @param {string} modelName
     */
    setSelectedModel(modelName) {
      const old = this._selectedModel;
      this._selectedModel = modelName;
      this._emit('model-changed', { model: modelName, previous: old });
      this._updateModelsUI();
    }

    /**
     * Pull (download) a model. Emits 'pull-progress' events.
     * @param {string} modelName
     * @param {{ signal?: AbortSignal }} [opts] - Abort the signal to cancel the download
     * @yields {{ status: string, digest?: string, total?: number, completed?: number }}
     */
    async *pullModel(modelName, opts = {}) {
      const stream = await this._request('/pull', {
        method: 'POST',
        body: { model: modelName, name: modelName, stream: true },
        stream: true,
        signal: opts.signal,
      });
      for await (const chunk of this._processStream(stream, '/pull')) {
        this._emit('pull-progress', chunk);
        yield chunk;
      }
      // Refresh model list
      await this.listModels();
    }

    /**
     * Delete a model from Ollama.
     * @param {string} modelName
     */
    async deleteModel(modelName) {
      await this._request('/delete', { method: 'DELETE', body: { model: modelName, name: modelName } });
      await this.listModels();
    }

    /**
     * List currently loaded/running models.
     * @returns {Promise<Object>}
     */
    async listRunning() {
      return this._request('/ps');
    }


    // ── Inference ─────────────────────────────────────────

    /**
     * Generate a completion (single-turn).
     * @param {string} prompt
     * @param {Object} [opts] - Override model, system, stream, temperature, etc.
     *   opts.signal (AbortSignal) cancels the request; opts.timeout (ms) overrides config.timeout.
     *   Leaving a streaming loop early (break, return) also stops the server generating.
     * @returns {Promise<string>|AsyncGenerator<string>}
     */
    async generate(prompt, opts = {}) {
      const model = opts.model || this._selectedModel;
      if (!model) throw new OllamaConnectError('No model selected', 1001);

      const shouldStream = opts.stream !== undefined ? opts.stream : this.config.stream;
      const body = {
        model,
        prompt,
        stream: shouldStream,
        system: opts.system || this.config.systemPrompt || undefined,
        format: opts.format || this.config.format || undefined,
        options: {
          num_ctx: opts.contextWindow || this.config.contextWindow,
          temperature: opts.temperature !== undefined ? opts.temperature : this.config.temperature,
          top_p: opts.topP !== undefined ? opts.topP : this.config.topP,
          top_k: opts.topK !== undefined ? opts.topK : this.config.topK,
          repeat_penalty: opts.repeatPenalty !== undefined ? opts.repeatPenalty : this.config.repeatPenalty,
          num_predict: opts.maxTokens !== undefined ? opts.maxTokens : this.config.maxTokens,
        },
      };

      // Clean undefined from options
      Object.keys(body.options).forEach(k => { if (body.options[k] === undefined) delete body.options[k]; });
      if (!body.system) delete body.system;
      if (!body.format) delete body.format;

      if (!shouldStream) {
        const data = await this._request('/generate', { method: 'POST', body, signal: opts.signal, timeout: opts.timeout });
        return data.response;
      }

      // Return async generator for streaming
      const self = this;
      const stream = await this._request('/generate', { method: 'POST', body, stream: true, signal: opts.signal, timeout: opts.timeout });
      return (async function* () {
        for await (const chunk of self._processStream(stream, '/generate')) {
          if (chunk.response) yield chunk.response;
        }
      })();
    }

    /**
     * Multi-turn chat completion.
     * @param {Array<{ role: string, content: string }>} messages
     * @param {Object} [opts] - Same overrides as generate()
     * @returns {Promise<string>|AsyncGenerator<string>}
     */
    async chat(messages, opts = {}) {
      const model = opts.model || this._selectedModel;
      if (!model) throw new OllamaConnectError('No model selected', 1001);

      const shouldStream = opts.stream !== undefined ? opts.stream : this.config.stream;

      // Inject system prompt if set and not already present
      const systemPrompt = opts.system || this.config.systemPrompt;
      let msgs = [...messages];
      if (systemPrompt && !msgs.some(m => m.role === 'system')) {
        msgs.unshift({ role: 'system', content: systemPrompt });
      }

      const body = {
        model,
        messages: msgs,
        stream: shouldStream,
        format: opts.format || this.config.format || undefined,
        options: {
          num_ctx: opts.contextWindow || this.config.contextWindow,
          temperature: opts.temperature !== undefined ? opts.temperature : this.config.temperature,
          top_p: opts.topP !== undefined ? opts.topP : this.config.topP,
          top_k: opts.topK !== undefined ? opts.topK : this.config.topK,
          repeat_penalty: opts.repeatPenalty !== undefined ? opts.repeatPenalty : this.config.repeatPenalty,
          num_predict: opts.maxTokens !== undefined ? opts.maxTokens : this.config.maxTokens,
        },
      };

      Object.keys(body.options).forEach(k => { if (body.options[k] === undefined) delete body.options[k]; });
      if (!body.format) delete body.format;

      if (!shouldStream) {
        const data = await this._request('/chat', { method: 'POST', body, signal: opts.signal, timeout: opts.timeout });
        return data.message?.content || '';
      }

      const self = this;
      const stream = await this._request('/chat', { method: 'POST', body, stream: true, signal: opts.signal, timeout: opts.timeout });
      return (async function* () {
        for await (const chunk of self._processStream(stream, '/chat')) {
          if (chunk.message?.content) yield chunk.message.content;
        }
      })();
    }

    /**
     * Generate embeddings for text.
     * @param {string|string[]} text
     * @param {string} [model] - Override model
     * @returns {Promise<number[][]>}
     */
    async embed(text, model) {
      const m = model || this.config.embeddingModel || this._selectedModel;
      if (!m) throw new OllamaConnectError('No model selected', 1001);

      const texts = Array.isArray(text) ? text : [text];
      if (texts.length === 0) return [];

      // Current servers embed a whole batch in one call.
      try {
        const data = await this._request('/embed', { method: 'POST', body: { model: m, input: texts } });
        if (Array.isArray(data.embeddings) && data.embeddings.length === texts.length) return data.embeddings;
        throw new OllamaConnectError('Unexpected reply from /embed', 0, '/embed');
      } catch (err) {
        // 404 or 405 here can mean a server from before /embed existed. Anything else is a real failure.
        if (err.code !== 404 && err.code !== 405) throw err;
      }

      // Older servers: one request per text.
      const results = [];
      for (const t of texts) {
        const data = await this._request('/embeddings', {
          method: 'POST',
          body: { model: m, prompt: t },
        });
        results.push(data.embedding);
      }
      return results;
    }


    // ── RAG / Vector DB ───────────────────────────────────

    /**
     * Index documents into the vector database.
     * @param {string|string[]} documents
     * @param {Object} [metadata={}]
     * @returns {Promise<{ chunksAdded: number }>}
     */
    async ragIndex(documents, metadata = {}) {
      if (!this.config.enableVectorDB || !this.config.vectorDB) {
        throw new OllamaConnectError('Vector DB not configured', 1002);
      }

      const db = this.config.vectorDB;
      await db.init();

      const docs = (Array.isArray(documents) ? documents : [documents]).filter(d => typeof d === 'string' && d.trim());
      if (docs.length === 0) return { chunksAdded: 0 };
      const allChunks = docs.flatMap(d => chunkText(d));

      // Embed all chunks
      const embeddings = await this.embed(allChunks);

      // Store in vector DB
      const batch = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const items = allChunks.map((text, i) => ({
        id: `chunk_${batch}_${i}`,
        vector: embeddings[i],
        text,
        metadata: { ...metadata, chunkIndex: i },
      }));
      await db.add(items);

      this._updateVectorDBStatus();
      return { chunksAdded: items.length };
    }

    /**
     * Query vector DB and return augmented context.
     * @param {string} query
     * @param {number} [topK]
     * @returns {Promise<{ chunks: Object[], augmentedPrompt: string }>}
     */
    async ragQuery(query, topK) {
      if (!this.config.enableVectorDB || !this.config.vectorDB) {
        throw new OllamaConnectError('Vector DB not configured', 1002);
      }

      const db = this.config.vectorDB;
      await db.init();
      const k = topK || this.config.ragTopK;

      // Embed the query
      const [queryVector] = await this.embed(query);

      // Search
      const chunks = await db.query(queryVector, k);

      // Build augmented prompt
      const contextStr = chunks.map((c, i) => `[${i + 1}] ${c.text} (score: ${c.score.toFixed(2)})`).join('\n');
      // Function replacers, so that "$&" or "$1" inside a document is not treated as a pattern.
      const augmentedPrompt = this.config.ragPromptTemplate
        .replace('{{context}}', () => contextStr)
        .replace('{{query}}', () => query);

      this._emit('rag-result', { chunks, augmentedPrompt });
      return { chunks, augmentedPrompt };
    }

    /**
     * Generate a response with RAG augmentation.
     * @param {string} query
     * @param {Object} [opts]
     * @returns {Promise<string>|AsyncGenerator<string>}
     */
    async ragGenerate(query, opts = {}) {
      const { augmentedPrompt } = await this.ragQuery(query);
      return this.generate(augmentedPrompt, opts);
    }


    // ── Diagnostics ───────────────────────────────────────

    /**
     * Run full diagnostic suite.
     * @returns {Promise<DiagnosticResult[]>}
     */
    async runDiagnostics() {
      return this._diagEngine.runAll();
    }


    // ── Health Loop ───────────────────────────────────────

    _startHealthLoop() {
      if (this._healthTimer) clearInterval(this._healthTimer);
      if (this.config.healthInterval <= 0) return;
      this._healthTimer = setInterval(async () => {
        if (this._destroyed) return;
        try {
          const result = await this.healthCheck();
          if (!result.ok && this.config.autoReconnect && this._retryCount < this.config.maxRetries) {
            this._retryCount++;
            const delay = this.config.retryDelay * Math.pow(1.5, this._retryCount - 1);
            this._retryTimer = setTimeout(() => { if (!this._destroyed) this.healthCheck().catch(() => {}); }, delay);
          }
        } catch (err) {
          console.warn('[OllamaConnect] Health loop error:', err.message);
        }
      }, this.config.healthInterval);
      // In Node, a health timer alone should not keep the process running.
      if (typeof this._healthTimer.unref === 'function') this._healthTimer.unref();
    }


    // ── Config Persistence ────────────────────────────────

    _persistConfig() {
      try {
        const persist = {
          host: this.config.host,
          port: this.config.port,
          basePath: this.config.basePath,
          defaultModel: this._selectedModel,
          systemPrompt: this.config.systemPrompt,
          contextWindow: this.config.contextWindow,
          temperature: this.config.temperature,
          topP: this.config.topP,
          topK: this.config.topK,
          repeatPenalty: this.config.repeatPenalty,
          maxTokens: this.config.maxTokens,
          stream: this.config.stream,
          format: this.config.format,
          theme: this.config.theme,
          showAdvanced: this.config.showAdvanced,
        };
        localStorage.setItem('ollama-connect-config', JSON.stringify(persist));
      } catch { /* localStorage unavailable */ }
    }

    _restorePersistedConfig() {
      try {
        const raw = localStorage.getItem('ollama-connect-config');
        if (raw) {
          const saved = JSON.parse(raw);
          // Only apply saved values that weren't explicitly set in constructor config
          // (constructor config takes priority)
          for (const key of Object.keys(saved)) {
            // If the constructor config was using the default, use saved value
            if (this.config[key] === DEFAULT_CONFIG[key] && saved[key] !== undefined) {
              this.config[key] = saved[key];
            }
          }
          if (saved.defaultModel && !this._selectedModel) {
            this._selectedModel = saved.defaultModel;
          }
        }
      } catch { /* ignore */ }
    }


    // ── Callback Binding ──────────────────────────────────

    _bindCallbacks() {
      if (this.config.onReady) this.on('ready', this.config.onReady);
      if (this.config.onError) this.on('error', this.config.onError);
      if (this.config.onModelChange) this.on('model-changed', this.config.onModelChange);
      if (this.config.onHealthChange) this.on('health-change', this.config.onHealthChange);
      if (this.config.onStreamChunk) this.on('stream-chunk', this.config.onStreamChunk);
    }


    // ── Theme ─────────────────────────────────────────────

    _resolveTheme() {
      if (this.config.theme === 'auto') {
        this._themeQuery = window.matchMedia('(prefers-color-scheme: dark)');
        this._theme = this._themeQuery.matches ? 'dark' : 'light';
        this._themeListener = e => {
          this._theme = e.matches ? 'dark' : 'light';
          if (this._panel) this._panel.setAttribute('data-oc-theme', this._theme);
        };
        this._themeQuery.addEventListener('change', this._themeListener);
      } else {
        this._theme = this.config.theme;
      }
    }


    // ═════════════════════════════════════════════════════
    // §8 — UI RENDERING
    // ═════════════════════════════════════════════════════

    _renderPanel() {
      if (this.config.position === 'none') return;

      const panel = document.createElement('div');
      panel.className = 'oc-panel';
      panel.setAttribute('data-oc-theme', this._theme);

      // Position class
      if (this.config.containerId) {
        panel.classList.add('oc-inline');
      } else {
        panel.classList.add(`oc-pos-${this.config.position}`);
      }

      if (this.config.minimized) panel.classList.add('oc-minimized');

      panel.innerHTML = this._panelHTML();

      // Mount
      if (this.config.containerId) {
        const container = document.getElementById(this.config.containerId);
        if (container) container.appendChild(panel);
        else document.body.appendChild(panel);
      } else {
        document.body.appendChild(panel);
      }

      this._panel = panel;
      this._labelControls();
      this._bindPanelEvents();
    }

    /** Give each field's control an accessible name taken from the visible label beside it. */
    _labelControls() {
      for (const field of this._panel.querySelectorAll('.oc-field, .oc-toggle-row')) {
        const label = field.querySelector('.oc-label, .oc-toggle-label');
        if (!label) continue;
        for (const control of field.querySelectorAll('input, select, textarea')) {
          if (!control.getAttribute('aria-label')) control.setAttribute('aria-label', label.textContent.trim());
        }
      }
    }

    _panelHTML() {
      const tabs = [
        { id: 'connection', label: 'Connection' },
        { id: 'models', label: 'Models' },
        { id: 'advanced', label: 'Advanced' },
      ];
      if (this.config.showDiagnostics) tabs.push({ id: 'diagnostics', label: 'Diagnostics' });

      return `
        <div class="oc-mini-icon" data-oc-action="expand">
          <div class="oc-mini-dot"></div>
        </div>
        <div class="oc-header">
          <div class="oc-header-content">
            <div class="oc-header-left">
              <div class="oc-status-dot"></div>
              <span class="oc-header-title">OllamaConnect</span>
              <span class="oc-header-version"></span>
            </div>
            <div class="oc-header-actions">
              <button class="oc-header-btn" data-oc-action="minimize" title="Minimize">−</button>
              <button class="oc-header-btn" data-oc-action="close" title="Close">×</button>
            </div>
          </div>
        </div>
        <div class="oc-tabs">
          ${tabs.map((t, i) => `<button class="oc-tab${i === 0 ? ' oc-active' : ''}" data-oc-tab="${t.id}">${t.label}</button>`).join('')}
        </div>
        <div class="oc-body">
          ${this._connectionTabHTML()}
          ${this._modelsTabHTML()}
          ${this._advancedTabHTML()}
          ${this.config.showDiagnostics ? this._diagnosticsTabHTML() : ''}
        </div>
        <div class="oc-footer">
          <span class="oc-footer-text">Ready</span>
        </div>
      `;
    }

    _connectionTabHTML() {
      return `
        <div class="oc-tab-panel oc-active" data-oc-panel="connection">
          <div class="oc-status-badge oc-loading">
            <span class="oc-spinner"></span>
            <span class="oc-conn-status-text">Checking connection...</span>
          </div>
          <div class="oc-field">
            <label class="oc-label">Host</label>
            <input class="oc-input" data-oc-cfg="host" value="${this._esc(this.config.host)}" placeholder="http://localhost">
          </div>
          <div class="oc-field">
            <label class="oc-label">Port</label>
            <input class="oc-input" data-oc-cfg="port" type="number" value="${this._esc(this.config.port)}" placeholder="11434">
          </div>
          <div class="oc-field">
            <label class="oc-label">API Path</label>
            <input class="oc-input" data-oc-cfg="basePath" value="${this._esc(this.config.basePath)}" placeholder="/api">
          </div>
          <button class="oc-btn oc-btn-primary oc-btn-block" data-oc-action="test-connection">
            Test Connection
          </button>
        </div>
      `;
    }

    _modelsTabHTML() {
      return `
        <div class="oc-tab-panel" data-oc-panel="models">
          <div class="oc-field">
            <label class="oc-label">Active Model</label>
            <div class="oc-model-row">
              <select class="oc-select" data-oc-el="model-select">
                <option value="">Loading models...</option>
              </select>
              <button class="oc-btn oc-btn-icon" data-oc-action="refresh-models" title="Refresh">↻</button>
            </div>
          </div>
          <div class="oc-model-info" data-oc-el="model-info" style="display:none">
            <div class="oc-model-info-row">
              <span class="oc-model-info-label">Parameters</span>
              <span class="oc-model-info-value" data-oc-el="model-params">—</span>
            </div>
            <div class="oc-model-info-row">
              <span class="oc-model-info-label">Size</span>
              <span class="oc-model-info-value" data-oc-el="model-size">—</span>
            </div>
            <div class="oc-model-info-row">
              <span class="oc-model-info-label">Quantization</span>
              <span class="oc-model-info-value" data-oc-el="model-quant">—</span>
            </div>
            <div class="oc-model-info-row">
              <span class="oc-model-info-label">Family</span>
              <span class="oc-model-info-value" data-oc-el="model-family">—</span>
            </div>
          </div>
          <div style="margin-top:12px;">
            <button class="oc-btn oc-btn-secondary oc-btn-sm" data-oc-action="pull-model">Pull New Model...</button>
          </div>
        </div>
      `;
    }

    _advancedTabHTML() {
      const cfg = this.config;
      return `
        <div class="oc-tab-panel" data-oc-panel="advanced">
          <div class="oc-field">
            <label class="oc-label">System Prompt</label>
            <textarea class="oc-textarea" data-oc-cfg="systemPrompt" placeholder="You are a helpful assistant...">${this._esc(cfg.systemPrompt)}</textarea>
          </div>

          <div class="oc-divider">Inference Parameters</div>

          <div class="oc-field">
            <label class="oc-label">Context Window (num_ctx)</label>
            <input class="oc-input" data-oc-cfg="contextWindow" type="number" value="${this._esc(cfg.contextWindow)}" min="256" step="256">
          </div>

          <div class="oc-field">
            <label class="oc-label">Temperature</label>
            <div class="oc-slider-row">
              <input class="oc-slider" type="range" min="0" max="2" step="0.05" value="${this._esc(cfg.temperature)}" data-oc-slider="temperature">
              <input class="oc-input oc-slider-value" data-oc-cfg="temperature" type="number" value="${this._esc(cfg.temperature)}" min="0" max="2" step="0.05">
            </div>
          </div>

          <div class="oc-field">
            <label class="oc-label">Top P</label>
            <div class="oc-slider-row">
              <input class="oc-slider" type="range" min="0" max="1" step="0.05" value="${this._esc(cfg.topP)}" data-oc-slider="topP">
              <input class="oc-input oc-slider-value" data-oc-cfg="topP" type="number" value="${this._esc(cfg.topP)}" min="0" max="1" step="0.05">
            </div>
          </div>

          <div class="oc-field">
            <label class="oc-label">Top K</label>
            <input class="oc-input" data-oc-cfg="topK" type="number" value="${this._esc(cfg.topK)}" min="1">
          </div>

          <div class="oc-field">
            <label class="oc-label">Repeat Penalty</label>
            <div class="oc-slider-row">
              <input class="oc-slider" type="range" min="1" max="2" step="0.05" value="${this._esc(cfg.repeatPenalty)}" data-oc-slider="repeatPenalty">
              <input class="oc-input oc-slider-value" data-oc-cfg="repeatPenalty" type="number" value="${this._esc(cfg.repeatPenalty)}" min="1" max="2" step="0.05">
            </div>
          </div>

          <div class="oc-field">
            <label class="oc-label">Max Tokens (num_predict, -1 = unlimited)</label>
            <input class="oc-input" data-oc-cfg="maxTokens" type="number" value="${this._esc(cfg.maxTokens)}">
          </div>

          <div class="oc-toggle-row">
            <span class="oc-toggle-label">Streaming</span>
            <label class="oc-toggle">
              <input type="checkbox" data-oc-cfg="stream" ${cfg.stream ? 'checked' : ''}>
              <span class="oc-toggle-track"></span>
            </label>
          </div>

          <div class="oc-toggle-row">
            <span class="oc-toggle-label">Force JSON Output</span>
            <label class="oc-toggle">
              <input type="checkbox" data-oc-cfg="format" ${cfg.format === 'json' ? 'checked' : ''}>
              <span class="oc-toggle-track"></span>
            </label>
          </div>

          ${cfg.enableVectorDB ? this._vectorDBSectionHTML() : ''}
        </div>
      `;
    }

    _vectorDBSectionHTML() {
      return `
        <div class="oc-divider">Vector Database / RAG</div>
        <div class="oc-toggle-row">
          <span class="oc-toggle-label">Enable RAG</span>
          <label class="oc-toggle">
            <input type="checkbox" data-oc-cfg="enableVectorDB" ${this.config.enableVectorDB ? 'checked' : ''}>
            <span class="oc-toggle-track"></span>
          </label>
        </div>
        <div class="oc-field">
          <label class="oc-label">Top K Results</label>
          <input class="oc-input" data-oc-cfg="ragTopK" type="number" value="${this._esc(this.config.ragTopK)}" min="1" max="50">
        </div>
        <div class="oc-status-badge oc-ok" data-oc-el="vectordb-status" style="display:none">
          <span data-oc-el="vectordb-count">0</span> chunks indexed
        </div>
        <div style="display:flex;gap:6px;margin-top:4px;">
          <button class="oc-btn oc-btn-secondary oc-btn-sm" data-oc-action="clear-vectordb">Clear DB</button>
        </div>
      `;
    }

    _diagnosticsTabHTML() {
      return `
        <div class="oc-tab-panel" data-oc-panel="diagnostics">
          <button class="oc-btn oc-btn-primary oc-btn-block" data-oc-action="run-diagnostics">
            ▶ Run All Tests
          </button>
          <div data-oc-el="diag-results" style="margin-top:12px;"></div>
        </div>
      `;
    }


    // ── UI Event Binding ──────────────────────────────────

    _bindPanelEvents() {
      if (!this._panel) return;
      const p = this._panel;

      // Tab switching
      p.querySelectorAll('.oc-tab').forEach(tab => {
        tab.addEventListener('click', () => {
          p.querySelectorAll('.oc-tab').forEach(t => t.classList.remove('oc-active'));
          p.querySelectorAll('.oc-tab-panel').forEach(pnl => pnl.classList.remove('oc-active'));
          tab.classList.add('oc-active');
          const panel = p.querySelector(`[data-oc-panel="${tab.dataset.ocTab}"]`);
          if (panel) panel.classList.add('oc-active');
        });
      });

      // Actions
      p.addEventListener('click', async (e) => {
        const action = e.target.closest('[data-oc-action]')?.dataset.ocAction;
        if (!action) return;

        try {
          switch (action) {
            case 'minimize':
              p.classList.add('oc-minimized');
              break;
            case 'expand':
              p.classList.remove('oc-minimized');
              break;
            case 'close':
              this.destroy();
              break;
            case 'test-connection':
              this._applyConnectionInputs();
              const btn = e.target.closest('button');
              btn.disabled = true;
              btn.textContent = 'Testing...';
              const result = await this.healthCheck();
              if (result.ok) await this.listModels();
              btn.disabled = false;
              btn.textContent = 'Test Connection';
              break;
            case 'refresh-models':
              await this.listModels();
              break;
            case 'pull-model':
              this._showPullDialog();
              break;
            case 'run-diagnostics':
              await this._runDiagnosticsUI(e.target.closest('button'));
              break;
            case 'clear-vectordb':
              if (this.config.vectorDB) {
                await this.config.vectorDB.clear();
                this._updateVectorDBStatus();
              }
              break;
          }
        } catch (err) {
          console.warn('[OllamaConnect] Action error:', err.message);
          this._emit('error', { message: err.message, code: 0, endpoint: action });
        }
      });

      // Model select change
      const modelSelect = p.querySelector('[data-oc-el="model-select"]');
      if (modelSelect) {
        modelSelect.addEventListener('change', async () => {
          this.setSelectedModel(modelSelect.value);
          // Load model info
          try {
            const info = await this.showModel(modelSelect.value);
            this._displayModelInfo(info);
          } catch { /* ignore */ }
        });
      }

      // Config inputs (auto-save on change)
      p.querySelectorAll('[data-oc-cfg]').forEach(input => {
        const event = input.type === 'checkbox' ? 'change' : 'change';
        input.addEventListener(event, () => {
          const key = input.dataset.ocCfg;
          let value;
          if (input.type === 'checkbox') {
            if (key === 'format') {
              value = input.checked ? 'json' : '';
            } else {
              value = input.checked;
            }
          } else if (input.type === 'number') {
            value = parseFloat(input.value);
          } else {
            value = input.value;
          }
          this.config[key] = value;
          this._persistConfig();
          this._emit('config-changed', { key, newValue: value });
        });
      });

      // Slider <-> input sync
      p.querySelectorAll('[data-oc-slider]').forEach(slider => {
        const key = slider.dataset.ocSlider;
        const input = p.querySelector(`[data-oc-cfg="${key}"]`);
        if (input) {
          slider.addEventListener('input', () => {
            input.value = slider.value;
            this.config[key] = parseFloat(slider.value);
          });
          input.addEventListener('input', () => {
            slider.value = input.value;
          });
        }
      });
    }

    _applyConnectionInputs() {
      if (!this._panel) return;
      const p = this._panel;
      const host = p.querySelector('[data-oc-cfg="host"]')?.value;
      const port = parseInt(p.querySelector('[data-oc-cfg="port"]')?.value);
      const basePath = p.querySelector('[data-oc-cfg="basePath"]')?.value;
      if (host) this.config.host = host.replace(/\/+$/, '');
      if (port) this.config.port = port;
      if (basePath) this.config.basePath = basePath;
      this._persistConfig();
    }


    // ── UI Update Methods ─────────────────────────────────

    _updateStatusUI(result) {
      if (!this._panel) return;
      const p = this._panel;

      // Status dot
      const dots = p.querySelectorAll('.oc-status-dot, .oc-mini-dot');
      dots.forEach(d => {
        d.classList.remove('oc-status-error', 'oc-status-warn');
        if (!result.ok) d.classList.add('oc-status-error');
      });

      // Version in header
      const verEl = p.querySelector('.oc-header-version');
      if (verEl) verEl.textContent = result.version ? `v${result.version}` : '';

      // Connection status badge
      const badge = p.querySelector('[data-oc-panel="connection"] .oc-status-badge');
      const statusText = p.querySelector('.oc-conn-status-text');
      if (badge && statusText) {
        badge.classList.remove('oc-ok', 'oc-fail', 'oc-loading');
        if (result.ok) {
          badge.classList.add('oc-ok');
          const verStr = result.version ? ` v${this._esc(result.version)}` : '';
          badge.innerHTML = `<span style="font-size:14px">✓</span><span class="oc-conn-status-text">Connected — Ollama${verStr} (${Number(result.latencyMs) || 0}ms)</span>`;
        } else {
          badge.classList.add('oc-fail');
          badge.innerHTML = `<span style="font-size:14px">✗</span><span class="oc-conn-status-text">Disconnected — ${this._esc(result.error || 'Unknown error')}</span>`;
        }
      }

      // Footer
      const footer = p.querySelector('.oc-footer-text');
      if (footer) {
        if (result.ok) {
          const verStr = result.version ? `Ollama v${result.version}` : 'Ollama';
          footer.textContent = `${verStr} · ${this._models.length} model${this._models.length !== 1 ? 's' : ''} · ${result.latencyMs}ms`;
        } else {
          footer.textContent = 'Disconnected';
        }
      }
    }

    _updateModelsUI() {
      if (!this._panel) return;
      const select = this._panel.querySelector('[data-oc-el="model-select"]');
      if (!select) return;

      select.innerHTML = this._models.length === 0
        ? '<option value="">No models available</option>'
        : this._models.map(m =>
            `<option value="${this._esc(m.name)}"${m.name === this._selectedModel ? ' selected' : ''}>${this._esc(m.name)}</option>`
          ).join('');

      // Show model info for selected
      if (this._selectedModel) {
        this.showModel(this._selectedModel).then(info => this._displayModelInfo(info)).catch(() => {});
      }
    }

    _displayModelInfo(info) {
      if (!this._panel) return;
      const infoEl = this._panel.querySelector('[data-oc-el="model-info"]');
      if (!infoEl) return;

      const details = info?.details || {};
      const modelinfo = info?.model_info || {};

      // Try to extract parameter count from various possible locations
      let params = details.parameter_size || '—';
      let quant = details.quantization_level || '—';
      let family = details.family || '—';

      // Try to get size from the model list
      const modelEntry = this._models.find(m => m.name === this._selectedModel);
      const size = modelEntry ? this._formatBytes(modelEntry.size) : '—';

      this._panel.querySelector('[data-oc-el="model-params"]').textContent = params;
      this._panel.querySelector('[data-oc-el="model-size"]').textContent = size;
      this._panel.querySelector('[data-oc-el="model-quant"]').textContent = quant;
      this._panel.querySelector('[data-oc-el="model-family"]').textContent = family;

      infoEl.style.display = 'block';
    }

    async _updateVectorDBStatus() {
      if (!this._panel || !this.config.vectorDB) return;
      const statusEl = this._panel.querySelector('[data-oc-el="vectordb-status"]');
      const countEl = this._panel.querySelector('[data-oc-el="vectordb-count"]');
      if (!statusEl || !countEl) return;

      try {
        const count = await this.config.vectorDB.count();
        countEl.textContent = count;
        statusEl.style.display = 'flex';
      } catch { /* ignore */ }
    }

    _showPullDialog() {
      if (!this._panel) return;
      const overlay = document.createElement('div');
      overlay.className = 'oc-pull-overlay';
      overlay.innerHTML = `
        <div class="oc-pull-dialog">
          <div class="oc-field">
            <label class="oc-label">Model Name</label>
            <input class="oc-input" data-oc-el="pull-input" placeholder="e.g. llama3.2, mistral:7b">
          </div>
          <div class="oc-progress" data-oc-el="pull-progress" style="display:none">
            <div class="oc-progress-bar" data-oc-el="pull-bar" style="width:0%"></div>
          </div>
          <div data-oc-el="pull-status" style="font-size:11px;color:var(--oc-text-secondary);margin-bottom:8px;"></div>
          <div style="display:flex;gap:6px;justify-content:flex-end;">
            <button class="oc-btn oc-btn-secondary oc-btn-sm" data-oc-el="pull-cancel">Cancel</button>
            <button class="oc-btn oc-btn-primary oc-btn-sm" data-oc-el="pull-start">Pull</button>
          </div>
        </div>
      `;
      this._panel.style.position = this._panel.style.position || 'relative';
      this._panel.appendChild(overlay);

      const input = overlay.querySelector('[data-oc-el="pull-input"]');
      const startBtn = overlay.querySelector('[data-oc-el="pull-start"]');
      const cancelBtn = overlay.querySelector('[data-oc-el="pull-cancel"]');
      const progress = overlay.querySelector('[data-oc-el="pull-progress"]');
      const bar = overlay.querySelector('[data-oc-el="pull-bar"]');
      const status = overlay.querySelector('[data-oc-el="pull-status"]');

      let download = null; // AbortController for a pull in progress
      cancelBtn.addEventListener('click', () => { if (download) download.abort(); overlay.remove(); });

      startBtn.addEventListener('click', async () => {
        const name = input.value.trim();
        if (!name) return;
        startBtn.disabled = true;
        input.disabled = true;
        progress.style.display = 'block';
        download = new AbortController();
        try {
          for await (const chunk of this.pullModel(name, { signal: download.signal })) {
            status.textContent = chunk.status || '';
            if (chunk.total && chunk.completed) {
              const pct = Math.round((chunk.completed / chunk.total) * 100);
              bar.style.width = pct + '%';
            }
          }
          status.textContent = 'Done!';
          download = null;
          setTimeout(() => overlay.remove(), 1000);
        } catch (err) {
          download = null;
          status.textContent = `Error: ${err.message}`;
          startBtn.disabled = false;
          input.disabled = false;
        }
      });

      input.focus();
    }

    async _runDiagnosticsUI(btn) {
      if (!this._panel) return;
      const resultsEl = this._panel.querySelector('[data-oc-el="diag-results"]');
      if (!resultsEl) return;

      btn.disabled = true;
      btn.innerHTML = '<span class="oc-spinner"></span> Running...';
      resultsEl.innerHTML = '';

      const results = await this.runDiagnostics();

      resultsEl.innerHTML = results.map(r => {
        const icon = r.status === 'pass' ? '✅' : r.status === 'warn' ? '⚠️' : '❌';
        return `
          <div class="oc-diag-item">
            <span class="oc-diag-icon">${icon}</span>
            <div class="oc-diag-content">
              <div class="oc-diag-name">${this._esc(r.test)}</div>
              <div class="oc-diag-msg">${this._esc(r.message)}</div>
              ${r.fix ? `<div class="oc-diag-fix">${this._esc(r.fix)}</div>` : ''}
            </div>
            ${r.latencyMs !== undefined ? `<span class="oc-diag-latency">${r.latencyMs}ms</span>` : ''}
          </div>
        `;
      }).join('');

      btn.disabled = false;
      btn.textContent = '▶ Run All Tests';
    }


    // ── Util ──────────────────────────────────────────────

    _esc(str) {
      return escapeHtml(str);
    }

    _formatBytes(bytes) {
      if (!bytes) return '—';
      const units = ['B', 'KB', 'MB', 'GB', 'TB'];
      let i = 0;
      let size = bytes;
      while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
      return `${size.toFixed(1)} ${units[i]}`;
    }
  }

  // Mix in EventBus
  Object.assign(OllamaConnect.prototype, EventBus);

  // Attach adapters as static properties for easy access
  OllamaConnect.MemoryVectorDB = MemoryVectorDB;
  OllamaConnect.IndexedDBVectorDB = IndexedDBVectorDB;
  OllamaConnect.OllamaConnectError = OllamaConnectError;
  OllamaConnect.chunkText = chunkText;
  OllamaConnect.cosineSimilarity = cosineSimilarity;
  OllamaConnect.VERSION = '1.1.0';

  return OllamaConnect;
}));

// ==UserScript==
// @name         bypass.city helper
// @namespace    https://bypass.city/
// @version      1.0.0
// @description  Adds a "Bypass with bypass.city" button on supported ad-link pages.
// @author       bypass.city clone
// @match        *://*.linkvertise.com/*
// @match        *://*.work.ink/*
// @match        *://*.loot-link.com/*
// @match        *://*.lootlinks.co/*
// @match        *://*.sub2get.com/*
// @match        *://*.sub2unlock.*/*
// @match        *://*.adfoc.us/*
// @match        *://*.boost.ink/*
// @match        *://*.rekonise.com/*
// @grant        GM_xmlhttpRequest
// @connect      *
// ==/UserScript==

(function () {
  'use strict';
  // point this at your deployment
  const API = localStorage.getItem('bc.api') || 'http://localhost:8787';

  const button = document.createElement('button');
  button.textContent = 'Bypass with bypass.city';
  Object.assign(button.style, {
    position: 'fixed', right: '18px', bottom: '18px', zIndex: 2147483647,
    padding: '12px 18px', borderRadius: '10px', border: '0', cursor: 'pointer',
    font: '600 14px -apple-system, Segoe UI, Roboto, sans-serif', color: '#fff',
    background: 'linear-gradient(45deg,#4c6ef5 0%,#22b8cf 100%)',
    boxShadow: '0 6px 24px rgba(34,184,207,.45)'
  });

  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = 'Bypassing...';
    try {
      const response = await fetch(`${API}/api/bypass`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: location.href })
      });
      const data = await response.json();
      if (data.ok && data.result && data.result.type === 'link') {
        button.textContent = 'Opening destination...';
        location.href = data.result.url;
        return;
      }
      if (data.ok && data.result && data.result.content) {
        const pre = document.createElement('pre');
        pre.textContent = data.result.content;
        Object.assign(pre.style, {
          position: 'fixed', inset: '40px', zIndex: 2147483647, overflow: 'auto',
          background: '#1A1B1E', color: '#e9ecef', padding: '20px', borderRadius: '12px',
          font: '13px ui-monospace, monospace', whiteSpace: 'pre-wrap', border: '1px solid #339af0'
        });
        pre.addEventListener('click', () => pre.remove());
        document.body.appendChild(pre);
        button.textContent = 'Paste opened (click to close)';
        button.disabled = false;
        return;
      }
      throw new Error(data.message || 'No destination found');
    } catch (error) {
      button.textContent = `Failed: ${error.message}`;
      button.disabled = false;
    }
  });

  const mount = () => document.body && document.body.appendChild(button);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();

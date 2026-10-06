// Shared helpers for the web app.
export async function api(method, path, { token, body } = {}) {
  const res = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || `Request failed (${res.status})`), { status: res.status, code: data.error });
  return data;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}

export function copyButtons(root = document) {
  for (const b of $$('[data-copy]', root)) {
    b.addEventListener('click', async () => {
      const input = document.getElementById(b.dataset.copy);
      try { await navigator.clipboard.writeText(input.value); } catch { input.select(); document.execCommand('copy'); }
      const t = b.textContent; b.textContent = 'Copied'; setTimeout(() => { b.textContent = t; }, 1400);
    });
  }
}

export const tokens = {
  get(id) { try { return JSON.parse(localStorage.getItem('rdv.tokens') || '{}')[id] || null; } catch { return null; } },
  set(id, t) { try { const m = JSON.parse(localStorage.getItem('rdv.tokens') || '{}'); m[id] = t; localStorage.setItem('rdv.tokens', JSON.stringify(m)); } catch { /* private mode */ } },
};

const PALETTE = ['#2f6b4f', '#7a5c9e', '#b07a1e', '#2d5d86', '#9a3b2a', '#4c6b2f', '#8a4b6b', '#3d6f73'];
export function colorFor(name) {
  let x = 0;
  for (const ch of name) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[x % PALETTE.length];
}

export function fmtDay(d, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' });
}

/** Wire WhatsApp + native share for an invite link. */
export function wireShare(url, title, organizer) {
  const text = `${organizer} invites you to plan "${title}". Say when you can and what matters to you (nobody sees your calendar): ${url}`;
  const wa = document.getElementById('waShare');
  if (wa) wa.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
  const nb = document.getElementById('nativeShare');
  if (nb && navigator.share) {
    nb.hidden = false;
    nb.onclick = () => navigator.share({ title, text, url }).catch(() => {});
  }
}

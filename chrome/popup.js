'use strict';

const browser = chrome;

const COLORS_KEY = 'hlColors';
const ACTIVE_KEY = 'hlActiveColor';
const HIGHLIGHTS_KEY = 'hlHighlights';

const DEFAULT_COLORS = [
  { id: 'yellow',  label: 'Amarelo',  css: '#ffe44d' },
  { id: 'green',   label: 'Verde',    css: '#a8e6a3' },
  { id: 'cyan',    label: 'Ciano',    css: '#a5e6f0' },
  { id: 'blue',    label: 'Azul',     css: '#a3c6ff' },
  { id: 'purple',  label: 'Roxo',     css: '#d0a6ff' },
  { id: 'pink',    label: 'Rosa',     css: '#ffb3d9' },
  { id: 'red',     label: 'Vermelho', css: '#ff9a9a' },
  { id: 'orange',  label: 'Laranja',  css: '#ffc98a' }
];

async function storageGet(key, def) {
  try {
    const r = await browser.storage.local.get(key);
    const v = r[key];
    return v === undefined ? def : v;
  } catch (e) {
    return def;
  }
}

async function storageSet(key, value) {
  try {
    await browser.storage.local.set({ [key]: value });
  } catch (e) {}
}

async function getColors() {
  const stored = await storageGet(COLORS_KEY, null);
  if (!stored) return DEFAULT_COLORS;
  return DEFAULT_COLORS.map((d) => stored.find((c) => c.id === d.id) || d);
}

function escapeHtml(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function truncate(s, max) {
  if (s.length <= max) return s;
  return s.slice(0, max - 1) + '\u2026';
}

async function getActiveTab() {
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    return tabs[0] || null;
  } catch (e) {
    return null;
  }
}

async function sendToContent(tabId, msg) {
  if (tabId == null) return;
  try {
    await browser.tabs.sendMessage(tabId, msg);
  } catch (e) {}
}

/* ---------- rendering ---------- */

let colors = [];
let activeColor = 'yellow';
let highlights = [];
let currentUrl = '';

function renderSwatches() {
  const box = document.getElementById('swatches');
  box.textContent = '';
  for (const c of colors) {
    const btn = document.createElement('button');
    btn.className = 'swatch' + (c.id === activeColor ? ' active' : '');
    btn.style.background = c.css;
    btn.title = c.label + ' (cor ativa para destacar)';
    btn.addEventListener('click', () => setActiveColor(c.id));
    box.appendChild(btn);
  }
}

function renderThemes() {
  const box = document.getElementById('themes');
  box.textContent = '';
  for (const c of colors) {
    const row = document.createElement('div');
    row.className = 'theme-row';

    const dot = document.createElement('span');
    dot.className = 'theme-dot';
    dot.style.background = c.css;

    const input = document.createElement('input');
    input.type = 'text';
    input.value = c.label;
    input.maxLength = 30;
    input.addEventListener('change', () => {
      const label = input.value.trim() || c.id;
      c.label = label;
      storageSet(COLORS_KEY, colors);
      renderSwatches();
      renderList();
    });

    row.appendChild(dot);
    row.appendChild(input);
    box.appendChild(row);
  }
}

function renderList() {
  const box = document.getElementById('list');
  box.textContent = '';
  if (!currentUrl || highlights.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Nenhum destaque nesta página.';
    box.appendChild(empty);
    return;
  }
  const byColor = {};
  for (const h of highlights) {
    if (!byColor[h.color]) byColor[h.color] = [];
    byColor[h.color].push(h);
  }
  for (const c of colors) {
    const items = byColor[c.id];
    if (!items || items.length === 0) continue;
    const title = document.createElement('div');
    title.className = 'group-title';
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = c.css;
    title.appendChild(dot);
    title.appendChild(document.createTextNode(c.label + ' (' + items.length + ')'));
    box.appendChild(title);
    for (const h of items) {
      const p = document.createElement('p');
      p.className = 'item';
      p.textContent = truncate(h.text, 140);
      box.appendChild(p);
    }
  }
}

/* ---------- actions ---------- */

async function highlightSelection() {
  await sendToContent(window.__tabId, { type: 'hl-highlight' });
  window.close();
}

async function setActiveColor(colorId) {
  activeColor = colorId;
  await storageSet(ACTIVE_KEY, colorId);
  renderSwatches();
  await sendToContent(window.__tabId, { type: 'hl-highlight-color', color: colorId });
  window.close();
}

function buildCopyText() {
  const byColor = {};
  for (const h of highlights) {
    if (!byColor[h.color]) byColor[h.color] = [];
    byColor[h.color].push(h);
  }
  const lines = [];
  const title = window.__tabTitle || '';
  lines.push('Destaques de ' + (title || currentUrl));
  if (title) lines.push('URL: ' + currentUrl);
  lines.push('');
  for (const c of colors) {
    const items = byColor[c.id];
    if (!items || items.length === 0) continue;
    lines.push('[' + c.label.toUpperCase() + ']');
    for (const h of items) lines.push('- ' + h.text);
    lines.push('');
  }
  return lines.join('\n');
}

function copyText(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } catch (e) {}
  document.body.removeChild(ta);
  const btn = document.getElementById('copy');
  btn.textContent = 'Copiado!';
  setTimeout(() => (btn.textContent = 'Copiar destaques'), 1200);
}

function armButton(btn, action) {
  if (btn.dataset.armed !== '1') {
    btn.dataset.orig = btn.textContent;
    btn.dataset.armed = '1';
    btn.textContent = 'Confirmar?';
    setTimeout(() => {
      delete btn.dataset.armed;
      btn.textContent = btn.dataset.orig;
    }, 2500);
    return;
  }
  delete btn.dataset.armed;
  btn.textContent = btn.dataset.orig;
  action();
}

async function clearPageHighlights() {
  await sendToContent(window.__tabId, { type: 'hl-clear-page' });
  if (currentUrl) {
    const data = await storageGet(HIGHLIGHTS_KEY, {});
    delete data[currentUrl];
    await storageSet(HIGHLIGHTS_KEY, data);
  }
  highlights = [];
  renderList();
}

async function resetAll() {
  await sendToContent(window.__tabId, { type: 'hl-clear-page' });
  await storageSet(HIGHLIGHTS_KEY, {});
  highlights = [];
  renderList();
}

/* ---------- init ---------- */

(async function init() {
  const tab = await getActiveTab();
  window.__tabId = tab ? tab.id : null;
  window.__tabTitle = tab && tab.title ? tab.title : '';
  currentUrl = tab && /^(https?|file):/i.test(tab.url) ? tab.url : '';

  document.getElementById('page').textContent = currentUrl
    ? truncate(currentUrl, 70)
    : 'Esta página não suporta destaques.';

  colors = await getColors();
  activeColor = await storageGet(ACTIVE_KEY, 'yellow');
  if (currentUrl) {
    const data = await storageGet(HIGHLIGHTS_KEY, {});
    highlights = data[currentUrl] || [];
  }

  renderSwatches();
  renderThemes();
  renderList();

  document.getElementById('highlight').addEventListener('click', highlightSelection);
  document.getElementById('copy').addEventListener('click', () => {
    copyText(buildCopyText());
  });
  document.getElementById('clear').addEventListener('click', () => {
    if (!currentUrl || highlights.length === 0) return;
    armButton(document.getElementById('clear'), clearPageHighlights);
  });
  document.getElementById('reset').addEventListener('click', () => {
    armButton(document.getElementById('reset'), resetAll);
  });
})();

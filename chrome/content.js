'use strict';

const browser = chrome;

const HIGHLIGHTS_KEY = 'hlHighlights';
const COLORS_KEY = 'hlColors';
const ACTIVE_KEY = 'hlActiveColor';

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

/* ---------- storage ---------- */

async function loadStorage(key, def) {
  try {
    const r = await browser.storage.local.get(key);
    const v = r[key];
    return v === undefined ? def : v;
  } catch (e) {
    return def;
  }
}

async function saveStorage(key, value) {
  try {
    await browser.storage.local.set({ [key]: value });
  } catch (e) {}
}

async function getColors() {
  const stored = await loadStorage(COLORS_KEY, null);
  if (!stored) {
    await saveStorage(COLORS_KEY, DEFAULT_COLORS);
    return DEFAULT_COLORS;
  }
  return DEFAULT_COLORS.map((d) => stored.find((c) => c.id === d.id) || d);
}

async function getActiveColorId() {
  return loadStorage(ACTIVE_KEY, 'yellow');
}

async function loadHighlights() {
  return loadStorage(HIGHLIGHTS_KEY, {});
}

async function saveHighlights(data) {
  await saveStorage(HIGHLIGHTS_KEY, data);
}

function pageHighlights(data) {
  const url = location.href;
  if (!Array.isArray(data[url])) data[url] = [];
  return data[url];
}

function sendBadge(count) {
  try {
    browser.runtime.sendMessage({ type: 'hl-badge', count: count });
  } catch (e) {}
}

/* ---------- dom helpers ---------- */

function generateId() {
  return 'hl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function pointToPath(node, offset) {
  const path = [];
  let cur = node;
  while (cur && cur !== document.body && cur.parentNode) {
    const parent = cur.parentNode;
    const idx = Array.prototype.indexOf.call(parent.childNodes, cur);
    if (idx === -1) break;
    path.unshift(idx);
    cur = parent;
  }
  return { path: path, offset: offset };
}

function nodeAtPath(path) {
  let el = document.body;
  for (const i of path) {
    if (!el || !el.childNodes[i]) return null;
    el = el.childNodes[i];
  }
  return el;
}

function positionBefore(aNode, aOff, bNode, bOff) {
  if (aNode === bNode) return aOff <= bOff;
  const pos = aNode.compareDocumentPosition(bNode);
  return (pos & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function selectionInPage(sel) {
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!document.documentElement.contains(range.startContainer)) return null;
  if (!document.documentElement.contains(range.endContainer)) return null;
  return range;
}

function intersectsHighlight(range) {
  const els = document.querySelectorAll('.hl-highlight');
  for (const el of els) {
    if (range.intersectsNode(el)) return true;
  }
  return false;
}

/* ---------- highlight ---------- */

function wrapRange(range, id, color) {
  const span = document.createElement('span');
  span.className = 'hl-mark hl-highlight';
  span.dataset.hlId = id;
  span.dataset.hlColor = color.id;
  span.style.backgroundColor = color.css;

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'hl-remove';
  remove.title = 'Remover destaque';
  remove.textContent = '\u00D7';
  remove.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    removeHighlight(id);
  });

  span.appendChild(remove);
  const frag = range.extractContents();
  span.appendChild(frag);
  range.insertNode(span);
  return span;
}

function unwrapSpan(span) {
  const parent = span.parentNode;
  while (span.firstChild) parent.insertBefore(span.firstChild, span);
  parent.removeChild(span);
}

async function removeHighlight(id) {
  const span = document.querySelector('.hl-highlight[data-hl-id="' + id + '"]');
  if (span) unwrapSpan(span);
  const data = await loadHighlights();
  const page = pageHighlights(data);
  const idx = page.findIndex((h) => h.id === id);
  if (idx !== -1) page.splice(idx, 1);
  await saveHighlights(data);
  sendBadge(page.length);
}

async function highlightSelection(colorId) {
  const sel = window.getSelection();
  const range = selectionInPage(sel);
  if (!range || !sel.toString().trim()) return { ok: false, reason: 'no-selection' };
  if (intersectsHighlight(range)) return { ok: false, reason: 'overlap' };

  const colors = await getColors();
  const color = colors.find((c) => c.id === colorId) || colors[0];
  const id = generateId();
  const text = sel.toString().trim();
  const start = pointToPath(range.startContainer, range.startOffset);
  const end = pointToPath(range.endContainer, range.endOffset);

  wrapRange(range, id, color);
  sel.removeAllRanges();

  const data = await loadHighlights();
  const page = pageHighlights(data);
  page.push({ id: id, text: text, color: color.id, start: start, end: end });
  await saveHighlights(data);
  sendBadge(page.length);
  return { ok: true, id: id, color: color.id };
}

async function clearPage() {
  document.querySelectorAll('.hl-highlight').forEach(unwrapSpan);
  const data = await loadHighlights();
  delete data[location.href];
  await saveHighlights(data);
  sendBadge(0);
}

/* ---------- restore ---------- */

function rangeFromPath(h) {
  const startNode = nodeAtPath(h.start.path);
  const endNode = nodeAtPath(h.end.path);
  if (!startNode || !endNode) return null;
  if (!positionBefore(startNode, h.start.offset, endNode, h.end.offset)) return null;
  const range = document.createRange();
  range.setStart(startNode, h.start.offset);
  range.setEnd(endNode, h.end.offset);
  return range;
}

function rangeFromText(text) {
  if (!text) return null;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement && node.parentElement.closest('.hl-highlight')) continue;
    const idx = node.data.indexOf(text);
    if (idx !== -1) {
      const range = document.createRange();
      range.setStart(node, idx);
      range.setEnd(node, idx + text.length);
      return range;
    }
  }
  return null;
}

async function restorePage() {
  const colors = await getColors();
  const colorMap = {};
  for (const c of colors) colorMap[c.id] = c;
  const data = await loadHighlights();
  const page = pageHighlights(data);
  for (const h of page) {
    const color = colorMap[h.color] || colors[0];
    let range = null;
    try {
      range = rangeFromPath(h);
    } catch (e) {}
    if (!range) range = rangeFromText(h.text);
    if (!range) continue;
    try {
      wrapRange(range, h.id, color);
    } catch (e) {}
  }
  sendBadge(page.length);
}

/* ---------- messages ---------- */

browser.runtime.onMessage.addListener((msg) => {
  if (!msg) return;
  if (msg.type === 'hl-highlight') {
    return getActiveColorId().then((colorId) => highlightSelection(colorId));
  }
  if (msg.type === 'hl-highlight-color') {
    return highlightSelection(msg.color);
  }
  if (msg.type === 'hl-remove') {
    return removeHighlight(msg.id).then(() => ({ ok: true }));
  }
  if (msg.type === 'hl-clear-page') {
    return clearPage().then(() => ({ ok: true }));
  }
  return undefined;
});

/* ---------- init ---------- */

if (!window.__hlInitialized) {
  window.__hlInitialized = true;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => restorePage());
  } else {
    restorePage();
  }
}

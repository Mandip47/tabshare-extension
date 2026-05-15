// TabShare Popup Script

const SHARE_URL_BASE = 'https://tabshare.app/open#';
let selectedGroups = new Set();
let currentGroups = [];
let currentShareData = null;

// ── Utilities ──────────────────────────────────────────────────────────────

function encodeCluster(cluster) {
  const json = JSON.stringify(cluster);
  return btoa(unescape(encodeURIComponent(json)));
}

function decodeCluster(str) {
  const s = str.trim();
  // 1. Raw JSON — check first before attempting base64
  if (s.startsWith('{') || s.startsWith('[')) {
    try { return JSON.parse(s); } catch (e) { return null; }
  }
  // 2. Base64 share code
  try {
    const json = decodeURIComponent(escape(atob(s)));
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch (e) { /* fall through */ }
  return null;
}

function extractCodeFromInput(raw) {
  const trimmed = raw.trim();
  // If it's JSON, don't process — return as-is
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return trimmed;
  // Link with fragment
  if (trimmed.includes('#')) return trimmed.split('#').pop();
  return trimmed;
}

function getColorVar(color) {
  const map = {
    grey: '#888', blue: '#60a5fa', red: '#f87171',
    yellow: '#fbbf24', green: '#4ade80', pink: '#f472b6',
    purple: '#a78bfa', cyan: '#22d3ee', orange: '#fb923c'
  };
  return map[color] || '#888';
}

function showToast(msg, type) {
  type = type || '';
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.className = 'toast ' + type;
  void toast.offsetWidth;
  toast.classList.add('show');
  setTimeout(function() { toast.classList.remove('show'); }, 2200);
}

function getFavicon(url) {
  try {
    const u = new URL(url);
    return 'https://www.google.com/s2/favicons?domain=' + u.hostname + '&sz=16';
  } catch (e) {
    return '';
  }
}

function escHtml(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Tab Navigation ──────────────────────────────────────────────────────────

document.querySelectorAll('.tab-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
    document.querySelectorAll('.panel').forEach(function(p) { p.classList.remove('active'); });
    btn.classList.add('active');
    document.getElementById('panel-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'saved') renderSaved();
  });
});

// ── Share Panel ─────────────────────────────────────────────────────────────

async function loadGroups() {
  const list = document.getElementById('groups-list');
  list.innerHTML = '<div class="loading-state"><div class="spinner"></div><span>Reading your tabs…</span></div>';

  const result = await chrome.runtime.sendMessage({ action: 'getTabGroups' });

  if (!result.success || result.groups.length === 0) {
    list.innerHTML = '<div class="empty-state" style="padding:30px 20px"><p class="empty-title">No tab groups found</p><p class="empty-sub">Try grouping some tabs first!</p></div>';
    return;
  }

  currentGroups = result.groups;
  list.innerHTML = '';
  selectedGroups.clear();

  result.groups.forEach(function(group, idx) {
    const card = document.createElement('div');
    card.className = 'group-card';
    card.dataset.idx = idx;

    const visibleTabs = group.tabs.slice(0, 3);
    const more = group.tabs.length - 3;

    card.innerHTML =
      '<div class="group-header">' +
        '<div class="group-color-dot" style="background:' + getColorVar(group.color) + '"></div>' +
        '<span class="group-name">' + escHtml(group.title) + '</span>' +
        '<span class="group-count">' + group.tabs.length + ' tab' + (group.tabs.length !== 1 ? 's' : '') + '</span>' +
        '<div class="group-check" id="check-' + idx + '"></div>' +
      '</div>' +
      '<div class="group-tabs-preview">' +
        visibleTabs.map(function(t) {
          return '<div class="tab-row">' +
            '<img class="tab-favicon" src="' + getFavicon(t.url) + '" onerror="this.style.display=\'none\'" />' +
            '<span class="tab-title">' + escHtml(t.title || t.url) + '</span>' +
          '</div>';
        }).join('') +
        (more > 0 ? '<div class="tab-row-more">+' + more + ' more</div>' : '') +
      '</div>';

    card.addEventListener('click', function() { toggleGroup(idx, card); });
    list.appendChild(card);
  });
}

function toggleGroup(idx, card) {
  if (selectedGroups.has(idx)) {
    selectedGroups.delete(idx);
    card.classList.remove('selected');
    card.querySelector('.group-check').textContent = '';
  } else {
    selectedGroups.add(idx);
    card.classList.add('selected');
    card.querySelector('.group-check').textContent = '✓';
  }
  document.getElementById('share-actions').style.display = selectedGroups.size > 0 ? 'block' : 'none';
}

document.getElementById('btn-share-selected').addEventListener('click', function() {
  if (selectedGroups.size === 0) return;
  const clusters = Array.from(selectedGroups).map(function(idx) { return currentGroups[idx]; });
  const payload = clusters.length === 1 ? clusters[0] : {
    title: 'Bundle (' + clusters.length + ' groups)',
    color: 'blue',
    tabs: clusters.reduce(function(acc, c) { return acc.concat(c.tabs); }, []),
    clusters: clusters
  };
  currentShareData = payload;
  showShareResult(payload);
});

function showShareResult(payload) {
  const result = document.getElementById('share-result');
  const preview = document.getElementById('result-preview');
  const codeDisplay = document.getElementById('code-display');

  const tabs = payload.tabs || [];
  preview.innerHTML = tabs.slice(0, 5).map(function(t) {
    return '<div class="result-tab-item">' +
      '<img style="width:12px;height:12px;border-radius:2px;flex-shrink:0" src="' + getFavicon(t.url) + '" onerror="this.style.display=\'none\'" />' +
      '<span style="font-size:11px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escHtml(t.title || t.url) + '</span>' +
    '</div>';
  }).join('') + (tabs.length > 5 ? '<div style="font-size:10px;color:var(--text3);margin-top:3px">+' + (tabs.length - 5) + ' more tabs</div>' : '');

  const code = encodeCluster(payload);
  codeDisplay.textContent = code.slice(0, 80) + (code.length > 80 ? '…' : '');

  saveCluster(payload, code);
  result.style.display = 'flex';
  result.style.flexDirection = 'column';
}

document.getElementById('close-result').addEventListener('click', function() {
  document.getElementById('share-result').style.display = 'none';
  document.getElementById('code-display').textContent = '';
  selectedGroups.clear();
  document.querySelectorAll('.group-card').forEach(function(c) {
    c.classList.remove('selected');
    const check = c.querySelector('.group-check');
    if (check) check.textContent = '';
  });
  document.getElementById('share-actions').style.display = 'none';
});

document.getElementById('btn-copy-code').addEventListener('click', async function() {
  if (!currentShareData) return;
  const code = encodeCluster(currentShareData);
  await navigator.clipboard.writeText(code);
  document.getElementById('code-display').textContent = code.slice(0, 120) + (code.length > 120 ? '…' : '');
  flashBtn('btn-copy-code', '✓ Copied!');
  showToast('Share code copied!', 'success');
});

document.getElementById('btn-copy-link').addEventListener('click', async function() {
  if (!currentShareData) return;
  const code = encodeCluster(currentShareData);
  const link = SHARE_URL_BASE + code;
  await navigator.clipboard.writeText(link);
  document.getElementById('code-display').textContent = link;
  flashBtn('btn-copy-link', '✓ Copied!');
  showToast('Link copied!', 'success');
});

document.getElementById('btn-copy-json').addEventListener('click', async function() {
  if (!currentShareData) return;
  const json = JSON.stringify(currentShareData, null, 2);
  await navigator.clipboard.writeText(json);
  document.getElementById('code-display').textContent = json.slice(0, 200) + (json.length > 200 ? '…' : '');
  flashBtn('btn-copy-json', '✓ Copied!');
  showToast('JSON copied!', 'success');
});

function flashBtn(id, label) {
  const btn = document.getElementById(id);
  const span = btn.querySelector('span:last-child');
  if (!span) return;
  const orig = span.textContent;
  btn.classList.add('copied');
  span.textContent = label;
  setTimeout(function() {
    btn.classList.remove('copied');
    span.textContent = orig;
  }, 1500);
}

// ── Import Panel ────────────────────────────────────────────────────────────

document.getElementById('import-input').addEventListener('input', function(e) {
  const val = e.target.value.trim();
  if (!val) {
    document.getElementById('import-preview').style.display = 'none';
    return;
  }
  const code = extractCodeFromInput(val);
  const cluster = decodeCluster(code);
  if (!cluster || !cluster.tabs) {
    document.getElementById('import-preview').style.display = 'none';
    return;
  }
  showImportPreview(cluster);
});

function showImportPreview(cluster) {
  const preview = document.getElementById('import-preview');
  const tabs = cluster.tabs || [];
  preview.style.display = 'block';
  preview.innerHTML =
    '<div class="import-preview-title">' +
      '<div style="width:8px;height:8px;border-radius:50%;background:' + getColorVar(cluster.color || 'blue') + ';flex-shrink:0"></div>' +
      '<span>' + escHtml(cluster.title || 'Imported Cluster') + '</span>' +
      '<span class="preview-count">' + tabs.length + ' tabs</span>' +
    '</div>' +
    tabs.slice(0, 4).map(function(t) {
      return '<div class="tab-row" style="margin-bottom:3px">' +
        '<img class="tab-favicon" src="' + getFavicon(t.url) + '" onerror="this.style.display=\'none\'" />' +
        '<span class="tab-title" style="font-size:11px;color:var(--text2)">' + escHtml(t.title || t.url) + '</span>' +
      '</div>';
    }).join('') +
    (tabs.length > 4 ? '<div class="tab-row-more" style="margin-top:3px">+' + (tabs.length - 4) + ' more</div>' : '');
}

document.getElementById('btn-import').addEventListener('click', async function() {
  const val = document.getElementById('import-input').value.trim();
  if (!val) { setImportStatus('Paste a code or JSON first.', 'error'); return; }

  const code = extractCodeFromInput(val);
  const cluster = decodeCluster(code);

  if (!cluster || !cluster.tabs) {
    setImportStatus('Could not read that. Paste a valid share code, link, or JSON.', 'error');
    return;
  }

  setImportStatus('Opening tabs…', '');
  const result = await chrome.runtime.sendMessage({ action: 'importCluster', cluster: cluster });

  if (result.success) {
    setImportStatus('✓ Opened ' + result.count + ' tabs in a new group!', 'success');
    document.getElementById('import-input').value = '';
    document.getElementById('import-preview').style.display = 'none';
    setTimeout(function() { setImportStatus('', ''); }, 3000);
  } else {
    setImportStatus('Error: ' + result.error, 'error');
  }
});

function setImportStatus(msg, type) {
  const el = document.getElementById('import-status');
  el.textContent = msg;
  el.className = 'import-status ' + (type || '');
}

// ── Saved Panel ─────────────────────────────────────────────────────────────

async function saveCluster(cluster, code) {
  const stored = await chrome.storage.local.get('savedClusters');
  const clusters = stored.savedClusters || [];
  clusters.unshift({ id: Date.now(), cluster: cluster, code: code, savedAt: new Date().toLocaleDateString() });
  await chrome.storage.local.set({ savedClusters: clusters.slice(0, 20) });
}

async function renderSaved() {
  const list = document.getElementById('saved-list');
  const stored = await chrome.storage.local.get('savedClusters');
  const clusters = stored.savedClusters || [];

  if (clusters.length === 0) {
    list.innerHTML =
      '<div class="empty-state">' +
        '<div class="empty-icon">' +
          '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>' +
        '</div>' +
        '<p class="empty-title">No saved clusters</p>' +
        '<p class="empty-sub">Share a tab group and it\'ll appear here</p>' +
      '</div>';
    return;
  }

  list.innerHTML = clusters.map(function(item) {
    const favicons = item.cluster.tabs.slice(0, 4).map(function(t) {
      return '<img class="saved-favicon" src="' + getFavicon(t.url) + '" onerror="this.style.display=\'none\'" />';
    }).join('');
    const colorBar = getColorVar(item.cluster.color || 'blue');
    return '<div class="saved-card" data-id="' + item.id + '">' +
      '<div class="saved-color-bar" style="background:' + colorBar + '"></div>' +
      '<div class="saved-card-body">' +
        '<div class="saved-card-top">' +
          '<div class="saved-info">' +
            '<span class="saved-card-name">' + escHtml(item.cluster.title) + '</span>' +
            '<span class="saved-card-meta">' + item.cluster.tabs.length + ' tab' + (item.cluster.tabs.length !== 1 ? 's' : '') + ' · ' + item.savedAt + '</span>' +
          '</div>' +
          '<button class="saved-delete-btn" data-action="delete" data-id="' + item.id + '" title="Delete">' +
            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="saved-favicons">' + favicons + '</div>' +
        '<div class="saved-card-actions">' +
          '<button class="saved-action-btn primary" data-action="open" data-id="' + item.id + '">' +
            '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>' +
            ' Open Tabs' +
          '</button>' +
          '<button class="saved-action-btn" data-action="copy" data-id="' + item.id + '">' +
            '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>' +
            ' Copy Code' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}

document.getElementById('saved-list').addEventListener('click', async function(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = Number(btn.dataset.id);

  const stored = await chrome.storage.local.get('savedClusters');
  const clusters = stored.savedClusters || [];

  if (action === 'delete') {
    const card = btn.closest('.saved-card');
    if (card) {
      card.style.transition = 'opacity 0.18s, transform 0.18s';
      card.style.opacity = '0';
      card.style.transform = 'translateX(12px)';
      await new Promise(function(r) { setTimeout(r, 180); });
    }
    const updated = clusters.filter(function(c) { return c.id !== id; });
    await chrome.storage.local.set({ savedClusters: updated });
    renderSaved();
    showToast('Cluster deleted', '');

  } else if (action === 'open') {
    const item = clusters.find(function(c) { return c.id === id; });
    if (!item) return;
    const result = await chrome.runtime.sendMessage({ action: 'importCluster', cluster: item.cluster });
    if (result.success) showToast('Opened ' + result.count + ' tabs!', 'success');
    else showToast('Failed to open tabs', 'error');

  } else if (action === 'copy') {
    const item = clusters.find(function(c) { return c.id === id; });
    if (!item) return;
    await navigator.clipboard.writeText(item.code);
    const span = btn.querySelector('svg');
    const origHTML = btn.innerHTML;
    btn.textContent = '✓ Copied!';
    setTimeout(function() { btn.innerHTML = origHTML; }, 1500);
    showToast('Code copied!', 'success');
  }
});

// ── Init ────────────────────────────────────────────────────────────────────
loadGroups();

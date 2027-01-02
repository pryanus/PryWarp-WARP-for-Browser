/**
 * WARP Bridge Popup UI Controller (Cross-Browser Chromium MV3 + Firefox/Tor).
 * Includes live status polling, proxy conflict detection, and 3-tab DNS Switcher layout.
 */

import {
  extractRootDomain,
  findMatchingRule,
  normalizeHostname,
  parseGitHubRepoUrl,
} from '../shared/domain-utils.js';
import { APP_VERSION, extApi, loadState } from '../shared/storage.js';

const el = {
  versionBadge: document.getElementById('versionBadge'),
  githubHeaderBtn: document.getElementById('githubHeaderBtn'),
  bridgeDot: document.getElementById('bridgeDot'),
  bridgeStateText: document.getElementById('bridgeStateText'),
  bridgeMeta: document.getElementById('bridgeMeta'),
  bridgeOfflineHint: document.getElementById('bridgeOfflineHint'),
  hintApiAddr: document.getElementById('hintApiAddr'),
  statusActions: document.getElementById('statusActions'),
  offlineActions: document.getElementById('offlineActions'),
  retryBridgeBtn: document.getElementById('retryBridgeBtn'),
  reconnectBtn: document.getElementById('reconnectBtn'),
  masterToggleBtn: document.getElementById('masterToggleBtn'),

  tabSites: document.getElementById('tabSites'),
  tabSettings: document.getElementById('tabSettings'),
  tabUpdates: document.getElementById('tabUpdates'),
  sitesCount: document.getElementById('sitesCount'),
  updateDot: document.getElementById('updateDot'),
  panelSites: document.getElementById('panelSites'),
  panelSettings: document.getElementById('panelSettings'),
  panelUpdates: document.getElementById('panelUpdates'),

  currentSiteCard: document.getElementById('currentSiteCard'),
  currentDomainText: document.getElementById('currentDomainText'),
  quickAddCurrentBtn: document.getElementById('quickAddCurrentBtn'),
  quickAddLabel: document.getElementById('quickAddLabel'),

  addDomainForm: document.getElementById('addDomainForm'),
  domainInput: document.getElementById('domainInput'),
  domainHint: document.getElementById('domainHint'),
  routeModeCard: document.getElementById('routeModeCard'),
  routeModeTitle: document.getElementById('routeModeTitle'),
  routeModeDesc: document.getElementById('routeModeDesc'),
  routeAllBtn: document.getElementById('routeAllBtn'),
  customRulesList: document.getElementById('customRulesList'),
  emptyRulesState: document.getElementById('emptyRulesState'),

  githubUrlInput: document.getElementById('githubUrlInput'),
  saveGithubBtn: document.getElementById('saveGithubBtn'),
  checkUpdatesBtn: document.getElementById('checkUpdatesBtn'),
  openReleaseLink: document.getElementById('openReleaseLink'),
  updateStatusText: document.getElementById('updateStatusText'),
  autoUpdateCheckbox: document.getElementById('autoUpdateCheckbox'),
  updateIntervalSelect: document.getElementById('updateIntervalSelect'),

  transportSelect: document.getElementById('transportSelect'),
  customEndpointInput: document.getElementById('customEndpointInput'),
  addEndpointBtn: document.getElementById('addEndpointBtn'),
  endpointHint: document.getElementById('endpointHint'),
  endpointsList: document.getElementById('endpointsList'),
  socksPortInput: document.getElementById('socksPortInput'),
  apiPortInput: document.getElementById('apiPortInput'),
  torPassthroughCheckbox: document.getElementById('torPassthroughCheckbox'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  exportRulesBtn: document.getElementById('exportRulesBtn'),
  importRulesBtn: document.getElementById('importRulesBtn'),
  importFileInput: document.getElementById('importFileInput'),

  footerInfo: document.getElementById('footerInfo'),
  toastText: document.getElementById('toastText'),
};

let currentState = null;
let proxyConflict = false;
let currentTabRootDomain = null;
let currentTabId = null;
let lastBridgeReachable = null;
let lastBridgeCustomEndpoint = null;
let bridgeActionInFlight = false;
let toastTimer = null;
let pollTimer = null;
const MAX_CUSTOM_ENDPOINTS = 10;

function showToast(text) {
  el.toastText.textContent = text;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toastText.textContent = '';
  }, 2600);
}

async function sendBg(message) {
  if (!extApi?.runtime?.sendMessage) {
    return { ok: false, error: 'Extension runtime unavailable' };
  }
  try {
    const res = await extApi.runtime.sendMessage(message);
    return res || { ok: false, error: 'Empty background response' };
  } catch (err) {
    return { ok: false, error: err?.message || 'Background message failed' };
  }
}

function getApiBase() {
  const port = Number(currentState?.apiPort) || 10881;
  return `http://127.0.0.1:${port}`;
}

function switchTab(tabName) {
  const tabs = [
    { name: 'sites', btn: el.tabSites, panel: el.panelSites },
    { name: 'settings', btn: el.tabSettings, panel: el.panelSettings },
    { name: 'updates', btn: el.tabUpdates, panel: el.panelUpdates },
  ];
  for (const t of tabs) {
    const active = t.name === tabName;
    t.btn.classList.toggle('active', active);
    t.btn.setAttribute('aria-selected', String(active));
    t.panel.hidden = !active;
  }
}

function formatRelatedPreview(relatedDomains) {
  const list = Array.isArray(relatedDomains) ? relatedDomains : [];
  if (list.length === 0) return '';
  const clean = list.map((d) => (d.startsWith('=') ? d.slice(1) : d));
  if (clean.length <= 3) return clean.join(' · ');
  return `${clean.slice(0, 3).join(' · ')} (+${clean.length - 3})`;
}

async function discoverAndAttachCdns(domain, { silentIfEmpty = false } = {}) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    const resp = await fetch(`${getApiBase()}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      if (!silentIfEmpty) showToast('Не удалось просканировать сайт');
      return 0;
    }
    const data = await resp.json();
    const found = Array.isArray(data?.domains) ? data.domains : [];
    if (found.length === 0) {
      if (!silentIfEmpty) showToast(`Новых CDN для ${domain} не найдено`);
      return 0;
    }
    const attachRes = await sendBg({
      type: 'ATTACH_RELATED_DOMAINS',
      domain,
      relatedDomains: found,
    });
    if (attachRes?.ok) {
      currentState = attachRes.state;
      renderState();
      if (attachRes.addedCount > 0) {
        showToast(`+${attachRes.addedCount} CDN для ${domain}`);
      } else if (!silentIfEmpty) {
        showToast(`Все найденные CDN уже подключены`);
      }
      return attachRes.addedCount || 0;
    }
  } catch {
    if (!silentIfEmpty) showToast('Мост не отвечает для поиска CDN');
  }
  return 0;
}

function renderCustomRules(state) {
  el.customRulesList.replaceChildren();
  const rules = Array.isArray(state.customRules) ? state.customRules : [];
  el.emptyRulesState.hidden = rules.length > 0;

  for (const rule of rules) {
    const card = document.createElement('div');
    card.className = `card rule-card${rule.enabled ? '' : ' is-disabled'}`;

    const body = document.createElement('div');
    body.className = 'rule-body';

    const head = document.createElement('div');
    head.className = 'rule-head';

    const title = document.createElement('span');
    title.className = 'rule-title';
    title.textContent = rule.domain;

    const st = document.createElement('span');
    st.className = `state-text ${rule.enabled ? 'state-ok' : 'state-off'}`;
    st.textContent = rule.enabled ? 'В обходе' : 'Пауза';

    head.append(title, st);

    const relList = Array.isArray(rule.relatedDomains) ? rule.relatedDomains : [];
    const sub = document.createElement('p');
    sub.className = 'rule-domains';
    if (relList.length > 0) {
      sub.textContent = formatRelatedPreview(relList);
      sub.title = relList.map((d) => (d.startsWith('=') ? d.slice(1) : `*.${d}`)).join(', ');
    } else {
      sub.textContent = rule.includeSubdomains !== false ? 'Основной домен + все поддомены' : 'Только точный домен';
    }

    body.append(head, sub);

    const btns = document.createElement('div');
    btns.className = 'rule-btns';

    const cdnBtn = document.createElement('button');
    cdnBtn.type = 'button';
    cdnBtn.className = 'btn btn-outline btn-compact';
    cdnBtn.textContent = 'CDN';
    cdnBtn.title = 'Найти связанные медиа/CDN домены сайта через мост';
    cdnBtn.addEventListener('click', async () => {
      cdnBtn.disabled = true;
      cdnBtn.textContent = '...';
      try {
        await discoverAndAttachCdns(rule.domain, { silentIfEmpty: false });
      } finally {
        cdnBtn.textContent = 'CDN';
        cdnBtn.disabled = false;
      }
    });

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn btn-outline btn-compact';
    toggleBtn.textContent = rule.enabled ? 'Выкл' : 'Вкл';
    toggleBtn.addEventListener('click', async () => {
      const res = await sendBg({
        type: 'TOGGLE_RULE',
        domain: rule.domain,
        enabled: !rule.enabled,
      });
      if (res?.ok) {
        currentState = res.state;
        renderState();
      }
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger btn-compact';
    delBtn.textContent = 'Удалить';
    delBtn.addEventListener('click', async () => {
      const res = await sendBg({ type: 'REMOVE_RULE', domain: rule.domain });
      if (res?.ok) {
        currentState = res.state;
        renderState();
        showToast(`Удалён ${rule.domain}`);
      }
    });

    btns.append(cdnBtn, toggleBtn, delBtn);
    card.append(body, btns);
    el.customRulesList.appendChild(card);
  }
}

function renderCurrentTabAction() {
  if (!currentTabRootDomain || !currentState) {
    el.currentSiteCard.hidden = true;
    return;
  }

  el.currentSiteCard.hidden = false;
  el.currentDomainText.textContent = currentTabRootDomain;

  const customMatch = (currentState.customRules || []).find((r) => r.domain === currentTabRootDomain);

  if (customMatch && customMatch.enabled) {
    el.quickAddCurrentBtn.className = 'btn btn-danger';
    el.quickAddCurrentBtn.disabled = false;
    el.quickAddLabel.textContent = 'Убрать';
  } else {
    el.quickAddCurrentBtn.className = 'btn btn-primary';
    el.quickAddCurrentBtn.disabled = false;
    el.quickAddLabel.textContent = 'Добавить сайт';
  }
}

function renderUpdateInfo(state) {
  const info = state.updateInfo;
  el.openReleaseLink.hidden = true;
  el.updateDot.hidden = true;
  el.updateStatusText.className = 'update-meta';

  if (!info) {
    el.updateStatusText.textContent = state.githubUrl
      ? 'Ещё не проверялось'
      : 'Ссылка на GitHub не задана';
    return;
  }

  const when = info.checkedAt ? new Date(info.checkedAt).toLocaleString('ru-RU') : '';
  if (info.status === 'available') {
    el.updateDot.hidden = false;
    el.updateStatusText.className = 'update-meta is-available';
    el.updateStatusText.textContent = `${info.message}${when ? ` · ${when}` : ''}`;
    if (info.releaseUrl) {
      el.openReleaseLink.href = info.releaseUrl;
      el.openReleaseLink.hidden = false;
    }
  } else if (info.status === 'error') {
    el.updateStatusText.className = 'update-meta is-error';
    el.updateStatusText.textContent = info.message || 'Ошибка проверки';
  } else {
    el.updateStatusText.textContent = `${info.message || 'Актуальная версия'}${when ? ` · ${when}` : ''}`;
  }
}

function renderState() {
  if (!currentState) return;
  const st = currentState;

  el.versionBadge.textContent = `v${APP_VERSION}`;
  el.footerInfo.textContent = `PryWarp — WARP for Browser · v${APP_VERSION}`;

  el.masterToggleBtn.textContent = st.enabled ? 'Выключить' : 'Включить';
  el.masterToggleBtn.className = st.enabled ? 'btn btn-danger-solid' : 'btn btn-success';
  el.masterToggleBtn.setAttribute('aria-pressed', String(Boolean(st.enabled)));

  const routeAll = Boolean(st.routeAllSites);
  el.routeModeCard.classList.toggle('is-all', routeAll);
  el.routeModeTitle.textContent = routeAll ? 'Все сайты через WARP' : 'Только избранные сайты';
  el.routeModeDesc.textContent = routeAll
    ? 'Весь трафик браузера через WARP (кроме локальных адресов)'
    : 'Через WARP идут только сайты из списка ниже';
  el.routeAllBtn.textContent = routeAll ? 'К избранным' : 'Ко всем сайтам';
  el.routeAllBtn.className = routeAll ? 'btn btn-success btn-compact' : 'btn btn-primary btn-compact';
  el.routeAllBtn.setAttribute('aria-pressed', String(routeAll));

  const activeGroups = (st.customRules || []).filter((r) => r.enabled).length;
  el.sitesCount.textContent = routeAll ? '(Все)' : `(${activeGroups})`;

  const parsedGh = parseGitHubRepoUrl(st.githubUrl);
  el.githubHeaderBtn.title = parsedGh
    ? `Открыть ${parsedGh.cleanUrl}`
    : 'Указать ссылку на GitHub во вкладке Обновление';

  el.githubUrlInput.value = st.githubUrl || '';
  el.autoUpdateCheckbox.checked = Boolean(st.autoUpdateCheck);
  el.updateIntervalSelect.value = String(st.autoUpdateIntervalHours || 24);
  el.transportSelect.value = st.transportMode || 'auto';
  if (el.endpointHint && !el.endpointHint.classList.contains('is-error')) {
    const epCount = Array.isArray(st.customEndpoints) ? st.customEndpoints.length : 0;
    el.endpointHint.textContent =
      epCount > 0
        ? `Сохранено: ${epCount}/${MAX_CUSTOM_ENDPOINTS} · кликни для переключения`
        : 'До 10 своих эндпоинтов — кликни по любому для переключения';
  }
  renderEndpointsList(st);
  el.socksPortInput.value = String(st.socksPort || 10880);
  el.apiPortInput.value = String(st.apiPort || 10881);
  el.torPassthroughCheckbox.checked = Boolean(st.torFriendlyPassthrough);
  el.hintApiAddr.textContent = `127.0.0.1:${st.apiPort || 10881}`;

  renderCustomRules(st);
  renderCurrentTabAction();
  renderUpdateInfo(st);
}

function renderBridgeStatus(data, reachable) {
  if (proxyConflict) {
    el.bridgeDot.className = 'status-dot dot-err';
    el.bridgeStateText.textContent = 'Конфликт прокси в браузере';
    el.bridgeMeta.textContent = 'Другое VPN-расширение перехватило управление прокси';
    el.statusActions.hidden = true;
    el.offlineActions.hidden = false;
    el.bridgeOfflineHint.hidden = false;
    el.bridgeOfflineHint.textContent = 'Отключи другие VPN/прокси-расширения в браузере (например, VeePN), иначе браузер не даёт PryWarp управлять маршрутами';
    return;
  }

  if (!reachable || !data) {
    el.bridgeDot.className = 'status-dot dot-err';
    el.bridgeStateText.textContent = 'Мост не запущен';
    el.bridgeMeta.textContent = 'Браузер идёт напрямую (без WARP)';
    el.statusActions.hidden = true;
    el.offlineActions.hidden = false;
    el.bridgeOfflineHint.hidden = false;
    return;
  }

  el.statusActions.hidden = false;
  el.offlineActions.hidden = true;
  el.bridgeOfflineHint.hidden = true;
  if (typeof data.custom_endpoint === 'string') {
    lastBridgeCustomEndpoint = data.custom_endpoint;
    if (data.custom_endpoint && currentState) {
      const list = Array.isArray(currentState.customEndpoints) ? currentState.customEndpoints : [];
      if (!list.includes(data.custom_endpoint) && list.length < MAX_CUSTOM_ENDPOINTS) {
        currentState = {
          ...currentState,
          customEndpoint: currentState.customEndpoint || data.custom_endpoint,
          customEndpoints: [data.custom_endpoint, ...list],
        };
        renderEndpointsList(currentState);
      }
    }
  }
  if (
    data.transport_mode &&
    ['auto', 'awg', 'http2', 'quic'].includes(data.transport_mode) &&
    document.activeElement !== el.transportSelect &&
    el.transportSelect.value !== data.transport_mode &&
    !el.transportSelect.disabled
  ) {
    el.transportSelect.value = data.transport_mode;
  }
  const transportLabel =
    data.transport === 'awg'
      ? 'AmneziaWG'
      : data.transport === 'http2'
        ? 'HTTP/2'
        : 'QUIC';
  const coloPart = data.colo ? `${data.colo} · ` : '';
  const latencyPart = Number.isFinite(data.latency_ms) ? `${data.latency_ms} мс · ` : '';

  if (!currentState?.enabled) {
    el.bridgeDot.className = 'status-dot dot-err';
    el.bridgeStateText.textContent = 'WARP выключен';
    el.bridgeMeta.textContent = 'Браузер идёт напрямую';
  } else if (data.state === 'online' && data.warp !== 'off') {
    el.bridgeDot.className = 'status-dot dot-ok';
    el.bridgeStateText.textContent = 'WARP работает';
    el.bridgeMeta.textContent = `${coloPart}${transportLabel} · ${latencyPart}${data.socks_host}:${data.socks_port}`;
  } else if (data.state === 'connecting' || data.state === 'reconnecting' || data.state === 'starting') {
    el.bridgeDot.className = 'status-dot dot-warn';
    el.bridgeStateText.textContent = 'Подключение WARP...';
    el.bridgeMeta.textContent = `${transportLabel} · ${data.last_error || 'поднимаем туннель'}`;
  } else {
    el.bridgeDot.className = 'status-dot dot-err';
    el.bridgeStateText.textContent = 'Ошибка туннеля WARP';
    el.bridgeMeta.textContent = data.last_error || 'Туннель недоступен';
  }
}

async function reloadActiveTabIfProxied() {
  if (!currentTabId || !currentTabRootDomain || !currentState?.enabled) return false;
  if (!findMatchingRule(currentTabRootDomain, currentState)) return false;
  try {
    if (extApi?.tabs?.reload) {
      await extApi.tabs.reload(currentTabId);
      return true;
    }
  } catch {
    // ignore reload errors on restricted tabs
  }
  return false;
}

async function pollBridgeStatus(options = {}) {
  const { forceSync = false, reloadTabOnOnline = false } = options;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const resp = await fetch(`${getApiBase()}/api/status`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      renderBridgeStatus(null, false);
      if (lastBridgeReachable !== false || forceSync) {
        lastBridgeReachable = false;
        await sendBg({ type: 'SYNC_BRIDGE_PROXY', reachable: false, force: forceSync });
      }
      return false;
    }
    const data = await resp.json();
    const ready = Boolean(data && data.state && data.state !== 'offline' && data.state !== 'error');
    const justCameOnline = lastBridgeReachable === false && ready;
    if (lastBridgeReachable !== ready || forceSync) {
      lastBridgeReachable = ready;
      const syncRes = await sendBg({
        type: 'SYNC_BRIDGE_PROXY',
        reachable: ready,
        force: justCameOnline || forceSync,
      });
      if (syncRes?.proxyControl) {
        proxyConflict = Boolean(syncRes.proxyControl.conflict);
      }
    }
    renderBridgeStatus(data, true);
    if (ready && reloadTabOnOnline) {
      const reloaded = await reloadActiveTabIfProxied();
      if (reloaded) showToast('WARP готов — вкладка обновлена');
    } else if (justCameOnline && currentTabRootDomain && findMatchingRule(currentTabRootDomain, currentState)) {
      showToast('WARP подключён — обнови вкладку (F5)');
    }
    return ready;
  } catch {
    renderBridgeStatus(null, false);
    if (lastBridgeReachable !== false || forceSync) {
      lastBridgeReachable = false;
      await sendBg({ type: 'SYNC_BRIDGE_PROXY', reachable: false, force: forceSync });
    }
    return false;
  }
}

async function detectCurrentTab() {
  try {
    if (!extApi?.tabs?.query) return;
    const tabs = await extApi.tabs.query({ active: true, currentWindow: true });
    const tab = tabs?.[0];
    const urlStr = tab?.url;
    currentTabId = tab?.id ?? null;
    if (!urlStr || !/^https?:\/\//i.test(urlStr)) {
      currentTabRootDomain = null;
      return;
    }
    const parsed = new URL(urlStr);
    currentTabRootDomain = extractRootDomain(parsed.hostname);
  } catch {
    currentTabId = null;
    currentTabRootDomain = null;
  }
}

async function waitForBridgeOnline(maxWaitMs = 12000) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      const resp = await fetch(`${getApiBase()}/api/status`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (resp.ok) {
        const data = await resp.json();
        renderBridgeStatus(data, true);
        if (data.state === 'online' && data.warp !== 'off') {
          lastBridgeReachable = true;
          await sendBg({ type: 'SYNC_BRIDGE_PROXY', reachable: true, force: true });
          return data;
        }
        if (data.state === 'error') {
          return data;
        }
      }
    } catch {
      // bridge momentarily restarting
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  return null;
}

async function applyBridgeTransportSwitch(mode) {
  const label =
    mode === 'awg'
      ? 'AmneziaWG'
      : mode === 'http2'
        ? 'HTTP/2'
        : mode === 'quic'
          ? 'QUIC'
          : 'Авто';
  el.transportSelect.disabled = true;
  el.reconnectBtn.disabled = true;
  bridgeActionInFlight = true;
  showToast(`Переключаю туннель на ${label}...`);
  try {
    const resp = await fetch(`${getApiBase()}/api/transport`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    if (!resp.ok) {
      showToast('Мост не отвечает');
      return false;
    }
    const initData = await resp.json();
    renderBridgeStatus(initData, true);
    if (initData.state === 'online' && initData.warp !== 'off') {
      await sendBg({ type: 'SYNC_BRIDGE_PROXY', reachable: true, force: true });
      const reloaded = await reloadActiveTabIfProxied();
      showToast(reloaded ? `Туннель ${label} активен — вкладка обновлена` : `Туннель ${label} активен`);
      return true;
    }
    const readyData = await waitForBridgeOnline(12000);
    if (readyData && readyData.state === 'online') {
      const activeLabel =
        readyData.transport === 'awg'
          ? 'AmneziaWG'
          : readyData.transport === 'http2'
            ? 'HTTP/2'
            : 'QUIC';
      const reloaded = await reloadActiveTabIfProxied();
      showToast(reloaded ? `Туннель ${activeLabel} готов — вкладка обновлена` : `Туннель ${activeLabel} готов`);
      return true;
    }
    showToast('Туннель переподключается...');
    return false;
  } catch {
    renderBridgeStatus(null, false);
    showToast('Сначала запусти мост');
    return false;
  } finally {
    bridgeActionInFlight = false;
    el.transportSelect.disabled = false;
    el.reconnectBtn.disabled = false;
  }
}

function normalizeCustomEndpointInput(raw) {
  return String(raw || '')
    .replace(/^\s*endpoint\s*=\s*/i, '')
    .trim()
    .replace(/\s*:\s*/g, ':');
}

function isValidCustomEndpoint(raw) {
  const val = normalizeCustomEndpointInput(raw);
  if (!val) return true;
  if (val.length > 260 || /[\s"'\\#;]/.test(val)) return false;
  let host = '';
  let portStr = '';
  if (val.startsWith('[')) {
    const end = val.indexOf(']');
    if (end <= 1 || val[end + 1] !== ':') return false;
    host = val.slice(1, end).trim();
    portStr = val.slice(end + 2).trim();
    if (!/^[0-9a-fA-F:]+$/.test(host) || !host.includes(':')) return false;
  } else {
    const parts = val.split(':');
    if (parts.length !== 2) return false;
    host = parts[0].trim();
    portStr = parts[1].trim();
    if (!host || !host.includes('.') || !/^[a-zA-Z0-9.-]+$/.test(host)) return false;
  }
  if (!/^\d{1,5}$/.test(portStr)) return false;
  const port = Number(portStr);
  return port >= 1 && port <= 65535;
}

async function applyBridgeCustomEndpoint(endpoint) {
  bridgeActionInFlight = true;
  el.saveSettingsBtn.disabled = true;
  if (el.addEndpointBtn) el.addEndpointBtn.disabled = true;
  el.reconnectBtn.disabled = true;
  el.bridgeDot.className = 'status-dot dot-warn';
  el.bridgeStateText.textContent = endpoint ? 'Подключение к эндпоинту...' : 'Переключение на авто-пул...';
  showToast(endpoint ? `Переключаю на ${endpoint}...` : 'Возвращаю авто-пул...');
  try {
    const resp = await fetch(`${getApiBase()}/api/endpoint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const errMsg =
        resp.status === 404
          ? 'Обнови мост: запусти УСТАНОВИТЬ_МОСТ.cmd'
          : data?.error || 'Ошибка настройки эндпоинта';
      if (el.endpointHint) {
        el.endpointHint.className = 'helper-text is-error';
        el.endpointHint.textContent = errMsg;
      }
      showToast(errMsg);
      return false;
    }
    lastBridgeCustomEndpoint = typeof data.custom_endpoint === 'string' ? data.custom_endpoint : endpoint;
    if (el.endpointHint) {
      el.endpointHint.className = 'helper-text';
    }
    renderBridgeStatus(data, true);
    renderEndpointsList(currentState);
    const readyData =
      data.state === 'online' && data.warp !== 'off'
        ? data
        : await waitForBridgeOnline(12000);
    if (readyData && readyData.state === 'online') {
      await sendBg({ type: 'SYNC_BRIDGE_PROXY', reachable: true, force: true });
      const reloaded = await reloadActiveTabIfProxied();
      const baseMsg = endpoint ? `Активен ${endpoint}` : 'Активен авто-пул';
      showToast(reloaded ? `${baseMsg} — вкладка обновлена` : baseMsg);
      return true;
    }
    showToast(endpoint ? `Выбран ${endpoint}, подключаюсь...` : 'Выбран авто-пул, подключаюсь...');
    return true;
  } catch {
    showToast('Сохранено (применится после запуска моста)');
    return false;
  } finally {
    bridgeActionInFlight = false;
    el.saveSettingsBtn.disabled = false;
    if (el.addEndpointBtn) el.addEndpointBtn.disabled = false;
    el.reconnectBtn.disabled = false;
  }
}

function createCheckSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '10');
  svg.setAttribute('height', '10');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M2.2 6.3L4.8 8.9L9.8 3.2');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  return svg;
}

function createCloseSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M3 3L9 9M9 3L3 9');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.7');
  path.setAttribute('stroke-linecap', 'round');
  svg.appendChild(path);
  return svg;
}

function renderEndpointsList(state) {
  if (!el.endpointsList || !state) return;
  el.endpointsList.replaceChildren();

  const activeEp = String(state.customEndpoint || '').trim();
  const saved = Array.isArray(state.customEndpoints) ? state.customEndpoints : [];
  const items = [
    { value: '', label: 'Авто-пул (по умолчанию)', removable: false },
    ...saved.map((ep) => ({ value: ep, label: ep, removable: true })),
  ];

  for (const item of items) {
    const isActive = activeEp === item.value;
    const row = document.createElement('div');
    row.className = `endpoint-item${isActive ? ' is-active' : ''}`;

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = 'endpoint-select-btn';
    selectBtn.setAttribute('role', 'radio');
    selectBtn.setAttribute('aria-checked', String(isActive));

    const check = document.createElement('span');
    check.className = 'endpoint-check';
    check.appendChild(createCheckSvg());

    const label = document.createElement('span');
    label.className = item.value ? 'endpoint-label mono' : 'endpoint-label';
    label.textContent = item.label;
    label.title = item.label;

    selectBtn.append(check, label);

    if (isActive) {
      const badge = document.createElement('span');
      badge.className = 'endpoint-badge';
      badge.textContent = 'Активен';
      selectBtn.appendChild(badge);
    }

    selectBtn.addEventListener('click', async () => {
      await selectCustomEndpoint(item.value);
    });

    row.appendChild(selectBtn);

    if (item.removable) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'endpoint-del-btn';
      delBtn.title = `Удалить ${item.label}`;
      delBtn.setAttribute('aria-label', `Удалить ${item.label}`);
      delBtn.appendChild(createCloseSvg());
      delBtn.addEventListener('click', async () => {
        await removeCustomEndpoint(item.value);
      });
      row.appendChild(delBtn);
    }

    el.endpointsList.appendChild(row);
  }
}

async function selectCustomEndpoint(endpoint) {
  if (bridgeActionInFlight) return false;
  const target = String(endpoint || '').trim();
  const prevList = Array.isArray(currentState?.customEndpoints) ? currentState.customEndpoints : [];
  const nextList = target && !prevList.includes(target) ? [target, ...prevList].slice(0, MAX_CUSTOM_ENDPOINTS) : prevList;

  if (el.endpointHint) {
    el.endpointHint.className = 'helper-text';
  }
  const res = await sendBg({
    type: 'UPDATE_SETTINGS',
    settings: { customEndpoint: target, customEndpoints: nextList },
  });
  if (res?.ok) {
    currentState = res.state;
    proxyConflict = Boolean(res.proxyControl?.conflict);
    renderState();
  } else {
    currentState = { ...(currentState || {}), customEndpoint: target, customEndpoints: nextList };
    renderEndpointsList(currentState);
  }
  return await applyBridgeCustomEndpoint(target);
}

async function addCustomEndpointFromInput() {
  if (bridgeActionInFlight) return false;
  const cleaned = normalizeCustomEndpointInput(el.customEndpointInput.value);
  if (!cleaned) {
    if (el.endpointHint) {
      el.endpointHint.className = 'helper-text is-error';
      el.endpointHint.textContent = 'Введи host:port (напр. nl.example.com:4500)';
    }
    el.customEndpointInput.focus();
    return false;
  }
  if (!isValidCustomEndpoint(cleaned)) {
    if (el.endpointHint) {
      el.endpointHint.className = 'helper-text is-error';
      el.endpointHint.textContent = 'Формат: host:port (напр. 188.114.96.7:500 или nl.example.com:4500)';
    }
    showToast('Неверный формат host:port');
    el.customEndpointInput.focus();
    return false;
  }

  const prevList = Array.isArray(currentState?.customEndpoints) ? currentState.customEndpoints : [];
  if (!prevList.includes(cleaned) && prevList.length >= MAX_CUSTOM_ENDPOINTS) {
    if (el.endpointHint) {
      el.endpointHint.className = 'helper-text is-error';
      el.endpointHint.textContent = `Максимум ${MAX_CUSTOM_ENDPOINTS} эндпоинтов — удали лишний`;
    }
    showToast(`Максимум ${MAX_CUSTOM_ENDPOINTS} эндпоинтов`);
    return false;
  }

  const nextList = prevList.includes(cleaned) ? prevList : [...prevList, cleaned];
  if (el.endpointHint) {
    el.endpointHint.className = 'helper-text';
  }
  el.customEndpointInput.value = '';

  const res = await sendBg({
    type: 'UPDATE_SETTINGS',
    settings: { customEndpoint: cleaned, customEndpoints: nextList },
  });
  if (res?.ok) {
    currentState = res.state;
    proxyConflict = Boolean(res.proxyControl?.conflict);
    renderState();
  } else {
    currentState = { ...(currentState || {}), customEndpoint: cleaned, customEndpoints: nextList };
    renderEndpointsList(currentState);
  }
  return await applyBridgeCustomEndpoint(cleaned);
}

async function removeCustomEndpoint(endpoint) {
  if (bridgeActionInFlight) return false;
  const prevList = Array.isArray(currentState?.customEndpoints) ? currentState.customEndpoints : [];
  const nextList = prevList.filter((ep) => ep !== endpoint);
  const wasActive = (currentState?.customEndpoint || '') === endpoint;
  const nextActive = wasActive ? '' : (currentState?.customEndpoint || '');

  const res = await sendBg({
    type: 'UPDATE_SETTINGS',
    settings: { customEndpoint: nextActive, customEndpoints: nextList },
  });
  if (res?.ok) {
    currentState = res.state;
    proxyConflict = Boolean(res.proxyControl?.conflict);
    renderState();
  } else {
    currentState = { ...(currentState || {}), customEndpoint: nextActive, customEndpoints: nextList };
    renderEndpointsList(currentState);
  }
  if (wasActive) {
    return await applyBridgeCustomEndpoint('');
  }
  showToast(`Удалён ${endpoint}`);
  return true;
}

async function saveAllSettings(toastMsg = 'Сохранено') {
  const rawGithub = el.githubUrlInput.value.trim();
  if (rawGithub && !parseGitHubRepoUrl(rawGithub)) {
    showToast('Неверный URL GitHub');
    el.githubUrlInput.focus();
    return false;
  }

  let nextActiveEndpoint = currentState?.customEndpoint || '';
  let nextEndpoints = Array.isArray(currentState?.customEndpoints) ? [...currentState.customEndpoints] : [];
  const pendingInput = normalizeCustomEndpointInput(el.customEndpointInput.value);
  if (pendingInput) {
    if (!isValidCustomEndpoint(pendingInput)) {
      if (el.endpointHint) {
        el.endpointHint.className = 'helper-text is-error';
        el.endpointHint.textContent = 'Формат: host:port (напр. 188.114.96.7:500)';
      }
      showToast('Формат эндпоинта: host:port');
      el.customEndpointInput.focus();
      return false;
    }
    if (!nextEndpoints.includes(pendingInput) && nextEndpoints.length < MAX_CUSTOM_ENDPOINTS) {
      nextEndpoints.push(pendingInput);
    }
    nextActiveEndpoint = pendingInput;
    el.customEndpointInput.value = '';
  }

  const prevTransport = currentState?.transportMode || 'auto';
  const prevEndpoint = currentState?.customEndpoint || '';
  const nextSettings = {
    githubUrl: rawGithub ? parseGitHubRepoUrl(rawGithub).cleanUrl : '',
    autoUpdateCheck: el.autoUpdateCheckbox.checked,
    autoUpdateIntervalHours: Number(el.updateIntervalSelect.value) || 24,
    transportMode: el.transportSelect.value,
    customEndpoint: nextActiveEndpoint,
    customEndpoints: nextEndpoints,
    socksPort: Number(el.socksPortInput.value) || 10880,
    apiPort: Number(el.apiPortInput.value) || 10881,
    torFriendlyPassthrough: el.torPassthroughCheckbox.checked,
  };

  const res = await sendBg({ type: 'UPDATE_SETTINGS', settings: nextSettings });
  if (res?.ok) {
    currentState = res.state;
    proxyConflict = Boolean(res.proxyControl?.conflict);
    renderState();

    const needEndpointSync =
      nextSettings.customEndpoint !== prevEndpoint ||
      (lastBridgeCustomEndpoint !== null && nextSettings.customEndpoint !== lastBridgeCustomEndpoint);
    if (needEndpointSync) {
      await applyBridgeCustomEndpoint(nextSettings.customEndpoint);
      if (nextSettings.transportMode !== prevTransport) {
        await applyBridgeTransportSwitch(nextSettings.transportMode);
      }
    } else if (nextSettings.transportMode !== prevTransport) {
      await applyBridgeTransportSwitch(nextSettings.transportMode);
    } else {
      showToast(toastMsg);
    }
    return true;
  }
  return false;
}

function bindEvents() {
  el.tabSites.addEventListener('click', () => switchTab('sites'));
  el.tabSettings.addEventListener('click', () => switchTab('settings'));
  el.tabUpdates.addEventListener('click', () => switchTab('updates'));

  el.githubHeaderBtn.addEventListener('click', async () => {
    const parsed = parseGitHubRepoUrl(currentState?.githubUrl || '');
    if (parsed) {
      if (extApi?.tabs?.create) {
        await extApi.tabs.create({ url: parsed.cleanUrl });
      } else {
        window.open(parsed.cleanUrl, '_blank', 'noopener,noreferrer');
      }
    } else {
      switchTab('updates');
      el.githubUrlInput.focus();
      showToast('Укажи ссылку на GitHub');
    }
  });

  el.masterToggleBtn.addEventListener('click', async () => {
    const nextEnabled = !currentState.enabled;
    const res = await sendBg({ type: 'SET_ENABLED', enabled: nextEnabled });
    if (res?.ok) {
      currentState = res.state;
      proxyConflict = Boolean(res.proxyControl?.conflict);
      renderState();
      await pollBridgeStatus({ forceSync: true, reloadTabOnOnline: nextEnabled });
      showToast(nextEnabled ? 'Обход включён' : 'Обход выключен');
    }
  });

  el.routeAllBtn.addEventListener('click', async () => {
    const nextAll = !currentState.routeAllSites;
    const res = await sendBg({ type: 'SET_ROUTE_ALL', enabled: nextAll });
    if (res?.ok) {
      currentState = res.state;
      proxyConflict = Boolean(res.proxyControl?.conflict);
      renderState();
      await pollBridgeStatus({ forceSync: true, reloadTabOnOnline: nextAll });
      showToast(nextAll ? 'Режим: все сайты через WARP' : 'Режим: только избранные сайты');
    }
  });

  el.retryBridgeBtn.addEventListener('click', async () => {
    el.retryBridgeBtn.disabled = true;
    showToast('Проверяю мост...');
    try {
      await pollBridgeStatus({ forceSync: true, reloadTabOnOnline: true });
    } finally {
      el.retryBridgeBtn.disabled = false;
    }
  });

  el.reconnectBtn.addEventListener('click', async () => {
    const prevLabel = el.reconnectBtn.textContent;
    el.reconnectBtn.disabled = true;
    bridgeActionInFlight = true;
    el.reconnectBtn.textContent = 'Сброс...';
    el.bridgeDot.className = 'status-dot dot-warn';
    el.bridgeStateText.textContent = 'Переподключение WARP...';
    showToast('Сбрасываю и переподключаю туннель...');
    try {
      const resp = await fetch(`${getApiBase()}/api/reconnect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (resp.ok) {
        const data = await resp.json();
        renderBridgeStatus(data, true);
        const readyData =
          data.state === 'online' && data.warp !== 'off'
            ? data
            : await waitForBridgeOnline(12000);
        if (readyData && readyData.state === 'online') {
          await sendBg({ type: 'SYNC_BRIDGE_PROXY', reachable: true, force: true });
          const reloaded = await reloadActiveTabIfProxied();
          const latText = Number.isFinite(readyData.latency_ms) ? ` (${readyData.latency_ms} мс)` : '';
          showToast(
            reloaded
              ? `WARP переподключён${latText} — вкладка обновлена`
              : `WARP переподключён${latText}`
          );
        } else {
          showToast('Туннель переподключается...');
        }
      } else {
        renderBridgeStatus(null, false);
        showToast('Мост не отвечает');
      }
    } catch {
      renderBridgeStatus(null, false);
      showToast('Сначала запусти мост');
    } finally {
      bridgeActionInFlight = false;
      el.reconnectBtn.textContent = prevLabel;
      el.reconnectBtn.disabled = false;
    }
  });

  el.quickAddCurrentBtn.addEventListener('click', async () => {
    if (!currentTabRootDomain) return;
    const existing = (currentState.customRules || []).find((r) => r.domain === currentTabRootDomain);
    if (existing && existing.enabled) {
      const res = await sendBg({ type: 'REMOVE_RULE', domain: currentTabRootDomain });
      if (res?.ok) {
        currentState = res.state;
        renderState();
        showToast(`Убран ${currentTabRootDomain}`);
      }
    } else {
      const res = await sendBg({
        type: 'ADD_RULE',
        domain: currentTabRootDomain,
        useRoot: true,
        includeSubdomains: true,
      });
      if (res?.ok) {
        currentState = res.state;
        renderState();
        const relCount = Array.isArray(res.relatedDomains) ? res.relatedDomains.length : 0;
        showToast(relCount > 0 ? `Добавлен ${res.domain} (+${relCount} CDN)` : `Добавлен ${res.domain}`);
        if (!res.fromBundle) {
          discoverAndAttachCdns(res.domain, { silentIfEmpty: true });
        }
      }
    }
  });

  el.addDomainForm.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const raw = el.domainInput.value.trim();
    const cleaned = extractRootDomain(raw) || normalizeHostname(raw);
    if (!cleaned) {
      el.domainHint.className = 'helper-text is-error';
      el.domainHint.textContent = 'Введи корректный домен, например twitch.tv';
      return;
    }
    el.domainHint.className = 'helper-text';
    el.domainHint.textContent = 'Достаточно основного домена — поддомены и CDN подключатся сами';

    const res = await sendBg({
      type: 'ADD_RULE',
      domain: raw,
      useRoot: true,
      includeSubdomains: true,
    });
    if (res?.ok) {
      currentState = res.state;
      el.domainInput.value = '';
      renderState();
      const relCount = Array.isArray(res.relatedDomains) ? res.relatedDomains.length : 0;
      if (res.existed) {
        showToast(`${res.domain} уже в списке`);
      } else {
        showToast(relCount > 0 ? `Добавлен ${res.domain} (+${relCount} CDN)` : `Добавлен ${res.domain}`);
      }
      if (!res.fromBundle) {
        discoverAndAttachCdns(res.domain, { silentIfEmpty: true });
      }
    } else {
      el.domainHint.className = 'helper-text is-error';
      el.domainHint.textContent = res?.error || 'Не удалось добавить домен';
    }
  });

  el.transportSelect.addEventListener('change', async () => {
    const mode = el.transportSelect.value;
    const res = await sendBg({
      type: 'UPDATE_SETTINGS',
      settings: { transportMode: mode },
    });
    if (res?.ok) {
      currentState = res.state;
      renderState();
    }
    await applyBridgeTransportSwitch(mode);
  });

  if (el.addEndpointBtn) {
    el.addEndpointBtn.addEventListener('click', async () => {
      await addCustomEndpointFromInput();
    });
  }

  if (el.customEndpointInput) {
    el.customEndpointInput.addEventListener('keydown', async (evt) => {
      if (evt.key === 'Enter') {
        evt.preventDefault();
        await addCustomEndpointFromInput();
      }
    });
  }

  el.saveSettingsBtn.addEventListener('click', async () => {
    await saveAllSettings('Настройки сохранены');
  });

  el.saveGithubBtn.addEventListener('click', async () => {
    await saveAllSettings('Ссылка GitHub сохранена');
  });

  el.autoUpdateCheckbox.addEventListener('change', async () => {
    await saveAllSettings(el.autoUpdateCheckbox.checked ? 'Автопроверка включена' : 'Автопроверка выключена');
  });

  el.updateIntervalSelect.addEventListener('change', async () => {
    await saveAllSettings('Интервал сохранён');
  });

  el.checkUpdatesBtn.addEventListener('click', async () => {
    const rawGithub = el.githubUrlInput.value.trim();
    if (rawGithub && parseGitHubRepoUrl(rawGithub)) {
      const saved = await sendBg({
        type: 'UPDATE_SETTINGS',
        settings: { githubUrl: parseGitHubRepoUrl(rawGithub).cleanUrl },
      });
      if (saved?.ok) currentState = saved.state;
    }

    el.checkUpdatesBtn.disabled = true;
    el.updateStatusText.textContent = 'Проверка...';
    try {
      const res = await sendBg({ type: 'CHECK_UPDATES' });
      if (res?.ok) {
        currentState = res.state;
        renderState();
        showToast(res.updateInfo?.message || 'Проверка завершена');
      }
    } finally {
      el.checkUpdatesBtn.disabled = false;
    }
  });

  el.exportRulesBtn.addEventListener('click', () => {
    if (!currentState) return;
    const payload = {
      version: APP_VERSION,
      customRules: currentState.customRules || [],
      customEndpoint: currentState.customEndpoint || '',
      customEndpoints: currentState.customEndpoints || [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prywarp-bridge-sites.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Список экспортирован');
  });

  el.importRulesBtn.addEventListener('click', () => {
    el.importFileInput.click();
  });

  el.importFileInput.addEventListener('change', async () => {
    const file = el.importFileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.customRules;
      if (!Array.isArray(list)) {
        showToast('Неверный формат JSON');
        return;
      }
      const res = await sendBg({ type: 'IMPORT_RULES', rules: list });
      if (res?.ok) {
        currentState = res.state;
        if (Array.isArray(parsed?.customEndpoints) && parsed.customEndpoints.length > 0) {
          const validEps = parsed.customEndpoints
            .map((x) => normalizeCustomEndpointInput(x))
            .filter((x) => x && isValidCustomEndpoint(x));
          const mergedEps = Array.from(
            new Set([...(currentState.customEndpoints || []), ...validEps])
          ).slice(0, MAX_CUSTOM_ENDPOINTS);
          const epRes = await sendBg({
            type: 'UPDATE_SETTINGS',
            settings: { customEndpoints: mergedEps },
          });
          if (epRes?.ok) currentState = epRes.state;
        }
        renderState();
        showToast(`Импортировано: ${res.added}`);
      }
    } catch {
      showToast('Ошибка чтения файла');
    } finally {
      el.importFileInput.value = '';
    }
  });
}

async function init() {
  bindEvents();
  const res = await sendBg({ type: 'GET_STATE' });
  if (res?.ok && res.state) {
    currentState = res.state;
    proxyConflict = Boolean(res.proxyControl?.conflict);
  } else {
    currentState = await loadState();
  }
  await detectCurrentTab();
  renderState();
  await pollBridgeStatus();

  // Auto-refresh live bridge status every 2.5s while popup is open
  pollTimer = setInterval(() => {
    if (!bridgeActionInFlight) {
      pollBridgeStatus();
    }
  }, 2500);
}

window.addEventListener('pagehide', () => {
  if (pollTimer) clearInterval(pollTimer);
  if (el.customEndpointInput && currentState) {
    const cleaned = normalizeCustomEndpointInput(el.customEndpointInput.value);
    if (cleaned && isValidCustomEndpoint(cleaned)) {
      const prevList = Array.isArray(currentState.customEndpoints) ? currentState.customEndpoints : [];
      const nextList = prevList.includes(cleaned)
        ? prevList
        : [...prevList, cleaned].slice(0, MAX_CUSTOM_ENDPOINTS);
      try {
        extApi?.runtime?.sendMessage?.({
          type: 'UPDATE_SETTINGS',
          settings: { customEndpoint: cleaned, customEndpoints: nextList },
        });
      } catch {
        // ignore pagehide messaging errors
      }
      try {
        fetch(`${getApiBase()}/api/endpoint`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: cleaned }),
          keepalive: true,
        }).catch(() => {});
      } catch {
        // ignore pagehide fetch errors
      }
    }
  }
});

init();

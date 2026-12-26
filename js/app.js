(function () {
  'use strict';

  const DICT = window.QELION_DICT || { en: {} };
  const STORAGE_THEME = 'qelion_web_theme';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAX_WARN_BYTES = 250 * 1024 * 1024;

  let currentTheme = readStorage(STORAGE_THEME) === 'dark' ? 'dark' : 'light';
  let currentFilter = 'all';
  let manifestData = normalizeManifest(window.QELION_MANIFEST);
  let manifestError = false;
  let verifyState = { kind: 'idle', hash: '', payload: null };
  let toastTimer = null;

  function normalizeManifest(raw) {
    if (raw && Array.isArray(raw.platforms) && raw.platforms.length > 0) return raw;
    return null;
  }

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* ignore quota/private mode errors */
    }
  }

  function t(key, vars) {
    let text = (DICT.en && DICT.en[key]) !== undefined ? DICT.en[key] : key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else {
        node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child === null || child === undefined || child === false) continue;
      node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  function svgIcon(name, cls = '') {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    if (cls) svg.setAttribute('class', cls);

    const filled = {
      windows: [
        'M3 5.2L10.8 4.1v7.1H3z',
        'M12.2 3.9L21 2.7v8.5h-8.8z',
        'M3 12.8h7.8v7.1L3 18.8z',
        'M12.2 12.8H21v8.5l-8.8-1.2z',
      ],
    };

    const stroked = {
      android: [
        'M5.5 14a6.5 6.5 0 0 1 13 0v1H5.5z',
        'M8.2 7.2L6.5 4.8',
        'M15.8 7.2l1.7-2.4',
        'M9.6 11.4h.01',
        'M14.4 11.4h.01',
        'M6 17h12',
      ],
      chrome: [
        'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
        'M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z',
        'M12 8.2h9.2',
        'M8.7 13.9L4.1 6',
        'M15.3 13.9l-4.6 7.9',
      ],
      firefox: [
        'M12 3a9 9 0 1 0 9 9',
        'M12 3c2.4 0 4.5 1.4 5.5 3.4-.8-.3-1.8-.3-2.7.2',
        'M12 8.2a3.8 3.8 0 1 0 3.8 3.8',
        'M17.5 6.4c2.1 1.6 3.5 3.8 3.5 5.6',
      ],
      linux: [
        'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
        'M7 9.5l3 2.5-3 2.5',
        'M12.5 14.5h4',
      ],
      ios: [
        'M7 2.5h10a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z',
        'M10 5.5h4',
        'M11 18.5h2',
      ],
      check: ['M20 6L9 17l-5-5'],
      alert: ['M12 9v4', 'M12 17h.01', 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'],
      xcircle: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M15 9l-6 6', 'M9 9l6 6'],
      clock: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M12 6v6l4 2'],
      download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
      copy: ['M9 9h10v10H9z', 'M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1'],
      sun: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 2v2', 'M12 20v2', 'M4.93 4.93l1.41 1.41', 'M17.66 17.66l1.41 1.41', 'M2 12h2', 'M20 12h2', 'M6.34 17.66l-1.41 1.41', 'M19.07 4.93l-1.41 1.41'],
      moon: ['M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'],
      shield: ['M12 2l8 4v6c0 5-3.4 9.7-8 11-4.6-1.3-8-6-8-11V6l8-4z', 'M9 12l2 2 4-4'],
      upload: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M17 8l-5-5-5 5', 'M12 3v12'],
      key: ['M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4'],
      globe: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M2 12h20', 'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'],
      lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
    };

    if (filled[name]) {
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('stroke', 'none');
      for (const d of filled[name]) {
        const p = document.createElementNS(SVG_NS, 'path');
        p.setAttribute('d', d);
        svg.append(p);
      }
      return svg;
    }

    for (const d of stroked[name] || stroked.globe) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.append(p);
    }
    return svg;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '—';
    const mib = bytes / (1024 * 1024);
    if (mib >= 1) return `${mib.toFixed(2)} MiB`;
    return `${(bytes / 1024).toFixed(0)} KiB`;
  }

  function showToast(msg) {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = msg;
    node.classList.add('is-visible');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      node.classList.remove('is-visible');
    }, 3000);
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      try {
        const ok = document.execCommand('copy');
        showToast(ok ? successMsg : t('copyFailed'));
      } catch {
        showToast(t('copyFailed'));
      } finally {
        ta.remove();
      }
    }
  }

  function detectOs() {
    const uaData = navigator.userAgentData;
    const plat = (uaData?.platform || navigator.platform || '').toLowerCase();
    const ua = (navigator.userAgent || '').toLowerCase();
    if (/android/.test(ua)) return 'android';
    if (/iphone|ipad|ipod/.test(ua) || (plat === 'macintel' && navigator.maxTouchPoints > 1)) return 'ios';
    if (/win/.test(plat) || /windows/.test(ua)) return 'windows';
    if (/linux/.test(plat) || /linux/.test(ua)) return 'linux';
    return 'other';
  }

  function applyTheme(theme) {
    currentTheme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', currentTheme);
    writeStorage(STORAGE_THEME, currentTheme);

    const btn = document.getElementById('btn-theme');
    if (btn) {
      btn.replaceChildren(svgIcon(currentTheme === 'dark' ? 'sun' : 'moon'));
      const label = currentTheme === 'dark' ? t('themeToLight') : t('themeToDark');
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    }
  }

  function updateFilterCounts() {
    const counts = { all: 0, desktop: 0, mobile: 0, extensions: 0 };
    if (manifestData && Array.isArray(manifestData.platforms)) {
      counts.all = manifestData.platforms.length;
      for (const p of manifestData.platforms) {
        if (counts[p.category] !== undefined) counts[p.category] += 1;
      }
    }
    const labelMap = {
      all: t('filterAll'),
      desktop: t('filterDesktop'),
      mobile: t('filterMobile'),
      extensions: t('filterExtensions'),
    };
    document.querySelectorAll('#platform-filters [role="tab"]').forEach((btn) => {
      const filter = btn.getAttribute('data-filter') || 'all';
      const base = labelMap[filter] || filter;
      if (counts.all > 0 && counts[filter] !== undefined) {
        btn.replaceChildren(
          document.createTextNode(`${base} `),
          el('span', { class: 'tab-count tabular', text: String(counts[filter]) }),
        );
      } else {
        btn.textContent = base;
      }
    });
  }

  function applyStaticI18n() {
    document.documentElement.lang = 'en';

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (key) node.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
      const key = node.getAttribute('data-i18n-placeholder');
      if (key) node.setAttribute('placeholder', t(key));
    });

    applyTheme(currentTheme);
    updateMenuButtonAria();
    updateFilterCounts();
    updateHashCounter();
    renderHeroCta();
    renderDownloads();
    renderStatusTable();
    renderMirrors();
    renderVerifyResult();
  }

  function updateMenuButtonAria() {
    const toggle = document.getElementById('btn-menu');
    const drawer = document.getElementById('mobile-drawer');
    if (!toggle || !drawer) return;
    const open = drawer.classList.contains('is-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? t('menuClose') : t('menuOpen'));
  }

  function statusBadge(status) {
    const map = {
      available: { cls: 'is-ok', icon: 'check', label: 'statusAvailable' },
      live: { cls: 'is-ok', icon: 'check', label: 'statusLive' },
      beta: { cls: 'is-warn', icon: 'clock', label: 'statusBeta' },
      'local-bridge': { cls: 'is-warn', icon: 'alert', label: 'statusLocalBridge' },
      preview: { cls: 'is-warn', icon: 'linux', label: 'statusPreview' },
      planned: { cls: '', icon: 'clock', label: 'statusPlanned' },
    };
    const meta = map[status] || map.planned;
    return el('span', { class: `status-pill ${meta.cls}` }, [svgIcon(meta.icon), t(meta.label)]);
  }

  function platformIconName(id) {
    if (id === 'windows-tauri' || id === 'windows-legacy') return 'windows';
    if (id === 'android') return 'android';
    if (id === 'chrome') return 'chrome';
    if (id === 'firefox') return 'firefox';
    if (id === 'linux') return 'linux';
    if (id === 'ios') return 'ios';
    return 'globe';
  }

  function renderHeroCta() {
    const cta = document.getElementById('hero-primary-cta');
    const meta = document.getElementById('hero-os-meta');
    if (!cta || !meta) return;

    const os = detectOs();
    if (os === 'windows') {
      const winPlat = manifestData?.platforms?.find((p) => p.id === 'windows-tauri');
      const primaryArt = winPlat?.artifacts?.find((a) => a.primary);
      const href = primaryArt
        ? `${manifestData.downloadBaseUrl}/${encodeURIComponent(primaryArt.file)}`
        : '#downloads';
      cta.setAttribute('href', href);
      cta.replaceChildren(svgIcon('download'), t('heroCtaWindows'));
      meta.textContent = t('heroMetaDetectedWin');
    } else if (os === 'android') {
      cta.setAttribute('href', '#downloads');
      cta.replaceChildren(svgIcon('android'), t('heroCtaAndroid'));
      meta.textContent = t('heroMetaDetectedAndroid');
    } else if (os === 'linux') {
      cta.setAttribute('href', '#downloads');
      cta.replaceChildren(svgIcon('linux'), t('heroCtaLinux'));
      meta.textContent = t('heroMetaDetectedLinux');
    } else if (os === 'ios') {
      cta.setAttribute('href', '#status');
      cta.replaceChildren(svgIcon('ios'), t('heroCtaIos'));
      meta.textContent = t('heroMetaDetectedIos');
    } else {
      cta.setAttribute('href', '#downloads');
      cta.replaceChildren(svgIcon('download'), t('heroCtaAll'));
      meta.textContent = t('heroMetaDetectedOther');
    }
  }

  function renderDownloads() {
    const list = document.getElementById('download-list');
    const metaEl = document.getElementById('release-meta');
    if (!list) return;

    if (!manifestData && !manifestError) {
      list.replaceChildren(el('div', { class: 'state-panel' }, [el('p', { text: t('loadingManifest') })]));
      if (metaEl) metaEl.textContent = '';
      return;
    }

    if (manifestError && !manifestData) {
      list.replaceChildren(
        el('div', { class: 'state-panel' }, [
          el('p', { text: t('manifestError') }),
          el('button', {
            type: 'button',
            class: 'btn btn-secondary btn-sm',
            text: t('manifestRetry'),
            onClick: () => void loadManifest(),
          }),
        ]),
      );
      if (metaEl) metaEl.textContent = '';
      return;
    }

    if (metaEl) {
      metaEl.replaceChildren(
        document.createTextNode(`${t('releaseMetaLabel')}: `),
        el('span', { class: 'tabular mono-inline', text: manifestData.releaseTag }),
        document.createTextNode(` · ${t('updatedLabel')}: `),
        el('span', { class: 'tabular mono-inline', text: manifestData.updatedAt }),
      );
    }

    const items = manifestData.platforms.filter(
      (p) => currentFilter === 'all' || p.category === currentFilter,
    );

    if (items.length === 0) {
      list.replaceChildren(el('div', { class: 'state-panel' }, [el('p', { text: t('emptyFilter') })]));
      return;
    }

    const nodes = items.map((plat) => {
      const isFlagship = plat.id === 'windows-tauri';
      const head = el('div', { class: 'plat-head' }, [
        el('div', { class: 'plat-title-group' }, [
          el('span', { class: 'plat-glyph', 'aria-hidden': 'true' }, [svgIcon(platformIconName(plat.id))]),
          el('div', { class: 'plat-heading-copy' }, [
            el('h3', { text: t(plat.titleKey) }),
            el('p', { text: t(plat.descKey) }),
          ]),
        ]),
        el('div', { class: 'plat-badges' }, [
          el('span', { class: 'status-pill tabular', text: `v${plat.version}` }),
          statusBadge(plat.status),
        ]),
      ]);

      const body = [];

      if (plat.artifacts && plat.artifacts.length > 0) {
        const rowsWrap = el('div', { class: 'artifact-rows' });
        for (const art of plat.artifacts) {
          const dlUrl = `${manifestData.downloadBaseUrl}/${encodeURIComponent(art.file)}`;
          const metaParts = [
            el('span', { class: 'meta-chip tabular', text: formatBytes(art.bytes) }),
            el('span', { class: 'mono-file', text: art.file }),
            el('span', { text: t(plat.reqKey) }),
          ];
          if (art.playOnly) metaParts.push(el('span', { class: 'meta-note', text: t('playOnlyNote') }));
          else if (art.signed === false) metaParts.push(el('span', { class: 'meta-note', text: t('unsignedNote') }));

          const row = el('div', { class: `artifact-row${art.primary ? ' is-primary' : ''}` }, [
            el('div', { class: 'artifact-info' }, [
              el('span', { class: 'artifact-title', text: t(art.labelKey) }),
              el('div', { class: 'artifact-meta' }, metaParts),
              el('div', { class: 'hash-strip' }, [
                el('span', { class: 'hash-label', text: 'SHA-256' }),
                el('code', { class: 'hash-text tabular', text: art.sha256 }),
              ]),
            ]),
            el('div', { class: 'artifact-actions' }, [
              el('button', {
                type: 'button',
                class: 'btn btn-secondary btn-sm',
                onClick: () => void copyText(art.sha256, t('copiedHash')),
              }, [svgIcon('copy'), t('copyHashBtn')]),
              el('a', {
                class: `btn btn-sm ${art.primary ? 'btn-primary' : 'btn-secondary'}`,
                href: dlUrl,
                rel: 'noopener noreferrer',
              }, [svgIcon('download'), t('downloadBtn')]),
            ]),
          ]);
          rowsWrap.append(row);
        }
        body.push(rowsWrap);
      }

      if (plat.pendingNoteKey) {
        body.push(el('div', { class: 'note-box', text: t(plat.pendingNoteKey) }));
      }

      return el('article', { class: `plat-card${isFlagship ? ' is-flagship' : ''}` }, [head, ...body]);
    });

    list.replaceChildren(...nodes);
  }

  function renderStatusTable() {
    const tbody = document.getElementById('status-tbody');
    if (!tbody) return;
    if (manifestError && !manifestData) {
      tbody.replaceChildren(
        el('tr', {}, [el('td', { colspan: '4', text: t('manifestError') })]),
      );
      return;
    }
    if (!manifestData?.platforms) {
      tbody.replaceChildren(
        el('tr', {}, [el('td', { colspan: '4', text: t('loadingManifest') })]),
      );
      return;
    }

    const copyMap = {
      'windows-tauri': { label: 'Windows (Tauri v2)', ready: 'statWinReady', next: 'statWinNext' },
      android: { label: 'Android', ready: 'statAndroidReady', next: 'statAndroidNext' },
      chrome: { label: 'Chrome / Edge / Brave', ready: 'statChromeReady', next: 'statChromeNext' },
      firefox: { label: 'Firefox', ready: 'statFirefoxReady', next: 'statFirefoxNext' },
      linux: { label: 'Linux', ready: 'statLinuxReady', next: 'statLinuxNext' },
      ios: { label: 'iOS', ready: 'statIosReady', next: 'statIosNext' },
    };

    const rows = manifestData.platforms
      .filter((p) => copyMap[p.id])
      .map((p) => {
        const m = copyMap[p.id];
        return el('tr', {}, [
          el('td', {}, [
            el('div', { class: 'table-platform-cell' }, [
              svgIcon(platformIconName(p.id)),
              el('strong', { text: m.label }),
            ]),
          ]),
          el('td', {}, [statusBadge(p.status)]),
          el('td', { text: t(m.ready) }),
          el('td', { text: t(m.next) }),
        ]);
      });

    tbody.replaceChildren(...rows);
  }

  function renderMirrors() {
    const wrap = document.getElementById('mirror-list');
    if (!wrap || !manifestData) return;

    const rows = manifestData.mirrors.map((m) => {
      const valNode = m.value
        ? el('span', { class: 'mirror-value', text: m.value })
        : el('span', { class: 'mirror-value', text: t('pendingSlot') });

      const actions = m.value
        ? el('button', {
            type: 'button',
            class: 'btn btn-secondary btn-sm',
            onClick: () => void copyText(m.value, t('copiedValue')),
          }, [svgIcon('copy'), t('copyHostBtn')])
        : null;

      return el('div', { class: 'mirror-row' }, [
        el('div', { class: 'mirror-info' }, [
          el('div', { class: 'mirror-title-row' }, [
            el('strong', { text: t(m.labelKey) }),
            statusBadge(m.status),
          ]),
          valNode,
        ]),
        actions,
      ]);
    });

    wrap.replaceChildren(...rows);
  }

  function updateFilterTabs(nextFilter) {
    currentFilter = nextFilter;
    document.querySelectorAll('#platform-filters [role="tab"]').forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn.getAttribute('data-filter') === nextFilter));
    });
    renderDownloads();
  }

  function updateHashCounter() {
    const input = document.getElementById('hash-input');
    const counter = document.getElementById('hash-counter');
    if (!input || !counter) return;
    const raw = input.value.trim();
    counter.className = 'hash-counter tabular';
    if (!raw) {
      counter.textContent = t('hashCounterIdle', { n: 0 });
      return;
    }
    const validChars = /^[0-9a-fA-F]+$/.test(raw);
    if (!validChars) {
      counter.classList.add('is-warn');
      counter.textContent = t('hashCounterInvalid', { n: raw.length });
    } else if (raw.length === 64) {
      counter.classList.add('is-ok');
      counter.textContent = t('hashCounterValid', { n: 64 });
    } else {
      counter.textContent = t('hashCounterIdle', { n: raw.length });
    }
  }

  function renderVerifyResult() {
    const box = document.getElementById('verify-result');
    if (!box) return;

    box.className = 'verify-result';
    const nodes = [];

    if (verifyState.kind === 'idle') {
      nodes.push(el('p', { text: t('verifyIdle') }));
    } else if (verifyState.kind === 'busy') {
      nodes.push(el('div', { class: 'verify-result-head' }, [svgIcon('clock'), t('verifyBusy')]));
      if (verifyState.payload?.warnLarge) {
        nodes.push(el('p', { text: t('verifyLargeWarn') }));
      }
    } else if (verifyState.kind === 'no-crypto') {
      box.classList.add('is-warn');
      nodes.push(el('div', { class: 'verify-result-head' }, [svgIcon('alert'), t('verifyNoCrypto')]));
    } else if (verifyState.kind === 'error') {
      box.classList.add('is-err');
      nodes.push(el('div', { class: 'verify-result-head' }, [svgIcon('xcircle'), t('verifyError')]));
    } else if (verifyState.kind === 'invalid-hex') {
      box.classList.add('is-warn');
      nodes.push(el('div', { class: 'verify-result-head' }, [svgIcon('alert'), t('verifyInvalidHex')]));
    } else if (verifyState.kind === 'match-manifest') {
      box.classList.add('is-ok');
      nodes.push(el('div', { class: 'verify-result-head' }, [svgIcon('check'), t('verifyMatchManifest')]));
      nodes.push(el('p', {
        text: t('verifyMatchManifestBody', {
          file: verifyState.payload.file,
          platform: verifyState.payload.platform,
          version: verifyState.payload.version,
        }),
      }));
      nodes.push(el('p', { class: 'mono tabular', text: verifyState.hash }));
    } else if (verifyState.kind === 'match-manual') {
      box.classList.add('is-ok');
      nodes.push(el('div', { class: 'verify-result-head' }, [svgIcon('check'), t('verifyMatchManual')]));
      nodes.push(el('p', { text: t('verifyMatchManualBody') }));
      nodes.push(el('p', { class: 'mono tabular', text: verifyState.hash }));
    } else if (verifyState.kind === 'mismatch-manual') {
      box.classList.add('is-err');
      nodes.push(el('div', { class: 'verify-result-head' }, [svgIcon('xcircle'), t('verifyMismatch')]));
      nodes.push(el('p', { text: t('verifyMismatchManualBody') }));
      nodes.push(el('p', { class: 'mono tabular', text: verifyState.hash }));
    } else if (verifyState.kind === 'unknown') {
      box.classList.add('is-warn');
      nodes.push(el('div', { class: 'verify-result-head' }, [svgIcon('alert'), t('verifyUnknown')]));
      nodes.push(el('p', { text: t('verifyUnknownBody') }));
      nodes.push(el('p', { class: 'mono tabular', text: verifyState.hash }));
    }

    box.replaceChildren(...nodes);
  }

  function evaluateDigest(hex) {
    const manualInput = document.getElementById('hash-input');
    const rawManual = (manualInput?.value || '').trim().toUpperCase();

    if (rawManual) {
      if (!/^[0-9A-F]{64}$/.test(rawManual)) {
        verifyState = { kind: 'invalid-hex', hash: hex, payload: null };
        renderVerifyResult();
        return;
      }
      verifyState = {
        kind: rawManual === hex ? 'match-manual' : 'mismatch-manual',
        hash: hex,
        payload: null,
      };
      renderVerifyResult();
      return;
    }

    if (manifestData?.platforms) {
      for (const plat of manifestData.platforms) {
        for (const art of plat.artifacts || []) {
          if (String(art.sha256 || '').toUpperCase() === hex) {
            verifyState = {
              kind: 'match-manifest',
              hash: hex,
              payload: { file: art.file, platform: t(plat.titleKey), version: plat.version },
            };
            renderVerifyResult();
            return;
          }
        }
      }
    }

    verifyState = { kind: 'unknown', hash: hex, payload: null };
    renderVerifyResult();
  }

  async function handleVerifyFile(file) {
    if (!file) return;
    if (!window.crypto?.subtle) {
      verifyState = { kind: 'no-crypto', hash: '', payload: null };
      renderVerifyResult();
      return;
    }

    const warnLarge = file.size > MAX_WARN_BYTES;
    verifyState = { kind: 'busy', hash: '', payload: { warnLarge } };
    renderVerifyResult();

    try {
      const buffer = await file.arrayBuffer();
      const digest = await window.crypto.subtle.digest('SHA-256', buffer);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      evaluateDigest(hex);
    } catch {
      verifyState = { kind: 'error', hash: '', payload: null };
      renderVerifyResult();
    }
  }

  async function loadManifest() {
    if (window.location.protocol === 'file:' && manifestData) {
      manifestError = false;
      updateFilterCounts();
      renderHeroCta();
      renderDownloads();
      renderStatusTable();
      renderMirrors();
      return;
    }

    if (!manifestData) {
      manifestError = false;
      renderDownloads();
    }

    try {
      const res = await fetch('./data/downloads.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const valid = normalizeManifest(data);
      if (!valid) throw new Error('Invalid manifest');
      manifestData = valid;
      manifestError = false;
      updateFilterCounts();
      renderHeroCta();
      renderDownloads();
      renderStatusTable();
      renderMirrors();
      if (verifyState.hash) evaluateDigest(verifyState.hash);
    } catch {
      if (!manifestData) {
        manifestError = true;
        renderDownloads();
        renderStatusTable();
      }
    }
  }

  function setupScrollSpy() {
    const links = Array.from(document.querySelectorAll('.nav-links a[href^="#"], .mobile-nav-list a[href^="#"]'));
    const setActive = (activeId) => {
      links.forEach((a) => {
        if (activeId && a.getAttribute('href') === `#${activeId}`) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    };

    const ids = Array.from(new Set(links.map((a) => a.getAttribute('href').slice(1))));
    const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
    const hero = document.getElementById('top');
    if (sections.length === 0) return;

    window.addEventListener(
      'scroll',
      () => {
        if (window.scrollY < 160) setActive(null);
      },
      { passive: true },
    );

    if (!('IntersectionObserver' in window)) return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 160) {
          setActive(null);
          return;
        }
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length === 0) return;
        const topId = visible[0].target.id;
        setActive(topId === 'top' ? null : topId);
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] },
    );

    if (hero) obs.observe(hero);
    sections.forEach((sec) => obs.observe(sec));
  }

  function wireEvents() {
    document.getElementById('btn-theme')?.addEventListener('click', () => {
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
    });

    const menuBtn = document.getElementById('btn-menu');
    const drawer = document.getElementById('mobile-drawer');
    menuBtn?.addEventListener('click', () => {
      if (!drawer) return;
      drawer.classList.toggle('is-open');
      updateMenuButtonAria();
    });
    drawer?.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        drawer.classList.remove('is-open');
        updateMenuButtonAria();
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer?.classList.contains('is-open')) {
        drawer.classList.remove('is-open');
        updateMenuButtonAria();
        menuBtn?.focus();
      }
    });

    document.querySelectorAll('#platform-filters [role="tab"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateFilterTabs(btn.getAttribute('data-filter') || 'all');
      });
    });

    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-verify');
    const pickBtn = document.getElementById('btn-pick-file');
    const clearBtn = document.getElementById('btn-clear-verify');
    const hashInput = document.getElementById('hash-input');

    pickBtn?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) void handleVerifyFile(file);
    });

    clearBtn?.addEventListener('click', () => {
      if (fileInput) fileInput.value = '';
      if (hashInput) hashInput.value = '';
      verifyState = { kind: 'idle', hash: '', payload: null };
      updateHashCounter();
      renderVerifyResult();
    });

    hashInput?.addEventListener('input', () => {
      updateHashCounter();
      if (verifyState.hash) evaluateDigest(verifyState.hash);
    });

    if (dropZone) {
      ['dragenter', 'dragover'].forEach((evt) => {
        dropZone.addEventListener(evt, (e) => {
          e.preventDefault();
          dropZone.classList.add('is-dragover');
        });
      });
      ['dragleave', 'drop'].forEach((evt) => {
        dropZone.addEventListener(evt, (e) => {
          e.preventDefault();
          dropZone.classList.remove('is-dragover');
        });
      });
      dropZone.addEventListener('drop', (e) => {
        const file = e.dataTransfer?.files?.[0];
        if (file) void handleVerifyFile(file);
      });
    }
  }

  wireEvents();
  applyStaticI18n();
  setupScrollSpy();
  void loadManifest();
})();

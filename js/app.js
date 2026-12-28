(() => {
  'use strict';

  const RELEASES_API = 'https://api.github.com/repos/unsnu-hash/qelion-releases/releases/latest';
  const RELEASES_BASE = 'https://github.com/unsnu-hash/qelion-releases/releases/download';

  const state = {
    lang: readPref('qelion_portal_lang', 'en') === 'fa' ? 'fa' : 'en',
    theme: readPref('qelion_portal_theme', 'dark') === 'light' ? 'light' : 'dark',
    tab: 'ps',
    tag: 'v2.0.0',
    date: '2026-12-28',
    winExe: {
      name: 'Qelion.VPN_2.0.0_x64-setup.exe',
      bytes: 6227233,
      sha256: '9e4d8b67703a2c31515a244c306fe7cb06322a710524510b15b18e83412701c6',
      url: `${RELEASES_BASE}/v2.0.0/Qelion.VPN_2.0.0_x64-setup.exe`,
    },
    winMsi: {
      name: 'Qelion.VPN_2.0.0_x64_en-US.msi',
      bytes: 8224768,
      sha256: 'ab01c0d45dd7562fffbb5f1e99fd1e86b360520db4415de41bf7f5bbb3671010',
      url: `${RELEASES_BASE}/v2.0.0/Qelion.VPN_2.0.0_x64_en-US.msi`,
    },
    winZip: {
      name: 'QelionVPN-2.0.0-Portable-x64.zip',
      bytes: 7717406,
      sha256: '1199bcb8021e621b64489a187931110d6e60ea9d7eab27bad02dad0938e5f5d2',
      url: `${RELEASES_BASE}/v2.0.0/QelionVPN-2.0.0-Portable-x64.zip`,
    },
    androidApk: {
      name: 'QelionVPN-2.0.0-android.apk',
      bytes: 10654260,
      sha256: '3bbf455a2c96e7fb3c19ce8b54515c69cd2c996a00f708f77b8a904b3d178361',
      url: `${RELEASES_BASE}/v2.0.0/QelionVPN-2.0.0-android.apk`,
    },
  };

  function readPref(key, fallback) {
    try {
      return window.localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  }

  function savePref(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* ignore */
    }
  }

  function fmtMB(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '—';
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function isAndroidDevice() {
    return /android/i.test(navigator.userAgent || '');
  }

  function getStrings() {
    const dict = window.QELION_I18N || {};
    return dict[state.lang] || dict.en || {};
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
  }

  function applyLang() {
    const t = getStrings();
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'fa' ? 'rtl' : 'ltr';
    const langBtn = document.getElementById('btn-lang');
    if (langBtn) langBtn.textContent = state.lang === 'fa' ? 'EN' : 'FA';

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && typeof t[key] === 'string') {
        el.textContent = t[key];
      }
    });
    renderDynamicData();
  }

  function renderDynamicData() {
    const t = getStrings();
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    const setHref = (id, url) => {
      const el = document.getElementById(id);
      if (el && url) el.setAttribute('href', url);
    };

    setText('hero-tag', state.tag.toUpperCase());
    setText('hero-date', state.date);

    const onAndroid = isAndroidDevice();
    setHref('hero-primary-btn', onAndroid ? state.androidApk.url : state.winExe.url);
    const heroLabel = document.getElementById('hero-primary-label');
    if (heroLabel) {
      heroLabel.textContent = onAndroid
        ? typeof t.heroBtnAndroid === 'function'
          ? t.heroBtnAndroid(state.tag)
          : `Download Android (${state.tag})`
        : typeof t.heroBtnWin === 'function'
          ? t.heroBtnWin(state.tag)
          : `Download Windows (${state.tag})`;
    }

    setHref('win-exe-link', state.winExe.url);
    setHref('win-msi-link', state.winMsi.url);
    setHref('win-zip-link', state.winZip.url);
    setHref('android-apk-link', state.androidApk.url);

    setText('win-size', fmtMB(state.winExe.bytes));
    setText('win-msi-size', fmtMB(state.winMsi.bytes));
    setText('win-zip-size', fmtMB(state.winZip.bytes));
    setText('android-size', fmtMB(state.androidApk.bytes));

    const winHashEl = document.getElementById('win-hash');
    if (winHashEl) {
      winHashEl.textContent = `${state.winExe.sha256.slice(0, 32)}...`;
      winHashEl.title = state.winExe.sha256;
    }
    const androidHashEl = document.getElementById('android-hash');
    if (androidHashEl) {
      androidHashEl.textContent = `${state.androidApk.sha256.slice(0, 32)}...`;
      androidHashEl.title = state.androidApk.sha256;
    }

    renderVerifyPane();
  }

  function currentVerifyCmd() {
    if (state.tab === 'sh') {
      return `sha256sum ${state.winExe.name} ${state.androidApk.name}`;
    }
    return `Get-FileHash .\\${state.winExe.name} -Algorithm SHA256`;
  }

  function renderVerifyPane() {
    const cmdPane = document.getElementById('verify-cmd-pane');
    const localPane = document.getElementById('verify-local-pane');
    if (state.tab === 'local') {
      if (cmdPane) cmdPane.hidden = true;
      if (localPane) localPane.hidden = false;
    } else {
      if (cmdPane) cmdPane.hidden = false;
      if (localPane) localPane.hidden = true;
      const cmdEl = document.getElementById('verify-cmd');
      if (cmdEl) cmdEl.textContent = currentVerifyCmd();
    }
  }

  function hydrateFromManifestObject(manifest) {
    if (!manifest || !Array.isArray(manifest.platforms)) return;
    if (manifest.releaseTag) state.tag = manifest.releaseTag;
    if (manifest.updatedAt) state.date = manifest.updatedAt;
    const base = (manifest.downloadBaseUrl || `${RELEASES_BASE}/${state.tag}`).replace(/\/+$/, '');

    const win = manifest.platforms.find((p) => p.id === 'windows-tauri');
    const android = manifest.platforms.find((p) => p.id === 'android');
    const applyArt = (slot, art) => {
      if (!art) return;
      slot.name = art.file || slot.name;
      if (art.bytes > 0) slot.bytes = art.bytes;
      if (art.sha256) slot.sha256 = String(art.sha256).toLowerCase();
      slot.url = `${base}/${art.file}`;
    };
    if (win && Array.isArray(win.artifacts)) {
      applyArt(state.winExe, win.artifacts.find((a) => a.id === 'win-nsis'));
      applyArt(state.winMsi, win.artifacts.find((a) => a.id === 'win-msi'));
      applyArt(state.winZip, win.artifacts.find((a) => a.id === 'win-portable'));
    }
    if (android && Array.isArray(android.artifacts)) {
      applyArt(state.androidApk, android.artifacts.find((a) => a.id === 'android-apk'));
    }
  }

  async function hydrateFromLocalAndGitHub() {
    if (window.QELION_MANIFEST) {
      hydrateFromManifestObject(window.QELION_MANIFEST);
      renderDynamicData();
    }
    try {
      const resp = await fetch('./data/downloads.json', { cache: 'no-store' });
      if (resp.ok) {
        hydrateFromManifestObject(await resp.json());
        renderDynamicData();
      }
    } catch {
      /* keep embedded manifest */
    }
    try {
      const resp = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
      if (!resp.ok) return;
      const rel = await resp.json();
      if (rel.tag_name) state.tag = rel.tag_name;
      if (typeof rel.published_at === 'string' && rel.published_at.length >= 10) {
        const ghDate = rel.published_at.slice(0, 10);
        if (ghDate > state.date) state.date = ghDate;
      }
      if (Array.isArray(rel.assets)) {
        const updateFromAsset = (slot, asset) => {
          if (!asset) return;
          slot.name = asset.name;
          if (asset.size > 0) slot.bytes = asset.size;
          if (asset.browser_download_url) slot.url = asset.browser_download_url;
          if (typeof asset.digest === 'string' && asset.digest.startsWith('sha256:')) {
            slot.sha256 = asset.digest.slice(7).toLowerCase();
          }
        };
        updateFromAsset(state.winExe, rel.assets.find((a) => a.name.endsWith('-setup.exe')));
        updateFromAsset(state.winMsi, rel.assets.find((a) => a.name.endsWith('.msi')));
        updateFromAsset(state.winZip, rel.assets.find((a) => /Portable-x64\.zip$/i.test(a.name)));
        updateFromAsset(state.androidApk, rel.assets.find((a) => a.name.endsWith('.apk')));
      }
      renderDynamicData();
    } catch {
      /* offline or rate-limited — local manifest stays active */
    }
  }

  async function copyText(text, btn) {
    const t = getStrings();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    btn.classList.add('copied');
    btn.textContent = t.copiedBtn || 'Copied';
    window.setTimeout(() => {
      btn.classList.remove('copied');
      btn.textContent = t.copyBtn || 'Copy';
    }, 1500);
  }

  async function hashLocalFile(file) {
    const out = document.getElementById('verify-result');
    const t = getStrings();
    if (!out || !file) return;
    out.className = 'verify-result mono';
    out.textContent = t.verifyHashing || 'Hashing…';
    try {
      const buf = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toLowerCase();
      const candidates = [state.winExe, state.winMsi, state.winZip, state.androidApk];
      const match = candidates.find((c) => c.sha256.toLowerCase() === hex);
      if (match) {
        out.classList.add('ok');
        out.textContent = typeof t.verifyMatched === 'function' ? t.verifyMatched(match.name) : `MATCH · ${match.name}`;
      } else {
        out.classList.add('fail');
        out.textContent = typeof t.verifyMismatch === 'function' ? t.verifyMismatch(hex) : `NO MATCH · ${hex.slice(0, 16)}…`;
      }
    } catch {
      out.classList.add('fail');
      out.textContent = 'Web Crypto SHA-256 failed';
    }
  }

  function wireEvents() {
    document.getElementById('btn-theme')?.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      savePref('qelion_portal_theme', state.theme);
      applyTheme();
    });

    document.getElementById('btn-lang')?.addEventListener('click', () => {
      state.lang = state.lang === 'en' ? 'fa' : 'en';
      savePref('qelion_portal_lang', state.lang);
      applyLang();
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-tab') || 'ps';
        state.tab = next;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          const active = b.getAttribute('data-tab') === next;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        renderVerifyPane();
      });
    });

    document.querySelectorAll('.copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-copy-target');
        const value =
          target === 'win'
            ? state.winExe.sha256
            : target === 'android'
              ? state.androidApk.sha256
              : currentVerifyCmd();
        void copyText(value, btn);
      });
    });

    const fileInput = document.getElementById('file-verify');
    document.getElementById('btn-pick-file')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (file) void hashLocalFile(file);
      ev.target.value = '';
    });
  }

  applyTheme();
  applyLang();
  wireEvents();
  void hydrateFromLocalAndGitHub();
})();

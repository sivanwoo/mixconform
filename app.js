(() => {
  'use strict';

  /* =========================================================================
     1. Live Release Manifest Sync (hf-mirror.com primary -> huggingface.co)
     ========================================================================= */
  const REPO_ID = 'SIVANWOO/MixConform-Release';
  const MIRROR_HOSTS = {
    'hf-mirror': {
      base: 'https://hf-mirror.com',
      label: '国内高速镜像 (hf-mirror.com)',
      altKey: 'huggingface',
      altLabel: '备用：从 HuggingFace 官方主站下载',
    },
    huggingface: {
      base: 'https://huggingface.co',
      label: 'HuggingFace 官方主站 (huggingface.co)',
      altKey: 'hf-mirror',
      altLabel: '备用：切换回国内高速镜像下载',
    },
  };

  let currentManifest = {
    version: '9.3.0',
    build: '9.3.0',
    releaseDate: '2026-12-30',
    notes: '• 新增 DaVinci Resolve Studio 官方流程整合插件：在「剪辑插件」页一键免密码安装/更新/卸载，自动匹配本机 Resolve 19–21+ 接口组件\n• 达芬奇 ↔ MixConform 双向直连：在达芬奇「工作区 → 流程整合 → MixConform 自动混音」一键发送当前时间线（保留音轨名、立体声展开轨与静音状态），混完点「一键送回达芬奇」即可自动贴轨 0 帧对齐\n• 新增达芬奇无损版本切换与原生能力：支持「混音前原音轨 / MixConform V1 / V2」一键 A/B 秒切对比（绝不破坏原轨）、一键导入全轨音量曲线新时间线、一键仅对对白轨套用达芬奇原生人声隔离',
    appArchive: 'MixConform-v9.3.0.zip',
    sha256: '9f2e9ebe554e27ab0fce7b223f5158c119be970b8ee6c8a2ec867523c36e231b',
    sizeBytes: 2943609,
    dmgArchive: 'MixConform-v9.3.0-macOS-AppleSilicon.dmg',
    dmgSha256: 'ef85c3761479f30150d4b36d625a979bad39576d3cdcf5d12b1cc18fcfc7be4b',
    dmgSizeBytes: 3268958,
    minMacOS: '13.0',
  };

  let activeMirror = 'hf-mirror';

  function formatBytes(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return '—';
    const mb = n / (1024 * 1024);
    if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
    return `${mb.toFixed(1)} MB`;
  }

  function isSafeArchivePath(p, requiredExt) {
    if (typeof p !== 'string') return false;
    const trimmed = p.trim();
    if (!trimmed || trimmed.startsWith('/') || trimmed.includes('..') || trimmed.includes('\\')) return false;
    if (requiredExt && !trimmed.toLowerCase().endsWith(requiredExt)) return false;
    return true;
  }

  function isValidSha256(s) {
    return typeof s === 'string' && /^[0-9a-fA-F]{64}$/.test(s.trim());
  }

  function normalizeManifest(data) {
    if (!data || typeof data !== 'object' || typeof data.version !== 'string' || !data.version.trim()) {
      return null;
    }
    const ver = data.version.trim();
    const fallbackDmg = `MixConform-v${ver}-macOS-AppleSilicon.dmg`;
    const dmgArchive = isSafeArchivePath(data.dmgArchive, '.dmg') ? data.dmgArchive.trim() : fallbackDmg;
    const appArchive = isSafeArchivePath(data.appArchive, '.zip') ? data.appArchive.trim() : '';
    const dmgSha256 = isValidSha256(data.dmgSha256) ? data.dmgSha256.trim().toLowerCase() : '';
    const sha256 = isValidSha256(data.sha256) ? data.sha256.trim().toLowerCase() : '';
    const dmgSizeBytes = Number.isFinite(Number(data.dmgSizeBytes)) && Number(data.dmgSizeBytes) > 0
      ? Number(data.dmgSizeBytes) : 0;
    const sizeBytes = Number.isFinite(Number(data.sizeBytes)) && Number(data.sizeBytes) > 0
      ? Number(data.sizeBytes) : 0;
    return {
      version: ver,
      build: typeof data.build === 'string' && data.build.trim() ? data.build.trim() : ver,
      releaseDate: typeof data.releaseDate === 'string' ? data.releaseDate.trim() : '',
      notes: typeof data.notes === 'string' ? data.notes.trim() : '',
      appArchive,
      sha256,
      sizeBytes,
      dmgArchive,
      dmgSha256,
      dmgSizeBytes,
      minMacOS: typeof data.minMacOS === 'string' && data.minMacOS.trim() ? data.minMacOS.trim() : '13.0',
    };
  }

  function buildDownloadUrl(hostKey, filename) {
    const host = MIRROR_HOSTS[hostKey] || MIRROR_HOSTS['hf-mirror'];
    const encoded = String(filename || '')
      .split('/')
      .filter(Boolean)
      .map(encodeURIComponent)
      .join('/');
    return `${host.base}/${REPO_ID}/resolve/main/${encoded}`;
  }

  function applyManifestToDOM(syncLabel) {
    const m = currentManifest;
    const verLabel = `v${m.version}`;
    const dmgFile = m.dmgArchive || `MixConform-v${m.version}-macOS-AppleSilicon.dmg`;
    const dmgUrl = buildDownloadUrl(activeMirror, dmgFile);
    const route = MIRROR_HOSTS[activeMirror] || MIRROR_HOSTS['hf-mirror'];
    const altUrl = buildDownloadUrl(route.altKey, dmgFile);
    const repoUrl = `${route.base}/${REPO_ID}`;

    document.querySelectorAll('[data-ver-tag]').forEach((el) => {
      el.textContent = verLabel;
    });
    document.querySelectorAll('[data-dmg-size]').forEach((el) => {
      el.textContent = formatBytes(m.dmgSizeBytes);
    });
    document.querySelectorAll('[data-zip-size]').forEach((el) => {
      el.textContent = formatBytes(m.sizeBytes);
    });
    document.querySelectorAll('[data-min-macos]').forEach((el) => {
      el.textContent = m.minMacOS || '13.0';
    });
    document.querySelectorAll('[data-dmg-link]').forEach((el) => {
      el.setAttribute('href', dmgUrl);
    });
    document.querySelectorAll('[data-repo-link]').forEach((el) => {
      el.setAttribute('href', repoUrl);
    });

    const notesEl = document.getElementById('releaseNotesText');
    if (notesEl) notesEl.textContent = m.notes || `MixConform ${verLabel} 正式版更新。`;

    const dateEl = document.getElementById('releaseDateText');
    if (dateEl) dateEl.textContent = m.releaseDate || '—';

    const shaEl = document.getElementById('dmgShaText');
    if (shaEl) {
      const shaRow = shaEl.closest('.sha-row');
      if (m.dmgSha256) {
        shaEl.textContent = `SHA-256: ${m.dmgSha256}`;
        if (shaRow) shaRow.style.display = '';
      } else {
        shaEl.textContent = '';
        if (shaRow) shaRow.style.display = 'none';
      }
    }

    const routeNote = document.getElementById('activeRouteNote');
    if (routeNote) routeNote.textContent = `当前线路：${route.label}`;

    const altLink = document.getElementById('altMirrorLink');
    if (altLink) {
      altLink.setAttribute('href', altUrl);
      altLink.textContent = route.altLabel;
    }

    const syncPill = document.getElementById('syncStatusPill');
    if (syncPill && syncLabel) syncPill.textContent = syncLabel;
  }

  async function fetchJsonWithTimeout(url, timeoutMs = 5500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        cache: 'no-cache',
        mode: 'cors',
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function syncLatestManifest() {
    const candidates = [
      { key: 'hf-mirror', label: '已实时同步 · 国内镜像最新清单' },
      { key: 'huggingface', label: '已实时同步 · 官方主站最新清单' },
    ];
    for (const c of candidates) {
      try {
        const url = `${MIRROR_HOSTS[c.key].base}/${REPO_ID}/raw/main/latest.json`;
        const data = await fetchJsonWithTimeout(url);
        if (data && data.version && (data.dmgArchive || data.appArchive)) {
          const normalized = normalizeManifest(data);
          if (normalized) {
            currentManifest = normalized;
            applyManifestToDOM(c.label);
            return;
          }
        }
      } catch (_) {
        // Silently fall through to next mirror or keep embedded fallback
      }
    }
    applyManifestToDOM('内置最新清单 · 自动跟随仓库发版');
  }

  /* =========================================================================
     2. Toast & Clipboard Helpers
     ========================================================================= */
  let toastTimer = null;
  function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  async function copyText(text, triggerBtn) {
    let ok = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch (_) {
        ok = false;
      }
    }
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } catch (_) {
        ok = false;
      }
      document.body.removeChild(ta);
    }

    if (ok) {
      if (triggerBtn) {
        if (!triggerBtn.dataset.origLabel) {
          triggerBtn.dataset.origLabel = triggerBtn.textContent;
        }
        clearTimeout(triggerBtn._copyTimer);
        triggerBtn.textContent = '已复制 ✓';
        triggerBtn.classList.add('copied');
        triggerBtn._copyTimer = setTimeout(() => {
          triggerBtn.textContent = triggerBtn.dataset.origLabel || '复制';
          triggerBtn.classList.remove('copied');
          triggerBtn._copyTimer = null;
        }, 1800);
      }
      showToast('已复制到剪贴板');
    } else {
      showToast('请手动选中并复制');
    }
  }

  document.querySelectorAll('.mirror-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-mirror');
      if (!next || !MIRROR_HOSTS[next]) return;
      activeMirror = next;
      document.querySelectorAll('.mirror-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      applyManifestToDOM();
      showToast(`下载线路已切换至：${MIRROR_HOSTS[next].label}`);
    });
  });

  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-copy-target');
      const target = id && document.getElementById(id);
      if (target) copyText(target.textContent.trim(), btn);
    });
  });

  document.querySelectorAll('[data-copy-sha]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (currentManifest.dmgSha256) {
        copyText(currentManifest.dmgSha256, btn);
      }
    });
  });

  /* =========================================================================
     3. Static Retina Stereo Waveform Illustration
     ========================================================================= */
  const BAR_COUNT = 96;
  const WAVE_BARS = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const t = i / BAR_COUNT;
    const speechWindow =
      (t > 0.14 && t < 0.36) ||
      (t > 0.44 && t < 0.68) ||
      (t > 0.76 && t < 0.92);
    const wave1 = Math.abs(Math.sin(i * 0.41) * Math.cos(i * 0.17));
    const wave2 = Math.abs(Math.sin(i * 0.93 + 1.2));
    WAVE_BARS.push(
      Math.min(0.86, Math.max(0.24, (speechWindow ? 0.66 : 0.48) + wave1 * 0.22 + wave2 * 0.1))
    );
  }

  function drawStaticWaveform() {
    const canvas = document.getElementById('demoWaveCanvas');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(76, Math.round(rect.height));

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(116, 132, 156, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const step = w / BAR_COUNT;
    const barW = Math.max(2, step - 2.2);
    const playedIdx = Math.floor(0.28 * BAR_COUNT);

    const gradPlayed = ctx.createLinearGradient(0, 0, w, 0);
    gradPlayed.addColorStop(0, '#3C93C8');
    gradPlayed.addColorStop(0.54, '#7E87C9');
    gradPlayed.addColorStop(1, '#C59546');

    const gradUnplayed = ctx.createLinearGradient(0, 0, w, 0);
    gradUnplayed.addColorStop(0, 'rgba(60, 147, 200, 0.34)');
    gradUnplayed.addColorStop(0.54, 'rgba(126, 135, 201, 0.32)');
    gradUnplayed.addColorStop(1, 'rgba(197, 149, 70, 0.38)');

    for (let i = 0; i < BAR_COUNT; i++) {
      const barH = WAVE_BARS[i] * (h - 14);
      const x = i * step + (step - barW) / 2;
      const y = (h - barH) / 2;
      ctx.fillStyle = i <= playedIdx ? gradPlayed : gradUnplayed;
      const r = Math.min(barW / 2, 2.2);
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, barW, barH, r);
      } else {
        ctx.rect(x, y, barW, barH);
      }
      ctx.fill();
    }
  }

  window.addEventListener('resize', drawStaticWaveform);

  /* =========================================================================
     4. Boot & Exports
     ========================================================================= */
  window.MixConformWebsite = {
    normalizeManifest,
    buildDownloadUrl,
    formatBytes,
  };
  applyManifestToDOM('正在核对最新版本清单…');
  drawStaticWaveform();
  syncLatestManifest();
})();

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

  // Embedded fallback manifest (instant render with zero layout shift offline)
  let currentManifest = {
    version: '9.0',
    build: '9.0',
    releaseDate: '2026-12-29',
    notes: 'MixConform v9.0 正式版：零侧边栏液态玻璃界面、16:9 内嵌视频预览、迷你悬浮态、选区锁定、模型中心自由选配与软件一键热更新。',
    appArchive: 'MixConform-v9.0.zip',
    sha256: '351a465012d929a195297994db00f9deb59d5b8c41d507229f98fad08b76460c',
    sizeBytes: 2715356,
    dmgArchive: 'MixConform-v9.0-macOS-AppleSilicon.dmg',
    dmgSha256: 'a3252351fc49b4dae2afc121890768d3d71a064575f2a7799e44d4f35a7dae4e',
    dmgSizeBytes: 3052180,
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

  function buildDownloadUrl(hostKey, filename) {
    const host = MIRROR_HOSTS[hostKey] || MIRROR_HOSTS['hf-mirror'];
    return `${host.base}/${REPO_ID}/resolve/main/${encodeURIComponent(filename)}`;
  }

  function applyManifestToDOM(syncLabel) {
    const m = currentManifest;
    const verLabel = `v${m.version}`;
    const dmgFile = m.dmgArchive || `MixConform-v${m.version}-macOS-AppleSilicon.dmg`;
    const dmgUrl = buildDownloadUrl(activeMirror, dmgFile);
    const route = MIRROR_HOSTS[activeMirror];
    const altUrl = buildDownloadUrl(route.altKey, dmgFile);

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
    document.querySelectorAll('[data-dmg-name]').forEach((el) => {
      el.textContent = dmgFile;
    });
    document.querySelectorAll('[data-dmg-link]').forEach((el) => {
      el.setAttribute('href', dmgUrl);
    });

    const notesEl = document.getElementById('releaseNotesText');
    if (notesEl && m.notes) notesEl.textContent = m.notes;

    const dateEl = document.getElementById('releaseDateText');
    if (dateEl && m.releaseDate) dateEl.textContent = m.releaseDate;

    const shaEl = document.getElementById('dmgShaText');
    if (shaEl && m.dmgSha256) shaEl.textContent = `SHA-256: ${m.dmgSha256}`;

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
          currentManifest = { ...currentManifest, ...data };
          applyManifestToDOM(c.label);
          return;
        }
      } catch (_) {
        // Silently try next mirror or retain embedded fallback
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
        const prev = triggerBtn.textContent;
        triggerBtn.textContent = '已复制 ✓';
        triggerBtn.classList.add('copied');
        setTimeout(() => {
          triggerBtn.textContent = prev;
          triggerBtn.classList.remove('copied');
        }, 1800);
      }
      showToast('已复制到剪贴板');
    } else {
      showToast('请手动选中并复制');
    }
  }

  /* =========================================================================
     3. Mirror Switcher, Copy Buttons & Demo Tooltips
     ========================================================================= */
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

  document.querySelectorAll('[data-demo-tip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tip = btn.getAttribute('data-demo-tip');
      if (tip) showToast(tip);
    });
  });

  /* =========================================================================
     4. Interactive MixConform v9.0 Studio Preview Engine
     ========================================================================= */
  const PRESET_DATA = {
    autoSmart: {
      lufs: -14.0,
      peak: -1.1,
      loudnessLabel: '网络交付 · -14 LUFS',
      faders: { dialogue: 0.0, sync: 0.0, music: 0.0, sfx: 0.0, ambience: -0.5 },
      summary: '✨ 已自动识别温柔旁白与弦乐铺底：对白经棚录精修提亮 1.2 dB，音乐在说话句间采用 S 曲线柔和呼吸避让，3 处音乐剪辑硬切口已自动融合。',
    },
    warmTVC: {
      lufs: -16.0,
      peak: -1.2,
      loudnessLabel: '品牌大片 · -16 LUFS',
      faders: { dialogue: 0.5, sync: -0.5, music: 1.0, sfx: -0.5, ambience: 0.0 },
      summary: '💛 温情叙事 TVC 模式：保留人声中低频温暖厚度与自然换气，音乐过渡拉长至 1.4s 柔和呼吸推进，整体动态舒展有电影感。',
    },
    kidsLively: {
      lufs: -14.0,
      peak: -1.1,
      loudnessLabel: '护童声 · -14 LUFS',
      faders: { dialogue: 0.5, sync: 0.0, music: 0.5, sfx: 0.5, ambience: -1.0 },
      summary: '🎈 儿童 / 母婴活泼模式：已柔化 4–6kHz 齿音保护清亮童声不刺耳，同时保留欢快配乐的弹性饱满度，拒绝机械压音。',
    },
    rhythmicBrand: {
      lufs: -14.0,
      peak: -1.0,
      loudnessLabel: '大片冲击 · -14 LUFS',
      faders: { dialogue: 0.5, sync: -1.0, music: 1.5, sfx: 1.5, ambience: -1.5 },
      summary: '⚡ 潮流节奏大片模式：锁定音乐低频鼓点扎实下潜，仅精准让位中高频人声频段，转场动效瞬态干脆有力。',
    },
    voicePunch: {
      lufs: -13.5,
      peak: -1.0,
      loudnessLabel: '15s 直出 · -13.5 LUFS',
      faders: { dialogue: 1.5, sync: -1.0, music: -1.5, sfx: 0.5, ambience: -2.0 },
      summary: '🎙️ 15s 直出 / 口播模式：人声靠前贴耳、响度饱满防爆音，手机外放也能一秒听清核心卖点。',
    },
  };

  const AI_PROMPTS = {
    musicUp: {
      text: '开头加1s缓入，前6s音乐饱满点，VO音量不变',
      delta: { music: 1.5 },
      reply: '✨ 已按要求微调：开头加入 1.0s 顺滑缓入，前 6 秒配乐抬升 +1.5 dB 铺满情绪，对白电平纹丝不动。',
    },
    voiceClear: {
      text: '人声再靠前清晰一点',
      delta: { dialogue: 1.5, music: -0.5 },
      reply: '✨ 已强化人声清晰度：对白整体推前 +1.5 dB 并轻度清理 280Hz 浑浊频段，音乐顺滑让位 -0.5 dB。',
    },
    softHigh: {
      text: '高频柔和一点，护童声不要刺耳',
      delta: { dialogue: 0.0, sfx: -0.5 },
      reply: '✨ 已启用高频柔和护耳：动态抚平 4.5kHz 尖锐毛刺，人声更顺滑耐听、不发干不刺耳。',
    },
    sfxPunch: {
      text: '音效再突出明显一点',
      delta: { sfx: 2.0 },
      reply: '✨ 已增强前景动效：SFX 推子提升 +2.0 dB 并保留清脆瞬态，画面转场与产品材质音更有质感。',
    },
  };

  const SUBTITLES = [
    { at: 0.0, text: '“清晨第一缕光线，落进静谧的工作室”' },
    { at: 0.22, text: '“让每一帧画面，都有影院级呼吸感”' },
    { at: 0.5, text: '“无须复杂参数，人声与配乐自然彼此成全”' },
    { at: 0.76, text: '“MixConform · 专为剪辑师打造的智能混音台”' },
  ];

  const demoState = {
    mode: 'after', // 'before' | 'after'
    preset: 'autoSmart',
    playing: false,
    progress: 0.28, // 0 .. 1 of 60s timeline
    durationSec: 60.0,
    faders: { ...PRESET_DATA.autoSmart.faders },
    rafId: null,
    lastFrameTs: 0,
  };

  // Deterministic pseudo-audio waveform peaks (raw vs mixed)
  const BAR_COUNT = 96;
  const rawBars = [];
  const mixedBars = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const t = i / BAR_COUNT;
    const speechWindow =
      (t > 0.14 && t < 0.36) ||
      (t > 0.44 && t < 0.68) ||
      (t > 0.76 && t < 0.92);
    const wave1 = Math.abs(Math.sin(i * 0.41) * Math.cos(i * 0.17));
    const wave2 = Math.abs(Math.sin(i * 0.93 + 1.2));
    // Raw audio: uneven spikes, quiet dips, crowded music
    const rawAmp = Math.min(
      0.96,
      Math.max(0.12, (speechWindow ? 0.34 : 0.62) + wave1 * 0.42 + (i % 11 === 0 ? 0.25 : 0))
    );
    // Mixed audio: sculpted broadcast envelope with clean breathing & punch
    const mixAmp = Math.min(
      0.86,
      Math.max(0.24, (speechWindow ? 0.66 : 0.48) + wave1 * 0.22 + wave2 * 0.1)
    );
    rawBars.push(rawAmp);
    mixedBars.push(mixAmp);
  }

  const waveCanvas = document.getElementById('demoWaveCanvas');
  const waveWrap = document.getElementById('demoWaveWrap');
  const playheadEl = document.getElementById('demoPlayhead');
  const meterLEl = document.getElementById('demoMeterL');
  const meterREl = document.getElementById('demoMeterR');
  const timecodeEl = document.getElementById('demoTimecode');
  const videoTcEl = document.getElementById('demoVideoTc');
  const videoBarEl = document.getElementById('demoVideoBar');
  const subtitleEl = document.getElementById('demoSubtitle');
  const lufsEl = document.getElementById('demoLufsReadout');
  const peakEl = document.getElementById('demoPeakReadout');
  const playBtn = document.getElementById('demoPlayBtn');
  const aiSummaryEl = document.getElementById('demoAiSummary');
  const loudnessPillEl = document.getElementById('demoLoudnessStandard');

  function formatTC(sec) {
    const clamped = Math.max(0, Math.min(demoState.durationSec, sec));
    const mins = Math.floor(clamped / 60);
    const rem = clamped - mins * 60;
    const whole = Math.floor(rem);
    const tenth = Math.floor((rem - whole) * 10);
    return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
  }

  function computeEnergyFactor() {
    const f = demoState.faders;
    const avg = (f.dialogue * 0.4 + f.music * 0.35 + f.sfx * 0.15 + f.sync * 0.05 + f.ambience * 0.05);
    return Math.max(0.68, Math.min(1.26, 1 + avg * 0.055));
  }

  function updateReadouts() {
    const sec = demoState.progress * demoState.durationSec;
    const tc = `${formatTC(sec)} / 01:00.0`;
    if (timecodeEl) timecodeEl.textContent = tc;
    if (videoTcEl) videoTcEl.textContent = tc;
    if (playheadEl) playheadEl.style.left = `${(demoState.progress * 100).toFixed(2)}%`;
    if (videoBarEl) videoBarEl.style.width = `${(demoState.progress * 100).toFixed(2)}%`;

    // Subtitle sync
    if (subtitleEl) {
      let currentSub = SUBTITLES[0].text;
      for (const s of SUBTITLES) {
        if (demoState.progress >= s.at) currentSub = s.text;
      }
      subtitleEl.textContent = currentSub;
    }

    // LUFS & Peak readout
    const preset = PRESET_DATA[demoState.preset] || PRESET_DATA.autoSmart;
    const f = demoState.faders;
    const faderOffset = f.dialogue * 0.28 + f.music * 0.22 + f.sfx * 0.1;
    if (demoState.mode === 'before') {
      if (lufsEl) {
        lufsEl.textContent = '-21.4 LUFS';
        lufsEl.classList.add('is-raw');
      }
      if (peakEl) peakEl.textContent = '原声峰值 -0.1 dBTP';
    } else {
      const lufs = Math.max(-18.5, Math.min(-11.5, preset.lufs + faderOffset));
      if (lufsEl) {
        lufsEl.textContent = `${lufs.toFixed(1)} LUFS`;
        lufsEl.classList.remove('is-raw');
      }
      if (peakEl) peakEl.textContent = `峰值 ${preset.peak.toFixed(1)} dBTP`;
    }
  }

  function drawWaveform() {
    if (!waveCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = waveCanvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(76, Math.round(rect.height));

    if (waveCanvas.width !== w * dpr || waveCanvas.height !== h * dpr) {
      waveCanvas.width = w * dpr;
      waveCanvas.height = h * dpr;
    }

    const ctx = waveCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Subtle horizontal center reference line
    ctx.strokeStyle = 'rgba(116, 132, 156, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const bars = demoState.mode === 'before' ? rawBars : mixedBars;
    const scale = demoState.mode === 'before' ? 1.0 : computeEnergyFactor();
    const step = w / BAR_COUNT;
    const barW = Math.max(2, step - 2.2);
    const playedIdx = Math.floor(demoState.progress * BAR_COUNT);

    // Played gradient (Glacial Blue -> Violet-Slate -> Champagne Gold)
    const gradPlayed = ctx.createLinearGradient(0, 0, w, 0);
    if (demoState.mode === 'before') {
      gradPlayed.addColorStop(0, '#7F93AD');
      gradPlayed.addColorStop(1, '#9BAAC0');
    } else {
      gradPlayed.addColorStop(0, '#3C93C8');
      gradPlayed.addColorStop(0.54, '#7E87C9');
      gradPlayed.addColorStop(1, '#C59546');
    }

    const gradUnplayed = ctx.createLinearGradient(0, 0, w, 0);
    if (demoState.mode === 'before') {
      gradUnplayed.addColorStop(0, 'rgba(127, 147, 173, 0.36)');
      gradUnplayed.addColorStop(1, 'rgba(155, 170, 192, 0.36)');
    } else {
      gradUnplayed.addColorStop(0, 'rgba(60, 147, 200, 0.34)');
      gradUnplayed.addColorStop(0.54, 'rgba(126, 135, 201, 0.32)');
      gradUnplayed.addColorStop(1, 'rgba(197, 149, 70, 0.38)');
    }

    for (let i = 0; i < BAR_COUNT; i++) {
      const amp = Math.min(0.92, Math.max(0.08, bars[i] * scale));
      const barH = amp * (h - 14);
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

  function updateMeters(nowTs) {
    if (!meterLEl || !meterREl) return;
    if (!demoState.playing) {
      const idleL = demoState.mode === 'before' ? 32 : 56;
      const idleR = demoState.mode === 'before' ? 28 : 52;
      meterLEl.style.height = `${idleL}%`;
      meterREl.style.height = `${idleR}%`;
      return;
    }
    const idx = Math.min(BAR_COUNT - 1, Math.floor(demoState.progress * BAR_COUNT));
    const base = (demoState.mode === 'before' ? rawBars[idx] : mixedBars[idx]) * computeEnergyFactor();
    const flutterL = 0.08 * Math.sin(nowTs * 0.019);
    const flutterR = 0.08 * Math.cos(nowTs * 0.023 + 0.7);
    const pctL = Math.max(18, Math.min(94, Math.round((base + flutterL) * 86)));
    const pctR = Math.max(18, Math.min(92, Math.round((base + flutterR) * 84)));
    meterLEl.style.height = `${pctL}%`;
    meterREl.style.height = `${pctR}%`;
  }

  function tickPlayback(ts) {
    if (!demoState.playing) return;
    if (!demoState.lastFrameTs) demoState.lastFrameTs = ts;
    const dt = Math.min(0.1, (ts - demoState.lastFrameTs) / 1000);
    demoState.lastFrameTs = ts;

    demoState.progress += dt / demoState.durationSec;
    if (demoState.progress >= 1) demoState.progress = 0;

    updateReadouts();
    drawWaveform();
    updateMeters(ts);
    demoState.rafId = requestAnimationFrame(tickPlayback);
  }

  function setPlaying(next) {
    demoState.playing = !!next;
    if (playBtn) playBtn.classList.toggle('playing', demoState.playing);
    if (demoState.playing) {
      demoState.lastFrameTs = 0;
      demoState.rafId = requestAnimationFrame(tickPlayback);
    } else {
      if (demoState.rafId) cancelAnimationFrame(demoState.rafId);
      demoState.rafId = null;
      updateMeters(0);
    }
  }

  function syncFaderInputs() {
    Object.entries(demoState.faders).forEach(([key, val]) => {
      const slider = document.querySelector(`[data-fader="${key}"]`);
      const label = document.querySelector(`[data-fader-val="${key}"]`);
      if (slider) slider.value = String(val);
      if (label) label.textContent = `${val >= 0 ? '+' : ''}${val.toFixed(1)} dB`;
    });
  }

  function selectPreset(presetId) {
    const data = PRESET_DATA[presetId];
    if (!data) return;
    demoState.preset = presetId;
    demoState.mode = 'after';
    demoState.faders = { ...data.faders };

    document.querySelectorAll('#demoPresets .mc-preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-preset') === presetId);
    });
    document.querySelectorAll('[data-ab]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-ab') === 'after');
    });
    document.querySelectorAll('#demoAiChips .mc-ai-chip').forEach((btn) => btn.classList.remove('active'));

    if (aiSummaryEl) aiSummaryEl.textContent = data.summary;
    if (loudnessPillEl) loudnessPillEl.textContent = data.loudnessLabel;
    syncFaderInputs();
    updateReadouts();
    drawWaveform();
  }

  // Event bindings for interactive mockup
  if (playBtn) {
    playBtn.addEventListener('click', () => setPlaying(!demoState.playing));
  }

  document.querySelectorAll('[data-ab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-ab');
      if (mode !== 'before' && mode !== 'after') return;
      demoState.mode = mode;
      document.querySelectorAll('[data-ab]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      updateReadouts();
      drawWaveform();
      updateMeters(performance.now());
    });
  });

  if (waveWrap) {
    waveWrap.addEventListener('click', (e) => {
      const rect = waveWrap.getBoundingClientRect();
      const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
      demoState.progress = Math.max(0, Math.min(0.995, ratio));
      updateReadouts();
      drawWaveform();
    });
  }

  document.querySelectorAll('#demoPresets .mc-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const presetId = btn.getAttribute('data-preset');
      if (presetId) selectPreset(presetId);
    });
  });

  document.querySelectorAll('[data-fader]').forEach((slider) => {
    slider.addEventListener('input', () => {
      const key = slider.getAttribute('data-fader');
      const val = parseFloat(slider.value);
      if (!key || !Number.isFinite(val)) return;
      demoState.faders[key] = val;
      demoState.mode = 'after';
      document.querySelectorAll('[data-ab]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-ab') === 'after');
      });
      syncFaderInputs();
      updateReadouts();
      drawWaveform();
    });
  });

  document.querySelectorAll('#demoAiChips .mc-ai-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const key = chip.getAttribute('data-ai-prompt');
      const cfg = key && AI_PROMPTS[key];
      if (!cfg) return;
      document.querySelectorAll('#demoAiChips .mc-ai-chip').forEach((c) => {
        c.classList.toggle('active', c === chip);
      });
      demoState.mode = 'after';
      document.querySelectorAll('[data-ab]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-ab') === 'after');
      });
      Object.entries(cfg.delta).forEach(([k, d]) => {
        const base = PRESET_DATA[demoState.preset].faders[k] || 0;
        demoState.faders[k] = Math.max(-6, Math.min(6, base + d));
      });
      const inputEl = document.getElementById('demoAiInput');
      if (inputEl) inputEl.value = cfg.text;
      if (aiSummaryEl) aiSummaryEl.textContent = cfg.reply;
      syncFaderInputs();
      updateReadouts();
      drawWaveform();
    });
  });

  const aiForm = document.getElementById('demoAiForm');
  if (aiForm) {
    aiForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const inputEl = document.getElementById('demoAiInput');
      const text = inputEl ? inputEl.value.trim() : '';
      if (!text) {
        showToast('试试点上方快捷微调，或输入一句中文混音需求');
        return;
      }
      demoState.mode = 'after';
      document.querySelectorAll('[data-ab]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-ab') === 'after');
      });
      if (/音乐|配乐|bgm/i.test(text)) {
        demoState.faders.music = Math.min(6, (demoState.faders.music || 0) + (/小|轻|低/.test(text) ? -1.5 : 1.5));
      } else if (/人声|配音|对白|vo/i.test(text)) {
        demoState.faders.dialogue = Math.min(6, (demoState.faders.dialogue || 0) + (/小|轻|低/.test(text) ? -1.0 : 1.5));
      } else if (/音效|动效|sfx/i.test(text)) {
        demoState.faders.sfx = Math.min(6, (demoState.faders.sfx || 0) + 1.5);
      } else {
        demoState.faders.dialogue = Math.min(6, (demoState.faders.dialogue || 0) + 0.5);
        demoState.faders.music = Math.min(6, (demoState.faders.music || 0) + 0.5);
      }
      if (aiSummaryEl) {
        aiSummaryEl.textContent = `✨ 已理解你的指令「${text}」：AI 视听导演已完成增量重算并同步更新实时推子与声纹。`;
      }
      syncFaderInputs();
      updateReadouts();
      drawWaveform();
      showToast('AI 已完成微调演示');
    });
  }

  const remixBtn = document.getElementById('demoRemixBtn');
  if (remixBtn) {
    remixBtn.addEventListener('click', () => {
      const badge = document.getElementById('demoStatusBadge');
      remixBtn.disabled = true;
      remixBtn.textContent = 'AI 分析中…';
      if (badge) badge.textContent = '本地全模态 AI 听片中…';
      setTimeout(() => {
        selectPreset(demoState.preset);
        remixBtn.disabled = false;
        remixBtn.textContent = '智能重混';
        if (badge) badge.textContent = '已完成混音 · 广播级达标';
        showToast('演示混音已重新计算完成');
      }, 550);
    });
  }

  window.addEventListener('resize', drawWaveform);

  /* =========================================================================
     5. Boot Sequence
     ========================================================================= */
  applyManifestToDOM('正在核对最新版本清单…');
  syncFaderInputs();
  updateReadouts();
  drawWaveform();
  updateMeters(0);
  syncLatestManifest();
})();

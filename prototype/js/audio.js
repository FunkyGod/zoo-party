/* 《动物园派对》场景音效与音乐模块 v1.2.1（Round 2 小修：四时段 dawn/day/dusk/night + 验收钩子字段 + 节点预算收紧）
 * 纯 Web Audio API 实时合成，无外部音频文件、无网络请求、无第三方库。
 * 默认静音；只有用户主动开启后，且处于用户手势之后才会创建 AudioContext 并发声。
 * 任何 API 在无 AudioContext / 无手势 / 隐私模式 / 异常环境下都安全 no-op，不抛错、不打印日志。
 *
 * v1.1 旧 API 全保持：isSupported / isEnabled / setEnabled / toggle / play / setAmbient / isAmbientOn / unlock / sounds / version
 * v1.1 控制 API 保持：setBgmEnabled / isBgmEnabled / setSfxEnabled / isSfxEnabled /
 *           setBgmVolume / getBgmVolume / setSfxVolume / getSfxVolume / getState / debugState / setMood / setSceneMood
 * v1.2 新增 API：setTimePhase / getTimePhase、setParty / isParty、setCrowded / isCrowded、
 *           setAmbientEnabled / isAmbientEnabled、setAmbientVolume / getAmbientVolume；
 *           setMood/setSceneMood 额外接受 { timePhase, party, crowded }（省略字段保持原值）
 * v1.2.1：timePhase 正式支持 dawn/day/dusk/night（dawn 为晨间轻编配）；setMood/setSceneMood 同步；
 *           getState/debugState 追加验收钩子 bgmVariant/bgmPeriod/period/partyVariant/variantConfig/
 *           bgmProfile/bgmSeq/ambientVariant/ambientLayer/envLayer/ambientProfile/envOn/ambientNodes/envNodes；
 *           party/crowded 节点预算收紧，debugState().bgmNodes 峰值 ≤64（旧 80 断言保持）
 * 持久化：zoo_sound('0') zoo_bgm('1') zoo_sfx('1') zoo_bgm_vol('55') zoo_sfx_vol('75')
 *         zoo_ambient_layer('1') zoo_ambient_vol('45')（新环境层，加载只读不写）
 * 旧 zoo_ambient('0') 保留给旧 setAmbient() 兼容垫音，默认关闭。
 *
 * 默认值语义（重要）：
 * - 总开关 zoo_sound 默认 '0'（关闭）；加载不创建 AudioContext、不发声、不自动播放。
 * - zoo_bgm='1' / zoo_sfx='1' 是“总开关开启后默认启用背景音乐/短音效”的子偏好，
 *   不是自动播放开关；只有用户在真实手势中开启总开关后才会生效。
 * - 即使刷新时读到 zoo_sound='1'，也要等用户首次真实手势后才创建/恢复 AudioContext。
 * - 音量：zoo_bgm_vol 默认 55，zoo_sfx_vol 默认 75（0-100）。
 *
 * 只读状态 API：getState() 保持 enabled,bgmEnabled,sfxEnabled,bgmVolume,sfxVolume,
 * ctxState,ambientOn,bgmPlaying,hidden,moodDuck；v1.2 追加 timePhase,party,crowded,variantGain,
 * ambientEnabled,ambientVolume,ambientPlaying；v1.2.1 再追加验收钩子字段（见 docs/design/review/upgrade-round-2-audio.md）。
 * debugState() 保持 voices,bgmNodes,bgmTimer,muteTimer,gestureSeen,listenersBound；v1.2 追加
 * ambientLayerNodes,ambientLayerTimer,bgmBar,bgmLoop；同时继承 getState() 的全部新字段。
 */
(function () {
  'use strict';

  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined') ? globalThis : null;
  if (!root) return;

  // 防止重复加载
  try {
    if (root.ZooAudio && root.ZooAudio.__zooAudio) return;
  } catch (e) { /* ignore */ }

  var STORAGE_KEY = 'zoo_sound';
  var BGM_KEY = 'zoo_bgm';
  var SFX_KEY = 'zoo_sfx';
  var BGM_VOL_KEY = 'zoo_bgm_vol';
  var SFX_VOL_KEY = 'zoo_sfx_vol';
  var AMBIENT_KEY = 'zoo_ambient';               // 旧 API 兼容垫音
  var AMBIENT_LAYER_KEY = 'zoo_ambient_layer';   // v1.2 轻量环境层（默认开）
  var AMBIENT_VOL_KEY = 'zoo_ambient_vol';       // v1.2 环境层音量（默认 45）

  var MASTER_VOLUME = 0.22;       // 主音量克制
  var BGM_BUS_MAX = 0.22;         // 音量 55 时 BGM 总线约 0.121，明显低于 SFX
  var AMBIENT_BUS_MAX = 0.16;     // 环境层总线最大增益；默认 45 → 0.072，低于 BGM
  var DEFAULT_BGM_VOL = 55;
  var DEFAULT_SFX_VOL = 75;
  var DEFAULT_AMBIENT_VOL = 45;
  var MAX_VOICES = 18;            // SFX 同时发声上限
  var HIGH_VOICE_HEADROOM = 4;    // 高优先级音效（coin/error/open 等）预留余量
  var THROTTLE_MS = { tap: 80, coin: 90, greet: 120, happy: 160, error: 160, open: 100 };
  var SOUND_NAMES = ['tap', 'coin', 'greet', 'happy', 'error', 'open'];

  // BGM 乐理常量：C 大调五声，78 BPM，4/4，A/B 共 16 小节 ≈ 49.2s
  var BPM = 78;
  var BEAT = 60 / BPM;            // ≈ 0.76923s
  var BAR = BEAT * 4;             // ≈ 3.07692s
  var BARS = 16;
  var BGM_LOOKAHEAD = 3.5;        // 提前排程约 1 小节多
  var BGM_FADE_IN = 1.4;          // 开启后 1.4s 淡入
  var BGM_FADE_OUT = 0.15;

  var state = {
    enabled: false,
    bgmEnabled: true,
    sfxEnabled: true,
    bgmVolume: DEFAULT_BGM_VOL,
    sfxVolume: DEFAULT_SFX_VOL,
    gestureSeen: false,
    listenersBound: false,
    lifecycleBound: false,
    hidden: false,
    ctx: null,
    master: null,
    shelf: null,
    comp: null,
    sfxBus: null,
    bgmBus: null,
    ambientBus: null,
    bgmSend: null,
    bgmDelay: null,
    bgmDelayFb: null,
    bgmDelayWet: null,
    bgmDelayDamp: null,
    voices: 0,
    lastPlayed: {},
    resumeAt: 0,
    muteTimer: null,
    noiseBuffer: null,
    noiseBufferSr: 0,
    // BGM 调度
    bgmRunning: false,
    bgmTimer: null,
    bgmNodes: [],
    bgmBar: 0,
    bgmLoop: 0,
    bgmNextTime: 0,
    // 轻量 mood / duck + v1.2 氛围字段（timePhase 不影响 moodDuck 兼容值）
    mood: { screen: 'park', paused: false, overlay: false, timePhase: 'day', party: false, crowded: false },
    // v1.2 轻量环境层（默认随总开关+BGM 开启）
    ambientEnabled: true,
    ambientVolume: DEFAULT_AMBIENT_VOL,
    ambientPlaying: false,
    ambientLayerTimer: null,
    ambientLayerNodes: [],
    ambientNoiseBuffer: null,
    ambientNoiseBufferSr: 0,
    // 旧 API：默认关闭的额外环境垫音
    ambientWanted: false,
    ambientNodes: [],
    ambientOut: null,
    ambientTimer: null
  };

  /* ---------------- 存储 / 数值 / 能力检测（全部 try/catch） ---------------- */

  function storageGet(key) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      return localStorage.getItem(key);
    } catch (e) { return null; }
  }

  function storageSet(key, value) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.setItem(key, value);
    } catch (e) { /* 隐私模式或禁用存储：仅保留内存状态 */ }
  }

  function clampVolume(v, fallback) {
    try {
      var n = Number(v);
      if (!isFinite(n)) return fallback;
      n = Math.round(n);
      if (n < 0) return 0;
      if (n > 100) return 100;
      return n;
    } catch (e) { return fallback; }
  }

  function readVolume(key, def) {
    var raw = storageGet(key);
    if (raw == null || raw === '') return def;
    var n = Number(raw);
    if (!isFinite(n)) return def;
    return clampVolume(n, def);
  }

  function getAudioCtor() {
    try {
      if (typeof root.AudioContext === 'function') return root.AudioContext;
      if (typeof root.webkitAudioContext === 'function') return root.webkitAudioContext;
    } catch (e) { /* ignore */ }
    return null;
  }

  function isSupported() {
    return !!getAudioCtor();
  }

  function documentHidden() {
    try { return !!(root.document && root.document.hidden); } catch (e) { return false; }
  }

  /* ---------------- 用户手势 / 生命周期 ---------------- */

  function hasUserActivation() {
    try {
      var ua = root.navigator && root.navigator.userActivation;
      return !!(ua && ua.hasBeenActive);
    } catch (e) { return false; }
  }

  function noteGesture() {
    if (!state.gestureSeen && hasUserActivation()) state.gestureSeen = true;
  }

  function onFirstGesture() {
    try {
      state.gestureSeen = true;
      if (state.enabled) syncPlayback();
    } catch (e) { /* ignore */ }
  }

  function bindGesture() {
    if (state.listenersBound) return;
    state.listenersBound = true;
    try {
      if (typeof root.addEventListener !== 'function') return;
      var opts = { passive: true, capture: true };
      var handler = function () { onFirstGesture(); };
      try {
        root.addEventListener('pointerdown', handler, opts);
        root.addEventListener('keydown', handler, opts);
        root.addEventListener('touchstart', handler, opts);
      } catch (e) {
        try {
          root.addEventListener('pointerdown', handler, true);
          root.addEventListener('keydown', handler, true);
          root.addEventListener('touchstart', handler, true);
        } catch (e2) { /* ignore */ }
      }
    } catch (e) { /* ignore */ }
  }

  function bindLifecycle() {
    if (state.lifecycleBound) return;
    state.lifecycleBound = true;
    try {
      var doc = root.document;
      if (doc && typeof doc.addEventListener === 'function') {
        doc.addEventListener('visibilitychange', onVisibilityChange, false);
      }
      if (typeof root.addEventListener === 'function') {
        root.addEventListener('pagehide', function () {
          try {
            state.hidden = true;
            stopBgm(true);
            stopAmbientNodes(true);
          } catch (e) { /* ignore */ }
        }, false);
        root.addEventListener('pageshow', function () {
          try {
            state.hidden = documentHidden();
            if (!state.hidden) onVisibilityChange();
          } catch (e) { /* ignore */ }
        }, false);
      }
    } catch (e) { /* ignore */ }
  }

  function onVisibilityChange() {
    try {
      var hidden = documentHidden();
      state.hidden = hidden;
      if (hidden) {
        stopBgm(true);
        stopAmbientNodes(true);
        suspendContextNow();
      } else {
        if (state.enabled && state.gestureSeen) syncPlayback();
      }
    } catch (e) { /* ignore */ }
  }

  /* ---------------- AudioContext 与主链路 ---------------- */

  function cleanupContext() {
    try { stopBgm(true); } catch (e) { /* ignore */ }
    try { stopAmbientLayer(true); } catch (e) { /* ignore */ }
    try { stopAmbientNodes(true); } catch (e) { /* ignore */ }
    if (state.muteTimer) { try { clearTimeout(state.muteTimer); } catch (e) {} state.muteTimer = null; }
    disconnectNode(state.master);
    disconnectNode(state.shelf);
    disconnectNode(state.comp);
    disconnectNode(state.sfxBus);
    disconnectNode(state.bgmBus);
    disconnectNode(state.ambientBus);
    disconnectNode(state.bgmSend);
    disconnectNode(state.bgmDelay);
    disconnectNode(state.bgmDelayFb);
    disconnectNode(state.bgmDelayWet);
    disconnectNode(state.bgmDelayDamp);
    try {
      if (state.ctx && typeof state.ctx.close === 'function' && state.ctx.state !== 'closed') {
        var p = state.ctx.close();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    } catch (e) { /* ignore */ }
    state.ctx = null;
    state.master = null;
    state.shelf = null;
    state.comp = null;
    state.sfxBus = null;
    state.bgmBus = null;
    state.ambientBus = null;
    state.bgmSend = null;
    state.bgmDelay = null;
    state.bgmDelayFb = null;
    state.bgmDelayWet = null;
    state.bgmDelayDamp = null;
    state.bgmRunning = false;
    state.bgmNodes = [];
    state.voices = 0;
    state.resumeAt = 0;
    state.noiseBuffer = null;
    state.noiseBufferSr = 0;
    state.ambientPlaying = false;
    state.ambientLayerTimer = null;
    state.ambientLayerNodes = [];
    state.ambientNoiseBuffer = null;
    state.ambientNoiseBufferSr = 0;
  }

  function disconnectNode(n) {
    try { if (n && typeof n.disconnect === 'function') n.disconnect(); } catch (e) { /* ignore */ }
  }

  function suspendContextNow() {
    try {
      if (state.ctx && state.ctx.state === 'running' && typeof state.ctx.suspend === 'function') {
        var p = state.ctx.suspend();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    } catch (e) { /* ignore */ }
  }

  function resumeCtx(ctx) {
    try {
      if (!ctx || ctx.state !== 'suspended' || typeof ctx.resume !== 'function') return;
      var nowMs = 0;
      try { nowMs = Date.now(); } catch (e) { nowMs = 0; }
      if (state.resumeAt && nowMs && nowMs - state.resumeAt < 250) return;
      state.resumeAt = nowMs;
      var p = ctx.resume();
      if (p && typeof p.then === 'function') {
        p.then(function () {
          if (state.ctx === ctx) syncPlayback();
        }, function () { /* ignore */ });
      }
    } catch (e) { /* ignore */ }
  }

  function ensureContext() {
    try {
      if (!state.enabled) return null;
      if (state.ctx) {
        if (state.ctx.state === 'closed') { cleanupContext(); }
        else {
          if (state.ctx.state === 'suspended' && state.gestureSeen) resumeCtx(state.ctx);
          return state.ctx;
        }
      }
      noteGesture();
      // 没有用户手势时不创建 AudioContext，避免自动播放告警/拦截
      if (!state.gestureSeen) return null;
      var Ctor = getAudioCtor();
      if (!Ctor) return null;

      var ctx = new Ctor();
      var master = ctx.createGain();
      master.gain.value = MASTER_VOLUME;

      // 轻量高频搁架衰减：去掉手机扬声器上容易刺耳的极高频
      var shelf = null;
      try {
        if (typeof ctx.createBiquadFilter === 'function') {
          shelf = ctx.createBiquadFilter();
          shelf.type = 'highshelf';
          shelf.frequency.value = 4200;
          shelf.gain.value = -4;
        }
      } catch (e) { shelf = null; }

      var comp = null;
      try {
        if (typeof ctx.createDynamicsCompressor === 'function') {
          comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -18;
          comp.knee.value = 18;
          comp.ratio.value = 4;
          comp.attack.value = 0.004;
          comp.release.value = 0.18;
        }
      } catch (e) { comp = null; }

      var chainTail = master;
      if (shelf) { chainTail.connect(shelf); chainTail = shelf; }
      if (comp) { chainTail.connect(comp); chainTail = comp; }
      chainTail.connect(ctx.destination);

      // SFX 总线
      var sfxBus = ctx.createGain();
      sfxBus.gain.value = state.sfxEnabled ? (state.sfxVolume / 100) : 0;
      sfxBus.connect(master);

      // BGM 总线（默认增益由音量映射；真正播放时再做淡入）
      var bgmBus = ctx.createGain();
      bgmBus.gain.value = 0.0001;
      bgmBus.connect(master);

      // BGM 轻延迟发送（1/8 附点约 0.577s，反馈 2 次，湿声低）
      var bgmSend = null, bgmDelay = null, bgmDelayFb = null, bgmDelayWet = null, bgmDelayDamp = null;
      try {
        if (typeof ctx.createDelay === 'function') {
          bgmDelay = ctx.createDelay(1.0);
          bgmDelay.delayTime.value = BEAT * 0.75; // 附点八分 ≈ 0.577s
          bgmDelayFb = ctx.createGain();
          bgmDelayFb.gain.value = 0.20;
          bgmDelayWet = ctx.createGain();
          bgmDelayWet.gain.value = 0.85;
          bgmSend = ctx.createGain();
          bgmSend.gain.value = 0.10;
          if (typeof ctx.createBiquadFilter === 'function') {
            bgmDelayDamp = ctx.createBiquadFilter();
            bgmDelayDamp.type = 'lowpass';
            bgmDelayDamp.frequency.value = 1800;
          }
          bgmSend.connect(bgmDelay);
          if (bgmDelayDamp) {
            bgmDelay.connect(bgmDelayDamp);
            bgmDelayDamp.connect(bgmDelayFb);
            bgmDelayFb.connect(bgmDelay);
            bgmDelayDamp.connect(bgmDelayWet);
          } else {
            bgmDelay.connect(bgmDelayFb);
            bgmDelayFb.connect(bgmDelay);
            bgmDelay.connect(bgmDelayWet);
          }
          bgmDelayWet.connect(bgmBus);
        }
      } catch (e) {
        bgmSend = null; bgmDelay = null; bgmDelayFb = null; bgmDelayWet = null; bgmDelayDamp = null;
      }

      // v1.2 轻量环境层总线（独立于 BGM 音量，但受总开关/moodDuck 控制；默认随 BGM 启停）
      var ambientBus = ctx.createGain();
      ambientBus.gain.value = 0.0001;
      ambientBus.connect(master);

      state.ctx = ctx;
      state.master = master;
      state.shelf = shelf;
      state.comp = comp;
      state.sfxBus = sfxBus;
      state.bgmBus = bgmBus;
      state.ambientBus = ambientBus;
      state.bgmSend = bgmSend;
      state.bgmDelay = bgmDelay;
      state.bgmDelayFb = bgmDelayFb;
      state.bgmDelayWet = bgmDelayWet;
      state.bgmDelayDamp = bgmDelayDamp;
      state.bgmNodes = [];
      state.bgmRunning = false;
      state.noiseBuffer = null;
      state.noiseBufferSr = 0;
      state.ambientPlaying = false;
      state.ambientLayerTimer = null;
      state.ambientLayerNodes = [];
      state.ambientNoiseBuffer = null;
      state.ambientNoiseBufferSr = 0;
      state.resumeAt = 0;

      try {
        ctx.onstatechange = function () { onCtxStateChange(); };
      } catch (e) { /* ignore */ }

      if (ctx.state === 'suspended') resumeCtx(ctx);
      return ctx;
    } catch (e) {
      cleanupContext();
      return null;
    }
  }

  function onCtxStateChange() {
    try {
      var ctx = state.ctx;
      if (!ctx) return;
      if (ctx.state === 'running') {
        if (state.enabled && state.gestureSeen && !documentHidden()) syncPlayback();
      } else if (ctx.state === 'suspended' || ctx.state === 'closed') {
        if (state.bgmRunning) stopBgm(true);
      }
    } catch (e) { /* ignore */ }
  }

  function syncPlayback() {
    try {
      if (!state.enabled || !state.gestureSeen || documentHidden()) return;
      var ctx = ensureContext();
      if (!ctx) return;
      if (ctx.state === 'running') {
        if (state.bgmEnabled && state.bgmVolume > 0) {
          if (!state.bgmRunning) startBgmNow();
          else if (state.ambientEnabled && state.ambientVolume > 0 && !state.ambientPlaying) startAmbientLayer();
        }
        if (state.ambientWanted) startAmbientNodes();
      } else if (ctx.state === 'suspended') {
        resumeCtx(ctx);
      }
    } catch (e) { /* ignore */ }
  }

  /* ---------------- 增益 / mood duck ---------------- */

  function moodDuck() {
    var m = state.mood || {};
    var d = 1;
    if (m.screen && m.screen !== 'park') d *= 0.55;
    if (m.paused) d *= 0.45;
    if (m.overlay) d *= 0.75;
    return Math.max(0.25, Math.min(1, d));
  }

  // v1.2.1：统一时段校验（dawn/day/dusk/night），非法值回退 day
  function normalizePhase(p) {
    var v = String(p == null ? '' : p).toLowerCase();
    if (v === 'dawn' || v === 'dusk' || v === 'night') return v;
    return 'day';
  }

  // 当前时段（不含 party 覆盖）
  function currentPhase() {
    return normalizePhase(state.mood && state.mood.timePhase);
  }

  // 当前有效 BGM 变体名：party 优先，其余为 dawn/day/dusk/night
  function effectiveVariant() {
    var m = state.mood || {};
    if (m.party) return 'party';
    return normalizePhase(m.timePhase);
  }

  // v1.2：按时段/派对/热闹程度返回同一 BGM 的声部/节奏/滤波/音量变体参数
  // 默认 day + party=false + crowded=false 与 v1.1 完全一致（variantGain=1）。
  // v1.2.1：新增 dawn 晨间变体（更轻的晨光编配：780Hz 暖垫、无沙锤或极轻、略低主旋律/低音）。
  function currentVariant() {
    var m = state.mood || {};
    var phase = normalizePhase(m.timePhase);
    var v;
    if (phase === 'dawn') {
      v = { phase: 'dawn', padFilter: 800, harm: true, leadGain: 0.92, bassGain: 0.85, padGain: 0.97, shaker: 'dawn', melody: 'full', variantGain: 0.90 };
    } else if (phase === 'dusk') {
      v = { phase: 'dusk', padFilter: 680, harm: false, leadGain: 0.85, bassGain: 0.90, padGain: 1.0, shaker: 'sparse', melody: 'full', variantGain: 0.86 };
    } else if (phase === 'night') {
      v = { phase: 'night', padFilter: 560, harm: false, leadGain: 0.75, bassGain: 0.72, padGain: 0.95, shaker: 'none', melody: 'sparse', variantGain: 0.72 };
    } else {
      v = { phase: 'day', padFilter: 900, harm: true, leadGain: 1.0, bassGain: 1.0, padGain: 1.0, shaker: 'standard', melody: 'full', variantGain: 1.0 };
    }
    if (m.party) {
      v.party = true;
      v.padFilter = 1150;
      v.harm = true;
      v.leadGain = 1.02;
      v.bassGain = 1.05;
      v.shaker = 'lively';
      v.melody = 'full';
      v.variantGain = 1.05;
    } else if (m.crowded) {
      v.crowded = true;
      if (v.shaker === 'none' || v.shaker === 'sparse' || v.shaker === 'dawn') v.shaker = 'steady';
      v.leadGain = Math.min(1.05, v.leadGain + 0.03);
      v.bassGain = Math.min(1.05, v.bassGain + 0.03);
      v.variantGain = Math.max(v.variantGain, 0.95);
    }
    return v;
  }

  function variantGain() {
    return currentVariant().variantGain;
  }

  // v1.2.1：可客观比较的 BGM 变体配置（供 getState/debugState 验收钩子）
  function bgmProfile() {
    var v = currentVariant();
    var m = state.mood || {};
    return {
      variant: effectiveVariant(),
      timePhase: currentPhase(),
      phaseMode: v.phase,
      party: !!m.party,
      crowded: !!m.crowded,
      padFilter: v.padFilter,
      harm: !!v.harm,
      leadGain: v.leadGain,
      bassGain: v.bassGain,
      padGain: v.padGain,
      shaker: v.shaker,
      melody: v.melody,
      variantGain: v.variantGain,
      bpm: BPM,
      bars: BARS
    };
  }

  function bgmSeqInfo() {
    var v = currentVariant();
    return 'C-pentatonic-16bars:A/B:' + effectiveVariant() + ':melody=' + v.melody + ':shaker=' + v.shaker + ':cutoff=' + v.padFilter;
  }

  // v1.2.1：环境层氛围配置（按 dawn/day/dusk/night + crowded/party）——昼夜可辨、配置可测
  function ambientProfile() {
    var m = state.mood || {};
    var phase = normalizePhase(m.timePhase);
    var crowded = !!m.crowded, party = !!m.party;
    var bird, water, whisperBase, insects, gust, minMs, maxMs, breezeCutoff, breezeGain;
    if (phase === 'dawn') {
      bird = 0.46; water = 0.22; whisperBase = 0.10; insects = 0.04; gust = 0.14;
      minMs = 4500; maxMs = 9000; breezeCutoff = 620; breezeGain = 0.14;
    } else if (phase === 'dusk') {
      bird = 0.24; water = 0.22; whisperBase = 0.16; insects = 0.10; gust = 0.14;
      minMs = 5800; maxMs = 10500; breezeCutoff = 500; breezeGain = 0.15;
    } else if (phase === 'night') {
      bird = 0.05; water = 0.22; whisperBase = 0.07; insects = 0.42; gust = 0.14;
      minMs = 7500; maxMs = 13500; breezeCutoff = 470; breezeGain = 0.13;
    } else {
      bird = party ? 0.34 : 0.40; water = 0.22; whisperBase = 0.16; insects = 0.02; gust = 0.14;
      minMs = 4200; maxMs = 8500; breezeCutoff = 520; breezeGain = 0.16;
    }
    var whisper = whisperBase * (crowded ? 2.2 : 1) * (party ? 1.5 : 1);
    if (crowded || party) { minMs *= 0.62; maxMs *= 0.68; }
    var suffix = party ? '-party' : (crowded ? '-crowded' : '');
    return {
      phase: phase,
      variant: phase + suffix,
      crowded: crowded,
      party: party,
      weights: { bird: bird, water: water, whisper: whisper, insects: insects, gust: gust },
      eventMinMs: Math.round(minMs),
      eventMaxMs: Math.round(maxMs),
      breezeCutoffHz: breezeCutoff,
      breezeGain: breezeGain
    };
  }

  function bgmTargetGain() {
    return BGM_BUS_MAX * (state.bgmVolume / 100) * moodDuck() * variantGain();
  }

  function ambientTargetGain() {
    return AMBIENT_BUS_MAX * (state.ambientVolume / 100) * moodDuck();
  }

  function applyAmbientGain() {
    try {
      if (!state.ctx || !state.ambientBus || !state.ambientPlaying) return;
      var now = state.ctx.currentTime;
      var target = Math.max(0.0001, ambientTargetGain());
      var g = state.ambientBus.gain;
      if (typeof g.cancelScheduledValues === 'function' && typeof g.setTargetAtTime === 'function') {
        g.cancelScheduledValues(now);
        g.setTargetAtTime(target, now, 0.15);
      } else {
        g.value = target;
      }
    } catch (e) { /* ignore */ }
  }

  function applyBgmGain() {
    try {
      if (!state.ctx || !state.bgmBus || !state.bgmRunning) return;
      var now = state.ctx.currentTime;
      var target = Math.max(0.0001, bgmTargetGain());
      var g = state.bgmBus.gain;
      if (typeof g.cancelScheduledValues === 'function' && typeof g.setTargetAtTime === 'function') {
        g.cancelScheduledValues(now);
        g.setTargetAtTime(target, now, 0.12);
      } else {
        g.value = target;
      }
    } catch (e) { /* ignore */ }
  }

  function applySfxGain() {
    try {
      if (!state.ctx || !state.sfxBus) return;
      var target = state.sfxEnabled ? (state.sfxVolume / 100) : 0;
      var now = state.ctx.currentTime;
      var g = state.sfxBus.gain;
      if (typeof g.cancelScheduledValues === 'function' && typeof g.setTargetAtTime === 'function') {
        g.cancelScheduledValues(now);
        g.setTargetAtTime(target, now, 0.04);
      } else {
        g.value = target;
      }
    } catch (e) { /* ignore */ }
  }

  /* ---------------- 治愈循环 BGM（C 大调五声 / 78 BPM / 16 小节 ≈ 49.2s） ---------------- */

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  var CH = {
    Cadd9: { root: 48, pad: [60, 62, 64, 67] },  // C3 | C4 D4 E4 G4
    Am7:   { root: 45, pad: [57, 60, 64, 67] },  // A2 | A3 C4 E4 G4
    Fmaj7: { root: 41, pad: [53, 57, 60, 64] },  // F2 | F3 A3 C4 E4
    G6:    { root: 43, pad: [55, 59, 62, 64] },  // G2 | G3 B3 D4 E4
    Em7:   { root: 40, pad: [52, 55, 59, 62] },  // E2 | E3 G3 B3 D4
    Dm7:   { root: 50, pad: [53, 57, 60, 62] }   // D3 | F3 A3 C4 D4
  };

  // A 段 8 小节 + B 段 8 小节；第 16 小节 Cadd9 自然回到第 1 小节
  var PROGRESSION = [
    CH.Cadd9, CH.Am7, CH.Fmaj7, CH.G6, CH.Em7, CH.Am7, CH.Dm7, CH.G6,
    CH.Fmaj7, CH.G6, CH.Em7, CH.Am7, CH.Fmaj7, CH.G6, CH.Cadd9, CH.Cadd9
  ];

  // 旋律：只使用 C 大调五声 C-D-E-G-A（C5=72 … E6=88），[拍, MIDI, 拍数]
  var MELODY = [
    [[0, 76, 1], [1, 79, 1], [2, 84, 1.5], [3.5, 81, 0.5]],
    [[0, 81, 1], [1, 79, 1], [2, 76, 2]],
    [[0, 74, 1], [1, 76, 1], [2, 79, 1], [3, 81, 1]],
    [[0, 79, 1.5], [1.5, 76, 0.5], [2, 74, 2]],
    [[0, 76, 0.5], [0.5, 79, 0.5], [1, 81, 1], [2, 79, 1], [3, 76, 1]],
    [[0, 74, 1], [1, 76, 1], [2, 79, 2]],
    [[0, 81, 1], [1, 79, 1], [2, 76, 1], [3, 74, 1]],
    [[0, 76, 1], [1, 74, 1], [2, 76, 1.5], [3.5, 79, 0.5]],
    [[0, 81, 1], [1, 84, 1], [2, 81, 1], [3, 79, 1]],
    [[0, 79, 1], [1, 86, 1], [2, 88, 1.5], [3.5, 86, 0.5]],
    [[0, 86, 1], [1, 88, 1], [2, 86, 1], [3, 79, 1]],
    [[0, 76, 1], [1, 79, 1], [2, 81, 1], [3, 84, 1]],
    [[0, 81, 2], [2, 84, 1], [3, 81, 1]],
    [[0, 79, 1], [1, 76, 1], [2, 74, 1], [3, 76, 1]],
    [[0, 76, 1], [1, 79, 1], [2, 84, 2]],
    [[0, 84, 1], [1, 81, 1], [2, 79, 2]]
  ];

  function bgmTrack(node) {
    if (!node) return;
    state.bgmNodes.push(node);
  }

  function bgmUntrack(node) {
    if (!node) return;
    var i = state.bgmNodes.indexOf(node);
    if (i >= 0) state.bgmNodes.splice(i, 1);
  }

  function getNoiseBuffer(ctx) {
    try {
      var sr = ctx.sampleRate || 44100;
      if (state.noiseBuffer && state.noiseBufferSr === sr) return state.noiseBuffer;
      var len = Math.max(1, Math.floor(sr * 0.4));
      var buf = ctx.createBuffer(1, len, sr);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      state.noiseBuffer = buf;
      state.noiseBufferSr = sr;
      return buf;
    } catch (e) { return null; }
  }

  // v1.2 环境层专用较长噪声缓冲（2s），用于微风环回/低语/阵风
  function getAmbientNoiseBuffer(ctx) {
    try {
      var sr = ctx.sampleRate || 44100;
      if (state.ambientNoiseBuffer && state.ambientNoiseBufferSr === sr) return state.ambientNoiseBuffer;
      var len = Math.max(1, Math.floor(sr * 2.0));
      var buf = ctx.createBuffer(1, len, sr);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      state.ambientNoiseBuffer = buf;
      state.ambientNoiseBufferSr = sr;
      return buf;
    } catch (e) { return null; }
  }

  // 音乐盒/木琴主旋律：triangle 基音 + 极轻 sine 泛音，快速衰减
  // v1.2 追加 leadGain（变体主旋律增益）与 harm（是否叠高八度泛音；白天为 true）
  function bgmLeadNote(ctx, t, freq, durSec, vel, jitter, leadGain, harm) {
    try {
      if (!ctx || !state.bgmBus || !isFinite(freq)) return;
      var t0 = Math.max(ctx.currentTime + 0.005, t + (jitter || 0));
      var release = Math.min(2.4, Math.max(0.55, durSec * 0.95 + 0.55));
      var peak = Math.max(0.03, 0.50 * (vel == null ? 1 : vel) * (leadGain == null ? 1 : leadGain));
      var amp = ctx.createGain();
      var o1 = ctx.createOscillator();
      o1.type = 'triangle';
      o1.frequency.setValueAtTime(freq, t0);
      var o2 = null, g2 = null;
      if (harm !== false && freq * 2 <= 1800) {
        o2 = ctx.createOscillator();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(freq * 2, t0);
        g2 = ctx.createGain();
        g2.gain.value = 0.13;
        o2.connect(g2);
        g2.connect(amp);
      }
      o1.connect(amp);
      amp.connect(state.bgmBus);
      if (state.bgmSend) {
        try { amp.connect(state.bgmSend); } catch (e) { /* ignore */ }
      }
      var eg = amp.gain;
      eg.setValueAtTime(0.0001, t0);
      eg.linearRampToValueAtTime(peak, t0 + 0.012);
      eg.exponentialRampToValueAtTime(0.0001, t0 + release);

      bgmTrack(o1);
      if (o2) {
        bgmTrack(o2);
        o2.onended = function () {
          bgmUntrack(o2);
          try { o2.disconnect(); } catch (e) { /* ignore */ }
          if (g2) { try { g2.disconnect(); } catch (e2) { /* ignore */ } }
        };
        o2.start(t0);
        o2.stop(t0 + release + 0.05);
      }
      o1.onended = function () {
        bgmUntrack(o1);
        try { o1.disconnect(); } catch (e) { /* ignore */ }
        try { amp.disconnect(); } catch (e2) { /* ignore */ }
      };
      o1.start(t0);
      o1.stop(t0 + release + 0.05);
    } catch (e) { /* ignore */ }
  }

  // 暖垫：四个和弦音 × 两个微失谐正弦，共享低通与缓慢包络
  // v1.2 追加 cutoff（分时段滤波截止：day 900 / dusk 680 / night 560 / party 1150）与 padGain
  function bgmPadChord(ctx, t, durSec, midis, cutoff, padGain) {
    try {
      if (!ctx || !state.bgmBus || !midis || !midis.length) return;
      var amp = ctx.createGain();
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff || 900;
      filter.Q.value = 0.4;
      filter.connect(amp);
      amp.connect(state.bgmBus);
      var peak = 0.09 * (padGain == null ? 1 : padGain);
      var eg = amp.gain;
      eg.setValueAtTime(0.0001, t);
      eg.linearRampToValueAtTime(peak, t + 0.7);
      eg.setValueAtTime(peak, t + Math.max(0.8, durSec - 0.2));
      eg.exponentialRampToValueAtTime(0.0001, t + durSec + 1.1);

      var stopAt = t + durSec + 1.15;
      var oscs = [];
      var firstOsc = null;
      for (var i = 0; i < midis.length; i++) {
        var f = midiToFreq(midis[i]);
        for (var k = 0; k < 2; k++) {
          var osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t);
          try { osc.detune.value = k === 0 ? -5 : 5; } catch (e) { /* ignore */ }
          osc.connect(filter);
          bgmTrack(osc);
          oscs.push(osc);
          if (!firstOsc) firstOsc = osc;
          osc.start(t);
          osc.stop(stopAt);
        }
      }
      for (var j = 0; j < oscs.length; j++) {
        (function (o) {
          if (o === firstOsc) {
            o.onended = function () {
              bgmUntrack(o);
              for (var m = 0; m < oscs.length; m++) {
                try { oscs[m].disconnect(); } catch (e) { /* ignore */ }
              }
              try { filter.disconnect(); } catch (e) { /* ignore */ }
              try { amp.disconnect(); } catch (e) { /* ignore */ }
            };
          } else {
            o.onended = function () {
              bgmUntrack(o);
              try { o.disconnect(); } catch (e) { /* ignore */ }
            };
          }
        })(oscs[j]);
      }
    } catch (e) { /* ignore */ }
  }

  // 轻低音：triangle + sine 根音，柔和衰减；v1.2 追加 gainMul（变体低音增益）
  function bgmBassNote(ctx, t, freq, durSec, gainMul) {
    try {
      if (!ctx || !state.bgmBus || !isFinite(freq)) return;
      var amp = ctx.createGain();
      var o1 = ctx.createOscillator();
      o1.type = 'triangle';
      o1.frequency.setValueAtTime(freq, t);
      var o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(freq, t);
      var g2 = ctx.createGain();
      g2.gain.value = 0.5;
      o2.connect(g2);
      g2.connect(amp);
      o1.connect(amp);
      amp.connect(state.bgmBus);
      var peak = 0.30 * (gainMul == null ? 1 : gainMul);
      var end = t + durSec * 0.95 + 0.18;
      var eg = amp.gain;
      eg.setValueAtTime(0.0001, t);
      eg.linearRampToValueAtTime(peak, t + 0.03);
      eg.exponentialRampToValueAtTime(0.0001, end);

      bgmTrack(o1);
      bgmTrack(o2);
      o2.onended = function () {
        bgmUntrack(o2);
        try { o2.disconnect(); } catch (e) { /* ignore */ }
        try { g2.disconnect(); } catch (e2) { /* ignore */ }
      };
      o1.onended = function () {
        bgmUntrack(o1);
        try { o1.disconnect(); } catch (e) { /* ignore */ }
        try { amp.disconnect(); } catch (e2) { /* ignore */ }
      };
      o1.start(t);
      o2.start(t);
      o1.stop(end + 0.05);
      o2.stop(end + 0.05);
    } catch (e) { /* ignore */ }
  }

  // v1.2.1：派对第 3 拍五度低音（单正弦，保持节点预算；不替代根音低音）
  function bgmBassFifth(ctx, t, freq, durSec, gainMul) {
    try {
      if (!ctx || !state.bgmBus || !isFinite(freq)) return;
      var amp = ctx.createGain();
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.connect(amp);
      amp.connect(state.bgmBus);
      var peak = Math.max(0.02, 0.20 * (gainMul == null ? 1 : gainMul));
      var end = t + durSec * 0.95 + 0.18;
      var eg = amp.gain;
      eg.setValueAtTime(0.0001, t);
      eg.linearRampToValueAtTime(peak, t + 0.03);
      eg.exponentialRampToValueAtTime(0.0001, end);
      bgmTrack(osc);
      osc.onended = function () {
        bgmUntrack(osc);
        try { osc.disconnect(); } catch (e) { /* ignore */ }
        try { amp.disconnect(); } catch (e2) { /* ignore */ }
      };
      osc.start(t);
      osc.stop(end + 0.05);
    } catch (e) { /* ignore */ }
  }

  // 极轻节奏：带通噪声小沙锤（只落在 2/4 拍，音量很低）
  function bgmShaker(ctx, t, vel) {
    try {
      if (!ctx || !state.bgmBus) return;
      var buf = getNoiseBuffer(ctx);
      if (!buf) return;
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.8;
      var g = ctx.createGain();
      var peak = Math.max(0.004, 0.03 * (vel == null ? 1 : vel));
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(filter);
      filter.connect(g);
      g.connect(state.bgmBus);
      bgmTrack(src);
      src.onended = function () {
        bgmUntrack(src);
        try { src.disconnect(); } catch (e) { /* ignore */ }
        try { filter.disconnect(); } catch (e2) { /* ignore */ }
        try { g.disconnect(); } catch (e3) { /* ignore */ }
      };
      src.start(t);
      src.stop(t + 0.09);
    } catch (e) { /* ignore */ }
  }

  function scheduleBgmBar(barIndex, t0, loop) {
    try {
      var chord = PROGRESSION[barIndex];
      if (!chord) return;
      var v = currentVariant();
      bgmPadChord(state.ctx, t0, BAR, chord.pad, v.padFilter, v.padGain);
      bgmBassNote(state.ctx, t0 + 0.01, midiToFreq(chord.root), BAR * 0.9, v.bassGain);
      // 派对变体：低音在第 3 拍加一个轻量单正弦五度音，增强律动且控制节点数
      if (v.party) {
        bgmBassFifth(state.ctx, t0 + 2 * BEAT, midiToFreq(chord.root + 7), BAR * 0.32, v.bassGain * 0.70);
      }
      var notes = MELODY[barIndex] || [];
      if (v.melody === 'sparse') {
        // 夜晚/安静变体：保留长音与隔音，旋律更稀疏
        notes = notes.filter(function (n, idx) { return idx % 2 === 0 || (n && n[2] >= 2); });
      }
      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        if (!n) continue;
        var beat = n[0], midi = n[1], d = n[2];
        var durSec = Math.max(0.16, d * BEAT);
        var vel = 0.80 + (((i * 5 + loop * 3 + barIndex * 7) % 6) / 6) * 0.20;
        var jitter = (((i * 7 + loop * 11 + barIndex * 3) % 9) - 4) * 0.003;
        bgmLeadNote(state.ctx, t0 + beat * BEAT, midiToFreq(midi), durSec, vel, jitter, v.leadGain, v.harm);
      }
      // 节奏层：默认 standard 与 v1.1 完全一致；dawn 晨间极轻单拍；
      // dusk 稀疏、night 无节奏、crowded 3 拍稳态、party 4 拍热闹（收紧节点，bgmNodes ≤64）
      if (v.shaker === 'lively') {
        var partyVel = [0.48, 0.62, 0.54, 0.72];
        for (var h = 0; h < 4; h++) bgmShaker(state.ctx, t0 + h * BEAT, partyVel[h]);
      } else if (v.shaker === 'steady') {
        bgmShaker(state.ctx, t0 + BEAT, 0.42);
        bgmShaker(state.ctx, t0 + 2 * BEAT, 0.30);
        bgmShaker(state.ctx, t0 + 3 * BEAT, 0.48);
      } else if (v.shaker === 'dawn') {
        bgmShaker(state.ctx, t0 + 3 * BEAT, 0.28);
      } else if (v.shaker === 'sparse') {
        bgmShaker(state.ctx, t0 + 3 * BEAT, 0.35);
      } else if (v.shaker === 'standard') {
        if (barIndex >= 8) {
          bgmShaker(state.ctx, t0 + BEAT, 0.85);
          bgmShaker(state.ctx, t0 + 3 * BEAT, 0.70);
        } else {
          bgmShaker(state.ctx, t0 + 3 * BEAT, 0.55);
        }
      }
    } catch (e) { /* ignore */ }
  }

  function bgmSchedule() {
    try {
      if (!state.bgmRunning) return;
      var ctx = state.ctx;
      if (!ctx || ctx.state !== 'running' || !state.enabled || !state.bgmEnabled || state.hidden || documentHidden()) {
        stopBgm(true);
        return;
      }
      var now = ctx.currentTime;
      var guard = 0;
      while (state.bgmNextTime < now + BGM_LOOKAHEAD && guard < 4) {
        scheduleBgmBar(state.bgmBar, state.bgmNextTime, state.bgmLoop);
        state.bgmNextTime += BAR;
        state.bgmBar++;
        if (state.bgmBar >= BARS) {
          state.bgmBar = 0;
          state.bgmLoop++;
        }
        guard++;
      }
      if (state.bgmTimer) {
        try { clearTimeout(state.bgmTimer); } catch (e) { /* ignore */ }
        state.bgmTimer = null;
      }
      var wait = Math.max(200, (state.bgmNextTime - ctx.currentTime - BGM_LOOKAHEAD) * 1000);
      state.bgmTimer = setTimeout(function () {
        state.bgmTimer = null;
        bgmSchedule();
      }, wait);
    } catch (e) {
      stopBgm(true);
    }
  }

  function startBgmNow() {
    try {
      if (state.bgmRunning) return true;
      if (!state.enabled || !state.bgmEnabled || !state.gestureSeen) return false;
      if (state.hidden || documentHidden()) return false;
      if (state.bgmVolume <= 0) return false;
      var ctx = ensureContext();
      if (!ctx || !state.bgmBus || ctx.state !== 'running') return false;

      state.bgmRunning = true;
      state.bgmBar = 0;
      state.bgmLoop = 0;
      state.bgmNextTime = ctx.currentTime + 0.10;

      var now = ctx.currentTime;
      var target = Math.max(0.0001, bgmTargetGain());
      try {
        var g = state.bgmBus.gain;
        if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(now);
        if (typeof g.setValueAtTime === 'function') g.setValueAtTime(0.0001, now);
        if (typeof g.linearRampToValueAtTime === 'function') g.linearRampToValueAtTime(target, now + BGM_FADE_IN);
        else g.value = target;
      } catch (e) { try { state.bgmBus.gain.value = target; } catch (e2) { /* ignore */ } }

      bgmSchedule();
      if (state.ambientEnabled && state.ambientVolume > 0) startAmbientLayer();
      return true;
    } catch (e) {
      state.bgmRunning = false;
      return false;
    }
  }

  function stopBgm(immediate) {
    try {
      if (state.bgmTimer) {
        try { clearTimeout(state.bgmTimer); } catch (e) { /* ignore */ }
        state.bgmTimer = null;
      }
      var was = state.bgmRunning;
      state.bgmRunning = false;
      var ctx = state.ctx;
      if (ctx && state.bgmBus) {
        var now = ctx.currentTime;
        var dur = immediate ? 0.05 : BGM_FADE_OUT;
        try {
          var g = state.bgmBus.gain;
          if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(now);
          var cur = (typeof g.value === 'number' && g.value > 0) ? g.value : 0.0001;
          if (typeof g.setValueAtTime === 'function') g.setValueAtTime(Math.max(0.0001, cur), now);
          if (typeof g.exponentialRampToValueAtTime === 'function') g.exponentialRampToValueAtTime(0.0001, now + dur);
          else g.value = 0.0001;
        } catch (e) { /* ignore */ }
      }
      var stopAt = ctx ? ctx.currentTime + (immediate ? 0.08 : 0.18) : 0;
      if (state.bgmNodes && state.bgmNodes.length) {
        var nodes = state.bgmNodes.slice();
        state.bgmNodes.length = 0;
        for (var i = 0; i < nodes.length; i++) {
          try { nodes[i].stop(stopAt); } catch (e) { /* ignore */ }
        }
      }
      try { stopAmbientLayer(!!immediate); } catch (e) { /* ignore */ }
      return was;
    } catch (e) {
      state.bgmRunning = false;
      return false;
    }
  }

  /* ---------------- 短音效：统一 C 大调五声/和弦音色与响度分层 ---------------- */

  function clampFreq(v) {
    if (!isFinite(v) || v <= 0) return 440;
    return Math.min(4000, Math.max(40, v));
  }

  function tone(ctx, dest, opt) {
    if (!ctx || !dest || !opt) return null;
    var t0 = opt.t0;
    var type = opt.type || 'sine';
    var f0 = clampFreq(opt.f0);
    var f1 = opt.f1 ? clampFreq(opt.f1) : f0;
    var dur = Math.min(3.5, Math.max(0.03, opt.dur || 0.15));
    var attack = Math.min(dur * 0.5, Math.max(0.002, opt.attack || 0.008));
    var peak = Math.min(0.9, Math.max(0.0005, opt.gain == null ? 0.16 : opt.gain));
    var glide = Math.min(dur, Math.max(0.01, opt.slide || dur));

    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type;
    try { osc.frequency.setValueAtTime(f0, t0); } catch (e) { return null; }
    if (f1 !== f0) {
      try {
        if (opt.glide === 'exp') osc.frequency.exponentialRampToValueAtTime(f1, t0 + glide);
        else osc.frequency.linearRampToValueAtTime(f1, t0 + glide);
      } catch (e) { /* ignore */ }
    }
    try {
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    } catch (e) {
      try { g.gain.value = peak; } catch (e2) { /* ignore */ }
    }
    try {
      osc.connect(g);
      g.connect(dest);
    } catch (e) { return null; }

    state.voices++;
    var done = false;
    var fallbackTimer = null;
    function finish() {
      if (done) return;
      done = true;
      if (fallbackTimer) {
        try { clearTimeout(fallbackTimer); } catch (e) { /* ignore */ }
        fallbackTimer = null;
      }
      state.voices = Math.max(0, state.voices - 1);
      try { osc.onended = null; } catch (e) { /* ignore */ }
      try { osc.disconnect(); } catch (e) { /* ignore */ }
      try { g.disconnect(); } catch (e) { /* ignore */ }
    }
    try { osc.onended = finish; } catch (e) { /* ignore */ }
    try {
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    } catch (e) {
      finish();
      return null;
    }
    try {
      fallbackTimer = setTimeout(finish, Math.max(80, (dur + 0.4) * 1000));
    } catch (e) { /* ignore */ }
    return osc;
  }

  function noiseBurst(ctx, dest, opt) {
    if (!ctx || !dest || !opt) return;
    try {
      var t0 = opt.t0;
      var dur = Math.min(1.2, Math.max(0.05, opt.dur || 0.2));
      var buffer = getNoiseBuffer(ctx);
      if (!buffer) return;
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      var filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.1;
      filter.frequency.setValueAtTime(clampFreq(opt.f0 || 900), t0);
      if (opt.f1) {
        try { filter.frequency.exponentialRampToValueAtTime(clampFreq(opt.f1), t0 + dur); } catch (e) { /* ignore */ }
      }
      var g = ctx.createGain();
      var peak = Math.min(0.5, Math.max(0.001, opt.gain == null ? 0.035 : opt.gain));
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.05, dur * 0.4));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(dest);
      src.onended = function () {
        try { src.disconnect(); } catch (e) { /* ignore */ }
        try { filter.disconnect(); } catch (e) { /* ignore */ }
        try { g.disconnect(); } catch (e) { /* ignore */ }
      };
      src.start(t0);
      src.stop(t0 + dur + 0.03);
    } catch (e) { /* ignore */ }
  }

  // 6 个短音效：统一 C 大调五声/和弦音，全部避开 2kHz 以上刺耳主频
  var SFX_DEFS = {
    // L1 微反馈：木质轻点，2 个音符，短促
    tap: {
      voices: 2, priority: 1,
      fn: function (ctx, out, t) {
        tone(ctx, out, { t0: t, type: 'triangle', f0: 523.25, f1: 659.25, slide: 0.035, dur: 0.065, gain: 0.16, attack: 0.004 });
        tone(ctx, out, { t0: t + 0.01, type: 'sine', f0: 783.99, dur: 0.05, gain: 0.04, attack: 0.003 });
      }
    },
    // L3 奖励：G5–C6–E6 亮晶晶小铃铛 + 低 C5 暖底
    coin: {
      voices: 4, priority: 3,
      fn: function (ctx, out, t) {
        tone(ctx, out, { t0: t, type: 'triangle', f0: 783.99, dur: 0.10, gain: 0.16, attack: 0.004 });
        tone(ctx, out, { t0: t + 0.07, type: 'triangle', f0: 1046.50, dur: 0.15, gain: 0.16, attack: 0.004 });
        tone(ctx, out, { t0: t + 0.135, type: 'triangle', f0: 1318.51, dur: 0.26, gain: 0.13, attack: 0.005 });
        tone(ctx, out, { t0: t, type: 'sine', f0: 523.25, dur: 0.34, gain: 0.07, attack: 0.01 });
      }
    },
    // L2 互动：C5–E5–G5 上行温暖招呼 + 轻 C6
    greet: {
      voices: 4, priority: 2,
      fn: function (ctx, out, t) {
        tone(ctx, out, { t0: t, type: 'sine', f0: 523.25, dur: 0.16, gain: 0.13, attack: 0.01 });
        tone(ctx, out, { t0: t + 0.085, type: 'triangle', f0: 659.25, dur: 0.18, gain: 0.13, attack: 0.01 });
        tone(ctx, out, { t0: t + 0.17, type: 'triangle', f0: 783.99, f1: 830, slide: 0.11, dur: 0.24, gain: 0.14, attack: 0.012 });
        tone(ctx, out, { t0: t + 0.20, type: 'sine', f0: 1046.50, dur: 0.13, gain: 0.055, attack: 0.01 });
      }
    },
    // L2 互动：蹦跳的 C 五声小琶音
    happy: {
      voices: 4, priority: 2,
      fn: function (ctx, out, t) {
        var seq = [523.25, 659.25, 783.99, 1046.50];
        for (var i = 0; i < seq.length; i++) {
          tone(ctx, out, {
            t0: t + i * 0.068,
            type: 'triangle',
            f0: seq[i] * 0.97,
            f1: seq[i],
            slide: 0.032,
            dur: 0.20 + i * 0.035,
            gain: i === 3 ? 0.15 : 0.13,
            attack: 0.007
          });
        }
      }
    },
    // L4 警示：G4→E4 柔和下行两音 + 低 C4 垫底
    error: {
      voices: 3, priority: 3,
      fn: function (ctx, out, t) {
        tone(ctx, out, { t0: t, type: 'triangle', f0: 392.00, f1: 370, slide: 0.1, dur: 0.13, gain: 0.14, attack: 0.008 });
        tone(ctx, out, { t0: t + 0.115, type: 'triangle', f0: 329.63, f1: 311, slide: 0.12, dur: 0.18, gain: 0.13, attack: 0.008 });
        tone(ctx, out, { t0: t + 0.115, type: 'sine', f0: 261.63, dur: 0.22, gain: 0.06, attack: 0.012 });
      }
    },
    // L2 互动：轻气声 + F5–A5–C6 小风铃
    open: {
      voices: 3, priority: 2,
      fn: function (ctx, out, t) {
        noiseBurst(ctx, out, { t0: t, f0: 700, f1: 1800, dur: 0.15, gain: 0.035 });
        tone(ctx, out, { t0: t + 0.02, type: 'sine', f0: 698.46, dur: 0.16, gain: 0.11, attack: 0.012 });
        tone(ctx, out, { t0: t + 0.085, type: 'sine', f0: 880.00, dur: 0.18, gain: 0.10, attack: 0.012 });
        tone(ctx, out, { t0: t + 0.15, type: 'triangle', f0: 1046.50, dur: 0.26, gain: 0.11, attack: 0.012 });
      }
    }
  };

  /* ---------------- v1.2 轻量环境层：鸟鸣/微风/水声/低语/夜虫（纯合成，默认随 BGM 开启） ---------------- */

  function ambientLayerTrack(node) {
    if (!node) return;
    state.ambientLayerNodes.push(node);
  }

  function ambientLayerUntrack(node) {
    var arr = state.ambientLayerNodes;
    if (!arr) return;
    var idx = arr.indexOf(node);
    if (idx >= 0) arr.splice(idx, 1);
  }

  // 环境层轻音：不占 SFX 发声预算、不进入音效 counts，只计入 ambientLayerNodes
  function ambientTone(ctx, opt) {
    try {
      if (!ctx || !state.ambientBus || !opt) return null;
      if (state.ambientLayerNodes.length >= 26) return null;
      var t0 = Math.max(ctx.currentTime + 0.005, opt.t0 || 0);
      var dur = Math.min(2.5, Math.max(0.03, opt.dur || 0.12));
      var attack = Math.min(dur * 0.5, Math.max(0.004, opt.attack || 0.012));
      var f0 = clampFreq(opt.f0);
      var f1 = opt.f1 ? clampFreq(opt.f1) : f0;
      var peak = Math.min(0.5, Math.max(0.001, opt.gain == null ? 0.15 : opt.gain));
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = opt.type || 'sine';
      try {
        osc.frequency.setValueAtTime(f0, t0);
        if (f1 !== f0) {
          var slide = Math.max(0.01, Math.min(dur, opt.slide || dur * 0.8));
          osc.frequency.exponentialRampToValueAtTime(f1, t0 + slide);
        }
      } catch (e) { /* ignore */ }
      try {
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      } catch (e) { /* ignore */ }
      try { osc.connect(g); g.connect(state.ambientBus); } catch (e) {
        disconnectNode(osc); disconnectNode(g);
        return null;
      }
      ambientLayerTrack(osc);
      osc.onended = function () {
        ambientLayerUntrack(osc);
        try { osc.disconnect(); } catch (e) { /* ignore */ }
        try { g.disconnect(); } catch (e2) { /* ignore */ }
      };
      try {
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
      } catch (e) {
        ambientLayerUntrack(osc);
        disconnectNode(osc); disconnectNode(g);
        return null;
      }
      return osc;
    } catch (e) { return null; }
  }

  function ambientNoise(ctx, opt) {
    try {
      if (!ctx || !state.ambientBus || !opt) return null;
      if (state.ambientLayerNodes.length >= 26) return null;
      var buf = getAmbientNoiseBuffer(ctx);
      if (!buf) return null;
      var t0 = Math.max(ctx.currentTime + 0.005, opt.t0 || 0);
      var dur = Math.min(3.5, Math.max(0.1, opt.dur || 1.0));
      var attack = Math.min(dur * 0.45, Math.max(0.02, opt.attack || 0.25));
      var peak = Math.min(0.4, Math.max(0.001, opt.gain == null ? 0.1 : opt.gain));
      var f0 = clampFreq(opt.f0 || 500);
      var f1 = opt.f1 ? clampFreq(opt.f1) : f0;
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = false;
      var filter = ctx.createBiquadFilter();
      filter.type = opt.filterType || 'bandpass';
      filter.frequency.setValueAtTime(f0, t0);
      if (f1 !== f0) {
        try { filter.frequency.exponentialRampToValueAtTime(f1, t0 + dur); } catch (e) { /* ignore */ }
      }
      filter.Q.value = opt.q == null ? 0.7 : opt.q;
      var g = ctx.createGain();
      try {
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      } catch (e) { /* ignore */ }
      try {
        src.connect(filter);
        filter.connect(g);
        g.connect(state.ambientBus);
      } catch (e) {
        disconnectNode(src); disconnectNode(filter); disconnectNode(g);
        return null;
      }
      ambientLayerTrack(src);
      src.onended = function () {
        ambientLayerUntrack(src);
        try { src.disconnect(); } catch (e) { /* ignore */ }
        try { filter.disconnect(); } catch (e2) { /* ignore */ }
        try { g.disconnect(); } catch (e3) { /* ignore */ }
      };
      try {
        src.start(t0);
        src.stop(t0 + dur + 0.05);
      } catch (e) {
        ambientLayerUntrack(src);
        disconnectNode(src); disconnectNode(filter); disconnectNode(g);
        return null;
      }
      return src;
    } catch (e) { return null; }
  }

  // 持续微风底噪：2s 噪声环回 + 520Hz 低通 + 0.07Hz 缓慢起伏 LFO（约 5 个节点）
  function startAmbientBreeze(ctx, t) {
    try {
      if (!ctx || !state.ambientBus) return;
      if (state.ambientLayerNodes.length >= 24) return;
      var buf = getAmbientNoiseBuffer(ctx);
      if (!buf) return;
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      var prof = ambientProfile();
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = prof.breezeCutoffHz || 520;
      filter.Q.value = 0.4;
      var g = ctx.createGain();
      var breezePeak = prof.breezeGain || 0.16;
      try {
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(breezePeak, t + 2.2);
      } catch (e) { /* ignore */ }
      var lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.07;
      var lg = ctx.createGain();
      lg.gain.value = 0.045;
      try {
        lfo.connect(lg);
        lg.connect(g.gain);
        src.connect(filter);
        filter.connect(g);
        g.connect(state.ambientBus);
      } catch (e) {
        disconnectNode(src); disconnectNode(filter); disconnectNode(g);
        disconnectNode(lfo); disconnectNode(lg);
        return;
      }
      ambientLayerTrack(src);
      ambientLayerTrack(lfo);
      lfo.onended = function () {
        ambientLayerUntrack(lfo);
        try { lfo.disconnect(); } catch (e) { /* ignore */ }
        try { lg.disconnect(); } catch (e2) { /* ignore */ }
      };
      src.onended = function () {
        ambientLayerUntrack(src);
        try { src.disconnect(); } catch (e) { /* ignore */ }
        try { filter.disconnect(); } catch (e2) { /* ignore */ }
        try { g.disconnect(); } catch (e3) { /* ignore */ }
      };
      try {
        src.start(t);
        lfo.start(t);
      } catch (e) {
        ambientLayerUntrack(src); ambientLayerUntrack(lfo);
        disconnectNode(src); disconnectNode(filter); disconnectNode(g);
        disconnectNode(lfo); disconnectNode(lg);
      }
    } catch (e) { /* ignore */ }
  }

  function ambientBird(ctx, t) {
    var count = 2 + Math.floor(Math.random() * 3); // 2–4 声轻快短鸣
    for (var i = 0; i < count; i++) {
      var base = 1800 + Math.random() * 650;
      var f1 = base * (0.82 + Math.random() * 0.34);
      ambientTone(ctx, {
        t0: t + i * (0.09 + Math.random() * 0.05),
        type: 'sine',
        f0: base,
        f1: f1,
        slide: 0.055,
        dur: 0.06 + Math.random() * 0.055,
        gain: 0.20 + Math.random() * 0.06,
        attack: 0.006
      });
    }
  }

  function ambientWaterDrop(ctx, t) {
    var count = Math.random() < 0.45 ? 2 : 1;
    for (var i = 0; i < count; i++) {
      var base = 760 + Math.random() * 200;
      ambientTone(ctx, {
        t0: t + i * (0.16 + Math.random() * 0.08),
        type: 'sine',
        f0: base,
        f1: base * (0.56 + Math.random() * 0.12),
        slide: 0.11,
        dur: 0.15 + Math.random() * 0.07,
        gain: 0.16 + Math.random() * 0.05,
        attack: 0.006
      });
    }
  }

  function ambientWhisper(ctx, t) {
    ambientNoise(ctx, {
      t0: t,
      filterType: 'bandpass',
      f0: 360 + Math.random() * 150,
      f1: 540 + Math.random() * 220,
      q: 0.7,
      dur: 0.9 + Math.random() * 0.55,
      attack: 0.3,
      gain: 0.10 + Math.random() * 0.03
    });
  }

  function ambientInsects(ctx, t) {
    var count = 3 + Math.floor(Math.random() * 3); // 3–5 下极轻夜虫
    var base = 1900 + Math.random() * 420;
    for (var i = 0; i < count; i++) {
      ambientTone(ctx, {
        t0: t + i * (0.11 + Math.random() * 0.035),
        type: 'triangle',
        f0: base * (0.96 + Math.random() * 0.08),
        dur: 0.04 + Math.random() * 0.02,
        gain: 0.032 + Math.random() * 0.016,
        attack: 0.006
      });
    }
  }

  function ambientGust(ctx, t) {
    ambientNoise(ctx, {
      t0: t,
      filterType: 'lowpass',
      f0: 340 + Math.random() * 120,
      f1: 440 + Math.random() * 140,
      q: 0.3,
      dur: 1.3 + Math.random() * 0.5,
      attack: 0.55,
      gain: 0.10 + Math.random() * 0.03
    });
  }

  function ambientLayerNextDelay() {
    var prof = ambientProfile();
    var minMs = prof.eventMinMs, maxMs = prof.eventMaxMs;
    return Math.round(minMs + Math.random() * (maxMs - minMs));
  }

  function pickAmbientKind() {
    var weights = ambientProfile().weights;
    var order = ['bird', 'water', 'whisper', 'insects', 'gust'];
    var sum = 0;
    for (var i = 0; i < order.length; i++) sum += weights[order[i]];
    if (sum <= 0) return 'gust';
    var r = Math.random() * sum;
    for (var j = 0; j < order.length; j++) {
      r -= weights[order[j]];
      if (r <= 0) return order[j];
    }
    return 'gust';
  }

  function triggerAmbientEvent() {
    try {
      if (!state.ambientPlaying || !state.ctx || state.ctx.state !== 'running') return;
      if (state.hidden || documentHidden()) return;
      if (state.ambientLayerNodes.length > 20) return;
      var kind = pickAmbientKind();
      var now = state.ctx.currentTime + 0.05;
      if (kind === 'bird') ambientBird(state.ctx, now);
      else if (kind === 'water') ambientWaterDrop(state.ctx, now);
      else if (kind === 'whisper') ambientWhisper(state.ctx, now);
      else if (kind === 'insects') ambientInsects(state.ctx, now);
      else ambientGust(state.ctx, now);
    } catch (e) { /* ignore */ }
  }

  function ambientLayerSchedule() {
    try {
      if (state.ambientLayerTimer) {
        try { clearTimeout(state.ambientLayerTimer); } catch (e) { /* ignore */ }
        state.ambientLayerTimer = null;
      }
      if (!state.ambientPlaying) return;
      var ctx = state.ctx;
      if (!ctx || ctx.state !== 'running' || !state.enabled || !state.bgmEnabled || !state.bgmRunning ||
          !state.ambientEnabled || state.ambientVolume <= 0 || state.hidden || documentHidden()) {
        stopAmbientLayer(true);
        return;
      }
      var wait = ambientLayerNextDelay();
      state.ambientLayerTimer = setTimeout(function () {
        state.ambientLayerTimer = null;
        if (!state.ambientPlaying) return;
        triggerAmbientEvent();
        ambientLayerSchedule();
      }, wait);
    } catch (e) {
      stopAmbientLayer(true);
    }
  }

  // 时段/派对/热闹状态真正变化时，让下一条环境事件更快采用新氛围（不打断 BGM/环境底噪）
  function resetAmbientScheduleForMood() {
    try {
      if (!state.ambientPlaying || !state.ambientLayerTimer) return;
      try { clearTimeout(state.ambientLayerTimer); } catch (e) { /* ignore */ }
      state.ambientLayerTimer = null;
      ambientLayerSchedule();
    } catch (e) { /* ignore */ }
  }

  function startAmbientLayer() {
    try {
      if (state.ambientPlaying) return true;
      if (!state.enabled || !state.bgmEnabled || !state.bgmRunning || !state.gestureSeen) return false;
      if (state.hidden || documentHidden()) return false;
      if (!state.ambientEnabled || state.ambientVolume <= 0) return false;
      var ctx = ensureContext();
      if (!ctx || !state.ambientBus || ctx.state !== 'running') return false;

      state.ambientPlaying = true;
      state.ambientLayerNodes = [];
      var now = ctx.currentTime;
      var target = Math.max(0.0001, ambientTargetGain());
      try {
        var g = state.ambientBus.gain;
        if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(now);
        if (typeof g.setValueAtTime === 'function') g.setValueAtTime(0.0001, now);
        if (typeof g.linearRampToValueAtTime === 'function') g.linearRampToValueAtTime(target, now + 2.0);
        else g.value = target;
      } catch (e) { try { state.ambientBus.gain.value = target; } catch (e2) { /* ignore */ } }

      startAmbientBreeze(ctx, now + 0.02);
      ambientLayerSchedule();
      return true;
    } catch (e) {
      stopAmbientLayer(true);
      return false;
    }
  }

  function stopAmbientLayer(immediate) {
    try {
      if (state.ambientLayerTimer) {
        try { clearTimeout(state.ambientLayerTimer); } catch (e) { /* ignore */ }
        state.ambientLayerTimer = null;
      }
      var was = state.ambientPlaying;
      state.ambientPlaying = false;
      var ctx = state.ctx;
      if (ctx && state.ambientBus) {
        var now = ctx.currentTime;
        var dur = immediate ? 0.05 : 0.18;
        try {
          var g = state.ambientBus.gain;
          if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(now);
          var cur = (typeof g.value === 'number' && g.value > 0) ? g.value : 0.0001;
          if (typeof g.setValueAtTime === 'function') g.setValueAtTime(Math.max(0.0001, cur), now);
          if (typeof g.exponentialRampToValueAtTime === 'function') g.exponentialRampToValueAtTime(0.0001, now + dur);
          else g.value = 0.0001;
        } catch (e) { /* ignore */ }
      }
      var stopAt = ctx ? ctx.currentTime + (immediate ? 0.08 : 0.2) : 0;
      if (state.ambientLayerNodes && state.ambientLayerNodes.length) {
        var nodes = state.ambientLayerNodes.slice();
        state.ambientLayerNodes.length = 0;
        for (var i = 0; i < nodes.length; i++) {
          try { nodes[i].stop(stopAt); } catch (e) { /* ignore */ }
        }
      }
      return was;
    } catch (e) {
      state.ambientPlaying = false;
      return false;
    }
  }

  /* ---------------- 旧 API：可选环境垫音（默认关闭，保留兼容） ---------------- */

  function stopAmbientTimer() {
    if (state.ambientTimer) {
      try { clearTimeout(state.ambientTimer); } catch (e) { /* ignore */ }
      state.ambientTimer = null;
    }
  }

  function stopAmbientNodes(immediate) {
    stopAmbientTimer();
    var nodes = state.ambientNodes;
    var out = state.ambientOut;
    state.ambientNodes = [];
    state.ambientOut = null;
    if (!out) {
      for (var i = 0; i < nodes.length; i++) {
        try { nodes[i].stop(); } catch (e) { /* ignore */ }
        try { nodes[i].disconnect(); } catch (e) { /* ignore */ }
      }
      return;
    }
    var ctx = state.ctx;
    var fade = immediate ? 0.05 : 0.6;
    try {
      if (ctx) {
        var now = ctx.currentTime;
        out.gain.cancelScheduledValues(now);
        out.gain.setValueAtTime(Math.max(0.0001, (out.gain && out.gain.value) || 0.0001), now);
        out.gain.exponentialRampToValueAtTime(0.0001, now + fade);
        setTimeout(function () {
          for (var j = 0; j < nodes.length; j++) {
            try { nodes[j].stop(); } catch (e) { /* ignore */ }
            try { nodes[j].disconnect(); } catch (e) { /* ignore */ }
          }
          try { out.disconnect(); } catch (e) { /* ignore */ }
        }, Math.max(60, fade * 1000 + 60));
      } else {
        for (var k = 0; k < nodes.length; k++) {
          try { nodes[k].disconnect(); } catch (e) { /* ignore */ }
        }
      }
    } catch (e) {
      for (var m = 0; m < nodes.length; m++) {
        try { nodes[m].disconnect(); } catch (e2) { /* ignore */ }
      }
    }
  }

  function scheduleAmbientChime() {
    stopAmbientTimer();
    if (!state.enabled || !state.ambientWanted) return;
    var ctx = state.ctx;
    if (!ctx || !state.master || ctx.state !== 'running' || documentHidden()) return;
    var notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    var delay = 3600 + Math.floor(Math.random() * 3600);
    try {
      state.ambientTimer = setTimeout(function () {
        try {
          if (state.enabled && state.ambientWanted && state.ctx && state.ctx.state === 'running' && !documentHidden()) {
            var n = notes[Math.floor(Math.random() * notes.length)];
            var t = state.ctx.currentTime + 0.02;
            tone(state.ctx, state.master, { t0: t, type: 'sine', f0: n, dur: 1.3, gain: 0.055, attack: 0.09 });
          }
        } catch (e) { /* ignore */ }
        scheduleAmbientChime();
      }, delay);
    } catch (e) { /* ignore */ }
  }

  function startAmbientNodes() {
    if (!state.enabled || !state.ambientWanted || state.hidden || documentHidden()) return;
    if (state.ambientOut) return;
    var ctx = ensureContext();
    if (!ctx || !state.master || ctx.state !== 'running') return;
    try {
      var t = ctx.currentTime;
      var out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.8, t + 1.6);
      out.connect(state.master);
      state.ambientOut = out;

      var pad = [
        { f: 261.63, g: 0.075, lfo: 0.065, depth: 0.03 },
        { f: 329.63, g: 0.05, lfo: 0.083, depth: 0.02 },
        { f: 392.0, g: 0.052, lfo: 0.052, depth: 0.02 }
      ];
      for (var i = 0; i < pad.length; i++) {
        (function (p) {
          var osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = p.f;
          var g = ctx.createGain();
          g.gain.value = p.g;
          var lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = p.lfo;
          var lfoGain = ctx.createGain();
          lfoGain.gain.value = p.depth;
          lfo.connect(lfoGain);
          lfoGain.connect(g.gain);
          osc.connect(g);
          g.connect(out);
          osc.start(t);
          lfo.start(t);
          state.ambientNodes.push(osc, lfo);
        })(pad[i]);
      }
      scheduleAmbientChime();
    } catch (e) {
      stopAmbientNodes(true);
    }
  }

  /* ---------------- 对外 API ---------------- */

  function isEnabled() {
    return !!state.enabled;
  }

  function isBgmEnabled() {
    return !!state.bgmEnabled;
  }

  function isSfxEnabled() {
    return !!state.sfxEnabled;
  }

  function getBgmVolume() {
    return state.bgmVolume;
  }

  function getSfxVolume() {
    return state.sfxVolume;
  }

  function setBgmEnabled(on) {
    try {
      on = !!on;
      state.bgmEnabled = on;
      storageSet(BGM_KEY, on ? '1' : '0');
      if (!on) {
        stopBgm(false);
        return false;
      }
      noteGesture();
      if (state.enabled && state.gestureSeen) syncPlayback();
      return true;
    } catch (e) { return !!state.bgmEnabled; }
  }

  function setSfxEnabled(on) {
    try {
      state.sfxEnabled = !!on;
      storageSet(SFX_KEY, state.sfxEnabled ? '1' : '0');
      applySfxGain();
      return state.sfxEnabled;
    } catch (e) { return !!state.sfxEnabled; }
  }

  function setBgmVolume(v) {
    try {
      var val = clampVolume(v, state.bgmVolume);
      state.bgmVolume = val;
      storageSet(BGM_VOL_KEY, String(val));
      if (val <= 0) {
        stopBgm(false);
      } else if (state.bgmRunning) {
        applyBgmGain();
      } else if (state.enabled && state.bgmEnabled && state.gestureSeen) {
        syncPlayback();
      }
      return val;
    } catch (e) { return state.bgmVolume; }
  }

  function setSfxVolume(v) {
    try {
      var val = clampVolume(v, state.sfxVolume);
      state.sfxVolume = val;
      storageSet(SFX_VOL_KEY, String(val));
      applySfxGain();
      return val;
    } catch (e) { return state.sfxVolume; }
  }

  /* ---------------- v1.2：环境层与分时段/氛围变体控制 ---------------- */

  function isAmbientEnabled() {
    return !!state.ambientEnabled;
  }

  function setAmbientEnabled(on) {
    try {
      on = !!on;
      state.ambientEnabled = on;
      storageSet(AMBIENT_LAYER_KEY, on ? '1' : '0');
      if (!on) {
        stopAmbientLayer(false);
        return false;
      }
      if (state.enabled && state.bgmRunning && state.gestureSeen) startAmbientLayer();
      return true;
    } catch (e) { return !!state.ambientEnabled; }
  }

  function getAmbientVolume() {
    return state.ambientVolume;
  }

  function setAmbientVolume(v) {
    try {
      var val = clampVolume(v, state.ambientVolume);
      state.ambientVolume = val;
      storageSet(AMBIENT_VOL_KEY, String(val));
      if (val <= 0) {
        stopAmbientLayer(false);
      } else if (state.ambientPlaying) {
        applyAmbientGain();
      } else if (state.enabled && state.bgmRunning && state.ambientEnabled && state.gestureSeen) {
        startAmbientLayer();
      }
      return val;
    } catch (e) { return state.ambientVolume; }
  }

  function getTimePhase() {
    return currentPhase();
  }

  function setTimePhase(phase) {
    try {
      var p = String(phase == null ? '' : phase).toLowerCase();
      if (p !== 'dawn' && p !== 'day' && p !== 'dusk' && p !== 'night') return getTimePhase();
      var prev = currentPhase();
      state.mood.timePhase = p;
      applyBgmGain();
      if (prev !== p) resetAmbientScheduleForMood();
      return p;
    } catch (e) { return 'day'; }
  }

  function isParty() {
    return !!state.mood.party;
  }

  function setParty(on) {
    try {
      var prev = !!state.mood.party;
      state.mood.party = !!on;
      applyBgmGain();
      if (prev !== state.mood.party) resetAmbientScheduleForMood();
      return !!state.mood.party;
    } catch (e) { return false; }
  }

  function isCrowded() {
    return !!state.mood.crowded;
  }

  function setCrowded(on) {
    try {
      var prev = !!state.mood.crowded;
      state.mood.crowded = !!on;
      applyBgmGain();
      if (prev !== state.mood.crowded) resetAmbientScheduleForMood();
      return !!state.mood.crowded;
    } catch (e) { return false; }
  }

  function setEnabled(on) {
    try {
      on = !!on;
      if (on) {
        if (!isSupported()) {
          state.enabled = false;
          storageSet(STORAGE_KEY, '0');
          return false;
        }
        state.enabled = true;
        storageSet(STORAGE_KEY, '1');
        bindGesture();
        noteGesture();
        if (state.muteTimer) {
          try { clearTimeout(state.muteTimer); } catch (e) { /* ignore */ }
          state.muteTimer = null;
        }
        if (state.gestureSeen) syncPlayback();
        return true;
      }
      state.enabled = false;
      storageSet(STORAGE_KEY, '0');
      stopBgm(false);
      stopAmbientNodes(true);
      if (state.muteTimer) {
        try { clearTimeout(state.muteTimer); } catch (e) { /* ignore */ }
        state.muteTimer = null;
      }
      if (state.ctx && state.ctx.state === 'running') {
        state.muteTimer = setTimeout(function () {
          state.muteTimer = null;
          try {
            if (!state.enabled) suspendContextNow();
          } catch (e) { /* ignore */ }
        }, 170);
      }
      return false;
    } catch (e) {
      return !!state.enabled;
    }
  }

  function toggle() {
    return setEnabled(!state.enabled);
  }

  function play(name) {
    try {
      if (!state.enabled || !state.sfxEnabled) return false;
      if (state.hidden || documentHidden()) return false;
      noteGesture();
      if (!state.gestureSeen) return false;
      var key = String(name == null ? '' : name).toLowerCase();
      var def = SFX_DEFS[key];
      if (!def) return false;
      var nowMs = 0;
      try { nowMs = Date.now(); } catch (e) { nowMs = 0; }
      var gap = THROTTLE_MS[key] || 60;
      if (state.lastPlayed[key] && nowMs && nowMs - state.lastPlayed[key] < gap) return false;
      // 发声位预算：taps 严格受上限约束；高优先级保留少量余量，保证 coin/open 等完整排程
      if (state.voices + def.voices > MAX_VOICES) {
        if (def.priority < 2) return false;
        if (state.voices >= MAX_VOICES + HIGH_VOICE_HEADROOM) return false;
      }
      var ctx = ensureContext();
      if (!ctx || !state.sfxBus) return false;
      if (ctx.state === 'closed') return false;
      if (ctx.state === 'suspended') resumeCtx(ctx);
      state.lastPlayed[key] = nowMs;
      def.fn(ctx, state.sfxBus, ctx.currentTime + 0.001);
      return true;
    } catch (e) {
      return false;
    }
  }

  function isAmbientOn() {
    return !!(state.enabled && state.ambientWanted);
  }

  function setAmbient(on) {
    try {
      on = !!on;
      if (on) {
        if (!state.enabled) {
          state.ambientWanted = false;
          return false;
        }
        state.ambientWanted = true;
        storageSet(AMBIENT_KEY, '1');
        bindGesture();
        noteGesture();
        if (state.gestureSeen) syncPlayback();
        return true;
      }
      state.ambientWanted = false;
      storageSet(AMBIENT_KEY, '0');
      stopAmbientNodes(false);
      return false;
    } catch (e) {
      return isAmbientOn();
    }
  }

  function unlock() {
    onFirstGesture();
    return !!(state.ctx && state.ctx.state === 'running');
  }

  function setMood(mood) {
    try {
      if (mood && typeof mood === 'object') {
        var prevPhase = currentPhase();
        var prevParty = !!state.mood.party;
        var prevCrowded = !!state.mood.crowded;
        if (typeof mood.screen === 'string') state.mood.screen = mood.screen;
        if (typeof mood.paused === 'boolean') state.mood.paused = mood.paused;
        if (typeof mood.overlay === 'boolean') state.mood.overlay = mood.overlay;
        if (typeof mood.timePhase === 'string') {
          var p = mood.timePhase.toLowerCase();
          if (p === 'dawn' || p === 'day' || p === 'dusk' || p === 'night') state.mood.timePhase = p;
        }
        if (typeof mood.party === 'boolean') state.mood.party = mood.party;
        if (typeof mood.crowded === 'boolean') state.mood.crowded = mood.crowded;
        applyBgmGain();
        applyAmbientGain();
        if (prevPhase !== currentPhase() || prevParty !== !!state.mood.party || prevCrowded !== !!state.mood.crowded) {
          resetAmbientScheduleForMood();
        }
      }
      return moodDuck();
    } catch (e) { return 1; }
  }

  function getState() {
    var phase = currentPhase();
    var variant = effectiveVariant();
    var bp = bgmProfile();
    var ap = ambientProfile();
    var ambientNodes = state.ambientLayerNodes ? state.ambientLayerNodes.length : 0;
    return {
      // 旧字段（保持原义）
      enabled: !!state.enabled,
      bgmEnabled: !!state.bgmEnabled,
      sfxEnabled: !!state.sfxEnabled,
      bgmVolume: state.bgmVolume,
      sfxVolume: state.sfxVolume,
      ctxState: state.ctx ? state.ctx.state : 'none',
      ambientOn: !!(state.enabled && state.ambientWanted),
      bgmPlaying: !!state.bgmRunning,
      hidden: !!state.hidden,
      moodDuck: moodDuck(),
      // v1.2 字段
      timePhase: phase,
      party: !!state.mood.party,
      crowded: !!state.mood.crowded,
      variantGain: bp.variantGain,
      ambientEnabled: !!state.ambientEnabled,
      ambientVolume: state.ambientVolume,
      ambientPlaying: !!state.ambientPlaying,
      // v1.2.1 验收钩子字段（getState/debugState 均可读）
      period: phase,
      bgmVariant: variant,
      bgmPeriod: variant,
      partyVariant: !!state.mood.party,
      bgmProfile: bp,
      variantConfig: bgmProfile(),
      bgmSeq: bgmSeqInfo(),
      bgmNodes: state.bgmNodes ? state.bgmNodes.length : 0,
      envOn: !!(state.enabled && state.ambientEnabled && state.ambientVolume > 0),
      envLayer: ap.variant,
      ambientVariant: ap.variant,
      ambientLayer: ap.variant,
      ambientProfile: ap,
      ambientNodes: ambientNodes,
      envNodes: ambientNodes
    };
  }

  function debugState() {
    var s = getState();
    s.voices = state.voices;
    s.bgmNodes = state.bgmNodes ? state.bgmNodes.length : 0;
    s.bgmTimer = !!state.bgmTimer;
    s.muteTimer = !!state.muteTimer;
    s.gestureSeen = !!state.gestureSeen;
    s.listenersBound = !!state.listenersBound;
    s.ambientLayerNodes = state.ambientLayerNodes ? state.ambientLayerNodes.length : 0;
    s.ambientLayerTimer = !!state.ambientLayerTimer;
    s.bgmBar = state.bgmBar;
    s.bgmLoop = state.bgmLoop;
    return s;
  }

  /* ---------------- 初始化：只读偏好，不创建 AudioContext、不发声 ---------------- */

  // zoo_bgm/zoo_sfx='1' 仅表示“总开关开启后启用对应通道”的子偏好；
  // 总开关 zoo_sound 默认关闭，加载/刷新阶段绝不自动创建上下文或播放。
  (function initPrefs() {
    try {
      // 无条件提前绑定被动手势监听：只记录“用户已交互”，不创建 AudioContext、不发声。
      // 这样默认静音下第一次点击音效开关时，pointerdown 先于 click 把 gestureSeen 置真。
      bindGesture();
      bindLifecycle();

      state.bgmEnabled = storageGet(BGM_KEY) !== '0';
      state.sfxEnabled = storageGet(SFX_KEY) !== '0';
      state.bgmVolume = readVolume(BGM_VOL_KEY, DEFAULT_BGM_VOL);
      state.sfxVolume = readVolume(SFX_VOL_KEY, DEFAULT_SFX_VOL);
      state.ambientEnabled = storageGet(AMBIENT_LAYER_KEY) !== '0';
      state.ambientVolume = readVolume(AMBIENT_VOL_KEY, DEFAULT_AMBIENT_VOL);

      var stored = storageGet(STORAGE_KEY);
      var pref = stored === '1';
      if (!isSupported()) pref = false;
      state.enabled = pref;

      var amb = storageGet(AMBIENT_KEY);
      state.ambientWanted = state.enabled && amb === '1';
      state.hidden = documentHidden();
    } catch (e) {
      state.enabled = false;
      state.ambientWanted = false;
    }
  })();

  var ZooAudio = {
    version: '1.2.1',
    sounds: SOUND_NAMES.slice(),
    isSupported: isSupported,
    isEnabled: isEnabled,
    setEnabled: setEnabled,
    toggle: toggle,
    play: play,
    unlock: unlock,
    isAmbientOn: isAmbientOn,
    setAmbient: setAmbient,
    isBgmEnabled: isBgmEnabled,
    setBgmEnabled: setBgmEnabled,
    isSfxEnabled: isSfxEnabled,
    setSfxEnabled: setSfxEnabled,
    getBgmVolume: getBgmVolume,
    setBgmVolume: setBgmVolume,
    getSfxVolume: getSfxVolume,
    setSfxVolume: setSfxVolume,
    setMood: setMood,
    setSceneMood: setMood,
    getState: getState,
    debugState: debugState,
    // v1.2 新增
    setAmbientEnabled: setAmbientEnabled,
    isAmbientEnabled: isAmbientEnabled,
    setAmbientVolume: setAmbientVolume,
    getAmbientVolume: getAmbientVolume,
    setTimePhase: setTimePhase,
    getTimePhase: getTimePhase,
    setParty: setParty,
    isParty: isParty,
    setCrowded: setCrowded,
    isCrowded: isCrowded
  };

  try {
    Object.defineProperty(ZooAudio, '__zooAudio', { value: true, enumerable: false, configurable: false });
  } catch (e) {
    ZooAudio.__zooAudio = true;
  }

  try {
    root.ZooAudio = ZooAudio;
  } catch (e) { /* ignore */ }
})();

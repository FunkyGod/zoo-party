/* 动物园派对 · 全量完整版 UI（纯 HTML/CSS/JS，无外部依赖） */
(function () {
  'use strict';
  const D = window.ZooData;
  const E = window.ZooEngine;
  const F = window.ZooFull || null;
  const CAT = window.ZooCatalog || (window.ZooData && window.ZooData.FULL) || { meta: {}, animals: [], buildings: [], incidents: [], equipment: [], items: [], goods: [], experiences: [], donations: [], research: [], projects: [], wgs: [], certifications: [], staff: [], guests: [] };
  const I = window.ZooIcons;

  const AUTO_KEY = 'zoo_vs0_auto';
  const AUTO_PREV_KEY = 'zoo_vs0_auto_prev';
  const MANUAL_KEYS = ['zoo_vs0_manual_1', 'zoo_vs0_manual_2', 'zoo_vs0_manual_3'];

  const App = {
    game: null,
    screen: 'start',          // start | park | build | animals | market | orders | staff | business | manage | more
    overlay: null,
    mapMode: 'scene',         // scene | grid | slots
    scene: null,              // 场景临时 UI 状态（dialog / floats / reaction / typed / dismissed / talkSeq）
    soundMuted: safeGetRaw('zoo_sound_muted') === '1',
    receiptIdx: 0,
    manageTab: 'diag',
    build: { cat: 'land', selected: null, x: 1, y: 1, rot: 0 },
    market: { qty: {}, targets: {} },
    lastTick: performance.now(),
    lastTickTotalMin: 480,
    lastViewRender: 0,
    lastSavedAt: null,
    bgPaused: false,
    route: { stack: [] },
    pageEnter: false,
    buildResult: null,
    orderResult: null,
    _viewScreen: null,
    _viewRawHtml: '',
    _overlayHtml: '',
    _overlayOpen: false,
    _modalClosable: true,
    overlayPrevFocus: null,
    _pendingFocusRestore: null,
    importWrapper: null,
    a3: null,
    q: { animals: '', market: '', build: '', world: '' },
    animalFilter: 'all',
    marketFilter: 'all',
    worldTab: 'incidents',
    worldFilter: 'all',
    searchTimer: null,
    toastTimer: null,
    soundFoldOpen: false,
    dirty: true
  };
  window.ZooApp = App;

  // ---------- 轻量 DOM morph：用于 tick/顶栏/底栏局部更新，保留 focus/details/滚动 ----------
  function morphIsSynthetic(n) {
    return !!(n && n.nodeType === 1 && n.classList && n.classList.contains('btn-ico-slot'));
  }
  function morphCan(a, b) {
    return !!(a && b && a.nodeType === b.nodeType && (a.nodeType !== 1 || a.tagName === b.tagName));
  }
  function morphTextFor(node, newText) {
    let nv = newText == null ? '' : String(newText);
    const p = node.parentElement;
    if (p) {
      const btn = p.closest ? p.closest('button') : null;
      if (btn && btn.querySelector('.btn-ico-slot')) {
        nv = nv.replace(/^[\s\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D\u20E3\u{1F000}-\u{1FAFF}]+/u, '');
      }
    }
    return nv;
  }
  function morphAttrs(oldEl, newEl) {
    const keepOpen = oldEl.tagName === 'DETAILS' && oldEl.hasAttribute('open');
    for (const attr of Array.from(oldEl.attributes)) {
      if (keepOpen && attr.name === 'open') continue;
      if (!newEl.hasAttribute(attr.name)) oldEl.removeAttribute(attr.name);
    }
    for (const attr of Array.from(newEl.attributes)) {
      if (keepOpen && attr.name === 'open') continue;
      if (oldEl.getAttribute(attr.name) !== attr.value) oldEl.setAttribute(attr.name, attr.value);
    }
    if (oldEl.tagName === 'INPUT' && oldEl.type !== 'file' && document.activeElement !== oldEl) {
      if (oldEl.value !== newEl.value) oldEl.value = newEl.value;
      if (oldEl.checked !== newEl.checked) oldEl.checked = newEl.checked;
    }
  }
  function morphNode(oldNode, newNode) {
    if (!morphCan(oldNode, newNode)) {
      if (oldNode.parentNode) oldNode.parentNode.replaceChild(newNode, oldNode);
      return;
    }
    if (oldNode.nodeType === 3) {
      const nv = morphTextFor(oldNode, newNode.nodeValue);
      if (oldNode.nodeValue !== nv) oldNode.nodeValue = nv;
      return;
    }
    if (oldNode.nodeType !== 1) return;
    morphAttrs(oldNode, newNode);
    morphChildren(oldNode, newNode);
  }
  function morphChildren(oldParent, newParent) {
    const oldKids = Array.from(oldParent.childNodes).filter(n => !morphIsSynthetic(n));
    const newKids = Array.from(newParent.childNodes);
    const max = Math.max(oldKids.length, newKids.length);
    for (let i = 0; i < max; i++) {
      const o = oldKids[i], n = newKids[i];
      if (o && n) {
        if (morphCan(o, n)) morphNode(o, n);
        else oldParent.replaceChild(n, o);
      } else if (n) oldParent.appendChild(n);
      else if (o && o.parentNode === oldParent) oldParent.removeChild(o);
    }
  }
  function morphHtmlInto(el, html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    morphChildren(el, tmp);
  }

  // ---------- 会话返回栈 / 路由与 PageHeader ----------
  const SCREEN_PARENT = { build: 'park', orders: 'market', staff: 'more', business: 'manage', world: 'more', research: 'more', projects: 'more', party: 'more' };
  const SCREEN_NAME = { park: '园区', animals: '图鉴', market: '市场', manage: '经营', more: '更多', build: '建造', orders: '订单', staff: '员工', business: '商业', world: '资料库', research: '研究', projects: '项目', party: '派对', a3: '档案' };
  function routeInit() { if (!App.route) App.route = { stack: [] }; if (!Array.isArray(App.route.stack)) App.route.stack = []; return App.route; }
  function routeReset() { App.route = { stack: [] }; }
  function routeSnapshot() {
    return {
      screen: App.screen, scrollY: window.scrollY || 0, mapMode: App.mapMode,
      manageTab: App.manageTab, worldTab: App.worldTab, worldFilter: App.worldFilter,
      animalFilter: App.animalFilter, marketFilter: App.marketFilter
    };
  }
  function routeParentScreen() {
    const st = routeInit().stack;
    return st.length ? st[st.length - 1].screen : (SCREEN_PARENT[App.screen] || 'park');
  }
  function pageHeaderHtml(opts) {
    const o = opts || {};
    if (o.root) {
      return `<div class="page-header section-head ${o.cls || ''}"><h1>${o.title}</h1>${o.right || ''}</div>`;
    }
    const parent = o.parent || routeParentScreen();
    const label = parent === 'park' ? (App.screen === 'staff' ? '场景/动物' : '园区') : (SCREEN_NAME[parent] || '上级');
    const act = parent === 'park' ? 'backToPark' : 'pageBack';
    const backAria = parent === 'park' ? (App.screen === 'staff' ? '返回场景' : '返回园区') : `返回${label}`;
    return `<div class="page-header subpage-head ${o.cls || ''}"><button class="text-btn page-back" data-act="${act}" aria-label="${esc(backAria)}">← ${esc(label)}</button><h1>${o.title}</h1>${o.right || '<span class="small muted"></span>'}</div>`;
  }
  function applyRouteSnapshot(snap) {
    if (!snap) return;
    App.screen = snap.screen || 'park';
    if (App.screen === 'park') {
      App.mapMode = 'scene';
      refreshSceneDialogForEnter(App.game);
    } else {
      if (snap.mapMode) App.mapMode = snap.mapMode;
      if (snap.manageTab != null) App.manageTab = snap.manageTab;
      if (snap.worldTab != null) App.worldTab = snap.worldTab;
      if (snap.worldFilter != null) App.worldFilter = snap.worldFilter;
      if (snap.animalFilter) App.animalFilter = snap.animalFilter;
      if (snap.marketFilter) App.marketFilter = snap.marketFilter;
    }
    App.pageEnter = true;
    renderAll();
    try { window.scrollTo(0, Math.max(0, snap.scrollY || 0)); } catch (e) { /* ignore */ }
  }
  function navigateTo(target, opts) {
    if (!App.game) return;
    const o = opts || {};
    if (target !== 'build') App.buildResult = null;
    if (target !== 'orders') App.orderResult = null;
    const cur = App.screen;
    const route = routeInit();
    const wasPark = cur === 'park';
    if (cur !== target) {
      if (o.root) route.stack = [];
      else {
        route.stack.push(routeSnapshot());
        if (route.stack.length > 24) route.stack.shift();
      }
    } else if (o.root) {
      route.stack = [];
    }
    if (target === 'park') {
      App.screen = 'park';
      if (!wasPark) { App.mapMode = 'scene'; refreshSceneDialogForEnter(App.game); }
    } else {
      App.screen = target;
    }
    if (o.before) o.before();
    App.pageEnter = true;
    renderAll();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  function goBack(fallbackScreen) {
    const route = routeInit();
    let snap = route.stack.pop();
    if (!snap) {
      const target = fallbackScreen || SCREEN_PARENT[App.screen] || 'park';
      snap = { screen: target, scrollY: 0, mapMode: target === 'park' ? 'scene' : App.mapMode };
    }
    applyRouteSnapshot(snap);
  }
  function backToParkRoute() {
    const route = routeInit();
    let snap = null;
    for (let i = route.stack.length - 1; i >= 0; i--) {
      if (route.stack[i].screen === 'park') { snap = route.stack[i]; route.stack.length = i; break; }
    }
    if (!snap) { snap = { screen: 'park', scrollY: 0, mapMode: 'scene' }; route.stack = []; }
    applyRouteSnapshot(snap);
  }

  function createSceneState() {
    return {
      dialog: null,          // { kind:'animal'|'assistant'|'building', speciesId?, buildingUid?, uid?, line, lineKey, skipType }
      dismissed: false,      // 用户主动关闭后不再自动弹出
      autoOpened: false,
      talkSeq: 0,
      lineKey: 0,
      typed: 0,              // 当前台词已显示字数（重新渲染不从头开始）
      typedKey: 0,
      floats: [],
      floatSeq: 0,
      floatTimers: [],
      typeTimer: null,
      reaction: null,        // 'happy'
      reactionTimer: null,
      selectedKey: null,     // speciesId@uid 选中高亮
      ftueOpen: false,       // 场景模式下首登目标条展开态（仅内存 UI）
      guideStepKey: null,    // 当前助手阶段句 key（状态变化时同步气泡）
      milestones: null,      // 一次性里程碑快照（纯会话内存）
      milestoneQueue: [],
      milestoneTimer: null,
      milestoneShowing: false,
      domMounted: false
    };
  }
  function resetSceneState() {
    cleanupSceneAll(true);
    App.scene = createSceneState();
  }
  function sceneState() {
    if (!App.scene) App.scene = createSceneState();
    return App.scene;
  }
  // 声音挂接点：优先使用 window.ZooAudio（audio.js 缺失/未启用时安全 no-op）
  function audioApi() {
    try { return window.ZooAudio || null; } catch (e) { return null; }
  }
  function audioSupported() {
    const A = audioApi();
    if (!A) return false;
    try { return typeof A.isSupported !== 'function' ? true : !!A.isSupported(); } catch (e) { return false; }
  }
  function audioEnabled() {
    try {
      const A = audioApi();
      if (A && typeof A.isEnabled === 'function') return !!A.isEnabled();
      const raw = safeGetRaw('zoo_sound');
      if (raw === '1') return true;
      if (raw === '0') return false;
    } catch (e) { /* no-op */ }
    return !App.soundMuted;
  }
  function toggleAudioEnabled() {
    try {
      const A = audioApi();
      if (A && typeof A.toggle === 'function') {
        const on = !!A.toggle();
        App.soundMuted = !on;
        return on;
      }
    } catch (e) { /* no-op */ }
    App.soundMuted = !App.soundMuted;
    return !App.soundMuted;
  }
  function audioBgmEnabled() {
    try { const A = audioApi(); if (A && typeof A.isBgmEnabled === 'function') return !!A.isBgmEnabled(); } catch (e) { /* ignore */ }
    return safeGetRaw('zoo_bgm') !== '0';
  }
  function audioSfxEnabled() {
    try { const A = audioApi(); if (A && typeof A.isSfxEnabled === 'function') return !!A.isSfxEnabled(); } catch (e) { /* ignore */ }
    return safeGetRaw('zoo_sfx') !== '0';
  }
  function audioBgmVolume() {
    try { const A = audioApi(); if (A && typeof A.getBgmVolume === 'function') { const v = Number(A.getBgmVolume()); if (isFinite(v)) return Math.max(0, Math.min(100, v)); } } catch (e) { /* ignore */ }
    const raw = Number(safeGetRaw('zoo_bgm_vol'));
    return isFinite(raw) && raw > 0 ? Math.max(0, Math.min(100, raw)) : 55;
  }
  function audioSfxVolume() {
    try { const A = audioApi(); if (A && typeof A.getSfxVolume === 'function') { const v = Number(A.getSfxVolume()); if (isFinite(v)) return Math.max(0, Math.min(100, v)); } } catch (e) { /* ignore */ }
    const raw = Number(safeGetRaw('zoo_sfx_vol'));
    return isFinite(raw) && raw > 0 ? Math.max(0, Math.min(100, raw)) : 75;
  }
  function sceneSkyFromMinute(mod) {
    let m = ((Number(mod) || 0) % 1440 + 1440) % 1440;
    if (m < 5 * 60) return 'night';
    if (m < 8 * 60) return 'dawn';
    if (m < 17 * 60) return 'day';
    if (m < 20 * 60) return 'dusk';
    return 'night';
  }
  function sceneAudioPhase(g) {
    if (!g) return 'day';
    const mod = ((Number(g.totalMin) || 0) % 1440 + 1440) % 1440;
    return sceneSkyFromMinute(mod);
  }
  function audioAmbientPref() {
    try {
      const raw = safeGetRaw('zoo_ambient');
      if (raw === '1') return true;
      if (raw === '0') {
        const A = audioApi();
        if (A && typeof A.isAmbientOn === 'function') return !!A.isAmbientOn();
        return false;
      }
      const A = audioApi();
      if (A && typeof A.isAmbientOn === 'function') return !!A.isAmbientOn();
    } catch (e) { /* ignore */ }
    return false;
  }
  function syncAudioAmbientLayer() {
    try {
      const A = audioApi();
      if (A && typeof A.setAmbientEnabled === 'function') {
        A.setAmbientEnabled(audioAmbientPref());
      }
    } catch (e) { /* ignore */ }
  }
  function syncAudioMood() {
    try {
      const A = audioApi();
      if (!A) return;
      const g = App.game;
      const phase = sceneAudioPhase(g);
      let inPark = 0;
      try { inPark = ((g && g.today && g.today.visitors) || []).filter(v => v.leaveAt > g.totalMin).length; } catch (e) { inPark = 0; }
      const party = !!(g && g.full && g.full.party && g.full.party.activeToday);
      const crowded = inPark >= 6;
      if (typeof A.setMood === 'function') {
        A.setMood({ screen: App.screen || 'start', paused: !!(g && g.paused), overlay: !!App.overlay, timePhase: phase, party, crowded });
      }
      if (typeof A.setTimePhase === 'function') {
        try {
          A.setTimePhase(phase);
          if (phase === 'dawn' && typeof A.getTimePhase === 'function' && A.getTimePhase() !== 'dawn') {
            A.setTimePhase('day');
          }
        } catch (e) { /* ignore */ }
      }
      if (typeof A.setParty === 'function') { try { A.setParty(party); } catch (e) { /* ignore */ } }
      if (typeof A.setCrowded === 'function') { try { A.setCrowded(crowded); } catch (e) { /* ignore */ } }
    } catch (e) { /* no-op */ }
  }
  function playSound(name) {
    try {
      if (!audioEnabled()) return;
      const A = audioApi();
      if (!A) return;
      if (typeof A.play === 'function') A.play(name);
      else if (typeof A === 'function') A(name);
      App._lastSoundAt = performance.now();
    } catch (e) { /* no-op */ }
  }

  // ---------- 基础工具 ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  // 玩家可见文案清洗：把数据里的内部字段/缩写/坐标/规则代号翻译成玩家语言（仅渲染层，不改数据）
  function rarityName(r) {
    if (r === 'R5') return '珍稀';
    if (r === 'R4') return '稀有';
    if (r === 'R3') return '少见';
    return '普通';
  }
  function autoPauseTierName(t) {
    const v = String(t == null ? '' : t);
    if (/^P0\b/i.test(v)) return '自动暂停';
    if (/^P1\b/i.test(v)) return '阶段暂停';
    if (/^P2\b/i.test(v)) return '仅提示';
    if (/^P3\b/i.test(v)) return '仅记录';
    return v || '—';
  }
  function playerCopy(s) {
    if (s == null) return '';
    let t = String(s);
    t = t.replace(/\*\*/g, '').replace(/`/g, '');
    // 已知内部 ID 尽量还原为玩家熟悉的名称（找不到时再退回通用类别名）
    t = t.replace(/\bbld_[a-z0-9_]+\b/gi, id => { const b = (D.BUILDINGS || {})[id.toLowerCase()]; return b ? b.name : '建筑'; });
    t = t.replace(/\bani_[a-z0-9_]+\b/gi, id => { const sp = (D.SPECIES || {})[id.toLowerCase()]; return sp ? sp.name : '动物'; });
    t = t.replace(/\bproj_[a-z0-9_]+\b/gi, id => { const it = (CAT.projects || []).find(x => x.id === id.toLowerCase()); return it ? it.name : '保护项目'; });
    t = t.replace(/\binc2?_[a-z0-9_]+\b/gi, id => { const it = (CAT.incidents || []).find(x => x.id === id.toLowerCase()); return it ? it.name : '相关事故'; });
    t = t.replace(/\bitem_[a-z0-9_]+\b/gi, id => { const it = (CAT.items || []).find(x => x.id === id.toLowerCase()); return it ? (it.name || '耗材') : '耗材'; });
    t = t.replace(/\bequip_[a-z0-9_]+\b/gi, id => { const it = (CAT.equipment || []).find(x => x.id === id.toLowerCase()); return it ? (it.name || '设备') : '设备'; });
    t = t.replace(/\bwrk_[a-z0-9_]+\b/gi, id => { const r = (D.STAFF_ROLES || {})[id.toLowerCase()]; return r ? r.name : '岗位'; });
    t = t.replace(/\b(?:av|aq|ex)-[a-z0-9-]+\b/gi, code => {
      const c = code.toLowerCase();
      if (c === 'av-l') return '大型飞鸟舍';
      if (c === 'av-w') return '步道鸟舍';
      if (c === 'av-wet') return '湿地鸟舍';
      if (c === 'av-noc') return '夜行鸟舍';
      if (c.startsWith('aq-')) return '水族展区';
      if (c.startsWith('ex-')) return '展箱';
      return code;
    });
    const reps = [
      [/task_research/gi, '研究协助'],
      [/task_repair/gi, '设施保养'],
      [/task_transport/gi, '动物搬运'],
      [/guide_ok/gi, '导览资格'],
      [/talk_animal/gi, '动物演讲'],
      [/exp_guided_tour/gi, '全园导览团'],
      [/exp_[a-z0-9_]+/gi, '体验项目'],
      [/gds_[a-z0-9_]+/gi, '商品'],
      [/don_[a-z0-9_]+/gi, '捐赠去向'],
      [/D_staff/gi, '导览在岗'],
      [/edu_topic_[a-z0-9_.]*/gi, '科普主题'],
      [/edu_proj_[a-z0-9_]*/gi, '项目科普'],
      [/WU/g, '工时'],
      [/\bW_min\b/gi, '最低福利'],
      [/\bW_max\b/gi, '最高福利'],
      [/\bcare\s*L(\d+)/gi, '照护等级 $1'],
      [/\bRep\s*\+\s*(\d+)/g, '口碑 +$1'],
      [/\bRep\s*-\s*(\d+)/g, '口碑 −$1'],
      [/\bRep\s*≥\s*(\d+)/g, '口碑 ≥$1'],
      [/容纳\s*(\d+(?:\s*\/\s*\d+)*)/g, '容纳 $1 只'],
      [/观赏\s*(\d+(?:\s*\/\s*\d+)*)/g, '观展 $1 人/日'],
      [/([；;]\s*)观\s*(\d+(?:\s*\/\s*\d+)*)/g, '$1观展 $2 人/日'],
      [/水体\s*(\d+(?:\s*\/\s*\d+)*)\s*吨/g, '水体 $1 吨'],
      [/\bHi_i\b/g, '卫生'],
      [/\bHi\b/g, '卫生'],
      [/\bSA\b/g, '满意度'],
      [/\bM_ad\b/g, '宣传加成'],
      [/\bticket_price\b/g, '门票价'],
      [/\bentry_cap\b/g, '入口容量'],
      [/\bobserve_days\b/g, '观察日'],
      [/\bauto_pause_mode\b/g, '自动暂停设置'],
      [/\bweekly_goal\b/g, '观察目标'],
      [/\bsci_mult\b/g, '科普倍率'],
      [/\bE_sp\b/g, '教育点'],
      [/\bE\.sp\b/g, '教育点'],
      [/\bEdu_i\b/g, '科普'],
      [/\bScore_tour\b/g, '导览评分'],
      [/\bfresh_mult\b/g, '新鲜度倍率'],
      [/\bWQ\b/g, '水质'],
      [/\bAIR\b/g, '通风'],
      [/\bSAL\b/g, '盐度'],
      [/\bC_view\b/g, '观展容量'],
      [/\bC_road\b/g, '道路容量'],
      [/\bC_ticket\b/g, '售票容量'],
      [/\bR_edu\b/g, '科普'],
      [/\bD\/N\b/g, '客流与收入'],
      [/\bK9\b/g, ''],
      [/本地定向宣传\s*mkt_local/g, '本地定向宣传'],
      [/\bmkt_local\b/g, '本地宣传'],
      [/\bRep\b/g, '口碑'],
      [/CP\s*值/g, '保护贡献'],
      [/\bCP\b/g, '保育点'],
      [/\bA3\b/g, '布置/档案'],
      [/\bWG-\d+\b/g, '观察目标'],
      [/\bID\b/gi, ''],
      [/\baudit\b/gi, '记录'],
      [/自然容量/g, '可接待上限'],
      [/手设/g, '手动设定'],
      [/票价P/g, '票价'],
      [/\bR4\s*\/\s*R5\b/g, '珍稀'],
      [/\bR4\b/g, '稀有'],
      [/\bR5\b/g, '珍稀'],
      [/\bR[1-9]\b\s*/g, ''],
      [/\bV[1-9]\b/g, '个别情况'],
      [/\bX[1-9]\b\s*/g, ''],
      [/\bP1[03]\s*\/\s*P1[03]\b/g, '相关规则'],
      [/\bcondition\b/gi, '条件'],
      [/RS-[A-Za-z0-9-]+/g, '保护区'],
      [/\bani_[a-z0-9_]+/gi, '动物'],
      [/\bbld_[a-z0-9_]+/gi, '建筑'],
      [/\bwrk_[a-z0-9_]+/gi, '岗位'],
      [/\bvst_[a-z0-9_]+/gi, '游客'],
      [/\binc2?_[a-z0-9_]+/gi, '相关事故'],
      [/\bproj_[a-z0-9_]+/gi, '保护项目'],
      [/\bequip_[a-z0-9_]+/gi, '设备'],
      [/\bitem_[a-z0-9_]+/gi, '耗材'],
      [/\bgds_[a-z0-9_]+/gi, '商品'],
      [/\bexp_[a-z0-9_]+/gi, '体验项目'],
      [/\bdon_[a-z0-9_]+/gi, '捐赠去向'],
      [/\brsv_[a-z0-9_]+/gi, '保护区'],
      [/\bP1[03]\b/g, '相关规则'],
      [/\bP0\b/g, '自动暂停'],
      [/\bP1\b/g, '兜底'],
      [/\bP2\b/g, '后续'],
      [/\bP3\b/g, '后期'],
      [/\bP([4-9])\b/g, '阶段$1'],
      [/\bLT2(?:\.\d+)?\b/gi, ''],
      [/\bT([1-5])\b/g, '阶段$1'],
      [/\bS([1-9])\b/g, '阶段$1'],
      [/\bD(\d+)\b/g, '第$1天'],
      [/floor半=/g, '减半取整='],
      [/\bfloor\b/g, '取整'],
      [/×a\(d\)/g, '（按实际天数折算）'],
      [/d≤(\d+)/g, '距离入口 $1 格内'],
      [/§\s*[\d.]+\/?/g, ''],
      [/见\s*0\d\s*的?\s*/g, ''],
      [/\s*0\d\s*的\s*/g, ' '],
      [/\bN>/g, '日客流>'],
      [/保存字段\s*/g, '']
    ];
    for (const [re, to] of reps) t = t.replace(re, to);
    // 单独的 W 表示福利；再翻译建筑/栖地代号（不误伤英文单词）
    t = t.replace(/(^|[^A-Za-z0-9_])W(?=[^A-Za-z0-9_]|$)/g, '$1福利');
    t = t.replace(/\bPL\b/g, '深水池');
    t = t.replace(/\bL\b/g, '大型栖地');
    t = t.replace(/\bM\b/g, '中型栖地');
    t = t.replace(/\bS\b/g, '小型栖地');
    t = t.replace(/\bT\b/g, '热带馆');
    t = t.replace(/\bC\b/g, '寒带馆');
    t = t.replace(/\bP\b/g, '水池');
    // 坐标、规则注释与残留内部标识
    t = t.replace(/\s*[（(]\s*0\d\s*[)）]/g, '');
    t = t.replace(/\s*[（(]同包\d+[^）]*[)）]/g, '');
    t = t.replace(/\bdisease_tag\s*=\s*\d+\b/gi, '疾病标签已标');
    t = t.replace(/\bV[2-9]上限/g, '上限');
    t = t.replace(/\bF\b/g, '健康系数');
    t = t.replace(/\bp(?=\s*[×x*])/g, '概率');
    t = t.replace(/\bcare\b/g, '照护');
    t = t.replace(/\benrich\b/g, '丰容');
    t = t.replace(/\beducation\b/g, '教育');
    t = t.replace(/\bdisease\b/g, '防疫');
    t = t.replace(/\befficiency\b/g, '效率');
    t = t.replace(/\bGDD\b/g, '规则说明');
    t = t.replace(/本包规则说明\s*/g, '');
    t = t.replace(/&times;/g, '×');
    t = t.replace(/\s*[（(]\s*\d+\s*[,，]\s*\d+\s*[)）]/g, '');
    t = t.replace(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/gi, '相关项目');
    t = t.replace(/[{}]/g, '');
    t = t.replace(/\bundefined\b|\bNaN\b/g, '—');
    t = t.replace(/[（(]\s*[)）]/g, '');
    t = t.replace(/\s{2,}/g, ' ').replace(/\s+([，。；、：])/g, '$1').trim();
    return t;
  }
  // A3 对象档案专用玩家文案：审计点→研究记录，单列池/满线转等规则术语转玩家语言
  function a3Copy(s) {
    if (s == null) return '';
    let t = playerCopy(s);
    t = t.replace(/审计点/g, '研究记录')
      .replace(/单列池\s*≤?\s*(\d+)/g, '单类上限 $1')
      .replace(/满线转/g, '满后转')
      .replace(/全园在展动物\s*最低福利/g, '全园在展动物最低福利')
      .replace(/\s+/g, ' ').trim();
    return t;
  }
  function capacityTextFriendly(def) {
    return playerCopy(def && def.capacityText || '').replace(/\s+/g, ' ').trim();
  }
  function fmt(n) {
    if (n == null || isNaN(n)) return '0';
    return Math.round(Number(n)).toLocaleString('zh-CN');
  }
  function signed(n) { n = Math.round(Number(n) || 0); return (n > 0 ? '+' : '') + fmt(n); }
  function pct(x) { return Math.round((Number(x) || 0) * 100) + '%'; }
  function $(id) { return document.getElementById(id); }
  function nowIso() { return new Date().toISOString(); }
  function shortIso(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const p = n => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function icon(name) {
    const it = D.ICONS[name];
    if (!it) return '';
    if (App.game && App.game.pureText) return `<span class="ico ico-plain" role="img" aria-label="${esc(it.alt)}">${it.emoji}</span>`;
    return `<span class="ico" role="img" aria-label="${esc(it.alt)}"><img src="${D.ASSET_BASE}${it.file}" alt="${esc(it.alt)}" onerror="this.style.display='none';this.nextElementSibling.style.display='inline'"><span class="ico-fb" style="display:none">${it.emoji}</span></span>`;
  }
  function assetImg(file, alt, label, extraClass) {
    const cls = 'img-box ' + (extraClass || '');
    const fb = `<span class="img-fallback">[图位：${esc(label)}]</span>`;
    if (!file || (App.game && App.game.pureText)) {
      return `<span class="${cls} img-plain">${fb}</span>`;
    }
    return `<span class="${cls}"><img src="${D.ASSET_BASE}${file}" alt="${esc(alt)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.classList.remove('img-fallback-hidden')"><span class="img-fallback img-fallback-hidden">[图位：${esc(label)}]</span></span>`;
  }
  function speciesImg(speciesId, extraClass) {
    const sp = D.SPECIES[speciesId];
    if (!sp) return '';
    return assetImg(sp.image, `${sp.name}（${sp.en}）`, sp.name, extraClass);
  }
  function buildingImg(bldId, extraClass) {
    const def = D.BUILDINGS[bldId];
    if (!def) return '';
    if (!def.image) {
      return `<span class="img-box img-plain ${extraClass || ''}"><span class="img-emoji">${def.icon}</span><span class="img-fallback">[图位：${esc(def.name)}]</span></span>`;
    }
    return assetImg(def.image, def.name, def.name, extraClass);
  }
  function badge(text, cls) { return `<span class="badge ${cls || ''}">${text}</span>`; }
  function tileInfo(label, value, sub) {
    return `<div class="tile"><div class="tile-label">${label}</div><div class="tile-value">${value}</div>${sub ? `<div class="tile-sub">${sub}</div>` : ''}</div>`;
  }
  function sectionTitle(title, right) {
    return `<div class="section-head"><h2>${title}</h2>${right || ''}</div>`;
  }

  // ---------- 本地存储 ----------
  function safeGetRaw(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function safeSetRaw(key, val) { try { localStorage.setItem(key, val); return true; } catch (e) { return false; } }
  function safeRemove(key) { try { localStorage.removeItem(key); return true; } catch (e) { return false; } }

  function readSlot(key) {
    const raw = safeGetRaw(key);
    if (!raw) return null;
    try {
      const obj = JSON.parse(raw);
      const v = E.validateWrapper(obj);
      if (!v.ok) return { corrupt: true, error: v.reason, wrapper: null };
      return { wrapper: obj, corrupt: false };
    } catch (e) {
      return { corrupt: true, error: '无法解析本机存档 JSON', wrapper: null };
    }
  }

  function saveAuto(reason) {
    const g = App.game;
    if (!g) return false;
    g.updatedAt = nowIso();
    let wrapper;
    try { wrapper = E.buildWrapper(g, g.updatedAt); } catch (e) { showToast('⛔ 自动保存失败：' + e.message, 'danger'); return false; }
    const str = JSON.stringify(wrapper);
    const prev = safeGetRaw(AUTO_KEY);
    if (prev) {
      const okPrev = safeSetRaw(AUTO_PREV_KEY, prev);
      if (!okPrev) { showToast('⛔ 自动保存失败：本机存储不可写，旧档仍在', 'danger'); return false; }
    }
    const ok = safeSetRaw(AUTO_KEY, str);
    if (!ok) { showToast('⛔ 自动保存失败：本机存储不可写，旧档仍在', 'danger'); return false; }
    App.lastSavedAt = g.updatedAt;
    return true;
  }

  function loadGameFromWrapper(wrapper, label) {
    const v = E.validateWrapper(wrapper);
    if (!v.ok) { showToast('⛔ 未读取：' + v.reason + '（旧档未变）', 'danger'); return false; }
    const st = E.deepClone(wrapper.state);
    // 读档后显式暂停，等玩家点继续原倍速
    st.paused = true;
    st.pauseReason = 'loaded';
    if (!st.speed || st.speed < 1) st.speed = 4;
    st.prevSpeed = st.speed;
    // 兼容性字段兜底
    if (!st.ui) st.ui = { tutorials: {}, hideNextStop: false, ftueCollapsed: false, phaseDismissed: [], blueprintAdopted: false };
    if (!st.ui.tutorials) st.ui.tutorials = {};
    if (!st.ui.phaseDismissed) st.ui.phaseDismissed = [];
    if (!st.ui.a3Layouts) st.ui.a3Layouts = {};
    if (!st.weekly) st.weekly = { weekStartDay: 1, goals: {}, wg04Streak: 0, bestSA: 0, stickersTotal: 0 };
    if (F) F.ensureFull(st); else if (!st.full) st.full = {};
    App.game = st;
    App.screen = 'park';
    App.overlay = null;
    App.mapMode = 'scene';
    resetSceneState();
    App.build = { cat: 'land', selected: null, x: 1, y: 1, rot: 0 };
    App.market = { qty: {}, targets: {} };
    App.a3 = null;
    App.lastTick = performance.now();
    App.lastTickTotalMin = st.totalMin;
    App.bgPaused = false;
    routeReset();
    App.pageEnter = true;
    renderAll();
    showToast(`📖 已载入${label || '存档'}：第 ${E.getDay(st)} 天 · 现金 ${fmt(st.cash)}G · 口碑 ${st.rep}（暂停中，点继续原倍速）`, 'ok');
    return true;
  }

  // ---------- Toast / 遮罩 ----------
  function toastStackEl() {
    let box = document.getElementById('toastStack');
    if (box) return box;
    try {
      box = document.createElement('div');
      box.id = 'toastStack';
      box.className = 'toast-stack';
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    } catch (e) { box = null; }
    return box;
  }
  let toastOccScheduled = false;
  function clearToastOccluded() {
    try {
      document.querySelectorAll('.toast-occluded').forEach(el => el.classList.remove('toast-occluded'));
    } catch (e) { /* ignore */ }
  }
  function applyToastOcclusion() {
    try {
      clearToastOccluded();
      if (!document.body.classList.contains('toast-on')) return;
      const t = document.getElementById('toast');
      const stack = document.getElementById('toastStack');
      const rects = [];
      if (t && t.classList.contains('show')) {
        const r = t.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) rects.push(r);
      }
      if (stack && stack.children.length) {
        const r = stack.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) rects.push(r);
      }
      if (!rects.length) return;
      const sel = '#view button, #view a, #view summary, #view [role="button"], #view input, #view select, #view textarea, #view .park-head, #sceneViewEntry, .scene-stagebar, [data-stage-primary], #sceneBubble, #sceneStage, #sceneDock, #bottomnav';
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        if (el.closest('#toast, #toastStack, #topbar')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity || 1) <= 0) continue;
        const r = el.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) continue;
        for (const tr of rects) {
          if (r.left < tr.right - 0.5 && r.right > tr.left + 0.5 && r.top < tr.bottom - 0.5 && r.bottom > tr.top + 0.5) {
            el.classList.add('toast-occluded');
            break;
          }
        }
      }
    } catch (e) { /* ignore */ }
  }
  function scheduleToastOcclusion() {
    if (toastOccScheduled) return;
    toastOccScheduled = true;
    try {
      requestAnimationFrame(function () {
        toastOccScheduled = false;
        applyToastOcclusion();
      });
    } catch (e) { toastOccScheduled = false; }
  }
  function refreshToastOcclusion() {
    try { if (document.body && document.body.classList.contains('toast-on')) applyToastOcclusion(); } catch (e) { /* ignore */ }
  }
  function syncToastUiState() {
    try {
      const t = document.getElementById('toast');
      const stack = document.getElementById('toastStack');
      const mainOn = !!(t && t.classList.contains('show'));
      const stackItems = stack ? stack.children.length : 0;
      const stackOn = stackItems > 0;
      const on = mainOn || stackOn;
      const opening = !!(mainOn && !stackOn && t && /新档已开始/.test(t.textContent || ''));
      document.body.classList.toggle('toast-on', on);
      document.body.classList.toggle('has-stack', stackOn);
      document.body.classList.toggle('toast-opening', opening);
      const rootEl = document.documentElement;
      if (!on) {
        rootEl.style.removeProperty('--toast-stack-top');
        rootEl.style.removeProperty('--toast-stack-max');
        clearToastOccluded();
        return;
      }
      const topbar = document.getElementById('topbar');
      const tbH = topbar && topbar.getBoundingClientRect ? (Number(topbar.getBoundingClientRect().height) || 95) : 95;
      const h = mainOn ? (t.offsetHeight || 24) : 0;
      const mainTop = opening ? 50 : 4;
      const top = mainOn ? (mainTop + h + 2) : 4;
      let maxH = Math.max(24, tbH - top);
      if (stackOn && stack.firstElementChild) {
        const need = Number(stack.firstElementChild.offsetHeight) || 0;
        if (need > maxH) maxH = need;
      }
      rootEl.style.setProperty('--toast-stack-top', top + 'px');
      rootEl.style.setProperty('--toast-stack-max', Math.max(24, maxH) + 'px');
      // 只保留能完整容纳的前条：立即前条始终完整，更早的条目移除而不是半截裁切
      if (stackOn && stack) {
        const limit = Math.max(24, maxH);
        let used = 0;
        const kids = Array.prototype.slice.call(stack.children);
        for (let i = 0; i < kids.length; i++) {
          const h = kids[i].offsetHeight || 0;
          const gap = i === 0 ? 0 : 2;
          if (i > 0 && used + gap + h > limit + 0.5) {
            try { stack.removeChild(kids[i]); } catch (e) { /* ignore */ }
          } else { used += gap + h; }
        }
      }
      applyToastOcclusion();
    } catch (e) { /* ignore */ }
  }
  function pushToastStack(text, type, remainingMs) {
    const box = toastStackEl();
    if (!box || !text) return;
    while (box.children.length >= 4) {
      try { box.removeChild(box.lastElementChild); } catch (e) { break; }
    }
    const item = document.createElement('div');
    item.className = 'toast-stack-item ' + (type || '');
    item.textContent = String(text);
    try { box.insertBefore(item, box.firstElementChild); } catch (e) { box.appendChild(item); }
    const ms = Math.max(320, Number(remainingMs) || 2600);
    setTimeout(function () {
      try { if (item.parentNode) item.parentNode.removeChild(item); } catch (e) { /* ignore */ }
      syncToastUiState();
    }, ms);
  }
  function showToast(text, type) {
    const el = $('toast');
    if (!el) return;
    try { if (App._audioHintTimer) { clearTimeout(App._audioHintTimer); App._audioHintTimer = null; } } catch (e) { /* ignore */ }
    const now = Date.now();
    let msg = String(text == null ? '' : text);
    try { msg = playerCopy(msg); } catch (e) { /* ignore */ }
    // 前一条仍在显示且不是同一条：转入可见堆叠通道，最新前条置顶，完整保留剩余寿命，不截断
    if (el.classList.contains('show') && App.lastToastText && App.lastToastText !== msg) {
      const prevDur = Number(App.lastToastDuration) || 2600;
      const remain = Math.max(320, prevDur - (now - (Number(App.lastToastAt) || now)));
      pushToastStack(App.lastToastText, App.lastToastType || '', remain);
    }
    el.textContent = msg;
    el.className = 'toast show ' + (type || '');
    App.lastToastText = msg;
    App.lastToastType = type || '';
    App.lastToastAt = now;
    const dur = type === 'danger' ? 4200 : 2600;
    App.lastToastDuration = dur;
    clearTimeout(App.toastTimer);
    App.toastTimer = setTimeout(() => {
      el.className = 'toast';
      App.lastToastText = '';
      App.lastToastAt = 0;
      App.lastToastDuration = 0;
      syncToastUiState();
    }, dur);
    syncToastUiState();
  }

  function openOverlay(ov, opts) {
    const o = opts || {};
    if (o.pausePlanning && App.game && !App.game.paused) {
      App.game.prevSpeed = App.game.speed;
      E.pauseFor(App.game, 'planning');
    }
    App.overlay = ov;
    playSound('open');
    renderOverlay();
    renderTopbar();
    syncAudioMood();
  }
  function closeOverlay() {
    App.overlay = null;
    renderOverlay();
    renderTopbar();
    if (App.game) { renderView(); renderNav(); }
    restoreOverlayFocus();
    syncAudioMood();
  }

  function guardBlocking() {
    const g = App.game;
    if (!g) return false;
    if (g.incident.pending) { App.overlay = { type: 'incident' }; renderOverlay(); showToast('⏸ 请先处理食物中毒事故', 'warn'); return false; }
    if (g.pendingSummary) { App.overlay = { type: 'daySummary', pending: true }; renderOverlay(); showToast('📒 请先查看日终摘要并点一键继续', 'warn'); return false; }
    return true;
  }

  // ---------- 顶部状态栏 ----------
  function renderTopbar() {
    const el = $('topbar');
    if (!el) return;
    const g = App.game;
    if (!g || App.screen === 'start') { if (el._zooHtml) { el.innerHTML = ''; el._zooHtml = ''; } el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const clock = E.formatClock(g);
    const inPark = (g.today.visitors || []).filter(v => v.leaveAt > g.totalMin).length;
    const warningCount = countWarnings(g);
    const speeds = [0, 1, 2, 4].map(v => {
      const active = v === 0 ? g.paused : (!g.paused && g.speed === v);
      const label = v === 0 ? '⏸' : v + '×';
      return `<button class="spd ${active ? 'on is-on' : ''}" data-act="setSpeed" data-speed="${v}" aria-pressed="${active ? 'true' : 'false'}" aria-label="${v === 0 ? '暂停' : v + '倍速'}">${label}</button>`;
    }).join('');
    const html = `
      <div class="top-row">
        <div class="clock-wrap" title="第 ${clock.day} 天 · ${clock.hhmm} · ${clock.phase}" aria-label="第 ${clock.day} 天 · ${clock.hhmm} · ${clock.phase}">
          ${icon('time')}<b class="clock-text">Day ${clock.day} · ${clock.hhmm}</b>
          <span class="pill ${clock.phase === '开园' ? 'ok' : clock.phase === '筹备闭园' ? 'warn' : 'muted'}">${clock.phase}</span>
        </div>
        <div class="speed-seg" role="group" aria-label="运行速度">${speeds}</div>
        <button class="warn-btn" data-act="gotoManage" data-tab="incident" aria-label="预警与事故">${icon('warning')}${warningCount ? `<span class="warn-dot">${warningCount}</span>` : ''}</button>
      </div>
      <div class="metrics">
        <button class="metric" data-act="gotoManage" data-tab="finance" aria-label="查看财务">${icon('cash')}<span class="metric-val">${fmt(g.cash)}</span><span class="metric-unit">G</span></button>
        <button class="metric" data-act="gotoBusiness" aria-label="查看游客与商业">${icon('guest')}<span class="metric-val">${inPark}</span><span class="metric-unit">在园</span></button>
        <button class="metric" data-act="gotoManage" data-tab="diag" aria-label="查看口碑诊断">${icon('rep')}<span class="metric-val">${g.rep}</span><span class="metric-unit">口碑</span></button>
        <button class="more-metrics" data-act="moreMetrics" aria-label="更多指标"></button>
      </div>`;
    if (el._zooHtml !== html) {
      if (!el._zooHtml) el.innerHTML = html; else morphHtmlInto(el, html);
      el._zooHtml = html;
      if (I) I.enhance(el);
    }
    try { document.documentElement.style.setProperty('--topbar-h', Math.round(el.getBoundingClientRect().height) + 'px'); } catch (e) { /* ignore */ }
  }
  function countWarnings(g) {
    let n = 0;
    if (g.incident.pending) n++;
    if (g.pendingSummary) n++;
    if (g.debt > 0) n++;
    const reserve = E.computeReserve(g);
    if (g.cash < reserve) n++;
    try {
      const w = E.computeWelfare(g);
      if (w.minW != null && w.minW < 70) n++;
      const hy = E.computeHygiene(g);
      if (hy.cleanRate < 1 || hy.wcCap === 0) n++;
    } catch (e) { /* ignore */ }
    return n;
  }
  function renderNav() {
    const el = $('bottomnav');
    if (!el) return;
    if (!App.game || App.screen === 'start') { if (el._zooHtml) { el.innerHTML = ''; el._zooHtml = ''; } el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const activeMap = { park: 'park', build: 'park', a3: 'park', animals: 'animals', market: 'market', orders: 'market', manage: 'manage', business: 'manage', staff: 'more', world: 'more', research: 'more', projects: 'more', party: 'more', more: 'more' };
    const cur = activeMap[App.screen] || 'park';
    const items = [
      { id: 'park', icon: 'ic-nav-park', label: '园区' },
      { id: 'animals', icon: 'ic-nav-animals', label: '图鉴' },
      { id: 'market', icon: 'ic-nav-market', label: '市场' },
      { id: 'manage', icon: 'ic-nav-manage', label: '经营' },
      { id: 'more', icon: 'ic-nav-more', label: '更多' }
    ];
    const html = items.map(it => `<button class="nav-btn ${cur === it.id ? 'active is-on' : ''}" data-act="nav" data-target="${it.id}" aria-label="${it.label}"${cur === it.id ? ' aria-current="page"' : ''}><span class="nav-icon">${I ? I.icon(it.icon) : ''}</span><span>${it.label}</span></button>`).join('');
    if (el._zooHtml !== html) {
      if (!el._zooHtml) el.innerHTML = html; else morphHtmlInto(el, html);
      el._zooHtml = html;
      if (I) I.enhance(el);
    }
  }

  // ---------- 启动页 P00 ----------
  function slotSummaryHtml(res, key) {
    if (!res) return '<span class="muted">空槽 · 点此写入</span>';
    if (res.corrupt) return `<span class="danger-text">⚠️ 没读完，旧档保留：${esc(res.error || '')}</span>`;
    const s = res.wrapper.summary || {};
    return `<span>第 ${s.day} 天 ${esc(s.time || '')}</span><span class="sep">·</span><span>现金 ${fmt(s.cash)}G</span><span class="sep">·</span><span>口碑 ${s.rep}</span>${s.debt > 0 ? `<span class="danger-text"> · 欠款 ${fmt(s.debt)}G</span>` : ''}<span class="sep">·</span><span class="muted">${esc(shortIso(res.wrapper.exportedAt))}</span>`;
  }
  function renderStartPage() {
    const auto = readSlot(AUTO_KEY);
    const prev = readSlot(AUTO_PREV_KEY);
    const manuals = MANUAL_KEYS.map(k => readSlot(k));
    const pureText = !!(
      (App.game && App.game.pureText) ||
      (auto && auto.wrapper && auto.wrapper.state && auto.wrapper.state.pureText) ||
      (prev && prev.wrapper && prev.wrapper.state && prev.wrapper.state.pureText) ||
      manuals.some(m => m && m.wrapper && m.wrapper.state && m.wrapper.state.pureText)
    );
    const hasAuto = !!(auto && auto.wrapper);
    const newGameCls = hasAuto ? 'btn big full' : 'btn primary big full';
    const coverArtHtml = pureText
      ? `<div class="cover-art pixel-cover cover-pure" aria-label="像素动物园橱窗"><div class="img-fallback cover-pure-text">[图位：像素动物园]</div></div>`
      : `<div class="cover-art pixel-cover" aria-label="像素动物园橱窗：羊驼、小熊猫和小栖地">
          <div class="cover-sky" aria-hidden="true"></div>
          <div class="cover-hills" aria-hidden="true"></div>
          <div class="cover-ground" aria-hidden="true"></div>
          <div class="cover-road" aria-hidden="true"></div>
          <img src="../assets/pixel/deco_tree.png" alt="" class="cover-deco cover-tree" onerror="this.style.display='none'">
          <img src="../assets/pixel/alpaca.png" alt="羊驼" class="cover-ani cover-a" onerror="this.style.display='none'">
          <img src="../assets/pixel/red_panda.png" alt="小熊猫" class="cover-ani cover-b" onerror="this.style.display='none'">
          <img src="../assets/pixel/bld_hab_small.png" alt="小栖地" class="cover-bld" onerror="this.style.display='none'">
          <img src="../assets/pixel/deco_sign.png" alt="" class="cover-deco cover-sign" onerror="this.style.display='none'">
          <img src="../assets/pixel/patterns/badge_welcome_48.png" alt="迎宾徽章" class="cover-badge" onerror="this.style.display='none'">
          <div class="cover-fallback"><span class="small">[图位：像素动物园]</span></div>
        </div>`;
    const coverHtml = `
        <div class="cover card cover-hero">
          ${coverArtHtml}
          <h1>《动物园派对》</h1>
          <div class="version">全量完整版</div>
          <p class="cover-slogan">把一座小小的动物园，慢慢养得热热闹闹。</p>
          <div class="cover-pills" aria-label="游戏卖点">
            <span class="cover-pill">🐾 像素住客</span>
            <span class="cover-pill">🏞️ 亲手搭园区</span>
            <span class="cover-pill">🎵 治愈音景</span>
          </div>
          <details class="cover-spec">
            <summary><span class="cover-spec-title">📋 完整版内容与规格</span><span class="cover-spec-line">146 种动物 · 47 种建筑 · 11 个岗位 · 单机本机存档</span></summary>
            <div class="cover-spec-body">
              <div class="small muted">146 种动物 · 47 种建筑 · 11 个岗位 · 6 类游客 · 5 条研究线 · 8 个保护项目</div>
              <div class="small muted">纯本机运行，无需联网/账号；自动存档 + 3 个手动槽；竖屏 320–430px。</div>
              <button class="link-btn cover-help-link" data-act="help">查看玩法与简化说明</button>
            </div>
          </details>
        </div>`;
    const saveCardHtml = auto && auto.wrapper ? `
          <div class="card auto-card">
            <div class="card-title-row"><h2>▶️ 继续最近自动档</h2>${badge('自动槽', 'lake')}</div>
            <div class="slot-line">${slotSummaryHtml(auto, AUTO_KEY)}</div>
            <div class="slot-line small muted">${esc(localSummaryLine(auto.wrapper))}</div>
            <button class="btn primary big full" data-act="loadSlot" data-slot="auto">▶️ 继续经营</button>
            ${prev && prev.wrapper ? `<div class="small muted backup-line">上一完整自动档备份：第 ${prev.wrapper.summary.day} 天 · 现金 ${fmt(prev.wrapper.summary.cash)}G <button class="link-btn" data-act="loadSlot" data-slot="auto_prev">恢复备份</button></div>` : ''}
          </div>` : (auto && auto.corrupt ? `
          <div class="card danger-card">
            <h2>⚠️ 自动档没读完</h2>
            <p class="small">${esc(auto.error || '存档损坏')}。旧档保留，未被覆盖。</p>
            ${prev && prev.wrapper ? `<button class="btn" data-act="loadSlot" data-slot="auto_prev">恢复上一完整自动档</button>` : ''}
          </div>` : `
          <div class="card empty-card">
            <div class="empty-title">这一本还没写下第一笔</div>
            <p class="small muted">建一座能运营的展区，迎来第一位游客吧。新档：6000G / 口碑 40 / 保育点 0 / Day1 08:00 初始暂停。</p>
          </div>`);
    const actionsHtml = `
        <div class="start-actions">
          <button class="${newGameCls}" data-act="newGame">🌱 开始新经营</button>
          <button class="btn full" data-act="triggerImport">📥 导入存档文件</button>
        </div>`;
    const manualCardHtml = `
        <div class="card">
          <div class="card-title-row"><h2>手动存档槽</h2><span class="small muted">1 自动 + 3 手动</span></div>
          ${manuals.map((m, i) => `
            <div class="slot-row">
              <div class="slot-main"><b>手动槽 ${i + 1}</b><div class="slot-line small">${slotSummaryHtml(m)}</div></div>
              ${m && m.wrapper ? `<button class="btn small-btn" data-act="loadSlot" data-slot="manual_${i + 1}">读取</button>` : ''}
            </div>`).join('')}
        </div>`;
    const helpCardHtml = `
        <div class="card small muted">
          <div class="row between"><span>版本 / 帮助与规则摘要</span><button class="link-btn" data-act="help">查看说明</button></div>
          <div class="muted" style="margin-top:6px">导入存档仅读取本地 JSON（版本 + 完整性校验 + 摘要确认，默认另存不覆盖旧档）。</div>
        </div>`;
    // 有自动档：先继续经营（唯一主 CTA）；无自动档：新开一局主 CTA 紧跟封面，320 首屏可见
    return `
      <div class="start-wrap">
        ${coverHtml}
        ${hasAuto ? saveCardHtml + actionsHtml : actionsHtml + saveCardHtml}
        ${manualCardHtml}
        ${helpCardHtml}
      </div>`;
  }
  function localSummaryLine(w) {
    const s = w.summary || {};
    return `动物批次 ${s.animals || 0} · 员工 ${s.staff || 0} 人 · 导出时间 ${shortIso(w.exportedAt)}`;
  }

  // ---------- 暂停横幅 ----------
  function renderPauseBanner(g, secondary) {
    if (!g.paused) return '';
    const reasons = {
      manual: '⏸ 已手动暂停：模拟冻结',
      new_game: '⏸ 新档初始暂停（Day1 08:00）：确认开局后推荐 4×',
      planning: '⏸ 规划中已暂停：确认建造/下单后请手动继续原倍速',
      confirm: '⏸ 确认操作中已暂停',
      incident: '⏸ 自动暂停：食物中毒事故待处理',
      incident_resolved: '✅ 事故已处理：模拟仍暂停，点「继续原倍速」恢复',
      day_summary: '📒 日终摘要待查看',
      background: '⏸ 已暂停：切到后台，模拟时间/费用/年龄全部冻结，不补算离开时间',
      loaded: '📖 已载入存档（暂停中）：点「继续原倍速」开始',
      exit: '⏸ 已冻结（暂停中）：退出/关闭前自动保存'
    };
    const chk = E.canResume(g);
    let action = '';
    if (!chk.ok) {
      if (g.incident.pending) action = `<button class="btn small-btn danger" data-act="openIncident">处理事故</button>`;
      else if (g.pendingSummary) action = `<button class="btn small-btn" data-act="openPendingSummary">查看日终摘要</button>`;
    } else {
      action = `<button class="btn${secondary ? '' : ' primary'} small-btn" data-act="resume">▶ 继续原倍速</button>`;
    }
    return `<div class="banner pause-banner"><div class="banner-text">${reasons[g.pauseReason] || reasons.manual}</div>${action}</div>`;
  }

  // ---------- 园区 P01 · 场景与头像对话（真实数据驱动） ----------
  // 定稿台词表（T1）：4 栖地类型 × 3 福利档 × 3 句
  const SCENE_ANIMAL_LINES = {
    land: {
      low: ['这里有点闷，我想找个安静的角落待着。', '今天没什么精神，只想多睡一会儿。', '风有点凉，我缩在边上慢慢缓一缓。'],
      mid: ['这儿还算舒服，再多点绿意就更好了。', '我在慢慢习惯这里，多陪我一会吧。', '今天状态不错，就是还想再自在一点。'],
      high: ['阳光晒在背上暖洋洋的，真舒服呀。', '风从树荫间穿过来，今天好惬意。', '我在这儿打了个滚，心情亮晶晶的。']
    },
    aquarium: {
      low: ['水有点闷，我沉在缸底不太想动。', '今天没什么力气，让我静静缓一缓。', '水里不太舒服，我有点想念清亮的水。'],
      mid: ['水波轻轻晃，我慢慢游一会儿。', '这里挺安静的，再多些清亮会更好。', '我在适应这片水，陪我看会儿吧。'],
      high: ['水光一闪一闪，我在里面慢慢游。', '今天的水很清亮，气泡也软绵绵的。', '我摆着尾巴转了个圈，心情真好。']
    },
    exhibit: {
      low: ['这里有点闷，我缩在角落不太想动。', '今天没什么精神，让我安静待一会儿。', '温温的光有点晃眼，我缓一缓。'],
      mid: ['这里暖乎乎的，再多点遮掩更安心。', '我在慢慢熟悉这里，别着急呀。', '今天还算舒服，就是有点想躲猫猫。'],
      high: ['叶片底下凉丝丝的，刚好打个盹。', '暖光落在背上，我伸了个小懒腰。', '我在这儿慢慢爬，日子软软的。']
    },
    aviary: {
      low: ['羽毛有点乱，我落在角落歇一歇。', '今天不太想叫，只想安静待一会儿。', '风有点冷，我缩在枝头缓一缓。'],
      mid: ['枝头还算稳当，风再柔一点就好了。', '我在熟悉这片天空，慢慢飞一飞。', '今天有点精神了，想听我唱两句吗？'],
      high: ['枝头晃呀晃，风穿过羽毛真舒服。', '今天想唱支歌，你听，风也在和。', '我拍了拍翅膀，把好心情飞给你。']
    }
  };
  // 警示台词按 栖地类型；优先级 fixed：unconnected→no_care→no_vet→no_scenery→social_short
  const SCENE_WARN_TEXT = {
    unconnected: {
      land: '游客好像还没找到我们，先修条路吧。', aquarium: '外面还没人经过，游客找不到这儿呢。',
      exhibit: '游客还没找到这间小屋，先通条路吧。', aviary: '游客还没找到我们，门前的路通了吗？'
    },
    no_care: {
      land: '好像还没人给我添饭，饲养员在忙吗？', aquarium: '水还没人来照看，水族员有空来看看吗？',
      exhibit: '展箱里有点乱，展箱员能来看看吗？', aviary: '食盆空了一阵，鸟类饲养员在哪儿呀？'
    },
    no_vet: {
      land: '身体有点不舒服，兽医能来瞧一眼吗？', aquarium: '我有点蔫蔫的，兽医能来瞧瞧吗？',
      exhibit: '我好像不太舒服，兽医能来看看吗？', aviary: '今天状态不太好，兽医能来瞧瞧吗？'
    },
    no_scenery: { land: '跟前空落落的，添丛绿荫会舒服些。' },
    social_short: { land: '同伴还没来，我在这儿有点孤单。' }
  };
  const SCENE_WARN_ORDER = ['unconnected', 'no_care', 'no_vet', 'no_scenery', 'social_short'];
  const SCENE_WARN_LABEL = { unconnected: '未连通道路', no_care: '缺照护', no_vet: '缺兽医', no_scenery: '缺景观', social_short: '群居不足' };
  const SCENE_GUIDE_CYCLE = ['我在这儿陪着你，先看看园里的住客吧。', '慢慢来，园子会越来越热闹的。', '别着急，先把眼前的住客照顾好。'];
  const SCENE_BUILDING_CATS = { land: '陆生/半水生', aquarium: '水族', exhibit: '展箱/昆虫', aviary: '鸟舍/飞鸟' };

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function strHash(s) {
    let h = 0;
    const t = String(s || '');
    for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
    return h;
  }
  function safeWelfare(g, conn, wl) {
    try { return E.computeWelfare(g, conn, wl); }
    catch (e) { return { byBuilding: {}, avgW: 0, minW: null, S_all: 0, displayedSpecies: [], displayedBuildings: [] }; }
  }
  function sceneExhibitDef(b) {
    if (!b || !D.BUILDINGS[b.id]) return null;
    const def = D.BUILDINGS[b.id];
    return def.exhibitType ? def : null;
  }
  function sceneValidBatches(g, uid) {
    return (g.animals || []).filter(a => a && a.buildingUid === uid && D.SPECIES[a.speciesId] && (Number(a.qty) || 0) > 0);
  }
  // 旧档 / 测试夹具健壮性：剔除不存在的建筑与物种批次，避免引擎/场景空引用
  function sanitizeGameRefs(g) {
    if (!g) return;
    if (Array.isArray(g.buildings)) {
      const valid = g.buildings.filter(b => b && D.BUILDINGS[b.id]);
      if (valid.length !== g.buildings.length) g.buildings = valid;
    }
    if (Array.isArray(g.animals)) {
      const valid = g.animals.filter(a => a && D.SPECIES[a.speciesId]);
      if (valid.length !== g.animals.length) g.animals = valid;
    }
  }
  function sceneItemForSpecies(speciesId) {
    if (!speciesId) return null;
    return (CAT.items || []).find(it => it && Array.isArray(it.animals) && it.animals.includes(speciesId)) || null;
  }
  function sceneItemIcon(item) {
    if (!item) return '📦';
    if (item.name === '竹笋') return '🎋';
    if (/树叶|精料/.test(item.name)) return '🍃';
    if (/鱼/.test(item.name)) return '🐟';
    if (/肉|雏鸡|鼠/.test(item.name)) return '🥩';
    if (/草/.test(item.name)) return '🌿';
    return '📦';
  }
  function sceneStock(g, itemId) {
    const st = (g && g.full && g.full.inventory && g.full.inventory.stock) || {};
    return Number(st[itemId] || 0);
  }
  function sceneCareRole(exhibitType) {
    return ({ land: 'wrk_keeper', aquarium: 'wrk_aquarist', aviary: 'wrk_aviculturist', exhibit: 'wrk_exhibitry' })[exhibitType] || 'wrk_keeper';
  }
  function sceneUnitOf(sp) { return sp && sp.unitKind === 'group' ? '群' : '只'; }

  function buildSceneModel(g, connOpt, wlOpt, welfareOpt) {
    const welfare = welfareOpt || safeWelfare(g, connOpt, wlOpt);
    const byBuilding = (welfare && welfare.byBuilding) || {};
    const exhibitsRaw = (g.buildings || [])
      .map((b, i) => ({ b, i, def: sceneExhibitDef(b) }))
      .filter(x => x.def && x.b.status === 'done');
    const ranked = exhibitsRaw
      .map(x => ({ b: x.b, i: x.i, def: x.def, batches: sceneValidBatches(g, x.b.uid) }))
      .sort((a, b) => (b.batches.length ? 1 : 0) - (a.batches.length ? 1 : 0) || a.i - b.i);
    const exhibits = ranked.slice(0, 4).map(ex => {
      const info = byBuilding[ex.b.uid] || null;
      const sprites = [];
      for (const a of ex.batches) {
        const sp = D.SPECIES[a.speciesId];
        if (!sp) continue;
        const n = sp.unitKind === 'group' ? 1 : Math.min(3, Math.max(1, Math.round(Number(a.qty) || 1)));
        for (let k = 0; k < n && sprites.length < 3; k++) sprites.push({ speciesId: a.speciesId, uid: ex.b.uid, sp });
      }
      return { b: ex.b, def: ex.def, info, batches: ex.batches, sprites };
    });
    const facilities = (g.buildings || [])
      .filter(b => b && b.status === 'done' && D.BUILDINGS[b.id] && D.BUILDINGS[b.id].cat === 'facility')
      .slice(0, 5);
    const inPark = ((g.today && g.today.visitors) || []).filter(v => v.leaveAt > g.totalMin).length;
    const visitors = Math.max(0, Math.min(7, inPark));
    let clock;
    try { clock = E.formatClock(g); } catch (e) { clock = { day: 1, hhmm: '08:00', phase: '闭园', minuteOfDay: 480 }; }
    const mod = Number(clock.minuteOfDay) || 0;
    const sky = sceneSkyFromMinute(mod);
    const party = !!(g.full && g.full.party && g.full.party.activeToday);
    return { welfare, exhibits, facilities, inPark, visitors, clock, sky, party };
  }

  function fmtNum(x) {
    const n = Math.round((Number(x) || 0) * 100) / 100;
    return String(n);
  }
  function fmtRemain(min) {
    const m = Math.max(0, Math.ceil(Number(min) || 0));
    if (m <= 0) return '马上';
    if (m < 60) return `${m}分`;
    return `${Math.floor(m / 60)}时${m % 60}分`;
  }
  function sceneSafeBlueprint(g) {
    try { return E.validateBlueprint(g) || { ok: false, reason: '' }; }
    catch (e) { return { ok: false, reason: '' }; }
  }
  function sceneCanShowBlueprint(g) {
    return !(g.ui && g.ui.blueprintAdopted) && !!sceneSafeBlueprint(g).ok;
  }
  function sceneAnimalSub(sp, def) {
    return `${sp.rarity || '普通'} · ${exhibitTypeName(sp.exhibitType)} · ${def.name}`;
  }
  function sceneBatchUnit(info, sp) {
    const batches = (info && info.batches) || [];
    let unit = null;
    for (const a of batches) {
      const x = D.SPECIES[a.speciesId];
      if (!x) continue;
      const u = x.unitWord || x.unitLabel || (x.unitKind === 'group' ? '群' : '只');
      if (unit == null) unit = u;
      else if (unit !== u) return '';
    }
    if (unit != null) return unit;
    return sp ? (sp.unitWord || sp.unitLabel || sceneUnitOf(sp)) : '只';
  }
  function sceneAnimalStatus(g, speciesId, info, def) {
    const sp = D.SPECIES[speciesId];
    if (!sp) return '';
    const parts = [];
    if (info) {
      const unit = sceneBatchUnit(info, sp);
      parts.push(`福利 ${info.w}/100`);
      parts.push(`在展 ${info.used}${unit}`);
    } else {
      parts.push(`福利 —`);
      parts.push(`在展 0${sceneUnitOf(sp)}`);
    }
    const item = sceneItemForSpecies(speciesId);
    if (item) parts.push(`${item.name}库存 ${sceneStock(g, item.id)} ${item.unit || '份'}`);
    let text = parts.join(' · ');
    const ws = (info && info.warnings) || [];
    if (ws.length) {
      const labels = sceneWarnKeys(info).map(k => SCENE_WARN_LABEL[k]).filter(Boolean);
      text += '\n' + (labels.length ? `⚠ ${labels.join(' · ')}` : `⚠ ${ws.length} 项需关注`);
    }
    return text;
  }
  function sceneWarnKeys(info) {
    const ws = (info && info.warnings) || [];
    const has = (re) => ws.some(w => re.test(String(w)));
    const keys = [];
    if ((info && info.connected === false) || has(/未连通/)) keys.push('unconnected');
    if (has(/照护不足/)) keys.push('no_care');
    if (has(/医疗巡检不足|缺兽医/)) keys.push('no_vet');
    if (has(/缺邻接景观|邻接景观/)) keys.push('no_scenery');
    if (has(/群居|少于\s*2\s*只/)) keys.push('social_short');
    return SCENE_WARN_ORDER.filter(k => keys.includes(k));
  }
  function sceneAnimalPool(info, def, speciesId) {
    const sp = D.SPECIES[speciesId] || {};
    const type = (def && def.exhibitType) || sp.exhibitType || 'land';
    const keys = sceneWarnKeys(info);
    const pool = [];
    for (const k of keys) {
      const map = SCENE_WARN_TEXT[k];
      if (map && (map[type] || map.land)) pool.push(map[type] || map.land);
    }
    const w = info ? info.w : 0;
    const tier = w < 55 ? 'low' : w < 75 ? 'mid' : 'high';
    const base = (SCENE_ANIMAL_LINES[type] || SCENE_ANIMAL_LINES.land)[tier];
    for (const line of base) pool.push(line);
    return { pool, key: `${speciesId}|${keys.join(',')}|${tier}`, type, tier };
  }
  function sceneAnimalLine(g, speciesId, uid, info, def, advance) {
    const sp = D.SPECIES[speciesId];
    if (!sp || !def) return '今天也要开开心心的呀。';
    const sc = sceneState();
    const p = sceneAnimalPool(info, def, speciesId);
    if (sc.animalStateKey !== p.key) { sc.animalStateKey = p.key; sc.talkSeq = 0; }
    if (advance) sc.talkSeq = (sc.talkSeq + 1) % p.pool.length;
    else sc.talkSeq = ((sc.talkSeq % p.pool.length) + p.pool.length) % p.pool.length;
    return p.pool[sc.talkSeq];
  }
  function sceneGuideStatus(g, model) {
    const inPark = model ? model.inPark : ((g.today.visitors || []).filter(v => v.leaveAt > g.totalMin).length);
    // 统计全部已完工展区（场景舞台最多展示 4 个，但状态行应反映真实总数）
    const exCount = (g.buildings || []).filter(b => b && D.BUILDINGS[b.id] && D.BUILDINGS[b.id].exhibitType && b.status === 'done').length;
    return `现金 ${fmt(g.cash)}G · 在园 ${inPark} 人 · 展区 ${exCount} 个 · 动物 ${(g.animals || []).length} 批`;
  }
  function sceneStaffCount(g, role) {
    return (g.staff || []).filter(s => s && s.role === role).length;
  }
  function sceneStepState(g, model) {
    const m = model || buildSceneModel(g);
    const adopted = !!(g.ui && g.ui.blueprintAdopted);
    const bp = sceneSafeBlueprint(g);
    const firstVisitorDone = !!(g.stats && g.stats.firstVisitorAt != null);
    const exhibitBlds = (g.buildings || []).filter(b => b && D.BUILDINGS[b.id] && D.BUILDINGS[b.id].exhibitType && (b.status === 'building' || b.status === 'done'));
    const doneExhibits = exhibitBlds.filter(b => b.status === 'done');
    const buildingExhibits = exhibitBlds.filter(b => b.status === 'building');
    const stage = (firstVisitorDone || doneExhibits.length) ? 3 : ((adopted || buildingExhibits.length || exhibitBlds.length) ? 2 : 1);
    const cleaners = sceneStaffCount(g, 'wrk_cleaner');
    const vets = sceneStaffCount(g, 'wrk_vet');
    const staffShort = (cleaners === 0 && vets === 0)
      ? '接收员工：缺1名清洁工/兽医(不会自动招)'
      : `接收员工已就位（清洁${cleaners}/兽医${vets}）`;
    const staffFull = (cleaners === 0 && vets === 0)
      ? '接收员工：还缺 1 名清洁工或兽医，点「去员工页」招 1 名，不会自动招。'
      : `接收员工已就位：清洁工 ${cleaners} 人 · 兽医 ${vets} 人。`;
    const stage2Fields = {
      hasStaff: true,
      staffLink: true,
      fixedSub: '建第一座展馆 + 招 1 名接收员工（按实际岗位需求提示）',
      staffHint: staffFull,
      staffShort
    };
    if (firstVisitorDone) {
      return {
        stage: 3, done: true, key: 'animals_lively_done',
        line: '园子越来越有生气啦，想和哪位住客聊聊？',
        summary: '✨ 开园啦 · 慢慢照顾园里的住客',
        progress: '', progressShort: '', primary: null, statusText: ''
      };
    }
    if (stage === 1) {
      const progress = '第 1/3 步 · 先铺公共底座';
      if (bp.ok) {
        return {
          stage: 1, key: 'blueprint_ready', line: '295G 蓝图会把路、洗手间、餐饮、遮阳和花坛备齐。',
          progress, progressShort: '① 铺公共底座 · 一键采用 295G 蓝图',
          primary: { act: 'previewBlueprint', label: '一键采用 295G 蓝图' }
        };
      }
      if (g.cash < 295) {
        return {
          stage: 1, key: 'blueprint_no_cash', line: `蓝图还差 ${Math.max(0, 295 - g.cash)}G，先去建造页补一补吧。`,
          progress, progressShort: '① 铺公共底座 · 现金不足',
          primary: { act: 'gotoBuild', label: '去建造' }
        };
      }
      return {
        stage: 1, key: 'blueprint_blocked', line: '蓝图暂时铺不开，我们去建造页手动布置吧。',
        progress, progressShort: '① 铺公共底座',
        primary: { act: 'gotoBuild', label: '去建造' }
      };
    }
    if (stage === 2) {
      const base = Object.assign({ stage: 2 }, stage2Fields);
      if (buildingExhibits.length) {
        let remain = 0;
        for (const b of buildingExhibits) {
          const r = Math.max(0, Math.ceil((b.doneAt || 0) - g.totalMin));
          if (!remain || r < remain) remain = r;
        }
        return Object.assign(base, {
          key: 'exhibit_under_construction',
          line: `展馆还在施工，大约还要 ${fmtRemain(remain)} 就完工啦。`,
          progress: '第 2/3 步 · 展馆施工中',
          progressShort: '② 建馆施工中',
          primary: g.paused
            ? { act: 'resume', label: '▶ 继续原倍速' }
            : { act: 'gotoBuild', label: '去建造' }
        });
      }
      return Object.assign(base, {
        key: 'blueprint_adopted_no_exhibit',
        line: '公共底座有啦，去建造页挑一座喜欢的展馆吧。',
        progress: '第 2/3 步 · 建第一座展馆 + 招 1 名接收员工',
        progressShort: '② 建馆·招员工',
        primary: g.paused
          ? { act: 'resume', label: '▶ 继续原倍速' }
          : { act: 'gotoBuild', label: '去建造' }
      });
    }
    // stage 3
    const validBatches = [];
    for (const b of doneExhibits) for (const a of sceneValidBatches(g, b.uid)) validBatches.push({ a, b });
    const waitingOrders = (g.orders || []).some(o => o && ['transit', 'waiting_receive', 'waiting_space'].includes(o.status));
    const progress3 = '第 3/3 步 · 选住户，迎首客';
    if (!validBatches.length) {
      if (waitingOrders) {
        return {
          stage: 3, key: 'order_transit', line: '住客正在路上或等着入馆，很快就热闹啦。',
          progress: progress3, progressShort: '③ 选住户 · 迎首客',
          primary: { act: 'gotoOrders', label: '看订单' }
        };
      }
      return {
        stage: 3, key: 'exhibit_empty', line: '展馆收拾好啦，去市场挑第一位住客吧。',
        progress: progress3, progressShort: '③ 选住户 · 迎首客',
        primary: { act: 'gotoMarket', label: '去市场' }
      };
    }
    const types = new Set();
    for (const { a, b } of validBatches) {
      const def = D.BUILDINGS[b.id];
      const sp = D.SPECIES[a.speciesId];
      types.add((def && def.exhibitType) || (sp && sp.exhibitType) || 'land');
    }
    let needStaff = sceneStaffCount(g, 'wrk_vet') === 0;
    for (const t of types) {
      if (sceneStaffCount(g, sceneCareRole(t)) === 0) needStaff = true;
    }
    if (needStaff) {
      return {
        stage: 3, key: 'need_staff', line: '住客到了，去员工页看看照护和兽医安排吧。',
        progress: progress3, progressShort: '③ 选住户 · 迎首客',
        primary: { act: 'gotoStaff', label: '去员工页' }
      };
    }
    if (firstVisitorDone) {
      return {
        stage: 3, done: true, key: 'animals_lively_done', line: '园子越来越有生气啦，想和哪位住客聊聊？',
        summary: '✨ 开园啦 · 慢慢照顾园里的住客', progress: '', progressShort: '', primary: null, statusText: ''
      };
    }
    const waitProgress = '第 3/3 步 · 迎首客';
    const waitLine = '住客都安顿好啦，开园请第一位游客进来吧。';
    if (g.paused) {
      return {
        stage: 3, key: 'animals_wait_paused', line: waitLine,
        progress: waitProgress, progressShort: '③ 迎首客',
        primary: { act: 'resume', label: '▶ 继续原倍速' }
      };
    }
    if ((g.speed || 1) < 4) {
      return {
        stage: 3, key: 'animals_wait_run', line: waitLine,
        progress: waitProgress, progressShort: '③ 迎首客',
        primary: { act: 'setSpeed', speed: 4, label: '▶ 继续经营' }
      };
    }
    return {
      stage: 3, key: 'animals_wait_4x', line: waitLine,
      progress: waitProgress, progressShort: '③ 迎首客',
      primary: null, statusText: '开园迎客中'
    };
  }
  function sceneGuideState(g, model) {
    return sceneStepState(g, model);
  }
  function sceneGuideLine(g, model) {
    return sceneStepState(g, model).line;
  }
  function syncSceneStepGuide(g, model) {
    const sc = sceneState();
    const st = sceneStepState(g, model);
    const d = sc.dialog;
    if (!d || d.kind !== 'assistant') { sc.guideStepKey = st.key; return st; }
    if (sc.guideStepKey !== st.key) {
      sc.guideStepKey = st.key;
      if (d.fullText !== st.line) applySceneDialogLine(d, st.line, false);
    }
    return st;
  }
  function makeSceneDialog(kind, o) {
    const sc = sceneState();
    sc.lineKey = (sc.lineKey || 0) + 1;
    const fullText = o.fullText || '';
    return {
      kind,
      speciesId: o.speciesId || null,
      buildingUid: o.buildingUid || null,
      uid: o.uid || null,
      name: o.name || '',
      sub: o.sub || '',
      avatarFile: o.avatarFile || null,
      avatarLabel: o.avatarLabel || o.name || '',
      avatarIcon: o.avatarIcon || '',
      fullText,
      line: fullText,
      lineKey: sc.lineKey,
      skipType: !!o.skipType,
      statusText: o.statusText || '',
      shown: 0
    };
  }
  function setSceneDialog(d) {
    const sc = sceneState();
    sc.dialog = d;
    if (!d) return;
    sc.typedKey = d.lineKey;
    sc.typed = d.skipType ? d.fullText.length : 0;
    d.shown = sc.typed;
  }
  function applySceneDialogLine(d, text, skip) {
    if (!d) return;
    const sc = sceneState();
    sc.lineKey = (sc.lineKey || 0) + 1;
    d.fullText = text;
    d.line = text;
    d.lineKey = sc.lineKey;
    d.skipType = !!skip;
    d.shown = skip ? text.length : 0;
    sc.typedKey = sc.lineKey;
    sc.typed = d.shown;
  }

  function openSceneAnimal(g, speciesId, uid, opts) {
    const sp = D.SPECIES[speciesId];
    let b = (g.buildings || []).find(x => x.uid === uid && x.status === 'done' && sceneExhibitDef(x));
    if (!b) b = (g.buildings || []).find(x => x.status === 'done' && sceneExhibitDef(x) && sceneValidBatches(g, x.uid).some(a => a.speciesId === speciesId));
    if (!sp || !b) { openSceneGuide(g, opts); return false; }
    const def = D.BUILDINGS[b.id];
    const welfare = (opts && opts.welfare) || safeWelfare(g);
    const info = welfare.byBuilding ? welfare.byBuilding[b.uid] : null;
    const line = sceneAnimalLine(g, speciesId, b.uid, info, def, false);
    const d = makeSceneDialog('animal', {
      speciesId, buildingUid: b.uid,
      name: sp.name,
      sub: sceneAnimalSub(sp, def),
      avatarFile: sp.image,
      avatarLabel: sp.name,
      avatarIcon: sp.icon || '🐾',
      fullText: line,
      statusText: sceneAnimalStatus(g, speciesId, info, def),
      skipType: opts && opts.skipType
    });
    setSceneDialog(d);
    sceneState().selectedKey = speciesId + '@' + b.uid;
    return true;
  }
  function openSceneGuide(g, opts) {
    const sc = sceneState();
    const model = (opts && opts.model) || buildSceneModel(g);
    const st = sceneGuideState(g, model);
    sc.guideStepKey = st.key;
    let line = st.line;
    if (opts && opts.cycle) {
      if (sc.dialog && sc.dialog.kind === 'assistant' && sc.dialog.fullText === line) {
        const cur = sc.talkSeq = (sc.talkSeq || 0) + 1;
        line = SCENE_GUIDE_CYCLE[(cur - 1) % SCENE_GUIDE_CYCLE.length];
      }
    }
    const d = makeSceneDialog('assistant', {
      name: '园长小助手',
      sub: '园区向导',
      avatarIcon: '🧑‍🌾',
      fullText: line,
      statusText: sceneGuideStatus(g, model),
      skipType: opts && opts.skipType
    });
    setSceneDialog(d);
    sc.selectedKey = null;
    return d;
  }
  function sceneBuildingCtx(g) {
    let conn = null, wl = null, welfare = null, hy = null;
    try { conn = E.computeConnectivity(g); } catch (e) { conn = null; }
    try { wl = conn ? E.computeWorkload(g, conn) : null; } catch (e) { wl = null; }
    try { welfare = conn ? safeWelfare(g, conn, wl) : safeWelfare(g); } catch (e) { welfare = null; }
    try { hy = conn ? E.computeHygiene(g, conn, wl) : null; } catch (e) { hy = null; }
    return { conn, wl, welfare, hy };
  }
  function sceneBuildingCategory(def) {
    if (def.exhibitType) return SCENE_BUILDING_CATS[def.exhibitType] || exhibitTypeName(def.exhibitType);
    if (def.cat === 'facility') return '配套设施';
    if (def.cat === 'road') return '道路';
    if (def.cat === 'landscape') return '景观';
    return '建筑';
  }
  function sceneClosedNow(g, b) {
    return !!(b && b.closedUntil && b.closedUntil > g.totalMin);
  }
  function sceneFacilityCap(g, conn, service) {
    let total = 0;
    const connSet = conn && conn.connected ? conn.connected : new Set();
    for (const b of (g.buildings || [])) {
      if (!b || b.status !== 'done') continue;
      const def = D.BUILDINGS[b.id];
      if (!def || def.service !== service) continue;
      if (!connSet.has(b.uid) || sceneClosedNow(g, b)) continue;
      try { total += E.capOf(b); } catch (e) { total += Number(def.capacity) || 0; }
    }
    return total;
  }
  function sceneExhibitStatusText(g, b, def, info) {
    const parts = [];
    const batches = sceneValidBatches(g, b.uid);
    if (info && batches.length) {
      const sp0 = D.SPECIES[batches[0].speciesId];
      const unit = sceneBatchUnit(info, sp0);
      parts.push(`福利 ${info.w}/100`);
      parts.push(`在展 ${info.used}${unit}（容 ${info.capacity}）`);
      parts.push(`吸引 ${fmtNum(info.attraction)}`);
      const item = sceneItemForSpecies(batches[0].speciesId);
      if (item) parts.push(`${item.name}库存 ${sceneStock(g, item.id)} ${item.unit || '份'}`);
      const wkeys = sceneWarnKeys(info);
      const wlabels = wkeys.map(k => SCENE_WARN_LABEL[k]).filter(Boolean);
      if (wlabels.length) parts.push(`⚠ ${wlabels.join(' · ')}`);
      else if (info.warnings && info.warnings.length) parts.push('⚠ 需留意');
    } else {
      let cap = def.capacity; try { cap = E.capOf(b); } catch (e) { cap = def.capacity; }
      let view = def.view; try { view = E.viewOf(b); } catch (e) { view = def.view; }
      parts.push('空置');
      parts.push(`在展 0（容 ${cap}）`);
      parts.push(`观展 ${view}/日`);
      parts.push(`今日观展 ${(g.today && g.today.viewUsed && g.today.viewUsed[b.uid]) || 0}`);
    }
    return parts.join(' · ');
  }
  function sceneBuildingStatus(g, b, def, info, st, ctx) {
    const t = g.today || {};
    const C = ctx || sceneBuildingCtx(g);
    const label = (st && st.label) || '✅ 运营中';
    const remain = Math.max(0, Math.ceil((b.doneAt || 0) - g.totalMin));
    if (st && st.key === 'building') return `${label} · 剩余 ${remain} 分钟 · 预计 ${E.formatHM(b.doneAt)} 完工`;
    if (st && st.key === 'closed') {
      const cr = Math.max(0, Math.ceil((b.closedUntil || 0) - g.totalMin));
      return `${label} · 剩余 ${cr} 分钟 · 至 ${E.formatHM(b.closedUntil)}`;
    }
    if (def.exhibitType) return `${label} · ${sceneExhibitStatusText(g, b, def, info)}`;
    if (def.cat === 'road') return `${label} · 日容量 ${def.roadCap || 0} 人/格`;
    let lv = 1; try { lv = E.levelOf(b); } catch (e) { lv = 1; }
    let maint = def.maint || 0; try { maint = E.maintOf(b); } catch (e) { maint = def.maint || 0; }
    if (b.id === 'bld_snack') {
      const sold = Number(t.snackSold) || 0;
      const cap = sceneFacilityCap(g, C.conn, 'food');
      return cap > 0
        ? `${label} · 全园今日售出 ${sold}/${cap} 份 · 客单 15G（成本 8G） · 餐饮收入 ${fmt(sold * 15)}G`
        : `${label} · 全园今日售出 ${sold} 份 · 全园暂无营业容量`;
    }
    if (b.id === 'bld_gift') {
      const sold = Number(t.giftSold) || 0;
      const cap = sceneFacilityCap(g, C.conn, 'retail');
      return cap > 0
        ? `${label} · 全园今日售出 ${sold}/${cap} 件 · 基础礼 22G（成本 11G） · 零售收入 ${fmt(sold * 22)}G`
        : `${label} · 全园今日售出 ${sold} 件 · 全园暂无营业容量`;
    }
    if (b.id === 'bld_restroom') {
      const wcCap = C.hy ? C.hy.wcCap : 0;
      const rate = C.hy ? C.hy.cleanRate : 0;
      let cap = def.capacity; try { cap = E.capOf(b); } catch (e) { cap = def.capacity; }
      const load = C.wl && C.wl.byRole && C.wl.byRole.wrk_cleaner ? C.wl.byRole.wrk_cleaner.load : 0;
      const lcap = C.wl && C.wl.byRole && C.wl.byRole.wrk_cleaner ? C.wl.byRole.wrk_cleaner.cap : 0;
      return `${label} · 卫生容量 ${cap} 人/日 · 全园洗手间可达容量 ${wcCap}/日 · 卫生满足率 ${pct(rate)} · 清洁负荷 ${load}/${lcap}`;
    }
    if (b.id === 'bld_ticket') {
      let cap = def.capacity; try { cap = E.capOf(b); } catch (e) { cap = def.capacity; }
      return `${label} · 售票容量 ${cap} 人/日（需售票员） · 今日入园 ${t.admitted || 0} 人 · 当前票价 ${g.ticketPrice}G · 售票员 ${sceneStaffCount(g, 'wrk_ticketer')} 人`;
    }
    if (b.id === 'bld_shade') {
      const connSet = C.conn && C.conn.connected ? C.conn.connected : new Set();
      let scCap = 0;
      for (const x of (g.buildings || [])) {
        if (x && x.id === 'bld_shade' && x.status === 'done' && connSet.has(x.uid) && !sceneClosedNow(g, x)) scCap += 30;
      }
      return `${label} · 全园今日休憩 ${t.restUsed || 0}/${scCap} 人 · 可作为栖地 4-邻景观`;
    }
    if (b.id === 'bld_quarantine') {
      let cap = def.capacity; try { cap = E.capOf(b); } catch (e) { cap = def.capacity; }
      return `${label} · Lv${lv} · 检疫容量 ${cap} 只/日 · 维护 ${maint}G/日`;
    }
    if (b.id === 'bld_rare_nursery') {
      let cap = def.capacity; try { cap = E.capOf(b); } catch (e) { cap = def.capacity; }
      return `${label} · Lv${lv} · 育幼位 ${cap} · 维护 ${maint}G/日`;
    }
    return `${label} · Lv${lv} · 维护 ${maint}G/日`;
  }
  function sceneBuildingLine(g, b, def, info, st, ctx) {
    const t = g.today || {};
    const C = ctx || sceneBuildingCtx(g);
    if (st && st.key === 'building') {
      const remain = Math.max(0, Math.ceil((b.doneAt || 0) - g.totalMin));
      return `我还在施工，大约还要 ${fmtRemain(remain)} 就完工啦。`;
    }
    if (st && st.key === 'closed') return '我先休息一阵，整改完再开门迎客。';
    if (st && st.key === 'unconnected') return '门前的路还没通，游客暂时到不了我这儿。';
    if (def.exhibitType) {
      const batches = sceneValidBatches(g, b.uid);
      if (!batches.length) return '这里还空着，去市场挑位住客吧。';
      if (info && info.warnings && info.warnings.length) return '住客们有些小状况，先看看状态提示吧。';
      const type = def.exhibitType;
      if (type === 'aquarium') return '水里的住客慢慢游着，看得人也放松下来。';
      if (type === 'exhibit') return '小箱子里暖融融的，住客正忙着探险呢。';
      if (type === 'aviary') return '枝头的住客正理着羽毛，偶尔唱上两句。';
      return '草地上的住客今天很精神，来看看它们吧。';
    }
    if (b.id === 'bld_snack') {
      const sold = Number(t.snackSold) || 0;
      return sold > 0 ? `今天全园卖出 ${sold} 份，香味飘满小路啦。` : '今天还没开张，游客来了就会热闹的。';
    }
    if (b.id === 'bld_gift') {
      const sold = Number(t.giftSold) || 0;
      return sold > 0 ? `今天全园卖出 ${sold} 件小纪念品，货架都轻快了些。` : '货架摆得整整齐齐，等游客来挑一件吧。';
    }
    if (b.id === 'bld_restroom') {
      return (Number(t.admitted) || 0) === 0 ? '今天还没人来，我先擦得干干净净等着。' : `今天入园 ${t.admitted} 人，大家记得勤洗手呀。`;
    }
    if (b.id === 'bld_ticket') {
      const n = sceneStaffCount(g, 'wrk_ticketer');
      return n === 0 ? '还没安排售票员，先靠入口自助迎客吧。' : `今天已入园 ${t.admitted || 0} 人，当前票价 ${g.ticketPrice}G。`;
    }
    if (b.id === 'bld_shade') {
      return (Number(t.restUsed) || 0) === 0 ? '今天还没人来歇脚，我把阴凉先留着。' : `今天有 ${t.restUsed} 位游客在我这儿歇了歇脚。`;
    }
    if (b.id === 'bld_flowerbed') return '花香引来了小蝴蝶，也装点了展馆窗边。';
    if (b.id === 'bld_fountain') return '水声叮咚，路过的人都慢下了脚步。';
    if (b.id === 'bld_statue') return '吉祥物在门口招手，笑声一路传过来。';
    if (b.id === 'bld_science') {
      const n = sceneStaffCount(g, 'wrk_guide');
      return n === 0 ? '还没安排导览员，讲解暂时开不了场。' : `导览员已就位 ${n} 人，今天也来讲讲大自然。`;
    }
    if (b.id === 'bld_vetclinic' || b.id === 'bld_firstaid') {
      const n = sceneStaffCount(g, 'wrk_vet');
      return n === 0 ? '还没有兽医在岗，快去员工页招一位吧。' : `兽医已就位 ${n} 人，全园的住客都有人惦记。`;
    }
    if (b.id === 'bld_security') {
      const n = sceneStaffCount(g, 'wrk_guard');
      return n === 0 ? '还没有保安值守，夜里要多留神呀。' : `保安已就位 ${n} 人，园区逛起来更安心。`;
    }
    if (b.id === 'bld_staffroom') return '大家累了就来这儿歇口气，干劲更足啦。';
    if (b.id === 'bld_party_stage') {
      const n = sceneStaffCount(g, 'wrk_partyhost');
      return n === 0 ? '还缺一位派对主持，舞台有点冷清。' : '舞台已经搭好，就等一场热闹的派对啦。';
    }
    if (b.id === 'bld_feedstore') return '饲料仓库开着门，住客们的口粮更省心了。';
    if (b.id === 'bld_recycling') return '垃圾分类收得勤，园区干净多啦。';
    if (b.id === 'bld_quarantine') return '新来的珍稀住客要在这里先观察一阵。';
    if (b.id === 'bld_conservation_center') return '保育合作在这里筹备，为野外伙伴出一份力。';
    if (b.id === 'bld_rare_nursery') return '小宝宝们可以在这里安稳长大。';
    if (b.id === 'bld_diet_kitchen') return '稀有口粮在这里备好，采购时更省心一点。';
    if (def.cat === 'road') return '游客沿着我走到各个展馆，慢慢逛一整天。';
    return '我会守在这里，今天也请多关照啦。';
  }
  function sceneDialogForBuilding(g, uid) {
    const b = (g.buildings || []).find(x => x.uid === uid);
    if (!b || !D.BUILDINGS[b.id]) return null;
    const def = D.BUILDINGS[b.id];
    const ctx = sceneBuildingCtx(g);
    const st = (ctx.conn && E.buildingStatus(g, b, ctx.conn)) || { key: 'done', label: '✅ 运营中' };
    const info = ctx.welfare && ctx.welfare.byBuilding ? ctx.welfare.byBuilding[b.uid] : null;
    let lv = 1; try { lv = E.levelOf(b); } catch (e) { lv = 1; }
    return makeSceneDialog('building', {
      uid: b.uid,
      name: def.name,
      sub: `${sceneBuildingCategory(def)} · Lv${lv}`,
      avatarFile: def.image || null,
      avatarLabel: def.name,
      avatarIcon: def.icon || '🏠',
      fullText: sceneBuildingLine(g, b, def, info, st, ctx),
      statusText: sceneBuildingStatus(g, b, def, info, st, ctx)
    });
  }
  function openSceneBuilding(g, uid, opts) {
    const d = sceneDialogForBuilding(g, uid);
    if (!d) { openSceneGuide(g, opts); return false; }
    setSceneDialog(d);
    sceneState().selectedKey = null;
    return true;
  }
  function ensureSceneAutoDialog(g, model) {
    const sc = sceneState();
    if (sc.dialog) return;
    if (sc.dismissed) return;
    const first = model.exhibits.find(ex => ex.sprites.length > 0);
    if (first) openSceneAnimal(g, first.sprites[0].speciesId, first.b.uid, { skipType: false, welfare: model.welfare });
    else openSceneGuide(g, { skipType: false, model });
    sc.autoOpened = true;
  }
  function refreshSceneDialogForEnter(g) {
    const sc = sceneState();
    const d = sc.dialog;
    sc.typed = 0;
    if (!d) return;
    if (d.kind === 'animal') {
      if (!openSceneAnimal(g, d.speciesId, d.buildingUid, { skipType: false })) openSceneGuide(g, { skipType: false });
    } else if (d.kind === 'building') {
      if (!openSceneBuilding(g, d.uid, { skipType: false })) openSceneGuide(g, { skipType: false });
    } else {
      // 返回园区时按自动规则优先展示第一只有动物的物种对话
      const model = buildSceneModel(g);
      const first = model.exhibits.find(ex => ex.sprites.length > 0);
      if (first) openSceneAnimal(g, first.sprites[0].speciesId, first.b.uid, { skipType: false, welfare: model.welfare });
      else openSceneGuide(g, { skipType: false, model });
    }
  }

  function sceneAvatarInner(d) {
    if (!d) return '<span class="scene-avatar-emoji">🧑‍🌾</span>';
    if (d.kind === 'assistant') {
      if (App.game && App.game.pureText) return '<span class="img-fallback">[图位：园长小助手]</span>';
      return `<img src="${D.ASSET_BASE}ui-icons/icon_panda_48.png" alt="园长小助手" onerror="this.style.display='none';this.nextElementSibling.style.display='inline'"><span class="scene-avatar-emoji" style="display:none">🧑‍🌾</span>`;
    }
    if (!d.avatarFile) {
      return `<span class="scene-avatar-emoji">${esc(d.avatarIcon || '🧑‍🌾')}</span>`;
    }
    if (App.game && App.game.pureText) {
      return `<span class="img-fallback">[图位：${esc(d.avatarLabel)}]</span>`;
    }
    return `<img src="${D.ASSET_BASE}${d.avatarFile}" alt="${esc(d.avatarLabel)}" onerror="this.style.display='none';this.nextElementSibling.classList.remove('img-fallback-hidden')"><span class="img-fallback img-fallback-hidden">[图位：${esc(d.avatarLabel)}]</span>`;
  }

  function sceneChipHtml(o) {
    const cls = 'dock-chip' + (o.locked ? ' locked' : '');
    const attrs = [`class="${cls}"`, `data-act="${o.act}"`, `data-scene-action="${o.action}"`];
    if (o.itemId) attrs.push(`data-item="${esc(o.itemId)}"`);
    if (o.speciesId) attrs.push(`data-species="${esc(o.speciesId)}"`);
    if (o.uid) attrs.push(`data-uid="${esc(o.uid)}"`);
    if (o.role) attrs.push(`data-role="${esc(o.role)}"`);
    if (o.target) attrs.push(`data-target="${esc(o.target)}"`);
    if (o.locked) {
      const reason = o.title || '拍照册为后续完整规则（当前未扣费）';
      attrs.push('aria-disabled="true"', `title="${esc(reason)}"`, `aria-label="${esc(reason)}"`);
      if (o.reasonId) attrs.push(`aria-describedby="${esc(o.reasonId)}"`);
    } else if (o.title) attrs.push(`title="${esc(o.title)}"`);
    const reasonHtml = o.reasonId ? `<span class="lock-reason" id="${esc(o.reasonId)}">${esc(o.reasonText || '')}</span>` : '';
    return `<button ${attrs.join(' ')}><span class="dock-chip-label">${o.label}</span>${reasonHtml}</button>`;
  }
  function sceneChipsHtml(g, d) {
    const chips = [];
    const guideChips = () => {
      if (sceneCanShowBlueprint(g)) chips.push({ action: 'blueprint', label: '🏗️ 一键采用 295G 蓝图', act: 'previewBlueprint' });
      chips.push({ action: 'build', label: '🏠 去建造', act: 'gotoBuild' });
      chips.push({ action: 'market', label: '🏷️ 去市场', act: 'gotoMarket' });
      chips.push({ action: 'codex', label: '📖 看动物图鉴', act: 'gotoSpecies' });
    };
    if (!d || d.kind === 'assistant') {
      guideChips();
      return chips.map(sceneChipHtml).join('');
    }
    if (d.kind === 'animal') {
      const sp = D.SPECIES[d.speciesId];
      if (!sp) { guideChips(); return chips.map(sceneChipHtml).join(''); }
      const b = (g.buildings || []).find(x => x.uid === d.buildingUid);
      const def = b && D.BUILDINGS[b.id] ? D.BUILDINGS[b.id] : null;
      const et = (def && def.exhibitType) || sp.exhibitType || 'land';
      const roleId = sceneCareRole(et);
      const roleDef = D.STAFF_ROLES[roleId] || { name: '饲养员' };
      const careCount = sceneStaffCount(g, roleId);
      const item = sceneItemForSpecies(d.speciesId);
      const welfare = safeWelfare(g);
      const info = welfare.byBuilding ? welfare.byBuilding[d.buildingUid] : null;
      const warnKeys = sceneWarnKeys(info);
      chips.push({ action: 'companion', label: '💚 陪它一会', act: 'scenePet' });
      chips.push({ action: 'care', label: careCount > 0 ? '🧑‍🌾 安排照护' : `🧑‍🌾 去招${roleDef.name}`, act: 'sceneCare', role: roleId, title: `在岗 ${careCount} 人` });
      if (warnKeys.includes('no_vet')) {
        chips.push({ action: 'vet', label: '🧑‍⚕️ 去招兽医', act: 'sceneCare', role: 'wrk_vet', title: `兽医在岗 ${sceneStaffCount(g, 'wrk_vet')} 人` });
      }
      if (item) {
        chips.push({ action: 'feed', label: `🌿 补料 · ${item.name} ${item.cost}G`, act: 'sceneFeed', itemId: item.id, speciesId: d.speciesId, title: `库存 ${sceneStock(g, item.id)} ${item.unit || '份'}` });
      } else {
        chips.push({ action: 'feed', label: '📦 补料/库存', act: 'sceneFeedInventory', speciesId: d.speciesId });
      }
      chips.push({ action: 'archive', label: '📖 查看档案', act: 'openAnimalDetail', speciesId: d.speciesId });
      chips.push({ action: 'photo', label: '📷 拍照 🔒', act: 'scenePhotoLock', locked: true, reasonId: 'sceneLockPhotoReason', reasonText: '🔒 拍照后续开放' });
      return chips.map(sceneChipHtml).join('');
    }
    if (d.kind === 'building') {
      const b = (g.buildings || []).find(x => x.uid === d.uid);
      const def = b && D.BUILDINGS[b.id] ? D.BUILDINGS[b.id] : null;
      chips.push({ action: 'building', label: '查看建筑', act: 'cellClick', uid: d.uid });
      if (def && def.exhibitType) {
        chips.push({ action: 'market', label: '去市场选动物', act: 'gotoMarket' });
        chips.push({ action: 'archive', label: '布置·档案', act: 'openA3', uid: d.uid });
      } else {
        chips.push({ action: 'staff', label: '看员工', act: 'gotoStaff' });
        chips.push({ action: 'close', label: '先不聊了', act: 'closeSceneDialog' });
      }
      return chips.map(sceneChipHtml).join('');
    }
    guideChips();
    return chips.map(sceneChipHtml).join('');
  }

  function sceneFloatHtml(f) {
    return `<span class="scene-float${f.cls ? ' ' + esc(f.cls) : ''}" data-fid="${f.id}" style="left:${f.left}%;top:${f.top}%;animation-duration:${f.ttl}ms">${esc(f.text)}</span>`;
  }
  function addSceneFloat(text, opts) {
    const sc = sceneState();
    const o = opts || {};
    const f = { id: ++sc.floatSeq, text: String(text), left: o.left != null ? o.left : 50, top: o.top != null ? o.top : 40, ttl: o.ttl || 2200, cls: o.cls || '' };
    sc.floats.push(f);
    const layer = $('sceneFloats');
    if (layer) layer.insertAdjacentHTML('beforeend', sceneFloatHtml(f));
    const timer = setTimeout(() => {
      sc.floats = sc.floats.filter(x => x.id !== f.id);
      // 实时按当前 DOM 查找：场景重绘后旧 layer 引用已失效，需同时清理新场景里重绘的同 id 飘字
      const liveLayer = document.getElementById('sceneFloats');
      if (liveLayer) {
        const els = liveLayer.querySelectorAll('.scene-float[data-fid="' + f.id + '"]');
        for (const el of els) { if (el.parentNode) el.parentNode.removeChild(el); }
      }
      sc.floatTimers = (sc.floatTimers || []).filter(t => t !== timer);
    }, f.ttl);
    sc.floatTimers.push(timer);
  }
  function refreshAnimalDialogStatus(g, d) {
    if (!d || d.kind !== 'animal') return;
    try {
      const welfare = safeWelfare(g);
      const info = welfare.byBuilding ? welfare.byBuilding[d.buildingUid] : null;
      d.statusText = sceneAnimalStatus(g, d.speciesId, info, null);
      const el = $('sceneBubbleStatus');
      if (el) el.textContent = d.statusText;
    } catch (e) { /* no-op */ }
  }
  function stopSceneType() {
    const sc = App.scene;
    if (sc && sc.typeTimer) { clearInterval(sc.typeTimer); sc.typeTimer = null; }
    setSceneTalking(false);
  }
  function setSceneTalking(on) {
    const els = document.querySelectorAll('#sceneAvatar, .dock-avatar');
    for (const el of els) el.classList.toggle('talking', !!on);
  }
  function updateTypingAttrs(el, full, shown, typing) {
    if (!el) return;
    el.setAttribute('data-dialog-full', full);
    el.setAttribute('data-shown-count', String(shown));
    el.setAttribute('data-typing', typing ? 'true' : 'false');
  }
  function sceneTypeTick() {
    const sc = sceneState();
    const d = sc.dialog;
    const el = $('sceneBubbleText');
    if (!d || !el) { stopSceneType(); return; }
    const full = d.fullText || '';
    sc.typed = Math.min(full.length, (sc.typed || 0) + 1);
    d.shown = sc.typed;
    el.textContent = full.slice(0, sc.typed);
    const done = sc.typed >= full.length;
    updateTypingAttrs(el, full, sc.typed, !done);
    if (done) stopSceneType();
  }
  function cleanupSceneAll(resetTransient) {
    const sc = App.scene;
    if (!sc) return;
    stopSceneType();
    if (sc.reactionTimer) { clearTimeout(sc.reactionTimer); sc.reactionTimer = null; }
    if (sc.milestoneTimer) { clearTimeout(sc.milestoneTimer); sc.milestoneTimer = null; }
    sc.milestoneShowing = false;
    sc.milestoneCur = '';
    (sc.floatTimers || []).forEach(t => clearTimeout(t));
    sc.floatTimers = [];
    sc.reaction = null;
    sc.floats = [];
    if (resetTransient) {
      sc.typed = 0;
      if (sc.dialog) sc.dialog.shown = 0;
    }
    sc.domMounted = false;
    const layer = $('sceneFloats');
    if (layer) layer.innerHTML = '';
    document.querySelectorAll('.react-happy, .talking').forEach(el => el.classList.remove('react-happy', 'talking'));
  }
  function triggerSceneHappy() {
    const sc = sceneState();
    sc.reaction = 'happy';
    clearTimeout(sc.reactionTimer);
    sc.reactionTimer = setTimeout(() => {
      sc.reactionTimer = null;
      sc.reaction = null;
      document.querySelectorAll('.react-happy').forEach(el => el.classList.remove('react-happy'));
    }, 480);
  }
  function mountSceneAfterRender(g) {
    const sc = sceneState();
    sc.domMounted = true;
    stopSceneType();
    const d = sc.dialog;
    const txt = $('sceneBubbleText');
    pumpSceneMilestones();
    if (!d || !txt) { return; }
    const full = d.fullText || '';
    const reduced = prefersReducedMotion();
    if (reduced) d.skipType = true;
    if (sc.typedKey !== d.lineKey) {
      sc.typedKey = d.lineKey;
      sc.typed = (d.skipType || reduced) ? full.length : 0;
    }
    if (d.skipType || reduced || sc.typed >= full.length) {
      sc.typed = full.length;
      d.shown = full.length;
      txt.textContent = full;
      updateTypingAttrs(txt, full, sc.typed, false);
      setSceneTalking(false);
    } else {
      d.shown = sc.typed;
      txt.textContent = full.slice(0, sc.typed);
      updateTypingAttrs(txt, full, sc.typed, true);
      setSceneTalking(true);
      sc.typeTimer = setInterval(sceneTypeTick, 32);
    }
    if (sc.reaction === 'happy' && !sc.reactionTimer) {
      sc.reactionTimer = setTimeout(() => {
        sc.reactionTimer = null;
        sc.reaction = null;
        document.querySelectorAll('.react-happy').forEach(el => el.classList.remove('react-happy'));
      }, 480);
    }
  }
  function sceneStructureSignature(g, model) {
    // 轻量结构签名：只包含会改变舞台 DOM 结构的真实状态（不含福利/时间等数值变化）
    const exSig = model.exhibits.map(ex => {
      const batches = ex.batches.map(a => `${a.speciesId}x${a.qty}`).join('+');
      return `${ex.b.uid}:${ex.def.exhibitType}:${batches}`;
    }).join('|');
    const allExBlds = (g.buildings || [])
      .filter(b => b && D.BUILDINGS[b.id] && D.BUILDINGS[b.id].exhibitType)
      .map(b => `${b.uid}:${b.status}`).join('|');
    const facDone = (g.buildings || [])
      .filter(b => b && b.status === 'done' && D.BUILDINGS[b.id] && D.BUILDINGS[b.id].cat === 'facility')
      .slice(0, 5)
      .map(b => `${b.uid}:${sceneClosedNow(g, b) ? 'c' : 'o'}`).join('|');
    const facCount = (g.buildings || []).filter(b => b && b.status === 'done' && D.BUILDINGS[b.id] && D.BUILDINGS[b.id].cat === 'facility').length;
    const underCount = (g.buildings || []).filter(b => b && b.status === 'building' && D.BUILDINGS[b.id]).length;
    const progSig = (g.buildings || [])
      .filter(b => b && b.status === 'building' && D.BUILDINGS[b.id])
      .map(b => `${b.uid}:${b.id}:${b.doneAt || 0}`).join(',') + '#' +
      (g.orders || [])
      .filter(o => o && ['transit', 'waiting_receive', 'waiting_space'].includes(o.status))
      .map(o => `${o.uid}:${o.speciesId}:${o.qty || 1}:${o.status}:${o.arriveAt || 0}:${o.targetUid || ''}`).join(',');
    let stepKey = '';
    try { stepKey = sceneStepState(g, model).key; } catch (e) { stepKey = ''; }
    const fv = g.stats && g.stats.firstVisitorAt != null ? 1 : 0;
    return `e:${exSig}#a:${allExBlds}#f:${facDone}#fc:${facCount}#u:${underCount}#p:${progSig}#st:${stepKey}#fv:${fv}#v:${model.visitors}`;
  }
  function sceneUpdateProgressLive(g) {
    document.querySelectorAll('[data-progress-remain]').forEach(el => {
      const uid = el.getAttribute('data-progress-remain');
      const kind = el.getAttribute('data-kind');
      if (kind === 'build') {
        const b = (g.buildings || []).find(x => x && x.uid === uid && x.status === 'building');
        if (b) {
          const remain = Math.max(0, Math.ceil((b.doneAt || 0) - g.totalMin));
          el.textContent = `还剩 ${fmtRemain(remain)}`;
        }
      } else if (kind === 'order') {
        const o = (g.orders || []).find(x => x && x.uid === uid && x.status === 'transit');
        if (o) {
          const remain = Math.max(0, Math.ceil((o.arriveAt || 0) - g.totalMin));
          el.textContent = `还剩 ${fmtRemain(remain)}`;
        }
      }
    });
  }
  function queueSceneMilestone(text) {
    const sc = sceneState();
    if (!sc.milestoneQueue) sc.milestoneQueue = [];
    if (text) sc.milestoneQueue.push(String(text));
  }
  function detectSceneMilestones(g, model) {
    const sc = sceneState();
    if (!sc.milestones) {
      sc.milestones = {
        seenBuildings: {}, seenAnimals: {},
        firstVisitorDone: !!(g.stats && g.stats.firstVisitorAt != null),
        firstDisplayDone: !!(g.stats && g.stats.firstDisplayAt != null),
        initialized: false
      };
    }
    const ms = sc.milestones;
    const isInit = ms.initialized;
    for (const b of (g.buildings || [])) {
      if (!b || !b.uid || !D.BUILDINGS[b.id]) continue;
      if (b.status === 'done') {
        if (!ms.seenBuildings[b.uid]) {
          const def = D.BUILDINGS[b.id];
          if (isInit && (def.buildMin || 0) > 0) queueSceneMilestone(`🎉 ${def.name}完工啦，园子又添了一处新风景。`);
          ms.seenBuildings[b.uid] = true;
        }
      }
    }
    for (const a of (g.animals || [])) {
      if (!a || !a.uid || !D.SPECIES[a.speciesId]) continue;
      if (!ms.seenAnimals[a.uid]) {
        if (isInit) queueSceneMilestone(`🐾 ${D.SPECIES[a.speciesId].name}到园啦，欢迎来到新家。`);
        ms.seenAnimals[a.uid] = true;
      }
    }
    const fv = !!(g.stats && g.stats.firstVisitorAt != null);
    if (isInit && fv && !ms.firstVisitorDone) queueSceneMilestone('🌱 第一位游客入园啦，园子开始热闹了。');
    if (fv) ms.firstVisitorDone = true;
    const fd = !!(g.stats && g.stats.firstDisplayAt != null);
    if (isInit && fd && !ms.firstDisplayDone) {
      let spName = '';
      try {
        const w = safeWelfare(g);
        const id = (w.displayedSpecies || [])[0];
        if (id && D.SPECIES[id]) spName = D.SPECIES[id].name;
      } catch (e) { /* ignore */ }
      if (!spName) {
        const a = (g.animals || []).find(x => x && D.SPECIES[x.speciesId]);
        spName = a ? D.SPECIES[a.speciesId].name : '动物';
      }
      queueSceneMilestone(`✨ 第一次展示成功，${spName}被大家看见啦。`);
    }
    if (fd) ms.firstDisplayDone = true;
    ms.initialized = true;
    pumpSceneMilestones();
  }
  function pumpSceneMilestones() {
    const sc = App.scene;
    if (!sc || sc.milestoneShowing) return;
    if (!sc.milestoneQueue || !sc.milestoneQueue.length) return;
    if (App.screen !== 'park' || App.mapMode !== 'scene') return;
    const box = document.getElementById('sceneMilestone');
    if (!box) return;
    const text = sc.milestoneQueue.shift();
    sc.milestoneShowing = true;
    sc.milestoneCur = text;
    box.textContent = text;
    box.classList.add('show');
    const lastSfxAt = Number(App._lastSoundAt || 0);
    if (!lastSfxAt || (performance.now() - lastSfxAt) >= 300) playSound('happy');
    const next = () => {
      if (sc.milestoneTimer) { clearTimeout(sc.milestoneTimer); sc.milestoneTimer = null; }
      sc.milestoneCur = '';
      sc.milestoneShowing = false;
      const curBox = document.getElementById('sceneMilestone');
      if (curBox) { curBox.textContent = ''; curBox.classList.remove('show'); }
      pumpSceneMilestones();
    };
    sc.milestoneTimer = setTimeout(next, 2500);
  }
  function refreshSceneDialogOnRebuild(g, model) {
    const sc = sceneState();
    const d = sc.dialog;
    if (!d) return;
    const welfare = model.welfare || safeWelfare(g);
    if (d.kind === 'animal') {
      const sp = D.SPECIES[d.speciesId];
      const b = (g.buildings || []).find(x => x.uid === d.buildingUid && x.status === 'done' && sceneExhibitDef(x));
      if (!sp || !b) { openSceneGuide(g, { skipType: false, model }); return; }
      const def = D.BUILDINGS[b.id];
      const info = welfare.byBuilding ? welfare.byBuilding[b.uid] : null;
      // 结构重建（如新展区完工/游客到园）不打断当前动物台词与逐字；仅刷新真实状态行
      d.statusText = sceneAnimalStatus(g, d.speciesId, info, def);
    } else if (d.kind === 'building') {
      const nd = sceneDialogForBuilding(g, d.uid);
      if (!nd) { openSceneGuide(g, { skipType: false, model }); return; }
      if (nd.fullText !== d.fullText) applySceneDialogLine(d, nd.fullText, false);
      d.statusText = nd.statusText;
    } else {
      const st = sceneGuideState(g, model);
      sc.guideStepKey = st.key;
      if (st.line !== d.fullText) applySceneDialogLine(d, st.line, false);
      d.statusText = sceneGuideStatus(g, model);
    }
  }
  function rebuildScenePreserving(g, sig) {
    const sc = sceneState();
    const chipsEl = document.querySelector('.scene-chips');
    const chipsScroll = chipsEl ? chipsEl.scrollLeft : 0;
    const scrollY = window.scrollY;
    const model = buildSceneModel(g);
    refreshSceneDialogOnRebuild(g, model);
    renderView();
    window.scrollTo(0, scrollY);
    const nChips = document.querySelector('.scene-chips');
    if (nChips) nChips.scrollLeft = chipsScroll;
    sc.structureSig = sig;
  }
  function updateSceneGuideConstructionLive(g, model) {
    const sc = sceneState();
    const d = sc.dialog;
    if (!d || d.kind !== 'assistant') return;
    try {
      const st = sceneGuideState(g, model);
      if (st.key !== 'exhibit_under_construction') return;
      if (d.fullText !== st.line) {
        d.fullText = st.line;
        d.line = st.line;
        d.skipType = true;
        sc.typedKey = d.lineKey;
        sc.typed = st.line.length;
        d.shown = sc.typed;
        stopSceneType();
        const el = $('sceneBubbleText');
        if (el) { el.textContent = st.line; updateTypingAttrs(el, st.line, sc.typed, false); }
      }
      const sub = document.querySelector('.scene-dock .dock-sub');
      if (sub) sub.textContent = sceneDockSub(g, d, st);
    } catch (e) { /* no-op */ }
  }
  function updateSceneLive(g) {
    const sc = App.scene;
    if (!sc || !sc.domMounted) return;
    let welfare;
    try { welfare = E.computeWelfare(g); } catch (e) { return; }
    let model = null;
    try { model = buildSceneModel(g, null, null, welfare); } catch (e) { model = null; }
    if (model) {
      try { syncAudioMood(); } catch (e) { /* ignore */ }
      syncSceneLevelVisuals(g);
      const stageEl = document.getElementById('sceneStage');
      if (stageEl && stageEl.getAttribute('data-sky') !== model.sky) {
        stageEl.setAttribute('data-sky', model.sky);
        stageEl.classList.remove('sky-dawn', 'sky-day', 'sky-dusk', 'sky-night');
        stageEl.classList.add('sky-' + model.sky);
      }
      detectSceneMilestones(g, model);
      const sig = sceneStructureSignature(g, model);
      if (sc.structureSig !== sig) {
        rebuildScenePreserving(g, sig);
        return;
      }
      // 施工剩余时间跨分钟：只轻量更新当前助手台词，不重建 DOM / 不重置动画
      syncSceneStepGuide(g, model);
      updateSceneGuideConstructionLive(g, model);
      sceneUpdateProgressLive(g);
    }
    const chips = document.querySelectorAll('[data-live-welf]');
    for (const el of chips) {
      const uid = el.getAttribute('data-live-welf');
      const info = welfare.byBuilding ? welfare.byBuilding[uid] : null;
      const warn = info && info.warnings && info.warnings.length;
      el.textContent = (warn ? '⚠ ' : '') + (info ? `福利 ${info.w}` : '空置');
      el.classList.toggle('warn', !!warn);
    }
    const d = sc.dialog;
    if (d) {
      const statusEl = $('sceneBubbleStatus');
      if (statusEl) {
        let s = '';
        if (d.kind === 'animal') {
          const info = welfare.byBuilding ? welfare.byBuilding[d.buildingUid] : null;
          s = sceneAnimalStatus(g, d.speciesId, info, null);
        } else if (d.kind === 'building') {
          const b = (g.buildings || []).find(x => x.uid === d.uid);
          const def = b && D.BUILDINGS[b.id] ? D.BUILDINGS[b.id] : null;
          if (b && def) {
            let conn; try { conn = E.computeConnectivity(g); } catch (e) { conn = null; }
            const st = (conn && E.buildingStatus(g, b, conn)) || { key: 'done', label: '运营中' };
            s = sceneBuildingStatus(g, b, def, welfare.byBuilding ? welfare.byBuilding[b.uid] : null, st);
          }
        } else {
          const m2 = model || buildSceneModel(g, null, null, welfare);
          s = sceneGuideStatus(g, m2);
        }
        if (s) statusEl.textContent = s;
      }
      const shown = sc.typedKey === d.lineKey ? sc.typed : d.shown;
      d.shown = shown;
    }
  }

  function sceneBubbleHtml(g, d) {
    if (!d) return '';
    const sc = sceneState();
    const shown = (sc.typedKey === d.lineKey) ? sc.typed : (d.skipType ? d.fullText.length : 0);
    const reactCls = sc.reaction === 'happy' ? ' react-happy' : '';
    const guideAttr = d.kind === 'assistant' ? ' data-scene-guide="1"' : '';
    const pure = !!(g && g.pureText);
    const pureFb = pure
      ? `<span class="pure-fb-row">${d.kind === 'animal' ? `<span class="img-fallback pure-bubble-animal">[图位：${esc(d.name)}]</span>` : ''}<span class="scene-pure-note pure-inline">[图位：动物园场景]</span></span>`
      : '';
    return `<div class="scene-bubble${reactCls}" id="sceneBubble" role="dialog" aria-label="场景对话"${guideAttr}>
      <div class="bubble-head">
        <span class="scene-avatar" id="sceneAvatar" data-scene-avatar>${pure ? '' : sceneAvatarInner(d)}</span>
        <span class="bubble-meta"><span class="bubble-name" data-scene-name>${esc(d.name)}</span>${pure ? '' : `<span class="bubble-sub">${esc(d.sub)}</span>`}${pureFb}</span>
        <button class="bubble-close" data-act="closeSceneDialog" aria-label="关闭对话" title="关闭">✕</button>
      </div>
      <button class="scene-dialog-text" id="sceneBubbleText" data-act="sceneSkipType" data-dialog-full="${esc(d.fullText)}" data-shown-count="${shown}" data-typing="${shown < d.fullText.length ? 'true' : 'false'}" aria-label="显示完整台词">${esc(d.fullText.slice(0, shown))}</button>
      <div class="scene-dialog-status" id="sceneBubbleStatus" data-live="bubbleStatus">${esc(d.statusText || '')}</div>
    </div>`;
  }
  function sceneExhibitCardHtml(g, ex) {
    const sc = sceneState();
    const { b, def, info, sprites } = ex;
    const type = def.exhibitType || 'land';
    const lv = sceneBuildingLevel(b);
    const showBadge = sceneUpgradeable(def) && lv >= 2;
    const selected = !!(sc.selectedKey && sprites.some(s => (s.speciesId + '@' + b.uid) === sc.selectedKey));
    const warn = !!(info && info.warnings && info.warnings.length);
    const wText = info ? `福利 ${info.w}` : '空置';
    let body;
    const pureSeen = {};
    if (!sprites.length) {
      body = `<span class="hab-empty-text">空置</span><button class="hab-empty-btn" data-act="gotoMarket" data-scene-action="market">去市场选住户</button>`;
    } else {
      body = `<span class="hab-animals">${sprites.map(s => {
        const sel = sc.selectedKey === (s.speciesId + '@' + b.uid);
        const dupPure = !!(g.pureText && pureSeen[s.speciesId]);
        if (g.pureText) pureSeen[s.speciesId] = true;
        const imgHtml = dupPure ? '<span class="pure-dup-mark" aria-hidden="true">＋</span>' : assetImg(s.sp.image, s.sp.name, s.sp.name, 'scene-img');
        return `<button class="scene-animal${sel ? ' selected' : ''}${dupPure ? ' pure-dup' : ''}" data-act="sceneSelectAnimal" data-scene-animal data-species="${esc(s.speciesId)}" data-uid="${esc(b.uid)}" data-selected="${sel ? 'true' : 'false'}" aria-label="${esc(s.sp.name)}，点击聊聊" aria-pressed="${sel ? 'true' : 'false'}">${imgHtml}${sel ? '<span class="scene-heart" aria-hidden="true">♥</span>' : ''}</button>`;
      }).join('')}</span>`;
    }
    const titleHtml = g.pureText ? `<span class="img-fallback pure-title-fb">[图位：${esc(def.name)}]</span>` : esc(def.name);
    return `<div class="hab-card type-${type} lv-${lv}${selected ? ' selected' : ''}" data-level="${lv}" data-scene-exhibit data-uid="${esc(b.uid)}" data-type="${type}">
      <button class="hab-hit" data-act="sceneSelectBuilding" data-uid="${esc(b.uid)}" aria-label="${esc(def.name)}，点击聊聊"></button>
      ${g.pureText ? '' : `<span class="hab-bld-img">${buildingImg(b.id, 'scene-bld-img')}</span>`}
      <div class="hab-top">
        <span class="hab-title">${titleHtml}</span>
        <span class="hab-welf${warn ? ' warn' : ''}" data-live-welf="${esc(b.uid)}">${warn ? '⚠ ' : ''}${esc(wText)}</span>
      </div>
      ${showBadge ? sceneLevelBadgeHtml(lv) : ''}
      ${body}
    </div>`;
  }
  function stageFracHtml(text) {
    const src = String(text || '');
    const re = /(\d)\/3/g;
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      out += `<span class="frac-display" data-frac="${m[1]}/3" aria-hidden="true"></span>`;
      last = m.index + m[0].length;
    }
    out += esc(src.slice(last));
    return out;
  }
  function sceneStageBarHtml(g, model) {
    const st = sceneStepState(g, model);
    if (st.done) {
      return `<div class="scene-stagebar done" role="group" aria-label="开局三步"><div class="stagebar-done">${esc(st.summary)}</div></div>`;
    }
    const steps = [
      { full: '① 铺 295G 底座', short: '① 铺 295G 底座' },
      { full: '② 建第一座展馆 + 招 1 名接收员工', short: '② 建馆 · 招接收员工' },
      { full: '③ 选住户 · 迎首客', short: '③ 选住户 · 迎首客' }
    ];
    const stepsHtml = steps.map((s, i) => {
      const idx = i + 1;
      return `<span class="stagebar-step${st.stage === idx ? ' is-current' : ''}"${st.stage === idx ? ' aria-current="step"' : ''}><span class="full">${s.full}</span><span class="short">${s.short}</span></span>`;
    }).join('');
    const progressFull = st.progress || '';
    const progressShort = st.stage === 2 ? (st.progressShort || st.progress || '') : progressFull;
    let hintShort = '', hintFull = '';
    if (st.stage === 2) { hintShort = st.staffShort || st.staffHint || ''; hintFull = st.staffHint || ''; }
    else if (st.stage === 1) { hintShort = '按 295G 蓝图铺公共底座'; hintFull = '按 295G 推荐蓝图铺好公共底座，再建第一座展馆'; }
    else if (st.stage === 3) {
      const hm = { exhibit_empty: '展馆好了，去市场挑住客', order_transit: '住客在路上，稍等一会儿', need_staff: '照护和兽医安排好再开园', animals_wait_paused: '继续经营，迎第一位游客', animals_wait_run: '继续经营，迎第一位游客', animals_wait_4x: '准备迎接第一位游客' };
      hintShort = hm[st.key] || '准备迎接第一位游客';
      hintFull = hintShort;
    }
    const ariaBits = [progressFull];
    if (st.fixedSub) ariaBits.push(st.fixedSub);
    if (st.staffHint) ariaBits.push(st.staffHint);
    const aria = `开局三步：${ariaBits.join('；')}`;
    const primary = st.primary
      ? `<button class="btn primary stagebar-primary" data-stage-primary="1" data-act="${st.primary.act}"${st.primary.speed != null ? ` data-speed="${st.primary.speed}"` : ''}>${esc(st.primary.label)}</button>`
      : `<span class="stagebar-status">${esc(st.statusText || '')}</span>`;
    const staffBtn = st.staffLink ? '<button class="btn stagebar-staff" data-act="gotoStaff">去员工页</button>' : '';
    return `<div class="scene-stagebar stage-${st.stage}" role="group" aria-label="${esc(aria)}" data-step="${st.stage}" data-step-key="${esc(st.key)}" data-progress="${esc(progressFull)}">
      <span style="display:none">${esc(progressFull)}</span>
      <div class="stagebar-steps">${stepsHtml}</div>
      <div class="stagebar-body">
        <div class="stagebar-copy">
          <div class="stagebar-progress"><span class="stagebar-progress-full">${stageFracHtml(progressFull)}</span><span class="stagebar-progress-short">${stageFracHtml(progressShort)}</span></div>
          ${st.stage === 2 ? `<div class="stagebar-sublabel">${esc(st.fixedSub || '')}</div>` : ''}
          ${hintShort ? `<div class="stagebar-hint"><span class="full">${esc(hintFull)}</span><span class="short">${esc(hintShort)}</span></div>` : ''}
        </div>
        <div class="stagebar-actions">${primary}${staffBtn}</div>
      </div>
    </div>`;
  }
  function sceneProgressModel(g) {
    const builds = (g.buildings || [])
      .filter(b => b && b.status === 'building' && D.BUILDINGS[b.id])
      .sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0));
    const ordersAll = (g.orders || [])
      .filter(o => o && ['transit', 'waiting_receive', 'waiting_space'].includes(o.status) && D.SPECIES[o.speciesId])
      .sort((a, b) => (a.arriveAt || 0) - (b.arriveAt || 0));
    const items = [];
    if (builds.length) items.push({ kind: 'build', b: builds[0] });
    if (ordersAll.length) items.push({ kind: 'order', o: ordersAll[0] });
    const shownBuild = builds.length ? 1 : 0;
    const shownOrder = ordersAll.length ? 1 : 0;
    const extra = Math.max(0, builds.length - shownBuild) + Math.max(0, ordersAll.length - shownOrder);
    return { items, extra, builds, orders: ordersAll };
  }
  function sceneProgressCardHtml(g, item, single) {
    if (item.kind === 'build') {
      const b = item.b, def = D.BUILDINGS[b.id];
      const remain = Math.max(0, Math.ceil((b.doneAt || 0) - g.totalMin));
      return `<button class="hab-card progress-card progress-build${single ? ' progress-single' : ''}" data-act="gotoBuild" data-progress-card="build" data-uid="${esc(b.uid)}">
        <span class="progress-head"><b class="progress-title">🚧 ${esc(def.name)} 施工中</b><span class="progress-action">去建造</span></span>
        <span class="progress-line"><span data-progress-remain="${esc(b.uid)}" data-kind="build">还剩 ${fmtRemain(remain)}</span> · 预计 ${E.formatHM(b.doneAt)} 完工</span>
        <span class="progress-sub">搭好后就能迎接住客啦。</span>
      </button>`;
    }
    const o = item.o, sp = D.SPECIES[o.speciesId];
    const qty = o.qty || 1;
    const unit = sp.unitWord || sp.unitLabel || '只';
    if (o.status === 'transit') {
      const remain = Math.max(0, Math.ceil((o.arriveAt || 0) - g.totalMin));
      return `<button class="hab-card progress-card progress-order${single ? ' progress-single' : ''}" data-act="gotoOrders" data-progress-card="order" data-uid="${esc(o.uid)}">
        <span class="progress-head"><b class="progress-title">🚚 ${esc(sp.name)} 在途</b><span class="progress-action">看订单</span></span>
        <span class="progress-line">${qty}${esc(unit)} · <span data-progress-remain="${esc(o.uid)}" data-kind="order">还剩 ${fmtRemain(remain)}</span> · 预计 ${E.formatHM(o.arriveAt)} 到园</span>
        <span class="progress-sub">到了就请它住进新家。</span>
      </button>`;
    }
    const waitText = o.status === 'waiting_receive' ? '正在等工作人员接收' : '正在等一个合适的家';
    return `<button class="hab-card progress-card progress-order${single ? ' progress-single' : ''}" data-act="gotoOrders" data-progress-card="order" data-uid="${esc(o.uid)}">
      <span class="progress-head"><b class="progress-title">🚚 ${esc(sp.name)} 已到园</b><span class="progress-action">看订单</span></span>
      <span class="progress-line">${qty}${esc(unit)} · ${waitText}</span>
      <span class="progress-sub">去订单页看看进度吧。</span>
    </button>`;
  }
  function sceneProgressCardsHtml(g, pm) {
    const single = pm.items.length === 1 && pm.extra === 0;
    const cards = pm.items.map(it => sceneProgressCardHtml(g, it, single)).join('');
    const extra = pm.extra > 0 ? `<div class="progress-extra">还有 ${pm.extra} 项在进行</div>` : '';
    return cards + extra;
  }
  function sceneCompactMode() {
    try { return !!(window.matchMedia && window.matchMedia('(max-width: 360px) and (max-height: 650px)').matches); }
    catch (e) { return false; }
  }
  function sceneSegHtml(extraCls) {
    const isScene = App.mapMode === 'scene';
    const cls = 'seg scene-seg' + (extraCls ? ' ' + extraCls : '');
    return `<div class="${cls}" role="group" aria-label="园区视图切换">
        <button class="${isScene ? 'on is-on' : ''}" data-act="setMapView" data-mode="scene" aria-pressed="${isScene ? 'true' : 'false'}">🏞️ 场景</button>
        <button class="${App.mapMode === 'grid' ? 'on is-on' : ''}" data-act="setMapView" data-mode="grid" aria-pressed="${App.mapMode === 'grid' ? 'true' : 'false'}">🗺️ 网格</button>
        <button class="${App.mapMode === 'slots' ? 'on is-on' : ''}" data-act="setMapView" data-mode="slots" aria-pressed="${App.mapMode === 'slots' ? 'true' : 'false'}">🗂️ 槽位卡</button>
      </div>`;
  }
  function sceneBuildingLevel(b) {
    let lv = 1;
    try { lv = E.levelOf(b); } catch (e) { lv = 1; }
    return Math.max(1, Math.min(3, Number(lv) || 1));
  }
  function sceneUpgradeable(def) {
    return !!(def && Array.isArray(def.upgradeCosts) && def.upgradeCosts.length > 0);
  }
  function sceneLevelBadgeHtml(lv, extraCls) {
    if (!(lv >= 2)) return '';
    return `<span class="scene-lv-badge${extraCls ? ' ' + extraCls : ''}">Lv${lv}</span>`;
  }
  function syncSceneLevelVisuals(g) {
    const stage = document.getElementById('sceneStage');
    if (!stage || !g) return;
    const bmap = {};
    for (const b of (g.buildings || [])) if (b && b.uid) bmap[b.uid] = b;
    stage.querySelectorAll('[data-scene-exhibit][data-uid], .scene-facility[data-uid]').forEach(el => {
      const uid = el.getAttribute('data-uid');
      const b = bmap[uid];
      if (!b) return;
      const def = D.BUILDINGS[b.id];
      if (!def) return;
      const lv = sceneBuildingLevel(b);
      const up = sceneUpgradeable(def);
      const show = up && lv >= 2;
      el.setAttribute('data-level', String(lv));
      el.classList.remove('lv-1', 'lv-2', 'lv-3');
      el.classList.add('lv-' + lv);
      if (el.hasAttribute('data-scene-exhibit')) {
        let badge = el.querySelector('.scene-lv-badge');
        if (show) {
          if (!badge) {
            badge = document.createElement('span');
            badge.className = 'scene-lv-badge';
            el.appendChild(badge);
          }
          badge.textContent = 'Lv' + lv;
        } else if (badge) badge.remove();
      } else {
        let badge = el.querySelector('.scene-lv-badge');
        if (show) {
          if (!badge) {
            badge = document.createElement('span');
            badge.className = 'scene-lv-badge fac-lv-badge';
            el.appendChild(badge);
          }
          badge.textContent = 'Lv' + lv;
          el.setAttribute('aria-label', def.name + ' Lv' + lv);
        } else {
          if (badge) badge.remove();
          el.setAttribute('aria-label', def.name);
        }
      }
    });
  }
  function sceneStageHtml(g, model, clock) {
    const sc = sceneState();
    const pm = sceneProgressModel(g);
    const progressHtml = sceneProgressCardsHtml(g, pm);
    let exhibitsHtml;
    let progressOverlay = '';
    if (model.exhibits.length) {
      exhibitsHtml = model.exhibits.map(ex => sceneExhibitCardHtml(g, ex)).join('');
      if (pm.items.length) progressOverlay = `<div class="scene-progress-row">${progressHtml}</div>`;
    } else if (pm.items.length) {
      exhibitsHtml = progressHtml;
    } else {
      exhibitsHtml = `<button class="hab-card hab-placeholder" data-act="gotoBuild"><span class="hab-ph-title">预留栖地</span><span class="hab-ph-sub">待建展区 · 点此去建造</span></button>
         <button class="hab-card hab-placeholder" data-act="gotoBuild"><span class="hab-ph-title">待建展区</span><span class="hab-ph-sub">去建造页布置新家</span></button>`;
    }
    const facHtml = model.facilities.length
      ? model.facilities.map(b => {
        const def = D.BUILDINGS[b.id];
        const lv = sceneBuildingLevel(b);
        const showBadge = sceneUpgradeable(def) && lv >= 2;
        return `<button class="scene-facility lv-${lv}" data-level="${lv}" data-act="sceneSelectBuilding" data-uid="${esc(b.uid)}" aria-label="${esc(def.name)}${showBadge ? ' Lv' + lv : ''}" title="${esc(def.name)}">${buildingImg(b.id, 'scene-fac-img')}${showBadge ? `<span class="scene-lv-badge fac-lv-badge">Lv${lv}</span>` : ''}</button>`;
      }).join('')
      : `<button class="scene-fac-empty" data-act="gotoBuild">还没有配套设施，去建造页布置吧 →</button>`;
    const visitorsHtml = model.visitors
      ? Array.from({ length: model.visitors }).map((_, i) => `<span class="scene-visitor v${i % 3}" style="--i:${i};animation-delay:-${(i * 2.7).toFixed(1)}s;animation-duration:${(16 + i * 2.3).toFixed(1)}s"></span>`).join('')
      : '';
    const floatsHtml = (sc.floats || []).map(sceneFloatHtml).join('');
    const pure = '';
    const lampsHtml = '<div class="scene-lamps" aria-hidden="true"><span class="scene-lamp l1"></span><span class="scene-lamp l2"></span><span class="scene-lamp l3"></span><span class="scene-lamp l4"></span></div>';
    return `<div class="scene-stage sky-${model.sky}" id="sceneStage" data-scene-stage data-sky="${model.sky}" aria-label="动物园场景">
      <div class="scene-sky-deco" aria-hidden="true">
        <span class="scene-sun"></span>
        <span class="scene-cloud c1"></span><span class="scene-cloud c2"></span><span class="scene-cloud c3"></span>
        <span class="scene-hills"></span>
      </div>
      ${lampsHtml}
      <div class="scene-ground" aria-hidden="true">
        <span class="scene-pond"></span>
        <span class="scene-trees t1 scene-deco deco-tree dt-1"></span>
        <span class="scene-trees t2 scene-deco deco-tree dt-2"></span>
        <span class="scene-deco deco-bush db-1"></span>
        <span class="scene-deco deco-bush db-2"></span>
        <span class="scene-deco deco-sign ds-1"></span>
        <span class="scene-deco deco-bench dbn-1"></span>
        <span class="scene-deco deco-lantern dl-1" aria-hidden="true"></span>
        <span class="scene-deco deco-flowerbed dfb-1" aria-hidden="true"></span>
        <span class="scene-deco deco-flowerbed dfb-2" aria-hidden="true"></span>
        <span class="scene-path"></span>
        <span class="scene-flowers"></span>
      </div>
      ${progressOverlay}
      <div class="scene-habitats${model.exhibits.length <= 2 ? ' hab-few' : ''}" data-scene-habitats>${exhibitsHtml}</div>
      <div class="scene-facilities" aria-label="配套设施">${facHtml}</div>
      <div class="scene-visitors" aria-hidden="true">${visitorsHtml}</div>
      <button class="scene-view-entry" id="sceneViewEntry" data-act="openViewSwitch" aria-haspopup="dialog" aria-expanded="false" aria-label="切换视图（当前：场景）" title="切换视图"><span aria-hidden="true">🗺️</span><span class="sve-label">视图</span></button>
      ${sceneBubbleHtml(g, sc.dialog)}
      <div class="scene-milestone${sc.milestoneCur ? ' show' : ''}" id="sceneMilestone" role="status" aria-live="polite">${sc.milestoneCur ? esc(sc.milestoneCur) : ''}</div>
      <div class="scene-floats" id="sceneFloats" aria-live="polite">${floatsHtml}</div>
      ${pure}
    </div>`;
  }
  function sceneDockSub(g, d, stOpt) {
    if (d && d.kind === 'animal') return '点气泡听下一句，下方可照护、补料';
    if (d && d.kind === 'building') return '点「回应」再听一句，下方可查看详情';
    try {
      const st = stOpt || sceneGuideState(g, buildSceneModel(g));
      if (st.stage === 1) return '先铺公共底座，再建展馆迎客';
      if (st.stage === 2) return st.key === 'exhibit_under_construction' ? '展馆施工中，稍等一会儿吧' : '去建造页挑一座展馆吧';
      if (st.key === 'order_transit') return '住客正在路上，稍等一会儿吧';
      if (st.key === 'exhibit_empty') return '去市场挑第一位住客吧';
      if (st.key === 'need_staff') return '去员工页补上照护和兽医吧';
      if (st.done) return '点「聊聊」，和住客打个招呼';
      if (st.key === 'animals_wait_paused' || st.key === 'animals_wait_run' || st.key === 'animals_wait_4x') return '开园迎首客，慢慢来就好';
      return '点「聊聊」，和住客打个招呼';
    } catch (e) { return '点「聊聊」，和住客打个招呼'; }
  }
  function sceneDockDefaultSub(g) {
    return sceneDockSub(g, null);
  }
  function sceneDockHtml(g) {
    const sc = sceneState();
    const d = sc.dialog;
    let name, sub, avatarHtml, guide = false;
    if (d) {
      name = d.name;
      sub = sceneDockSub(g, d);
      avatarHtml = sceneAvatarInner(d);
      guide = d.kind === 'assistant';
    } else {
      name = '园长小助手';
      sub = sceneDockSub(g, null);
      avatarHtml = sceneAvatarInner({ kind: 'assistant', avatarIcon: '🧑‍🌾' });
      guide = true;
    }
    const react = sc.reaction === 'happy' ? ' react-happy' : '';
    return `<div class="scene-dock${react}" id="sceneDock"${guide ? ' data-scene-guide="1"' : ''}>
      <div class="dock-main">
        <span class="dock-avatar" data-scene-avatar>${avatarHtml}</span>
        <div class="dock-info">
          <div class="dock-name" data-scene-name>${esc(name)}</div>
          <div class="dock-sub">${esc(sub)}</div>
        </div>
        <button class="dock-reply" data-act="scenePrimary" data-scene-primary data-scene-action="primary">${d ? '回应' : '聊聊'}</button>
      </div>
      <div class="scene-chips" role="group" aria-label="快捷回应">${sceneChipsHtml(g, d)}</div>
    </div>`;
  }
  function renderSceneFtueStrip(g) {
    const bp = E.validateBlueprint(g);
    return `<div class="card scene-goal-strip">
      <div class="scene-goal-main"><b>🌱 当前目标：建一个能运营的展区</b><span class="small muted">295G 推荐蓝图铺公共底座 → 建展馆 → 买动物 → 迎首批游客</span></div>
      <div class="row gap6 wrap">
        <button class="btn small-btn ${bp.ok ? 'primary' : ''}" data-act="previewBlueprint" ${bp.ok ? '' : 'disabled'}>🏗️ 一键采用 · 295G</button>
        <button class="btn small-btn" data-act="gotoBuild">🏠 去建造</button>
        <button class="btn small-btn" data-act="gotoMarket">🏷️ 去市场</button>
        <button class="text-btn" data-act="toggleSceneFtue">展开四步 ›</button>
      </div>
      ${!bp.ok ? `<div class="small amber-text">🚫 ${esc(playerCopy(bp.reason))}</div>` : ''}
    </div>`;
  }
  function renderParkSummaryAndLegend(g, conn, wl, welfare, dem, capInfo, reserve, ob, clock, inPark, canToggleClose, capText) {
    const capLine = capInfo && capInfo.manual > 0
      ? `每日接待上限 ${capInfo.effectiveCap} 人/日（手动设定 ${capInfo.manual} 人/日）`
      : `每日接待上限 ${capInfo ? capInfo.effectiveCap : 0} 人/日（自动安排）`;
    const shownSpecies = (welfare.displayedSpecies || []).map(id => (D.SPECIES[id] || {}).name).filter(Boolean);
    return `<div class="card summary-strip">
        <div class="row wrap gap6 align-center">
          <span class="pill ${clock.phase === '开园' ? 'ok' : clock.phase === '筹备闭园' ? 'warn' : 'muted'}">${clock.phase}</span>
          <span class="strong">Day ${clock.day} · ${clock.hhmm}</span>
          <span class="small">${icon('guest')} 预计今日 ${dem.D} 人 · 已入园 ${g.today.admitted} · 在园 ${inPark}</span>
        </div>
        <div class="small muted" style="margin-top:4px">限流：${capLine} · 责任预留 ${fmt(reserve)}G（${fmt(ob.total)}G/日 ×3） · 今日自动暂停 ${g.stats.autoPauseCountToday || 0} 次</div>
        ${canToggleClose ? `<div class="row between align-center firstday-row">
            <span class="small">首日筹备闭园（仅 Day1 09:00 前可选，不强制）</span>
            <button class="btn small-btn ${g.firstDayClosed ? 'primary' : ''}" data-act="toggleFirstDayClosed">${g.firstDayClosed ? '✅ 今日暂不开园' : '今日暂不开园'}</button>
          </div>` : (clock.day === 1 && g.firstDayClosed ? `<div class="small amber-text" style="margin-top:4px">🌱 今日筹备闭园中：不接待游客；施工/运输/责任照常推进。</div>` : '')}
      </div>
      <div class="card small muted legend-card">
        <b>图例</b>：游客从入口进入后沿步道参观；✅ 连通运营 · 🚧 施工中 · 🔶 未连通 · 🔒 停业整改。
        <div style="margin-top:4px">当前在展吸引 ${welfare.S_all} · 在展物种 ${shownSpecies.length ? shownSpecies.join('、') : '无'} · 最低福利 ${welfare.minW != null ? welfare.minW : '—'} · 卫生满足率 ${pct(E.computeHygiene(g, conn, wl).cleanRate)}</div>
      </div>`;
  }

  function renderPark() {
    const g = App.game;
    sanitizeGameRefs(g);
    const conn = E.computeConnectivity(g);
    const wl = E.computeWorkload(g, conn);
    const welfare = E.computeWelfare(g, conn, wl);
    const dem = E.computeDemand(g, welfare, conn);
    const capInfo = E.computeEntryCapacity(g, conn);
    const reserve = E.computeReserve(g);
    const ob = E.computeDailyObligations(g);
    const clock = E.formatClock(g);
    const inPark = (g.today.visitors || []).filter(v => v.leaveAt > g.totalMin).length;
    const ftueDone = g.stats.firstDisplayAt != null && g.stats.firstVisitorAt != null;
    const canToggleClose = E.canToggleFirstDayClosed(g);
    const capText = capInfo.manual > 0
      ? `手设 ${capInfo.manual} 人/日 → 实际 ${capInfo.effectiveCap} 人/日（自然容量 ${capInfo.autoCap}）`
      : `自动 · 预计可接 ${capInfo.effectiveCap} 人/日（入口自助30 / 道路 ${capInfo.roadCap} 取小）`;

    let banners = '';
    let pauseDedup = false;
    if (g.paused && App.screen === 'park' && App.mapMode === 'scene' && !(g.stats && g.stats.firstVisitorAt != null)) {
      try { pauseDedup = !!sceneStepState(g).primary; } catch (e) { pauseDedup = false; }
    }
    if (g.paused) banners += renderPauseBanner(g, pauseDedup);
    if (g.cash < reserve) banners += `<div class="banner warn-banner"><div class="banner-text">🔶 低现金预警：现金 ${fmt(g.cash)}G 低于 3 日责任预留 ${fmt(reserve)}G（未来 3 日约 ${fmt(ob.total * 3)}G）。</div><button class="btn small-btn" data-act="gotoManage" data-tab="finance">看财务</button></div>`;
    if (g.debt > 0) banners += `<div class="banner danger-banner"><div class="banner-text">⛔ 欠款 ${fmt(g.debt)}G（连续 ${g.consecutiveDebtDays || 0} 日）${g.debtWageToday ? ' · 今日工资未足额支付，员工效率 ×0.5' : ''}${(g.consecutiveDebtDays || 0) >= 3 ? ' · 破产风险：完整版 不提供贷款/重整，请缩小规模或新开一局' : ''}。</div><button class="btn small-btn" data-act="gotoManage" data-tab="finance">看财务</button></div>`;

    const isScene = App.mapMode === 'scene';
    const summaryAndLegend = renderParkSummaryAndLegend(g, conn, wl, welfare, dem, capInfo, reserve, ob, clock, inPark, canToggleClose, capText);
    const quickActionsInner = `<div class="quick-actions row gap8 wrap${isScene ? ' scene-secondary-actions' : ''}">
      <button class="btn${isScene ? '' : ' primary'}" data-act="gotoBuild">🏗️ 建造</button>
      <button class="btn" data-act="gotoStaff">🧑‍🌾 员工</button>
      <button class="btn" data-act="gotoBusiness">🎫 门票/商业</button>
      <button class="btn" data-act="gotoMarket">🏷️ 市场</button>
    </div>`;
    const quickActions = isScene
      ? `<details class="fold-card quick-fold"><summary>更多快捷入口 ›</summary>${quickActionsInner}</details>`
      : quickActionsInner;
    const compactScene = sceneCompactMode();
    const headSwitch = `<div class="section-head page-header park-head">
      <h2>${isScene ? '🏞️ 动物园场景' : '园区地图'} <span class="small muted">${isScene ? '真实园区 · 点动物聊聊' : '8×8'}</span></h2>
      ${sceneSegHtml()}
    </div>`;

    if (isScene) {
      App._compactMode = compactScene;
      const model = buildSceneModel(g, conn, wl, welfare);
      ensureSceneAutoDialog(g, model);
      syncSceneStepGuide(g, model);
      const sc = sceneState();
      detectSceneMilestones(g, model);
      sc.structureSig = sceneStructureSignature(g, model);
      const stepBarHtml = sceneStageBarHtml(g, model);
      const stageHtml = sceneStageHtml(g, model, clock);
      const dockHtml = sceneDockHtml(g);
      let guides = '';
      if (g.phaseReminder) guides += renderPhaseCard(g.phaseReminder);
      if (g.stats.firstVisitorAt != null) {
        guides += renderGoalFoldCard(g);
      } else {
        guides += renderSceneFtueFold(g);
      }
      return `<div class="page park-page scene-mode">
        ${banners}
        ${headSwitch}
        ${stepBarHtml}
        ${stageHtml}
        ${dockHtml}
        ${guides}
        ${quickActions}
        <details class="fold-card"><summary>📊 园区数据与图例</summary>${summaryAndLegend}</details>
      </div>`;
    }

    let guideCard = '';
    if (!ftueDone) guideCard += renderFtueCard(g);
    else guideCard += renderWeeklyCard(g) + renderNextStop(g);
    if (g.phaseReminder) guideCard = renderPhaseCard(g.phaseReminder) + guideCard;
    let mapHtml = App.mapMode === 'grid' ? gridHtml(g, 'grid') : slotCardsHtml(g, conn, wl, welfare);
    const mapTopHtml = compactScene ? `${headSwitch}${guideCard}` : `${guideCard}${headSwitch}`;
    return `
      <div class="page park-page">
        ${banners}
        ${mapTopHtml}
        ${mapHtml}
        ${quickActions}
        ${summaryAndLegend}
      </div>`;
  }

  function ftueInnerHtml(g) {
    const bp = sceneSafeBlueprint(g);
    const staffReady = E.recommendedStaffReady(g);
    const exhibits = g.buildings.filter(b => D.BUILDINGS[b.id].exhibitType);
    const animalsOrOrders = g.animals.length > 0 || g.orders.some(o => o.status !== 'arrived');
    const finishedExhibit = exhibits.some(b => b.status === 'done');
    return `<div class="small muted" style="margin-bottom:8px">推荐 4×：一日约 6 现实分钟、开园 2.25 分钟；退出/切后台冻结，回来接着玩。推荐蓝图不包含展馆/动物，需另建第一座展馆并买动物。</div>
      <ol class="ftue-steps">
        <li class="${g.ui.blueprintAdopted ? 'done' : ''}">
          <div><b>① 铺公共底座 · 295G 推荐蓝图</b><div class="small muted">铺路 8 格 80 + 首格改林荫 30 + 洗手间 60 + 餐饮 90 + 遮阳 20 + 花坛 15 = 295G；不建售票处（入口自助 30 人/日够首周）。</div></div>
          <button class="btn small-btn" data-act="previewBlueprint" ${bp.ok ? '' : 'disabled'}>一键采用 · 295G</button>
          ${!bp.ok ? `<div class="small amber-text">🚫 ${esc(playerCopy(bp.reason))}</div>` : ''}
        </li>
        <li class="${staffReady ? 'done' : ''}">
          <div><b>② 招齐推荐员工</b><div class="small muted">1 饲养员 + 1 兽医 + 2 清洁工；招聘即时 0 费，工资按雇佣分钟记账，日薪共 165G/日。不自动招，按实际岗位需求提示。</div></div>
          <button class="btn small-btn" data-act="hireRec" ${staffReady ? 'disabled' : ''}>${staffReady ? '✅ 已齐' : '一键招齐 · 0G'}</button>
        </li>
        <li class="${finishedExhibit ? 'done' : ''}">
          <div><b>③ 建第一座展馆（三选一，240 分钟完工）</b><div class="small muted">小型栖地 120G（羊驼/2只） · 淡水鱼群缸 180G（孔雀鱼/1群） · 昆虫展箱 130G（竹节虫/1群）。展馆需紧邻连通道路。</div></div>
          <div class="row gap6 wrap">
            <button class="btn small-btn" data-act="gotoBuild" data-bld="bld_hab_small">🏠 建栖地 120G</button>
            <button class="btn small-btn" data-act="gotoBuild" data-bld="bld_aq_fw_school">🐠 建鱼缸 180G</button>
            <button class="btn small-btn" data-act="gotoBuild" data-bld="bld_ex_insect">🔬 建展箱 130G</button>
          </div>
        </li>
        <li class="${animalsOrOrders ? 'done' : ''}">
          <div><b>④ 去市场挑第一位住客</b><div class="small muted">两只羊驼 304G+运35G / 孔雀鱼 1 群 76G+运30G / 竹节虫 1 群 114G+运30G；健康证明免检疫，运输 120 分钟。</div></div>
          <button class="btn small-btn" data-act="gotoMarket">🏷️ 去市场选动物</button>
        </li>
      </ol>`;
  }
  function renderFtueCard(g) {
    const inScene = App.screen === 'park' && App.mapMode === 'scene';
    const collapsed = inScene ? false : g.ui.ftueCollapsed;
    return `
      <div class="card guide-card">
        <div class="card-title-row">
          <h2>🌱 四步开局指引</h2>
          <button class="text-btn" data-act="${inScene ? 'toggleSceneFtue' : 'collapseFtue'}">${inScene ? '收起' : (collapsed ? '展开' : '收起')}</button>
        </div>
        ${collapsed ? '<div class="small muted">首登目标条已收起：点“展开”查看 295G 推荐蓝图与开局步骤。</div>' : ftueInnerHtml(g)}
      </div>`;
  }
  function renderSceneFtueFold(g) {
    const sc = sceneState();
    return `<div class="card scene-ftue-fold">
      <div class="row between gap6 align-center">
        <b>🌱 四步开局指引</b>
        <button class="text-btn" data-act="toggleSceneFtue">${sc.ftueOpen ? '收起' : '查看四步开局指引'}</button>
      </div>
      ${sc.ftueOpen ? `<div class="ftue-fold-body">${ftueInnerHtml(g)}</div>` : ''}
    </div>`;
  }
  function renderGoalFoldCard(g) {
    const wk = g.weekly || {};
    const day = E.getDay(g);
    const weekStart = wk.weekStartDay || 1;
    const weekNum = Math.floor((weekStart - 1) / 7) + 1;
    const weekEnd = weekStart + 6;
    const remain = Math.max(1, weekEnd - day + 1);
    const goalsState = wk.goals || {};
    const doneCount = D.WEEKLY_GOALS.filter(def => goalsState[def.id] && goalsState[def.id].completed).length;
    let sugg = [];
    try { sugg = E.getNextStopSuggestions(g) || []; } catch (e) { sugg = []; }
    const cur = D.WEEKLY_GOALS.find(def => !(goalsState[def.id] && goalsState[def.id].completed)) || D.WEEKLY_GOALS[0];
    const nextLine = sugg.length ? playerCopy(sugg[0]) : '';
    const summary = `本周目标：${cur ? cur.name : ''}${nextLine ? ` · 下一步：${nextLine}` : ''}`;
    const w = (() => { try { return E.computeWelfare(g); } catch (e) { return { minW: null }; } })();
    const sa = g.today.hiCount > 0 ? Math.round(g.today.hiSum / g.today.hiCount) : null;
    const rows = D.WEEKLY_GOALS.map(def => {
      const st = (wk.goals && wk.goals[def.id]) || { progress: 0, completed: false };
      let progText = `${st.progress}/${def.target}`;
      if (def.id === 'WG-04') progText = `${Math.min(3, wk.wg04Streak || 0)}/3 日`;
      if (def.id === 'WG-01') progText = `${st.progress || 0}/75` + (sa != null ? `（今日 ${sa}）` : '');
      if (def.id === 'WG-12') progText = `${st.progress ? 1 : 0}/1` + (w.minW != null ? '' : '（尚无在展）');
      return `
        <div class="goal-row ${st.completed ? 'done' : ''}">
          <div class="goal-icon">${def.icon}</div>
          <div class="goal-main">
            <div class="row between gap6"><b>${esc(playerCopy(def.name))}</b><span class="small ${st.completed ? 'green-text' : 'muted'}">${st.completed ? '✅ 已完成' : progText}</span></div>
            <div class="small">${esc(playerCopy(def.text))}</div>
            <div class="small muted">下一步：${esc(st.completed ? '已完成，本周不再重复发放。' : playerCopy(def.next))}</div>
          </div>
        </div>`;
    }).join('');
    const nextBlock = sugg.length
      ? `<div class="goal-next-sec"><div class="goal-next-title">🧭 下一步建议</div><ul class="suggest-list">${sugg.map(x => `<li>${esc(playerCopy(x))}</li>`).join('')}</ul></div>`
      : '';
    return `<details class="fold-card goal-fold">
      <summary aria-expanded="false"><span class="goal-fold-title">🌱 当前目标与下一步</span><span class="goal-fold-sum">${esc(summary)}</span></summary>
      <div class="goal-fold-body">
        <div class="goal-fold-head"><b>📒 本周观察本 · 第 ${weekNum} 周 · 剩余 ${remain} 日</b></div>
        <div class="small muted">现金 ${fmt(g.cash)}G · 保育点 ${g.cp || 0} · 单机本地 · 已完成 ${doneCount}/${D.WEEKLY_GOALS.length} · 本机贴纸 ${wk.stickersTotal || 0} 枚；奖励：口碑 +2 + 本机贴纸</div>
        ${rows}
        ${nextBlock}
        <div class="small muted">只给建议，不自动下单/扣费。</div>
      </div>
    </details>`;
  }

  function renderWeeklyCard(g) {
    const wk = g.weekly;
    const day = E.getDay(g);
    const weekEnd = (wk.weekStartDay || 1) + 6;
    const remain = Math.max(1, weekEnd - day + 1);
    const w = E.computeWelfare(g);
    const sa = g.today.hiCount > 0 ? Math.round(g.today.hiSum / g.today.hiCount) : null;
    const rows = D.WEEKLY_GOALS.map(def => {
      const st = (wk.goals && wk.goals[def.id]) || { progress: 0, completed: false };
      let progText = `${st.progress}/${def.target}`;
      if (def.id === 'WG-04') progText = `${Math.min(3, wk.wg04Streak || 0)}/3 日`;
      if (def.id === 'WG-01') progText = `${st.progress || 0}/75` + (sa != null ? `（今日 ${sa}）` : '');
      if (def.id === 'WG-12') progText = `${st.progress ? 1 : 0}/1` + (w.minW != null ? '' : '（尚无在展）');
      return `
        <div class="goal-row ${st.completed ? 'done' : ''}">
          <div class="goal-icon">${def.icon}</div>
          <div class="goal-main">
            <div class="row between gap6"><b>${esc(playerCopy(def.name))}</b><span class="small ${st.completed ? 'green-text' : 'muted'}">${st.completed ? '✅ 已完成 · 贴纸 +1' : progText}</span></div>
            <div class="small">${esc(playerCopy(def.text))}</div>
            <div class="small muted">下一步：${esc(st.completed ? '已领奖，本周不再重复发放。' : playerCopy(def.next))}</div>
          </div>
        </div>`;
    }).join('');
    return `
      <div class="card weekly-card">
        <div class="card-title-row"><h2>📒 本周观察本</h2><span class="small muted">第 ${(wk.weekStartDay || 1) + 6 >= day ? Math.floor(((wk.weekStartDay || 1) - 1) / 7) + 1 : 1} 周 · 剩余 ${remain} 日</span></div>
        <div class="small muted" style="margin-bottom:6px">现金 ${fmt(g.cash)}G · 保育点 ${g.cp || 0} · 单机本地 · 已完成贴纸 ${wk.stickersTotal || 0} 枚；奖励：口碑 +2 + 本机贴纸</div>
        ${rows}
      </div>`;
  }

  function renderNextStop(g) {
    const sugg = E.getNextStopSuggestions(g);
    if (g.ui.hideNextStop) {
      return `<div class="card next-card compact"><div class="row between"><b>🧭 下一站建议（已收起）</b><button class="text-btn" data-act="toggleNextStop">展开</button></div></div>`;
    }
    return `
      <div class="card next-card">
        <div class="card-title-row"><h2>🧭 下一站</h2><button class="text-btn" data-act="toggleNextStop">收起 / 关闭</button></div>
        <ul class="suggest-list">${sugg.map(s => `<li>${esc(playerCopy(s))}</li>`).join('')}</ul>
        <div class="small muted">只给建议，不自动下单/扣费；可在「观察本」看本周目标。</div>
      </div>`;
  }

  function renderPhaseCard(rem) {
    return `
      <div class="card phase-card">
        <div class="card-title-row"><h2>📅 ${esc(rem.text)}</h2><button class="text-btn" data-act="dismissPhase">知道了</button></div>
        <div class="small">Day ${rem.day} 回看：现金 ${fmt(rem.cash)}G · 口碑 ${rem.rep} · 图鉴 ${rem.codex}/${(CAT.animals || []).length} · 贴纸 ${rem.stickers} 枚。这是回顾，不是终点；不强制改路线。</div>
      </div>`;
  }

  function gridHtml(g, mode) {
    const occ = E.occupancy(g);
    const conn = E.computeConnectivity(g);
    const ghost = {};
    let chk = null;
    if (mode === 'preview' && App.build.selected) {
      chk = E.canPlace(g, App.build.selected, App.build.x, App.build.y, App.build.rot);
      for (const c of (chk.cells || [])) ghost[E.cellKey(c.x, c.y)] = chk.ok;
    }
    let html = `<div class="grid-wrap"><div class="entry-row"><span class="entry-chip">🚪 入口 · 自助 30人/日</span></div><div class="map-grid" role="grid" aria-label="园区 8×8 网格">`;
    for (let y = 1; y <= D.GRID_H; y++) {
      for (let x = 1; x <= D.GRID_W; x++) {
        const key = E.cellKey(x, y);
        const b = occ.get(key);
        const gs = ghost[key];
        let cls = 'cell';
        let inner = '';
        let lvAttr = '';
        if (b) {
          const def = D.BUILDINGS[b.id];
          const st = E.buildingStatus(g, b, conn);
          const lv = sceneBuildingLevel(b);
          const up = sceneUpgradeable(def);
          cls += ` has-b ${def.cat}`;
          const isAnchor = b.cells[0].x === x && b.cells[0].y === y;
          if (up && isAnchor) { cls += ` lv-${lv}`; lvAttr = ` data-level="${lv}"`; }
          if (st.key === 'building') cls += ' st-building';
          else if (st.key === 'closed') cls += ' st-closed';
          else if (st.key === 'unconnected' && def.cat !== 'road') cls += ' st-unconnected';
          if (b.cells[0].x === x && b.cells[0].y === y) {
            const short = def.cat === 'road' ? (b.id === 'bld_avenue' ? '荫' : '路') : def.name.slice(0, 2);
            const mark = st.key === 'building' ? '🚧' : st.key === 'closed' ? '🔒' : st.key === 'unconnected' && def.cat !== 'road' ? '🔶' : (def.cat === 'road' ? '' : (conn.connected.has(b.uid) ? '●' : ''));
            const lvTag = (up && lv >= 2) ? `<span class="cell-lv">Lv${lv}</span>` : '';
            inner = `<span class="cell-ico">${def.icon}</span><span class="cell-tag">${short}</span>${mark ? `<span class="cell-mark">${mark}</span>` : ''}${lvTag}`;
          } else inner = `<span class="cell-span"></span>`;
        }
        if (gs != null) {
          cls += gs ? ' ghost-ok' : ' ghost-bad';
          inner += `<span class="ghost-mark">${gs ? '＋' : '×'}</span>`;
        }
        const act = mode === 'preview' ? `data-act="buildCell" data-x="${x}" data-y="${y}"` : (b ? `data-act="cellClick" data-uid="${b.uid}"` : '');
        const lvAria = (b && sceneUpgradeable(D.BUILDINGS[b.id]) && sceneBuildingLevel(b) >= 2) ? ` Lv${sceneBuildingLevel(b)}` : '';
        html += `<button class="${cls}" ${act}${lvAttr} aria-label="${b ? D.BUILDINGS[b.id].name : '空地'}${lvAria}，第 ${x} 列第 ${y} 行">${inner}</button>`;
      }
    }
    html += '</div></div>';
    return html;
  }

  function slotCardsHtml(g, conn, wl, welfare) {
    const exhibits = g.buildings.filter(b => D.BUILDINGS[b.id].exhibitType);
    const facilities = g.buildings.filter(b => D.BUILDINGS[b.id].service);
    const landscape = g.buildings.filter(b => D.BUILDINGS[b.id].cat === 'landscape');
    const roads = g.buildings.filter(b => D.BUILDINGS[b.id].cat === 'road');
    let html = '<div class="slot-cards">';
    if (exhibits.length === 0 && facilities.length === 0 && landscape.length === 0) {
      html += `<div class="card empty-card"><div class="empty-title">从这里开始：先铺一条路，再建一座小栖地</div><div class="small muted">可用上方「295G 推荐蓝图」一键铺公共底座，再到「建造」里建第一座展馆。</div></div>`;
    }
    if (exhibits.length) {
      html += `<div class="subsection-title">展区（${exhibits.length}）</div>`;
      for (const b of exhibits) {
        const def = D.BUILDINGS[b.id];
        const st = E.buildingStatus(g, b, conn);
        const info = welfare.byBuilding[b.uid];
        const u = E.buildingUsage(g, b.uid);
        const role = D.STAFF_ROLES[def.exhibitType === 'land' ? 'wrk_keeper' : def.exhibitType === 'aquarium' ? 'wrk_aquarist' : 'wrk_exhibitry'];
        const lv = sceneBuildingLevel(b);
        const up = sceneUpgradeable(def);
        const lvBadge = (up && lv >= 2) ? sceneLevelBadgeHtml(lv, 'slot-lv-badge') : '';
        html += `
          <div class="card slot-card${up && lv >= 2 ? ' lv-' + lv : ''}" data-act="cellClick" data-uid="${b.uid}"${up ? ` data-level="${lv}"` : ''}>
            <div class="slot-card-top">
              ${buildingImg(b.id, 'thumb')}
              <div class="slot-card-main">
                <div class="row between gap6"><b>${def.icon} ${def.name} ${lvBadge}</b><span class="status-pill ${st.key}">${st.label}</span></div>
                <div class="small muted">${esc(playerCopy(st.detail || ''))}${st.detail ? ' · ' : ''}${esc(capacityTextFriendly(def))}</div>
                <div class="small">容量 ${u.used}/${def.capacity}${def.exhibitType === 'land' ? ' 只' : ' 群'} · 观展 ${def.view}/日 · 福利 ${info ? info.w + ' ' + icon('welfare') : '—'} · 今日观展 ${(g.today.viewUsed[b.uid] || 0)}</div>
                <div class="small muted">照护：${role.icon}${role.name} ${info ? info.care + '/15' : '—'} · 兽医巡检 ${info ? info.med + '/10' : '—'}${info ? ` · 4邻景观格 ${info.scenery4}` : ''}</div>
                ${info && info.warnings.length ? `<div class="small danger-text">${info.warnings.map(w => '⚠️ ' + esc(playerCopy(w))).join('<br>')}</div>` : ''}
              </div>
            </div>
            <div class="slot-animals">${slotAnimalChips(g, b.uid)}</div>
            <div class="row gap6 wrap" style="margin-top:6px"><button class="btn small-btn" data-act="openA3" data-uid="${b.uid}">${I ? I.icon('ic-blueprint') : ''}<span>布置 / 档案</span></button></div>
          </div>`;
      }
    }
    if (facilities.length) {
      html += `<div class="subsection-title">功能设施（${facilities.length}）</div>`;
      for (const b of facilities) {
        const def = D.BUILDINGS[b.id];
        const st = E.buildingStatus(g, b, conn);
        const extra = facilityStatusLine(g, b);
        const lv = sceneBuildingLevel(b);
        const up = sceneUpgradeable(def);
        const lvBadge = (up && lv >= 2) ? sceneLevelBadgeHtml(lv, 'slot-lv-badge') : '';
        html += `
          <div class="card slot-card compact${up && lv >= 2 ? ' lv-' + lv : ''}" data-act="cellClick" data-uid="${b.uid}"${up ? ` data-level="${lv}"` : ''}>
            <div class="slot-card-top">
              ${buildingImg(b.id, 'thumb')}
              <div class="slot-card-main">
                <div class="row between gap6"><b>${def.icon} ${def.name} ${lvBadge}</b><span class="status-pill ${st.key}">${st.label}</span></div>
                <div class="small muted">${esc(playerCopy(st.detail || ''))}${st.detail ? ' · ' : ''}${esc(capacityTextFriendly(def))}</div>
                <div class="small">${extra}</div>
              </div>
            </div>
          </div>`;
      }
    }
    if (landscape.length) {
      html += `<div class="subsection-title">景观（${landscape.length}）</div>`;
      for (const b of landscape) {
        const def = D.BUILDINGS[b.id];
        const st = E.buildingStatus(g, b, conn);
        const lv = sceneBuildingLevel(b);
        const up = sceneUpgradeable(def);
        const lvBadge = (up && lv >= 2) ? sceneLevelBadgeHtml(lv, 'slot-lv-badge') : '';
        html += `
          <div class="card slot-card compact${up && lv >= 2 ? ' lv-' + lv : ''}" data-act="cellClick" data-uid="${b.uid}"${up ? ` data-level="${lv}"` : ''}>
            <div class="slot-card-top">
              ${buildingImg(b.id, 'thumb')}
              <div class="slot-card-main">
                <div class="row between gap6"><b>${def.icon} ${def.name} ${lvBadge}</b><span class="status-pill ${st.key}">${st.label}</span></div>
                <div class="small muted">${esc(capacityTextFriendly(def))}</div>
              </div>
            </div>
          </div>`;
      }
    }
    if (roads.length) {
      const ave = roads.filter(b => b.id === 'bld_avenue').length;
      const stone = roads.length - ave;
      html += `<div class="card small"><b>🛣️ 道路</b>：林荫 ${ave} 格 · 石板 ${stone} 格 · 入口自助 30 人/日 · 道路自然容量 ${conn.minRoadCap || 0} 人/日 · 入口首格 ${conn.gateCap || 0} 人/日（拥堵按首格判断）。<div class="muted" style="margin-top:4px">石板路 10G/格（25人/日）；林荫大道 30G/格（45人/日、景观1），建在石板上=原位升级。</div></div>`;
    }
    html += '</div>';
    return html;
  }
  function slotAnimalChips(g, uid) {
    const batches = g.animals.filter(a => a.buildingUid === uid);
    if (!batches.length) return '<span class="small muted">空馆：空着也是成本（维护照付），去市场选动物 →</span>';
    return batches.map(a => {
      const sp = D.SPECIES[a.speciesId];
      return `<button class="animal-chip" data-act="gotoSpecies" data-species="${a.speciesId}">${speciesImg(a.speciesId, 'chip-img')}<span>${sp.name} ×${a.qty}${sp.unitKind === 'group' ? '群' : '只'}</span></button>`;
    }).join('');
  }
  function facilityStatusLine(g, b) {
    const def = D.BUILDINGS[b.id];
    const t = g.today;
    if (b.id === 'bld_snack') return `今日售出 ${t.snackSold}/${def.capacity} 份 · 客单 15G（成本 8G） · 收入 ${fmt(t.snackSold * 15)}G · 卫生风险关联`;
    if (b.id === 'bld_gift') return `今日售出 ${t.giftSold}/${def.capacity} 件 · 基础礼 22G（成本 11G） · 收入 ${fmt(t.giftSold * 22)}G`;
    if (b.id === 'bld_restroom') return `卫生容量 ${def.capacity} 人/日 · 清洁满足率 ${pct(E.computeHygiene(g, E.computeConnectivity(g)).cleanRate)}`;
    return playerCopy(def.capacityText || '');
  }

  // ---------- 建造 P02 ----------
  function findAutoPlace(g, id) {
    for (let rot = 0; rot <= (D.BUILDINGS[id].canRotate ? 1 : 0); rot++) {
      for (let y = 1; y <= D.GRID_H; y++) {
        for (let x = 1; x <= D.GRID_W; x++) {
          const chk = E.canPlace(g, id, x, y, rot);
          if (chk.ok && chk.mode !== 'upgrade') return { x, y, rot };
        }
      }
    }
    // 林荫可建在石板上
    if (id === 'bld_avenue') {
      for (const b of g.buildings) if (b.id === 'bld_stone_path' && b.status === 'done') {
        const chk = E.canPlace(g, id, b.x, b.y, 0);
        if (chk.ok) return { x: b.x, y: b.y, rot: 0 };
      }
    }
    return null;
  }
  function selectBuild(g, id) {
    if (!D.BUILDINGS[id]) return;
    App.build.selected = id;
    App.build.cat = D.BUILDINGS[id].cat;
    App.build.rot = 0;
    const pos = findAutoPlace(g, id);
    if (pos) { App.build.x = pos.x; App.build.y = pos.y; App.build.rot = pos.rot; }
    else { App.build.x = 1; App.build.y = 1; App.build.rot = 0; }
  }

  function searchRow(kind, placeholder, countText) {
    return `<div class="search-row">${I ? I.icon('ic-search') : ''}<input class="search-input" type="search" inputmode="search" data-search="${kind}" value="${esc((App.q && App.q[kind]) || '')}" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}">${countText ? `<span class="small muted search-count">${countText}</span>` : ''}</div>`;
  }
  function exhibitTypeName(t) { return ({ land: '陆生/半水生', aviary: '鸟舍/飞鸟', aquarium: '水族', exhibit: '展箱/昆虫' })[t] || t || '—'; }
  function rarityCls(r) { return r === 'R5' ? 'danger' : r === 'R4' ? 'warn' : ''; }
  function choiceChips(kind, cur, opts) {
    return `<div class="chip-scroll">${opts.map(o => `<button class="choice-btn ${cur === o.id ? 'on is-on' : ''}" data-act="${kind === 'animals' ? 'setAnimalFilter' : 'setMarketFilter'}" data-filter="${o.id}">${esc(o.name)}</button>`).join('')}</div>`;
  }
  function codexSearchText(sp) {
    return [sp.id, sp.name, sp.en, sp.rarity, sp.section, sp.role, sp.district, sp.researchLine, sp.habitatType, (sp.buildings || []).map(b => (D.BUILDINGS[b] || {}).name || '').join(' ')].join(' ').toLowerCase();
  }
  function matchAnimal(sp, q) {
    if (!q) return true;
    return codexSearchText(sp).includes(q) || String(sp.searchText || '').toLowerCase().includes(q);
  }
  function animalCardCodex(sp) {
    const g = App.game;
    const owned = g.animals.some(a => a.speciesId === sp.id);
    const seen = (g.codexSeen || []).includes(sp.id);
    const proj = sp.projectId ? (CAT.projects || []).find(p => p.id === sp.projectId) : null;
    return `<button class="codex-card ${owned ? 'owned' : ''}" data-act="openAnimalDetail" data-species="${sp.id}">
      ${assetImg(sp.image, sp.name, sp.name, 'thumb')}
      <span class="codex-main">
        <span class="row between gap6"><b>${esc(sp.name)}</b><span class="small muted">${esc(sp.en || '')}</span></span>
        <span class="small"><span class="badge ${rarityCls(sp.rarity)}">${rarityName(sp.rarity)}</span> <span class="badge">${esc(exhibitTypeName(sp.exhibitType))}</span> ${owned ? '<span class="badge ok">在园</span>' : seen ? '<span class="badge">已见</span>' : ''} ${proj ? '<span class="badge warn">项目物种</span>' : ''}</span>
        <span class="small muted">${esc(playerCopy(sp.role || sp.desc || ''))}</span>
        <span class="small">卡价 ${sp.price}G · 兜底 ${sp.fallbackPrice}G · 日费 ${sp.daily}G${sp.specialLabel ? ' · ' + esc(playerCopy(sp.specialLabel)) : ''}</span>
      </span>
    </button>`;
  }

  // ---------- 建造（全量 47 建筑） ----------
  function renderBuild() {
    const g = App.game;
    const cat = App.build.cat;
    const cats = D.BUILD_CATEGORIES.map(c => `<button class="tab-btn ${c.id === cat ? 'on is-on' : ''}" data-act="setBuildCat" data-cat="${c.id}">${c.icon || ''} ${esc(c.name)}</button>`).join('');
    const q = String((App.q && App.q.build) || '').trim().toLowerCase();
    const catAll = D.BUILD_ORDER.filter(id => D.BUILDINGS[id].cat === cat);
    const listIds = catAll.filter(id => {
      const def = D.BUILDINGS[id];
      if (!q) return true;
      return [id, def.name, def.nameEn, def.desc, def.capacityText, def.unlockRaw].join(' ').toLowerCase().includes(q);
    });
    const list = listIds.map(id => {
      const def = D.BUILDINGS[id];
      const sel = App.build.selected === id;
      const lock = F ? F.checkUnlock(g, def.unlockRaw || '') : { ok: true, reasons: [] };
      return `
        <button class="build-card ${sel ? 'selected' : ''} ${lock.ok ? '' : 'locked'}" data-act="selectBuild" data-bld="${id}">
          ${buildingImg(id, 'thumb')}
          <div class="build-card-main">
            <div class="row between gap6"><b>${def.icon || ''} ${esc(def.name)}</b><span class="price">${def.cost}G${def.id === 'bld_stone_path' ? '（初始免费）' : ''}</span></div>
            <div class="small muted">占地 ${def.w}×${def.h}${def.canRotate ? '（可旋）' : ''} · 工期 ${def.buildMin ? def.buildMin + '分' : '即时'} · 维护 ${def.maint}G/日 · Lv1–${(def.maintList || [def.maint]).length}</div>
            <div class="small clip-2">${esc(playerCopy(def.capacityText || def.desc || ''))}</div>
            ${lock.ok ? '' : `<div class="small danger-text">🔒 ${esc(playerCopy(lock.reasons.join('；')))}</div>`}
          </div>
        </button>`;
    }).join('') || `<div class="card empty-card"><div class="empty-title">没有匹配的建筑</div><div class="small muted">试试清空搜索或切换分类。</div></div>`;
    let preview = '<div class="card small muted">选一个建筑查看占地、连通、解锁条件与费用预览。进入规划已暂停，确认后请手动继续原倍速。</div>';
    let confirmDisabled = true;
    if (App.build.selected) {
      const id = App.build.selected;
      const def = D.BUILDINGS[id];
      const lock = F ? F.checkUnlock(g, def.unlockRaw || '') : { ok: true, reasons: [] };
      const chk = E.canPlace(g, id, App.build.x, App.build.y, App.build.rot);
      confirmDisabled = !chk.ok || !lock.ok;
      const note = !lock.ok ? `🔒 未解锁：${playerCopy(lock.reasons.join('；'))}` : chk.ok
        ? (chk.mode === 'upgrade' ? `✅ 可将此处建筑升级为 ${D.BUILDINGS[chk.toId] ? D.BUILDINGS[chk.toId].name : '下一级'}（${chk.cost}G）` : `✅ 可建造 · 占地 ${chk.w}×${chk.h} · 费用 ${chk.cost}G`)
        : `🚫 ${playerCopy(chk.reason)}`;
      const upCosts = (def.upgradeCosts || []).map((c, i) => `Lv${i + 1}→${i + 2}: ${c}G`).join(' · ') || '无升级';
      preview = `
        <div class="card build-preview-card">
          <div class="card-title-row"><h3>${def.icon || ''} ${esc(def.name)}</h3><span class="price">${chk.cost != null ? chk.cost : def.cost}G</span></div>
          <div class="small">${esc(playerCopy(def.desc || ''))}</div>
          <div class="small muted">工期：${def.buildMin ? def.buildMin + ' 模拟分钟' : '即时'} · 维护 ${(def.maintList || [def.maint]).join('/')}G/日（Lv1/2/3） · 升级：${esc(upCosts)}</div>
          <div class="small muted">容量/效果：${esc(playerCopy(def.capacityText || ''))}</div>
          <div class="small muted">解锁：${esc(playerCopy(def.unlockRaw || '初始'))}</div>
          <div class="ghost-controls">
            <div class="row between gap6">
              <span class="small">目标位置 <b>已选格</b>（用方向键微调） ${def.canRotate ? `· 旋转 ${App.build.rot ? '已转90°' : '0°'}` : ''}</span>
              <div class="stepper">
                <button data-act="buildMove" data-dx="0" data-dy="-1" aria-label="上移">↑</button>
                <button data-act="buildMove" data-dx="0" data-dy="1" aria-label="下移">↓</button>
                <button data-act="buildMove" data-dx="-1" data-dy="0" aria-label="左移">←</button>
                <button data-act="buildMove" data-dx="1" data-dy="0" aria-label="右移">→</button>
              </div>
            </div>
            <div class="row gap6 wrap" style="margin-top:6px">
              ${def.canRotate ? `<button class="btn small-btn" data-act="buildRotate">🔄 旋转90°</button>` : ''}
              <button class="btn small-btn" data-act="buildAuto">✨ 自动找位</button>
            </div>
          </div>
          <div class="valid-line ${(chk.ok && lock.ok) ? 'green-text' : 'danger-text'}">${esc(note)}</div>
          <div class="row gap6 wrap">
            <button class="btn primary" style="flex:1" data-act="confirmBuild" ${confirmDisabled ? 'disabled' : ''}>${def.cost === 0 ? '✅ 确认建造' : `✅ 确认建造 · ${chk.cost != null ? chk.cost : def.cost}G`}</button>
            ${!lock.ok && F ? `<button class="btn small-btn" data-act="helpUnlock" data-bld="${id}">解锁条件</button>` : ''}
          </div>
          <div class="small muted">确认即扣款并占格；工期结束后可接收动物；拆除退 50% 建造费（原型不提供取消施工按钮）。</div>
        </div>`;
    }
    const total = D.BUILD_ORDER.length;
    const buildResultHtml = App.buildResult
      ? `<div class="card result-banner" role="status">
          <div class="result-text">${esc(App.buildResult.text)}</div>
          <div class="row gap6 wrap" style="margin-top:6px">
            <button class="btn primary" data-act="backToPark">回园区看进度</button>
            <button class="btn" data-act="clearBuildResult">继续建造</button>
          </div>
        </div>`
      : '';
    const topReturnHtml = App.buildResult
      ? ''
      : `<div class="row gap6 wrap return-progress-row" style="margin-bottom:6px">
          <button class="btn small-btn" data-act="backToPark">🏞️ 回园区看进度</button>
          <span class="small muted">施工与在途进度会显示在场景里</span>
        </div>`;
    return `
      <div class="page build-page">
        ${pageHeaderHtml({ title: `建造 · ${esc((D.BUILD_CATEGORIES.find(c => c.id === cat) || {}).name || '')}`, right: `<span class="small">现金 ${fmt(g.cash)}G</span>` })}
        ${buildResultHtml}
        ${topReturnHtml}
        ${g.paused ? `<div class="small amber-text" style="margin-bottom:6px">⏸ 规划中已暂停：${E.canResume(g).ok ? '确认后可回园区点「继续原倍速」' : esc(E.canResume(g).reason)}</div>` : ''}
        <div class="tab-scroll">${cats}</div>
        ${searchRow('build', `搜索 47 座建筑（名称/效果/解锁）`, `${listIds.length}/${total}`)}
        <div class="build-list">${list}</div>
        ${App.build.selected ? `<div class="section-head"><h2>预览与放置</h2><span class="small muted">点格子可移动落点</span></div>${gridHtml(g, 'preview')}` : ''}
        ${preview}
        <div class="card small muted">全量 47 建筑：入口自助 30 人/日，建 <b>售票处</b> 并配售票员可提高入园上限；跨区升级（如宽路→大道）按升级费结算；详细容量/维护/前置见各建筑卡。</div>
      </div>`;
  }

  // ---------- 动物图鉴 P04（146 全量 + 我的动物） ----------
  function renderAnimals() {
    const g = App.game;
    const welfare = E.computeWelfare(g);
    const batches = g.animals;
    const totalSeen = (g.codexSeen || []).length;
    const sumChip = `在园 ${batches.reduce((s, a) => s + a.qty, 0)} 单位 · ${batches.length} 个批次 · 图鉴已见 ${totalSeen}/${(CAT.animals || []).length}`;
    const q = String((App.q && App.q.animals) || '').trim().toLowerCase();
    const f = App.animalFilter || 'all';
    const ownedIds = new Set(batches.map(a => a.speciesId));
    let list = (CAT.animals || []).filter(sp => {
      if (!matchAnimal(sp, q)) return false;
      if (f === 'owned') return ownedIds.has(sp.id) || (g.codexSeen || []).includes(sp.id);
      if (f === 'rare') return sp.rarity === 'R4' || sp.rarity === 'R5';
      if (f === 'project') return !!sp.projectId;
      if (['land', 'aviary', 'aquarium', 'exhibit'].includes(f)) return sp.exhibitType === f;
      return true;
    });
    const ownedHtml = batches.length ? `<div class="section-head"><h2>在园批次（${batches.length}）</h2><span class="small muted">打开布置/档案查看</span></div>` + batches.map(a => {
      const sp = D.SPECIES[a.speciesId];
      const b = g.buildings.find(x => x.uid === a.buildingUid);
      const def = b ? D.BUILDINGS[b.id] : null;
      const info = welfare.byBuilding[a.buildingUid];
      return `
        <div class="card animal-card">
          <div class="animal-top">
            ${speciesImg(a.speciesId, 'thumb animal-thumb')}
            <div class="animal-main">
              <div class="row between gap6"><h3>${sp.icon || ''} ${esc(sp.name)} <span class="small muted">${esc(sp.en || '')}</span></h3><span class="badge ok">在展</span></div>
              <div class="small">${a.qty} ${sp.unitKind === 'group' ? `群（${a.qty * (sp.qtyPerUnit || 1)} 只）` : sp.unitWord || sp.unitLabel || '只'} · ${rarityName(sp.rarity)}</div>
              <div class="small">位置：${def ? `${def.icon || ''} ${esc(def.name)}` : '未知'} · 到园 ${E.formatHM(a.arrivedAt)}（第 ${Math.floor(a.arrivedAt / 1440) + 1} 天）</div>
              <div class="small">日基础费 ${sp.daily * a.qty}G/日${sp.specialLabel ? ` · 专项 ${esc(playerCopy(sp.specialLabel))}` : ''} · 吸引 ${sp.attraction}/单位</div>
              <div class="small">福利 <b>${info ? info.w : '—'}</b> · 照护 ${info ? info.care : '—'}/15 · 医疗 ${info ? info.med : '—'}/10</div>
              ${info && info.warnings && info.warnings.length ? `<div class="small danger-text">${info.warnings.map(w => '⚠️ ' + esc(playerCopy(w))).join('<br>')}</div>` : ''}
            </div>
          </div>
          <div class="row gap6 wrap">
            <button class="btn small-btn" data-act="openA3" data-uid="${a.buildingUid}">${I ? I.icon('ic-blueprint') : ''}<span>打开布置/档案</span></button>
            <button class="btn small-btn" data-act="openAnimalDetail" data-species="${a.speciesId}">物种图鉴</button>
          </div>
        </div>`;
    }).join('') : `<div class="card empty-card"><div class="empty-title">还没有在园动物</div><p class="small muted">先建一座合适的家，再从 146 种动物里挑第一位住客。</p><div class="row gap8 wrap"><button class="btn primary" data-act="gotoBuild">🏗️ 去建造</button><button class="btn" data-act="gotoMarket">🏷️ 去市场</button></div></div>`;
    const filters = [
      { id: 'all', name: `全部 ${(CAT.animals || []).length}` }, { id: 'owned', name: '已见/在园' }, { id: 'land', name: '陆生' },
      { id: 'aviary', name: '鸟舍' }, { id: 'aquarium', name: '水族' }, { id: 'exhibit', name: '展箱' }, { id: 'rare', name: '稀有/珍稀' }, { id: 'project', name: '项目物种' }
    ];
    return `
      <div class="page animals-page">
        ${pageHeaderHtml({ root: true, title: `动物图鉴 · ${(CAT.animals || []).length}`, right: `<button class="btn small-btn" data-act="gotoMarket">🏷️ 去市场</button>` })}
        <div class="card small">${sumChip}</div>
        ${choiceChips('animals', f, filters)}
        ${searchRow('animals', '搜索 146 种动物（名称/英文/角色/区域/研究线/建筑）', `${list.length}/${(CAT.animals || []).length}`)}
        ${ownedHtml}
        <div class="section-head"><h2>全量图鉴</h2><span class="small muted">点卡片查看完整档案</span></div>
        <div class="codex-list">${list.map(animalCardCodex).join('') || `<div class="card empty-card"><div class="small muted">没有匹配的动物，试试清空搜索。</div></div>`}</div>
        <div class="card small muted">全量 146 种动物（陆生 65 + 鸟舍 42 + 水族 23 + 展箱 16，能/不能混养、日费、卡价、研究线、保护区来源与事故关联均来自冻结数据）。图鉴条目可搜索/筛选/查看档案；下单与检疫规则以市场页为准。</div>
      </div>`;
  }

  // ---------- 市场 P07（146 全量可搜索；未解锁显示条件） ----------
  function renderMarket() {
    const g = App.game;
    const conn = E.computeConnectivity(g);
    const q = String((App.q && App.q.market) || '').trim().toLowerCase();
    const f = App.marketFilter || 'all';
    const all = CAT.animals || [];
    const list = all.filter(sp => {
      if (!matchAnimal(sp, q)) return false;
      if (f === 'land' || f === 'aviary' || f === 'aquarium' || f === 'exhibit') return sp.exhibitType === f;
      if (f === 'rare') return sp.rarity === 'R4' || sp.rarity === 'R5';
      if (f === 'project') return !!sp.projectId;
      return true;
    });
    let html = `
      <div class="page market-page">
        ${pageHeaderHtml({ root: true, title: '本地市场 · 146 种', right: `<button class="btn small-btn" data-act="gotoOrders">🧾 订单（${g.orders.filter(o => o.status !== 'arrived').length} 在途）</button>` })}`;
    if (!g.ui.tutorials.market) {
      html += `
        <div class="card tutorial-card">
          <div class="card-title-row"><h2>先看一眼：本地市场是什么</h2><button class="text-btn" data-act="dismissTutorial" data-key="market">✖</button></div>
          <ul class="slim-list">
            <li>兜底价 = 卡价 ×0.95 取整；运输 = 25G + 5G×交易单位；普通 120 模拟分钟，稀有/珍稀 240 模拟分钟；每日每物种最多 2 单位。</li>
            <li>未解锁物种会显示条件（口碑/天数/建筑/研究/项目/在岗）；稀有/珍稀物种还需 <b>检疫站</b> 与库存 <b>检疫耗材</b>（项目物种完成项目后可取得身份）。</li>
            <li>确认下单先验现金/目标空间/接收员工；发运后不可取消退款（原型简化）。</li>
          </ul>
          <button class="btn small-btn primary" data-act="dismissTutorial" data-key="market">知道了</button>
        </div>`;
    }
    html += `<div class="card small muted">非玩家交易 / 本机市场 · 支持 146 种（可搜索/按栖地类型/珍稀/项目物种筛选）· 健康证明兜底 · 无账号/联网。</div>`;
    html += choiceChips('market', f, [
      { id: 'all', name: `全部 ${all.length}` }, { id: 'land', name: '陆生' }, { id: 'aviary', name: '鸟舍' }, { id: 'aquarium', name: '水族' }, { id: 'exhibit', name: '展箱' }, { id: 'rare', name: '稀有/珍稀' }, { id: 'project', name: '项目物种' }
    ]);
    html += searchRow('market', '搜索 146 种可订购动物（名称/英文/栖地/解锁条件）', `${list.length}/${all.length}`);
    for (const sp of list) {
      const sid = sp.id;
      const unlock = F ? F.canAcquire(g, sp) : { ok: true, reasons: [] };
      const qty = App.market.qty[sid] || (sp.groupMin ? Math.min(sp.groupMin, 2) : (sid === 'ani_alpaca' ? 2 : 1));
      if (!unlock.ok) {
        html += `
          <div class="card market-card locked-card">
            <div class="animal-top">
              ${assetImg(sp.image, sp.name, sp.name, 'thumb animal-thumb')}
              <div class="animal-main">
                <div class="row between gap6"><h3>${sp.icon || ''} ${esc(sp.name)} <span class="small muted">${esc(sp.en || '')}</span></h3><span class="price">${sp.fallbackPrice}G/${sp.unitWord || '只'}</span></div>
                <div class="small"><span class="badge ${rarityCls(sp.rarity)}">${rarityName(sp.rarity)}</span> <span class="badge">${esc(exhibitTypeName(sp.exhibitType))}</span> ${sp.projectId ? '<span class="badge warn">项目物种</span>' : ''}</div>
                <div class="small danger-text">🔒 ${esc(playerCopy(unlock.reasons.join('；')))}</div>
                <div class="small muted">卡价 ${sp.price}G · 日基础费 ${sp.daily}G/日${sp.specialLabel ? ' · ' + esc(playerCopy(sp.specialLabel)) : ''}</div>
              </div>
            </div>
            <div class="row gap6 wrap"><button class="btn small-btn" data-act="openAnimalDetail" data-species="${sid}">查看完整档案</button></div>
          </div>`;
        continue;
      }
      const suitable = E.suitableBuildings(g, sid, conn);
      let target = App.market.targets[sid];
      const okTarget = suitable.find(x => x.uid === target && x.ok);
      if (!okTarget) {
        const firstOk = suitable.find(x => x.ok);
        if (firstOk) { target = firstOk.uid; App.market.targets[sid] = target; }
        else target = '';
      }
      const chk = E.validateOrder(g, sid, qty, target, conn);
      const transit = sp.isRare ? 240 : 120;
      const arrivalAt = g.totalMin + transit;
      const animalCost = sp.fallbackPrice * qty;
      const transport = 25 + 5 * qty;
      const typeHint = sp.primaryBuilding ? (D.BUILDINGS[sp.primaryBuilding] ? D.BUILDINGS[sp.primaryBuilding].name : sp.primaryBuilding) : exhibitTypeName(sp.exhibitType);
      const targetBtns = suitable.length
        ? suitable.slice(0, 5).map(t => `<button class="choice-btn ${t.uid === target ? 'on' : ''}" data-act="setOrderTarget" data-species="${sid}" data-uid="${t.uid}" ${t.ok ? '' : 'disabled'}>${esc(t.name)} · 余 ${Math.max(0, t.usage.free)}${t.ok ? '' : ' · ' + esc(playerCopy(t.reason))}</button>`).join('')
        : `<span class="small amber-text">还没有适配的展馆（可建：${esc(typeHint)}；栖地要求 ${esc(playerCopy(sp.housing || '—'))}）。</span>`;
      const qtyBtns = [1, 2].map(qv => `<button class="choice-btn ${qty === qv ? 'on' : ''}" data-act="setOrderQty" data-species="${sid}" data-qty="${qv}">${qv} ${sp.unitWord || '只'}</button>`).join('');
      const hintBld = sp.primaryBuilding || (sp.buildings && sp.buildings[0]) || '';
      html += `
        <div class="card market-card">
          <div class="animal-top">
            ${assetImg(sp.image, sp.name, sp.name, 'thumb animal-thumb')}
            <div class="animal-main">
              <div class="row between gap6"><h3>${sp.icon || ''} ${esc(sp.name)} <span class="small muted">${esc(sp.en || '')}</span></h3><span class="price">${sp.fallbackPrice}G/${sp.unitWord || '只'}</span></div>
              <div class="small"><span class="badge ${rarityCls(sp.rarity)}">${rarityName(sp.rarity)}</span> <span class="badge ok">兜底</span> <span class="badge">健康证明 · 普通入园免检疫</span> ${sp.isRare ? '<span class="badge warn">稀有/珍稀需检疫站+耗材</span>' : ''}</div>
              <div class="small">${esc(playerCopy(sp.role || sp.desc || ''))}</div>
              <div class="small muted">栖地：${esc(playerCopy(sp.housing || typeHint))} · 日基础 ${sp.daily}G/${sp.unitWord || '只'}${sp.specialLabel ? ' · ' + esc(playerCopy(sp.specialLabel)) : ''}</div>
            </div>
          </div>
          <div class="field-row"><span class="field-label">数量</span><div class="row gap6 wrap">${qtyBtns}</div></div>
          <div class="field-row"><span class="field-label">目标展馆</span><div class="row gap6 wrap">${targetBtns}${suitable.length && !suitable.some(t => t.ok) && hintBld ? `<button class="btn small-btn" data-act="gotoBuild" data-bld="${hintBld}">去建造 ${esc(typeHint)}</button>` : ''}</div></div>
          <div class="price-box">
            <div class="small">动物 ${animalCost}G（${sp.fallbackPrice}×${qty}） + 运输 ${transport}G（25+5×${qty}） = <b>合计 ${animalCost + transport}G</b></div>
            <div class="small muted">到达：运输 ${transit} 分钟，预计 ${E.formatHM(arrivalAt)}（若现在下单）· 日基础 ${sp.daily * qty}G/日</div>
          </div>
          <div class="valid-line ${chk.ok ? 'green-text' : 'danger-text'}">${chk.ok ? `✅ 可下单 · 到园由清洁工/兽医 1 工时接收${sp.isRare ? ' · 下单扣检疫耗材 ×1' : ''}` : `🚫 ${esc(playerCopy(chk.reason || '请选择目标展馆'))}`}</div>
          <div class="row gap6 wrap">
            <button class="btn primary" style="flex:1" data-act="openOrderConfirm" data-species="${sid}" data-qty="${qty}" data-target="${target}" ${chk.ok ? '' : 'disabled'}>🛒 确认下单 · ${animalCost + transport}G</button>
            <button class="btn small-btn" data-act="openAnimalDetail" data-species="${sid}">档案</button>
          </div>
        </div>`;
    }
    html += `<div class="card small muted">全量简化说明：兜底市场以“卡价×0.95”成交并免普通检疫；稀有/珍稀物种必须库存有检疫耗材（可在资料库→库存采购），项目物种（8 个保护项目）以项目完成状态解锁；繁育/谱系/遗传/疾病治疗/出售移交为后续完整规则，本入口展示数据并提供研究与项目操作。</div></div>`;
    return html;
  }

  // ---------- 订单 P08 ----------
  function renderOrders() {
    const g = App.game;
    const orders = g.orders.slice().sort((a, b) => b.orderedAt - a.orderedAt || String(b.uid).localeCompare(String(a.uid)));
    let list;
    if (!orders.length) {
      list = `<div class="card empty-card"><div class="empty-title">还没有订单</div><p class="small muted">下单后会在这里看到运输、到园接收与入馆进度。</p><button class="btn primary" data-act="gotoMarket">🏷️ 去市场</button></div>`;
    } else {
      list = orders.map(o => {
        const sp = D.SPECIES[o.speciesId];
        const b = g.buildings.find(x => x.uid === o.targetUid);
        const remain = Math.max(0, o.arriveAt - g.totalMin);
        let statusLine = '', statusCls = 'lake';
        if (o.status === 'transit') { statusLine = `🚚 运输中 · 剩余 ${remain} 分钟 · 预计 ${E.formatHM(o.arriveAt)} 到园`; statusCls = 'lake'; }
        else if (o.status === 'waiting_receive') { statusLine = `⏳ 已到园，${playerCopy(o.waitReason || '等待接收')}`; statusCls = 'warn'; }
        else if (o.status === 'waiting_space') { statusLine = `⛔ 已到园，${playerCopy(o.waitReason || '等待空间')}`; statusCls = 'danger'; }
        else if (o.status === 'arrived') { statusLine = `✅ 已入馆（${E.formatHM(o.arrivedAt)}，第 ${Math.floor(o.arrivedAt / 1440) + 1} 天）`; statusCls = 'ok'; }
        const steps = [
          { t: `已付 ${o.total}G`, done: true },
          { t: `运输 120分${o.status === 'transit' ? ' · 剩 ' + remain + '分' : ' · 已到'}'`, done: o.status !== 'transit' },
          { t: o.status === 'waiting_receive' ? '等待接收' : o.status === 'waiting_space' ? '等待空间' : o.status === 'arrived' ? '已接收（1工时）' : '到园接收', done: o.status === 'arrived' },
          { t: '入馆展示', done: o.status === 'arrived' }
        ];
        return `
          <div class="card order-card">
            <div class="row between gap6"><b>${sp.icon} ${sp.name} ×${o.qty}${sp.unitKind === 'group' ? '群' : '只'}</b><span class="badge ${statusCls}">${o.status === 'arrived' ? '已入馆' : o.status === 'transit' ? '运输中' : '待接收'}</span></div>
            <div class="small muted">目标：${b ? D.BUILDINGS[b.id].name : '原目标已不存在'}</div>
            <div class="timeline">${steps.map((s, i) => `<div class="tl-step ${s.done ? 'done' : ''}"><span class="tl-dot">${s.done ? '✓' : i + 1}</span><span>${s.t}</span></div>`).join('')}</div>
            <div class="small">${statusLine}</div>
            ${o.status === 'waiting_receive' ? `<button class="btn small-btn" data-act="gotoStaff">🧑‍🌾 去招人</button>` : ''}
            ${o.status === 'waiting_space' ? `<button class="btn small-btn" data-act="gotoBuild">🏗️ 去处理展馆</button>` : ''}
            <div class="small muted">健康证明：普通入园免检疫；运输已付负责在途；到园由清洁工/兽医 1 工时接收后入馆。发运后不可取消退款（原型简化）。</div>
          </div>`;
      }).join('');
    }
    const orderResultHtml = App.orderResult
      ? `<div class="card result-banner" role="status">
          <div class="result-text">${esc(App.orderResult.text)}</div>
          <div class="row gap6 wrap" style="margin-top:6px">
            <button class="btn primary" data-act="backToPark">回园区看进度</button>
            <button class="btn" data-act="gotoMarket">继续挑选</button>
          </div>
        </div>`
      : '';
    const orderTopReturn = App.orderResult
      ? ''
      : `<div class="row gap6 wrap return-progress-row" style="margin-bottom:8px"><button class="btn small-btn" data-act="backToPark">🏞️ 回园区看进度</button><span class="small muted">真实在途/施工进度会显示在场景里</span></div>`;
    return `<div class="page orders-page">${pageHeaderHtml({ title: '订单与运输/接收' })}${orderResultHtml}${orderTopReturn}${list}</div>`;
  }

  // ---------- 员工 P09 ----------
  function renderStaff() {
    const g = App.game;
    const conn = E.computeConnectivity(g);
    const wl = E.computeWorkload(g, conn);
    const wage = g.staff.reduce((s, x) => s + x.wage, 0);
    const missing = [];
    if (!wl.byRole.wrk_keeper.count && (wl.byRole.wrk_keeper.objects > 0 || g.buildings.some(b => D.BUILDINGS[b.id].exhibitType === 'land'))) missing.push('饲养员');
    if (!wl.byRole.wrk_aquarist.count && g.buildings.some(b => D.BUILDINGS[b.id].exhibitType === 'aquarium')) missing.push('水族员');
    if (!wl.byRole.wrk_exhibitry.count && g.buildings.some(b => D.BUILDINGS[b.id].exhibitType === 'exhibit')) missing.push('展箱员');
    if (!wl.byRole.wrk_cleaner.count) missing.push('清洁工');
    if (!wl.byRole.wrk_vet.count) missing.push('兽医');
    if (wl.byRole.wrk_keeper.short) missing.push('饲养员工时不足');
    if (wl.byRole.wrk_aquarist.short) missing.push('水族员工时不足');
    if (wl.byRole.wrk_exhibitry.short) missing.push('展箱员工时不足');
    if (wl.byRole.wrk_cleaner.short) missing.push('清洁负荷超上限');
    if (wl.byRole.wrk_vet.short) missing.push('兽医巡检超上限');
    const roleCards = D.STAFF_ORDER.map(role => {
      const def = D.STAFF_ROLES[role];
      const r = wl.byRole[role];
      let detail = '', ok = true;
      if (role === 'wrk_cleaner') {
        ok = !r.short && r.count > 0;
        detail = `卫生负荷 ${r.load} / 清洁容量 ${r.cap}（每人 12）→ 卫生满足率 ${pct(r.rate)}`;
      } else if (role === 'wrk_vet') {
        ok = !r.short && r.count > 0;
        detail = `巡检需求 ${r.requiredWU} 工时 / 对象 ${r.objects} · 可用 ${r.capWU} 工时 · 覆盖上限 ${r.coverCap} 馆`;
      } else {
        ok = !r.short && r.count > 0 || (r.count === 0 && r.objects === 0);
        detail = `照护需求 ${r.requiredWU} 工时 / 对象 ${r.objects} · 可用 ${r.capWU} 工时 · 覆盖上限 ${r.coverCap} 馆`;
      }
      const status = r.count === 0 ? (r.objects > 0 ? '⛔ 缺岗' : '— 暂无需求') : (r.short ? '🔶 覆盖不足' : '✅ 覆盖充足');
      return `<div class="card role-card ${ok ? '' : 'warn-border'}">
        <div class="row between gap6"><b>${def.icon} ${def.name} ×${r.count}</b><span class="small ${ok ? 'green-text' : 'danger-text'}">${status}</span></div>
        <div class="small">${detail}</div>
        <div class="small muted">${esc(playerCopy(def.desc))}</div>
      </div>`;
    }).join('');
    const hireCards = D.STAFF_ORDER.map(role => {
      const def = D.STAFF_ROLES[role];
      const count = g.staff.filter(s => s.role === role).length;
      return `<div class="card hire-card">
        <div class="row between gap6"><b>${def.icon} ${def.name}${count ? ` ×${count}` : ''}</b><span class="price">${def.wage}G/日</span></div>
        <div class="small muted">${esc(playerCopy(def.duty))} · 初级 ${def.wu} 工时/日 · 招聘即时 0 费，工资按雇佣分钟记账</div>
        <button class="btn small-btn primary" data-act="hireStaff" data-role="${role}">➕ 招聘 1 名（0G）</button>
      </div>`;
    }).join('');
    const staffList = g.staff.length ? g.staff.map(s => {
      const def = D.STAFF_ROLES[s.role];
      return `<div class="card staff-card compact">
        <div class="row between gap6"><b>${def.icon} ${esc(s.name)} <span class="small muted">${def.name}·初级</span></b><span class="price">${s.wage}G/日</span></div>
        <div class="small muted">雇佣时间 ${E.formatHM(s.hiredAt)}（第 ${Math.floor(s.hiredAt / 1440) + 1} 天）· 今日工时 8/8（自动覆盖）${g.debtWageToday ? ' · <span class="danger-text">⛔ 欠薪降效 ×0.5</span>' : ' · ✅ 在岗'}</div>
        <button class="btn small-btn danger" data-act="dismissStaff" data-uid="${s.uid}">解雇</button>
      </div>`;
    }).join('') : `<div class="card empty-card"><div class="empty-title">还没有伙伴</div><p class="small muted">先招 1 名饲养员 + 1 名兽医 + 2 名清洁工（推荐开局）。</p></div>`;

    return `
      <div class="page staff-page">
        ${pageHeaderHtml({ title: '伙伴与排班' })}
        ${!g.ui.tutorials.staff ? `
          <div class="card tutorial-card">
            <div class="card-title-row"><h2>先看一眼：伙伴与排班是什么</h2><button class="text-btn" data-act="dismissTutorial" data-key="staff">✖</button></div>
            <ul class="slim-list">
              <li>员工每天有工时（初级 8 工时/日），照护/巡检/清洁共用；自动覆盖，缺岗或工时不足会在按钮旁写原因。</li>
              <li>招聘即时 0 费，工资按雇佣分钟记账；欠薪时当日效率 ×0.5。</li>
              <li>推荐开局：1 饲养员 + 1 兽医 + 2 清洁工（日薪共 165G/日）；水族/展箱岗按所选动物需要再招。</li>
            </ul>
            <button class="btn small-btn primary" data-act="dismissTutorial" data-key="staff">知道了</button>
          </div>` : ''}
        <div class="card summary-strip">
          <div class="row wrap gap6 align-center"><span class="pill ${missing.length ? 'warn' : 'ok'}">在岗 ${g.staff.length} 人 · 日薪合计 ${wage}G/日</span><span class="small">${missing.length ? '缺口/风险：' + missing.join('、') : '关键岗位覆盖正常'}</span></div>
          <div class="small muted">班表自动化：已招员工默认全天在岗；仅初级 8 工时/日；不做疲劳/轮班/培训（简化）。缺岗影响：照护福利↓、医疗巡检↓、卫生满足率↓、到园动物无法接收。</div>
        </div>
        <div class="row between align-center"><h2>岗位覆盖与缺口</h2></div>
        <div class="role-list">${roleCards}</div>
        <div class="section-head"><h2>招聘（0 费）</h2>${!E.recommendedStaffReady(g) ? `<button class="btn small-btn primary" data-act="hireRec">✨ 一键招齐推荐：1饲养+1兽医+2清洁</button>` : `<span class="small green-text">✅ 推荐开局员工已齐</span>`}</div>
        <div class="hire-list">${hireCards}</div>
        <div class="section-head"><h2>员工名册（${g.staff.length}）</h2></div>
        <div class="staff-list">${staffList}</div>
      </div>`;
  }

  // ---------- 商业与门票 P11 ----------
  function renderBusiness() {
    const g = App.game;
    const conn = E.computeConnectivity(g);
    const wl = E.computeWorkload(g, conn);
    const welfare = E.computeWelfare(g, conn, wl);
    const dem = E.computeDemand(g, welfare, conn);
    const capInfo = E.computeEntryCapacity(g, conn);
    const hy = E.computeHygiene(g, conn, wl);
    const pendingP = g.pendingTicketPrice != null ? g.pendingTicketPrice : null;
    const nextP = pendingP != null ? pendingP : g.ticketPrice;
    const base = dem.base || 0;
    const Dnext = Math.max(0, Math.floor(base * Math.max(0, 1 - nextP / 80) + 1e-9));
    const refusedGroups = D.GUEST_GROUPS.filter(gr => gr.wallet < nextP).map(gr => `${gr.name}(${gr.wallet}G)`);
    const pendingCap = g.pendingEntryCap != null ? g.pendingEntryCap : null;
    const nextCapRaw = pendingCap != null ? pendingCap : g.entryCap;
    const nextCapEff = nextCapRaw > 0 ? Math.min(nextCapRaw, capInfo.autoCap) : capInfo.autoCap;
    const snacks = g.buildings.filter(b => b.id === 'bld_snack');
    const gifts = g.buildings.filter(b => b.id === 'bld_gift');
    const restrooms = g.buildings.filter(b => b.id === 'bld_restroom');
    const shades = g.buildings.filter(b => b.id === 'bld_shade');

    const shopCard = (b, title, lines) => {
      const st = E.buildingStatus(g, b, conn);
      return `<div class="card shop-card">
        <div class="row between gap6"><b>${title}</b><span class="status-pill ${st.key}">${st.label}</span></div>
        <div class="small muted">${esc(playerCopy(st.detail || ''))}</div>
        ${lines.map(l => `<div class="small">${l}</div>`).join('')}
      </div>`;
    };
    return `
      <div class="page business-page">
        ${pageHeaderHtml({ title: '商业与门票' })}
        <div class="card ticket-card">
          <div class="card-title-row"><h2>${icon('ticket')} 门票价</h2><span class="price big-price">${g.ticketPrice}G</span></div>
          <div class="row gap8 align-center wrap">
            <button class="btn step-btn" data-act="changeTicket" data-delta="-5">−5</button>
            <span class="center-num">生效 ${g.ticketPrice}G${pendingP != null && pendingP !== g.ticketPrice ? ` → 待生效 ${pendingP}G` : ''}</span>
            <button class="btn step-btn" data-act="changeTicket" data-delta="5">+5</button>
          </div>
          <div class="small muted" style="margin-top:6px">范围 0–80G、步进 5。修改在下一个 15 分钟批次生效，已售票不追补。</div>
          <div class="small" style="margin-top:6px">预计今日（按 ${nextP}G）：客流 ${Dnext} 人 · 票务收入约 ${Dnext * nextP}G · 满意度影响：${refusedGroups.length ? '🔶 偏高' : (nextP === 0 ? '免费入园' : '正常')}</div>
          ${refusedGroups.length ? `<div class="small amber-text">🔶 票价偏高：${refusedGroups.join('、')} 的钱包不足会被拒票（拒票不计入园）。</div>` : ''}
        </div>
        <div class="card cap-card">
          <div class="card-title-row"><h2>🚧 入园限流</h2><span class="badge ${nextCapRaw > 0 ? 'warn' : 'ok'}">${nextCapRaw > 0 ? `手设 ${nextCapRaw} 人/日` : '自动'}</span></div>
          <div class="small">当前生效：${g.entryCap > 0 ? `手设 ${g.entryCap} → 实际 ${capInfo.effectiveCap} 人/日` : `自动 ${capInfo.effectiveCap} 人/日`}（入口自助 30 / 道路自然容量 ${capInfo.roadCap} 取小）</div>
          ${pendingCap != null && pendingCap !== g.entryCap ? `<div class="small amber-text">待生效：${pendingCap === 0 ? '自动' : `手设 ${pendingCap} 人/日（实际 ${nextCapEff} 人/日）`}（下个 15 分钟批次）</div>` : ''}
          <div class="row gap6 wrap" style="margin-top:6px">
            <button class="btn small-btn ${nextCapRaw === 0 ? 'primary' : ''}" data-act="changeCap" data-mode="auto">自动</button>
            <button class="btn small-btn" data-act="changeCap" data-delta="-5">−5</button>
            <button class="btn small-btn" data-act="changeCap" data-delta="-1">−1</button>
            <button class="btn small-btn" data-act="changeCap" data-delta="1">+1</button>
            <button class="btn small-btn" data-act="changeCap" data-delta="5">+5</button>
          </div>
          <div class="small muted" style="margin-top:6px">0 或自动 = 按入口/道路自然容量；手设受自然容量上限约束。首周入口自助 30 人/日够用；可建售票处并招聘售票员提高入园上限。</div>
        </div>
        <div class="section-head"><h2>今日门店与消费链</h2><button class="btn small-btn" data-act="openReceipt">🧾 游客小票</button></div>
        <div class="card small">
          <b>同钱包消费链</b>：门票 ${g.ticketPrice}G → 餐饮 15G / 休憩 → 观展（小型栖地 60 / 中型 110 / 鱼群缸 80 / 昆虫展箱 70 人/日）→ 基础礼 22G → 捐赠 2G。六客群钱包 45–85G、停留 4–7 格、餐率/礼率不同；全批累计取整，余额不足/缺店/没时间就跳过并记录原因。
          <div class="chain-grid">
            <div>🎫 门票 <b>${fmt(g.today.income.ticket)}G</b></div>
            <div>🍱 餐饮 <b>${fmt(g.today.income.food)}G</b>（成本 ${fmt(g.today.expense.foodCost)}G）</div>
            <div>🛍️ 零售 <b>${fmt(g.today.income.gift)}G</b>（成本 ${fmt(g.today.expense.giftCost)}G）</div>
            <div>💝 捐赠 <b>${fmt(g.today.income.donation)}G</b></div>
          </div>
          <div class="small muted">未建礼品店时今日零售为 0（可在「建造→设施」补建纪念品店 110G）。</div>
        </div>
        <div class="section-head"><h2>卫生可见行</h2></div>
        <div class="card small">
          卫生满足率 <b>${pct(hy.cleanRate)}</b> · 洗手间可达容量 <b>${hy.wcCap}/日</b> · 清洁负荷 <b>${wl.byRole.wrk_cleaner.load}/${wl.byRole.wrk_cleaner.cap}</b>
          <div class="small ${hy.cleanRate < 1 || hy.wcCap === 0 ? 'amber-text' : 'muted'}">${hy.cleanRate < 1 || hy.wcCap === 0 ? '🔶 家庭客可能抱怨；建议补 1 名清洁工或 1 座洗手间；卫生差会显著提高餐饮食物中毒风险。' : '✅ 当前卫生满足；仍会随在园人数与清洁负荷变化。'}</div>
        </div>
        <div class="section-head"><h2>门店状态</h2></div>
        ${snacks.length ? snacks.map(b => shopCard(b, `🍱 ${D.BUILDINGS[b.id].name}`, [facilityStatusLine(g, b), `客单 15G/份（成本 8G） · 今日 ${g.today.snackSold}/${D.BUILDINGS[b.id].capacity} 份`])).join('') : `<div class="card empty-card small">还没有餐饮店：游客的餐费没地方花。<button class="btn small-btn" data-act="gotoBuild" data-bld="bld_snack">去建造餐饮 90G</button></div>`}
        ${gifts.length ? gifts.map(b => shopCard(b, `🛍️ ${D.BUILDINGS[b.id].name}`, [facilityStatusLine(g, b), `基础礼 22G/件（成本 11G） · 今日 ${g.today.giftSold}/${D.BUILDINGS[b.id].capacity} 件`])).join('') : `<div class="card empty-card small">还没有纪念品店：今日零售收入 0。<button class="btn small-btn" data-act="gotoBuild" data-bld="bld_gift">去建造礼品店 110G</button></div>`}
        ${restrooms.length ? restrooms.map(b => shopCard(b, `🚻 ${D.BUILDINGS[b.id].name}`, [`今日卫生容量 ${D.BUILDINGS[b.id].capacity}/日 · 洗手间满足率 ${pct(hy.rWc)}`])).join('') : `<div class="card empty-card small">还没有洗手间：卫生满足率 0%，餐饮事故风险升高。<button class="btn small-btn" data-act="gotoBuild" data-bld="bld_restroom">去建造 WC 60G</button></div>`}
        ${shades.length ? `<div class="card small">⛱️ 遮阳棚 ×${shades.length}：休憩 ${g.today.restUsed}/${shades.length * 30} 人 · 也是栖地 4-邻景观（2/格）。</div>` : `<div class="card empty-card small">没有遮阳棚：游客休憩失败会扣满意，栖地也少一处景观。<button class="btn small-btn" data-act="gotoBuild" data-bld="bld_shade">去建造遮阳 20G</button></div>`}
      </div>`;
  }

  // ---------- 经营总览 P13 ----------
  function renderManage() {
    const g = App.game;
    const tabs = [['diag', '诊断'], ['finance', '财务'], ['incident', '事故'], ['settings', '设置'], ['log', '日志']];
    const tabHtml = `<div class="tab-scroll">${tabs.map(([id, label]) => `<button class="tab-btn ${App.manageTab === id ? 'on is-on' : ''}" data-act="setManageTab" data-tab="${id}">${label}</button>`).join('')}</div>`;
    let body = '';
    if (App.manageTab === 'diag') body = renderManageDiag(g);
    else if (App.manageTab === 'finance') body = renderManageFinance(g);
    else if (App.manageTab === 'incident') body = renderManageIncident(g);
    else if (App.manageTab === 'settings') body = renderSettingsBlock(g, true);
    else body = renderLog(g);
    return `<div class="page manage-page">${pageHeaderHtml({ root: true, title: '经营总览', right: `<span class="small muted">第 ${E.getDay(g)} 天 · ${E.formatHM(g.totalMin)}</span>` })}${tabHtml}${body}</div>`;
  }

  function renderManageDiag(g) {
    const diag = E.getDiagnosis(g);
    const reserve = diag.reserve;
    const last = g.reports.length ? g.reports[g.reports.length - 1] : null;
    const todayNet = g.cash - g.today.cashStart;
    const welfare = diag.welfare;
    const hy = diag.hygiene;
    const risk = diag.risk;
    const wl = diag.workload;
    return `
      <div class="card diag-card">
        <div class="card-title-row"><h2>🩺 今日经营诊断</h2></div>
        <div class="diag-grid">
          <div><span class="small muted">今日现金净额</span><b class="${todayNet >= 0 ? 'green-text' : 'danger-text'}">${signed(todayNet)}G</b></div>
          <div><span class="small muted">今日平均满意</span><b>${diag.sa != null ? diag.sa : '—'}</b></div>
          <div><span class="small muted">口碑</span><b>${g.rep}</b></div>
          <div><span class="small muted">保育点</span><b>${g.cp || 0}</b></div>
          <div><span class="small muted">图鉴已见</span><b>${g.codexSeen.length}/${(CAT.animals || []).length}</b></div>
          <div><span class="small muted">贴纸</span><b>${g.weekly.stickersTotal || 0}</b></div>
        </div>
        <div class="small" style="margin-top:6px">在展吸引 S=${welfare.S_all} · 在展福利最低 ${welfare.minW != null ? welfare.minW : '—'} / 均值 ${Math.round(welfare.avgW)} · 预计今日客流 ${diag.demand.D} 人 · 已入园 ${g.today.admitted}</div>
        <ul class="diag-lines">${diag.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      </div>
      <div class="card small">
        <b>口碑变化原因</b>：${last ? `${last.repReason}（第 ${last.day} 天，满意 ${last.sa != null ? last.sa : '—'}）` : '尚未完成首个经营日；零口碑变化在每日 00:00 结算。'}
        ${g.today.hiCount > 0 ? `<div class="muted">今日实时平均满意 ${Math.round(g.today.hiSum / g.today.hiCount)}（${g.today.hiCount} 位离园）；主要扣分：${esc(E.topMissText(g.today.miss))}。` : ''}
      </div>
      <div class="card small">
        <b>卫生可见行</b>：卫生满足率 ${pct(hy.cleanRate)} · 洗手间可达容量 ${hy.wcCap}/日 · 清洁负荷 ${wl.byRole.wrk_cleaner.load}/${wl.byRole.wrk_cleaner.cap}
        <div class="${hy.cleanRate < 1 || hy.wcCap === 0 ? 'amber-text' : 'muted'}">${hy.cleanRate < 1 || hy.wcCap === 0 ? '🔶 建议补 1 名清洁工 / 1 座洗手间；本版仅展示与预警，不改满意度数值。' : '✅ 卫生满足率与洗手间容量达标。'}</div>
        <div class="muted">餐饮食物中毒风险：${risk.eligible ? `${(risk.pDay * 100).toFixed(1)}%/日（清洁 ×${risk.cleanRate >= 1 ? '0.6' : risk.cleanRate >= 0.75 ? '1.0' : '1.5'}，洗手间 ×${risk.rWc >= 1 ? '0.7' : risk.rWc >= 0.8 ? '1.0' : '1.3'}，无医务室 ×1.3）` : esc(risk.reason || '不触发')}。</div>
      </div>
      <div class="card small ${g.cash < reserve ? 'warn-border' : ''}">
        <b>现金与责任</b>：现金 ${fmt(g.cash)}G · 3 日责任预留 ${fmt(reserve)}G（日责任 ${fmt(diag.obligations.total)}G：工资 ${diag.obligations.wages} / 动物基础 ${diag.obligations.animals} / 维护 ${diag.obligations.maint} / 专项耗材 ${diag.obligations.supplies}）· 欠款 ${fmt(g.debt)}G（连续 ${g.consecutiveDebtDays || 0} 日）
        <div class="${g.cash < reserve ? 'amber-text' : 'muted'}">${g.cash < reserve ? '🔶 低现金预警：现金低于 3 日责任预留，先别扩建。' : '✅ 现金高于 3 日责任预留。'}</div>
        ${g.debt > 0 ? `<div class="danger-text">⛔ ${(g.consecutiveDebtDays || 0) >= 3 ? '破产风险：连续 3 日以上欠款；本版不提供贷款/重整，可选择缩小规模（解雇/拆除）或新开一局。' : '已进入欠款状态：工资未付会令当日员工效率 ×0.5。'}</div>` : ''}
      </div>
      <div class="row gap8 wrap">
        <button class="btn small-btn" data-act="openReceipt">🧾 看游客小票</button>
        <button class="btn small-btn" data-act="gotoManage" data-tab="finance">📊 看财务明细</button>
        <button class="btn small-btn" data-act="gotoManage" data-tab="incident">🚨 看事故</button>
      </div>`;
  }

  function renderManageFinance(g) {
    const ob = E.computeDailyObligations(g);
    const reserve = E.computeReserve(g);
    const t = g.today;
    const inc = t.income, exp = t.expense;
    const net = g.cash - t.cashStart;
    const incTotal = Object.values(inc).reduce((s, v) => s + v, 0);
    const expTotal = Object.values(exp).reduce((s, v) => s + v, 0);
    const reports = g.reports.slice().reverse().slice(0, 10);
    return `
      <div class="card finance-card">
        <div class="card-title-row"><h2>现金</h2><span class="price big-price">${fmt(g.cash)}G</span></div>
        <div class="small">3 日责任预留 ${fmt(reserve)}G（${fmt(ob.total)}G/日 ×3，最低 300G）· 欠款 ${fmt(g.debt)}G（连续 ${g.consecutiveDebtDays || 0} 日）</div>
        <div class="small muted">日责任：工资 ${ob.wages}G · 动物基础 ${ob.animals}G · 建筑维护 ${ob.maint}G · 专项耗材 ${ob.supplies}G</div>
        ${g.cash < reserve ? `<div class="small amber-text">🔶 低现金预警：低于责任预留。</div>` : ''}
        ${g.debt > 0 ? `<div class="small danger-text">⛔ 欠款中${(g.consecutiveDebtDays || 0) >= 3 ? '· 破产风险' : ''}；本版不提供贷款/重整。</div>` : ''}
      </div>
      <div class="card">
        <div class="card-title-row"><h2>今日（第 ${g.today.day} 天）</h2><span class="small ${net >= 0 ? 'green-text' : 'danger-text'}">净 ${signed(net)}G</span></div>
        <div class="fin-table">
          <div class="fin-row"><span>收入合计</span><b>${fmt(incTotal)}G</b></div>
          <div class="fin-sub">门票 ${inc.ticket} · 餐饮 ${inc.food} · 零售 ${inc.gift} · 捐赠 ${inc.donation}</div>
          <div class="fin-row"><span>支出合计</span><b>${fmt(expTotal)}G</b></div>
          <div class="fin-sub">工资 ${exp.wage} · 动物基础 ${exp.animal} · 维护 ${exp.maint} · 专项耗材 ${exp.supplies}</div>
          <div class="fin-sub">餐饮成本 ${exp.foodCost} · 礼品成本 ${exp.giftCost} · 事故 ${exp.incident} · 建造 ${exp.build} · 买动物 ${exp.animals} · 运输 ${exp.transport} · 其他 ${exp.other}</div>
        </div>
        <div class="small muted">现金支出含建造/购动物等一次性资本支出；应付未付计入欠款。专项耗材按日直接计费；设备/库存/商品可在「更多→资料库」采购管理。</div>
      </div>
      <div class="card">
        <div class="card-title-row"><h2>日结历史</h2><span class="small muted">最近 ${reports.length} 天</span></div>
        ${reports.length ? reports.map(r => `
          <button class="report-row" data-act="openReport" data-id="${r.id}">
            <span><b>第 ${r.day} 天</b><span class="small muted"> · 满意 ${r.sa != null ? r.sa : '—'} · 口碑 ${r.repBefore}→${r.repAfter}</span></span>
            <span class="${r.net >= 0 ? 'green-text' : 'danger-text'}">${signed(r.net)}G</span>
          </button>`).join('') : `<div class="small muted">还没有完成的经营日；每日 00:00 自动结算。</div>`}
      </div>`;
  }

  function renderManageIncident(g) {
    const risk = E.computeFoodPoisonRisk(g);
    const pending = g.incident.pending;
    const hist = g.incident.history.slice().reverse();
    const demoAvail = g.buildings.some(b => b.id === 'bld_snack' && b.status === 'done' && E.computeConnectivity(g).connected.has(b.uid));
    return `
      <div class="card">
        <div class="card-title-row"><h2>🚨 事故与风险</h2><span class="small muted">全量 47 起事故（资料库可搜索/触发）</span></div>
        ${pending ? `<div class="banner danger-banner"><div class="banner-text">⏸ 待处理：${esc(pending.targetName)} 食物中毒（${pending.affectedGuests} 人，支出 ${pending.loss}G、口碑 −${pending.repLoss}）</div><button class="btn small-btn danger" data-act="openIncident">处理</button></div>` : ''}
        <div class="small">风险条件：今日有游客 + 有运营中餐饮店 +（卫生满足率<1 或 洗手间满足率<1 或无医务室）。当前：${risk.eligible ? `可触发 · 概率约 ${(risk.pDay * 100).toFixed(2)}%/日${risk.onCooldown ? '（冷却中）' : ''}` : esc(risk.reason || '不触发')}</div>
        <div class="small muted">规则：全园每 1440 模拟分钟最多 1 起，冷却 7 个营业日；触发即支出 60G、口碑 −4，并自动暂停等待处理选项（未选按默认停业 2 日）。</div>
        <button class="btn small-btn" data-act="demoIncident" ${demoAvail && !pending ? '' : 'disabled'}>🧪 演示：触发一次食物中毒</button>
        <button class="btn small-btn" data-act="gotoWorld" data-tab="incidents">📚 查看全部 47 起事故</button>
        ${!demoAvail ? `<div class="small muted">需先建好并连通餐饮店才能演示；${pending ? '当前已有待处理事故。' : ''}</div>` : `<div class="small muted">演示按钮忽略概率与冷却，直接触发同一事故规则用于验收 A/B/C 与后果；其余 46 起事故可在资料库逐条查看并演示触发（按规则结算损失/口碑/停用与 A/B/C/默认选择）。</div>`}
      </div>
      <div class="card">
        <div class="card-title-row"><h2>事故记录</h2></div>
        ${hist.length ? hist.map(h => `<div class="incident-row"><b>第 ${Math.floor(h.triggeredAt / 1440) + 1} 天 ${E.formatHM(h.triggeredAt)} · ${esc(h.targetName)}</b><div class="small">影响 ${h.affectedGuests} 人 · 初始损失 ${h.loss}G / 口碑 −${h.repLoss} · 处理：${esc(h.label)}${h.fee ? `（${h.fee}G）` : ''} · 停业至 ${E.formatHM(h.closedUntil)}</div></div>`).join('') : `<div class="small muted">账本很安静，今日暂无待处理事故。</div>`}
      </div>`;
  }

  function soundVolumeLevel(value, levels) {
    let best = 0, diff = Infinity;
    for (let i = 0; i < levels.length; i++) {
      const d = Math.abs(Number(value) - levels[i]);
      if (d < diff) { diff = d; best = i; }
    }
    return best;
  }
  function soundCardHtml() {
    const supported = audioSupported();
    const on = audioEnabled();
    const bgmOn = audioBgmEnabled();
    const sfxOn = audioSfxEnabled();
    const A = audioApi();
    let ambientOn = safeGetRaw('zoo_ambient') === '1';
    try { if (A && typeof A.isAmbientOn === 'function') ambientOn = ambientOn || !!A.isAmbientOn(); } catch (e) { /* ignore */ }
    const bgmLevels = [30, 55, 80];
    const sfxLevels = [45, 75, 95];
    const bgmLevel = soundVolumeLevel(audioBgmVolume(), bgmLevels);
    const sfxLevel = soundVolumeLevel(audioSfxVolume(), sfxLevels);
    const locked = !supported || !on;
    const lockId = 'soundLockReason';
    const lockText = !supported ? '🔒 当前环境不支持声音' : '🔒 先开启声音总开关';
    const descAttr = locked ? ` aria-describedby="${lockId}"` : '';
    const subDisabled = locked ? ' disabled' : '';
    const stateLabel = (pref, onTxt, offTxt) => locked ? '待开启' : (pref ? onTxt : offTxt);
    const volBtn = (act, level, idx, activeIdx, label, disabled) => `<button class="${activeIdx === idx ? 'is-on' : ''}" data-act="${act}" data-level="${level}" aria-pressed="${activeIdx === idx ? 'true' : 'false'}"${descAttr}${disabled ? ' disabled' : ''}>${label}</button>`;
    const foldOpen = !!App.soundFoldOpen;
    return `<div class="card sound-card" id="soundCard">
      <div class="card-title-row"><h2>🔊 声音</h2><span class="small muted">本机合成</span></div>
      <div class="small muted sound-desc">本机实时合成，不联网、不下载；默认关闭，首次点击后解锁。</div>
      ${!supported ? '<div class="small amber-text sound-unsupported">当前环境不支持声音，其他功能不受影响。</div>' : ''}
      <div class="sound-rows">
        <div class="sound-row">
          <div class="sound-row-main"><b>音效</b><div class="small muted sound-row-desc">总开关：关闭后所有声音静音；开启后按下面偏好播放背景音乐与操作音效。</div></div>
          <button class="btn small-btn ${on ? 'is-on' : ''}" data-act="toggleSound" aria-pressed="${on ? 'true' : 'false'}" aria-label="切换音效"${supported ? '' : ' disabled'}>${on ? '🔊 已开启' : '🔇 已关闭'}</button>
        </div>
        <div class="sound-row">
          <div class="sound-row-main"><b>背景音乐</b><div class="small muted sound-row-desc">柔和的园区环境音乐，本机实时合成；总开关开启后生效。</div></div>
          <button class="btn small-btn ${!locked && bgmOn ? 'is-on' : ''}" data-act="toggleBgm" aria-pressed="${bgmOn ? 'true' : 'false'}"${descAttr}${subDisabled}>${stateLabel(bgmOn, '🎵 已开启', '🎵 已关闭')}</button>
        </div>
        <div class="sound-row sound-vol-row">
          <div class="sound-row-main"><b>音乐音量</b></div>
          <div class="seg sound-vol-seg" role="group" aria-label="音乐音量">${['low', 'mid', 'high'].map((lv, i) => volBtn('setBgmVol', lv, i, bgmLevel, ['低', '中', '高'][i], locked)).join('')}</div>
        </div>
        ${locked ? `<div class="lock-reason" id="${lockId}">${lockText}</div>` : `<span id="${lockId}" class="hidden">${lockText}</span>`}
        <button class="sound-fold-toggle" type="button" data-act="toggleSoundFold" aria-expanded="${foldOpen ? 'true' : 'false'}" aria-controls="soundFoldPanel">更多声音设置 · 操作音效与音量 <span aria-hidden="true">${foldOpen ? '▾' : '›'}</span></button>
        <div class="sound-fold-panel${foldOpen ? '' : ' is-collapsed'}" id="soundFoldPanel">
          <div class="sound-row">
            <div class="sound-row-main"><b>操作音效</b><div class="small muted sound-row-desc">点击、补料、动物回应、错误提示等操作反馈；总开关开启后生效。</div></div>
            <button class="btn small-btn ${!locked && sfxOn ? 'is-on' : ''}" data-act="toggleSfx" aria-pressed="${sfxOn ? 'true' : 'false'}"${descAttr}${subDisabled}>${stateLabel(sfxOn, '🔔 已开启', '🔔 已关闭')}</button>
          </div>
          <div class="sound-row sound-vol-row">
            <div class="sound-row-main"><b>音效音量</b></div>
            <div class="seg sound-vol-seg" role="group" aria-label="音效音量">${['low', 'mid', 'high'].map((lv, i) => volBtn('setSfxVol', lv, i, sfxLevel, ['低', '中', '高'][i], locked)).join('')}</div>
          </div>
          <div class="sound-row">
            <div class="sound-row-main"><b>环境音</b><div class="small muted sound-row-desc">轻柔的自然环境声，随时可关闭；总开关开启后生效。</div></div>
            <button class="btn small-btn ${!locked && ambientOn ? 'is-on' : ''}" data-act="toggleAmbient" aria-pressed="${ambientOn ? 'true' : 'false'}"${descAttr}${subDisabled}>${stateLabel(ambientOn, '🌿 已开启', '🌿 已关闭')}</button>
          </div>
        </div>
      </div>
      <details class="sound-notes-fold">
        <summary>声音说明</summary>
        <div class="sound-notes-body">
          <p><b>总开关</b>：关闭后所有声音静音；开启后按下方偏好播放背景音乐与操作音效。</p>
          <p><b>背景音乐</b>：柔和的园区环境音乐，本机实时合成；总开关开启后生效。</p>
          <p><b>操作音效</b>：点击、补料、动物回应、错误提示等操作反馈；总开关开启后生效。</p>
        </div>
      </details>
    </div>`;
  }
  function renderSettingsBlock(g, compact, includeSound) {
    const withSound = includeSound !== false;
    return `
      <div class="card settings-card">
        <div class="card-title-row"><h2>模拟设置</h2></div>
        <div class="setting-row"><div><b>自动暂停频率</b><div class="small muted">仅提示层，不改后果/数值。全量事故按严重度自动暂停，处理期间模拟冻结。</div></div>
          <div class="seg">
            <button class="${g.autoPauseMode === 'major' ? 'on is-on' : ''}" data-act="setAutoPauseMode" data-mode="major">仅重大</button>
            <button class="${g.autoPauseMode === 'standard' ? 'on is-on' : ''}" data-act="setAutoPauseMode" data-mode="standard">标准</button>
          </div>
        </div>
        <div class="setting-row"><div><b>观察日提醒</b><div class="small muted">默认 7 天 / 30 天开启；到日以阶段回顾卡片显示阶段回顾，不强制暂停/改路线。</div></div>
          <div class="row gap6">
            ${[7, 30].map(d => `<button class="choice-btn ${(g.observeDays || []).includes(d) ? 'on' : ''}" data-act="toggleObserveDay" data-day="${d}">${d} 天 ${(g.observeDays || []).includes(d) ? '开' : '关'}</button>`).join('')}
          </div>
        </div>
        <div class="setting-row"><div><b>纯文字模式（关闭图片）</b><div class="small muted">所有图位显示 [图位：中文名]；操作不受影响（无图降级验收）。</div></div>
          <button class="btn small-btn ${g.pureText ? 'primary' : ''}" data-act="togglePureText">${g.pureText ? '已开启' : '关闭'}</button>
        </div>
        <div class="small muted">今日自动暂停 ${g.stats.autoPauseCountToday || 0} 次 · 累计 ${g.stats.autoPauseCountTotal || 0} 次 · 最近自动保存 ${shortIso(App.lastSavedAt || g.updatedAt)}</div>
      </div>${withSound ? soundCardHtml() : ''}`;
  }

  function renderLog(g) {
    const logs = g.log.slice().reverse().slice(0, 40);
    return `<div class="card log-card"><div class="card-title-row"><h2>最近记录</h2><span class="small muted">本机日志</span></div>${logs.length ? logs.map(l => `<div class="log-row"><span class="log-time">第 ${l.day} 天 ${E.formatHM(l.t)}</span><span>${esc(l.text)}</span></div>`).join('') : '<div class="small muted">暂无记录</div>'}</div>`;
  }

  // ---------- 全量资料库（事故/设备/库存/商品/体验/捐赠/岗位/客群/保护区/认证） ----------
  const WORLD_TABS = [
    { id: 'incidents', name: '事故', n: 47, list: () => CAT.incidents || [] },
    { id: 'equipment', name: '设备', n: 13, list: () => CAT.equipment || [] },
    { id: 'items', name: '库存', n: 21, list: () => CAT.items || [] },
    { id: 'goods', name: '商品', n: 11, list: () => CAT.goods || [] },
    { id: 'experiences', name: '体验', n: 11, list: () => CAT.experiences || [] },
    { id: 'donations', name: '捐赠', n: 9, list: () => CAT.donations || [] },
    { id: 'staff', name: '岗位', n: 11, list: () => CAT.staff || [] },
    { id: 'guests', name: '客群', n: 6, list: () => CAT.guests || [] },
    { id: 'rsv', name: '保护区', n: 4, list: () => CAT.rsv || [] },
    { id: 'certifications', name: '认证', n: 3, list: () => CAT.certifications || [] }
  ];
  function worldObjText(tab, o) { return JSON.stringify(o).toLowerCase(); }
  function worldCardMeta(tab, o) {
    const g = App.game; const f = F && g ? F.ensureFull(g) : null;
    if (tab === 'incidents') return `<span class="badge ${o.severity === 'III' ? 'danger' : 'warn'}">${o.severity}</span> <span class="badge">${esc(o.category || '')}</span> ${o.diseaseTag ? '<span class="badge">疾病线 ×0.7</span>' : ''} · 概率 ${o.p0} · 损失 ${o.loss || 0}G · 口碑 −${o.repLoss || 0}${o.orderPenalty ? ' · 秩序 −' + o.orderPenalty : ''}`;
    if (tab === 'equipment') { const own = (f.equipment.owned[o.id] || 0); return `${o.cost}G · 已拥有 ×${own} · ${esc(playerCopy(o.desc || '').slice(0, 80))}`; }
    if (tab === 'items') { const st = (f.inventory.stock[o.id] || 0); return `${o.cost}G/${esc(playerCopy(o.unit || '份'))} · 库存 ${st} · ${o.isRareStock ? '珍稀缺货风险' : '常规'} · ${esc(playerCopy(o.desc || '').slice(0, 80))}`; }
    if (tab === 'goods') { const st = (f.goods.stock[o.id] || 0); return `进价 ${o.cost}G · 售价 ${o.price}G · 毛利 ${o.margin}G · 库存 ${st} · ${f.goods.listed[o.id] ? '已上架' : '未上架'}`; }
    if (tab === 'experiences') return `票价 ${o.price}G · 成本 ${o.unitCost}G · 容量 ${o.cap}/日 · ${f.experiences.open[o.id] ? '已开启' : '未开启'} · 前置：${esc(playerCopy(o.require || '').slice(0, 70))}`;
    if (tab === 'donations') return `${o.amount}G/人/次 · ${f.donations.preferred === o.id ? '当前定向' : '未定向'} · ${esc(playerCopy(o.desc || '').slice(0, 80))}`;
    if (tab === 'staff') { const cnt = g.staff.filter(s => s.role === o.id).length; return `${o.wage}G/日 · 在岗 ×${cnt} · 工时 ${o.wu}/日 · 覆盖 ${esc(playerCopy(o.cover || '—'))}`; }
    if (tab === 'guests') return `占比 ${Math.round((o.share || 0) * 100)}% · 钱包 ${o.wallet}G · 偏好：${esc(playerCopy(o.pref || ''))}`;
    if (tab === 'rsv') { const lv = (f.reserve.modules[o.id] && f.reserve.modules[o.id].level) || 0; return `${o.costByLevel ? 'Lv0→3 造价 ' + o.costByLevel.join('/') + 'G' : '造价 ' + o.cost + 'G'} · 当前 Lv${lv} · 全园最多 ${o.maxCount || 1}`; }
    if (tab === 'certifications') return `消耗 ${o.cp} 保育点 · ${f.reserve.certifications[o.id] ? '已认证' : '未认证'} · 前置：${esc(playerCopy(o.req || ''))}`;
    return '';
  }
  function worldFilters(tab) {
    const base = [{ id: 'all', name: '全部' }];
    if (tab === 'incidents') return base.concat([{ id: 'II', name: 'II 级' }, { id: 'III', name: 'III 级' }, { id: 'disease', name: '疾病线' }]);
    if (tab === 'equipment' || tab === 'items') return base.concat([{ id: 'owned', name: '已有/有库存' }]);
    if (tab === 'goods') return base.concat([{ id: 'listed', name: '已上架' }]);
    if (tab === 'experiences') return base.concat([{ id: 'open', name: '已开启' }]);
    if (tab === 'staff') return base.concat([{ id: 'hired', name: '在岗' }]);
    if (tab === 'rsv' || tab === 'certifications') return base.concat([{ id: 'owned', name: tab === 'rsv' ? '已拥有' : '已认证' }]);
    return base;
  }
  function worldFilterMatch(tab, o, f, g, full) {
    if (f === 'all') return true;
    if (tab === 'incidents') { if (f === 'disease') return !!o.diseaseTag; return o.severity === f; }
    if (tab === 'equipment') return (full.equipment.owned[o.id] || 0) > 0;
    if (tab === 'items') return (full.inventory.stock[o.id] || 0) > 0;
    if (tab === 'goods') return !!full.goods.listed[o.id];
    if (tab === 'experiences') return !!full.experiences.open[o.id];
    if (tab === 'staff') return g.staff.some(s => s.role === o.id);
    if (tab === 'rsv') return ((full.reserve.modules[o.id] && full.reserve.modules[o.id].level) || 0) > 0;
    if (tab === 'certifications') return !!full.reserve.certifications[o.id];
    return true;
  }
  function renderWorld() {
    const g = App.game;
    if (F) F.ensureFull(g);
    const tab = App.worldTab || 'incidents';
    const meta = WORLD_TABS.find(t => t.id === tab) || WORLD_TABS[0];
    const all = meta.list();
    const q = String((App.q && App.q.world) || '').trim().toLowerCase();
    const wf = App.worldFilter || 'all';
    const list = all.filter(o => matchWorldText(tab, o, q) && worldFilterMatch(tab, o, wf, g, g.full));
    const tabs = WORLD_TABS.map(t => `<button class="tab-btn ${t.id === tab ? 'on is-on' : ''}" data-act="setWorldTab" data-tab="${t.id}">${t.name} ${(t.list() || []).length}</button>`).join('');
    const filters = worldFilters(tab);
    const cards = list.map(o => `<button class="codex-card" data-act="openWorldDetail" data-kind="${tab}" data-id="${esc(o.id)}">
        <span class="world-ico">${esc(o.icon || (tab === 'rsv' ? '🏕️' : tab === 'certifications' ? '📜' : tab === 'incidents' ? '⚠️' : tab === 'guests' ? '👥' : '📦'))}</span>
        <span class="codex-main">
          <span class="row between gap6"><b>${esc(playerCopy(o.name || o.id))}</b></span>
          <span class="small">${worldCardMeta(tab, o)}</span>
        </span>
      </button>`).join('') || `<div class="card empty-card"><div class="small muted">没有匹配的${esc(meta.name)}，试试清空搜索或切换筛选。</div></div>`;
    return `<div class="page world-page">
      ${pageHeaderHtml({ title: '全量资料库', right: `<span class="small">${all.length} 项</span>` })}
      <div class="card small muted">全量数据冻结可查、可搜索、可筛选；点条目查看详情并执行对应操作（购买/上架/开启/触发演示/招聘/认证等）。</div>
      <div class="tab-scroll">${tabs}</div>
      <div class="chip-scroll">${filters.map(x => `<button class="choice-btn ${wf === x.id ? 'on is-on' : ''}" data-act="setWorldFilter" data-filter="${x.id}">${esc(x.name)}</button>`).join('')}</div>
      ${searchRow('world', `搜索 ${meta.name}（名称/描述）`, `${list.length}/${all.length}`)}
      <div class="codex-list">${cards}</div>
    </div>`;
  }
  function matchWorldText(tab, o, q) {
    if (!q) return true;
    let extra = '';
    if (tab === 'incidents') extra = (o.options || []).map(x => x.name).join(' ') + (o.playerText || '');
    return (String(o.id) + ' ' + String(o.name || '') + ' ' + (o.desc || '') + ' ' + (o.raw || '') + ' ' + (o.require || '') + ' ' + (o.req || '') + ' ' + extra).toLowerCase().includes(q);
  }

  // ---------- 研究（5 线） ----------
  function renderResearch() {
    const g = App.game;
    const f = F.ensureFull(g);
    const lines = CAT.research || [];
    const cards = lines.map(def => {
      const r = f.research[def.id] || { level: 0, active: false, points: 0, needed: 0, audit: 0 };
      const staffOk = F.hasResearchStaff(g, def.id);
      const staffNames = (def.staff || []).map(id => D.STAFF_ROLES[id] ? D.STAFF_ROLES[id].name : id).join('/') || '—';
      const nextLv = r.level + 1;
      const nextCost = def.costs && def.costs[nextLv - 1];
      const nextPts = def.points && def.points[nextLv - 1];
      const wsOk = g.buildings.some(b => b.status === 'done' && (b.id === 'bld_science' || b.id === 'bld_conservation_center'));
      let btns = '';
      if (r.active) {
        btns = `<button class="btn primary" data-act="researchPoint" data-line="${def.id}" data-times="1" ${(staffOk && (r.audit > 0 || g.cash >= def.runFee)) ? '' : 'disabled'}>▶ 投入 1 工作点（${r.audit > 0 ? '用审计点免费' : def.runFee + 'G'}）</button>
          <button class="btn" data-act="researchPoint" data-line="${def.id}" data-times="4" ${(staffOk && (r.audit > 0 || g.cash >= def.runFee)) ? '' : 'disabled'}>⏩ 投入至当日上限（最多 4 点）</button>`;
      } else if (r.level < 3) {
        btns = `<button class="btn primary" data-act="startResearch" data-line="${def.id}" ${(staffOk && wsOk && g.cash >= nextCost) ? '' : 'disabled'}>🔬 立项 Lv${nextLv} · ${nextCost}G（需 ${nextPts} 工作点）</button>`;
      } else {
        btns = `<span class="badge ok">✅ 已满级 Lv3</span>`;
      }
      const levels = [1, 2, 3].map(lv => `<span class="badge ${r.level >= lv ? 'ok' : ''}">Lv${lv} ${r.active && r.level === lv ? '进行中' : ''}</span>`).join(' ');
      const dailyUsed = (f.researchDaily && f.researchDaily.day === E.getDay(g) && f.researchDaily.used[def.id]) || 0;
      return `<div class="card research-card">
        <div class="row between gap6"><b>${esc(def.name)}</b><span class="small">${levels}</span></div>
        <div class="small muted">${esc(playerCopy(def.desc || ''))}</div>
        <div class="small">当前生效：Lv${r.active ? r.level - 1 : r.level} · ${r.active ? `进行中 Lv${r.level}：${r.points}/${r.needed} 点（今日 ${dailyUsed}/4）· 每点 ${def.runFee}G · 审计点余额 ${r.audit || 0}` : `审计点余额 ${r.audit || 0} · 审计池 ${f.audit[def.id] || 0}`}</div>
        <div class="small muted">立项费：${(def.costs || []).join(' / ')}G → 工作点：${(def.points || []).join(' / ')} 点；需工作位：科普馆或保育中心；合格岗位：${esc(staffNames)}（当前${staffOk ? '✅ 在岗' : '⛔ 缺岗'}）</div>
        <div class="row gap6 wrap">${btns}</div>
      </div>`;
    }).join('');
    return `<div class="page research-page">
      ${pageHeaderHtml({ title: '研究 · 5 条线', right: `<span class="small">审计点已记录</span>` })}
      <div class="card small">规则：立项扣立项费 → 每 60 模拟分钟自动投 1 工作点（需合格岗位在岗、现金足够，每线每日最多 4 点）；可用审计点/已审计工作点免费抵扣；完成前 Lv−1 生效，完成后 Lv 生效。疾病线 Lv3：9 类疾病事故概率 ×0.7；教育线：科普加成 +2×等级；效率线：维护 ×0.95/0.90/0.85。</div>
      <div class="card small muted">每日手动上限 4 点，自动与手动共享；自动推进需游戏运行中且员工在岗。研究不发现金/保育点。</div>
      ${cards}
      <div class="card small muted">保护项目需要相应研究线等级与保育中心/岗位；详见「保护项目」。</div>
    </div>`;
  }

  // ---------- 保护项目（8 项） ----------
  function renderProjects() {
    const g = App.game;
    const f = F.ensureFull(g);
    const center = F.centerInfo(g);
    const active = f.projects.contracts || [];
    const activeHtml = active.map(c => {
      const def = F.projectDef(c.pid);
      let stageText = '', can = '';
      const stageLabel = { preparing: '准备中', prepared: '待移交', quarantine: '检疫中', monitoring: '监测中' }[c.stage] || '进行中';
      if (c.stage === 'preparing') stageText = `准备中：剩余 ${Math.ceil((c.prepLeftMinutes || 0) / 60)} 工时（${Math.round(Math.min(100, 100 * (1 - (c.prepLeftMinutes || 0) / ((c.prepTotalWu || 1) * 60))))}%）`;
      else if (c.stage === 'prepared') { stageText = '准备完成，待移交给检疫站（1440 分钟）'; can = `<button class="btn primary" data-act="transferProject" data-pid="${c.pid}">🚚 移交检疫 · ${def ? def.transferFee : '?'}G</button>`; }
      else if (c.stage === 'quarantine') stageText = `检疫中：剩余约 ${Math.max(0, c.quarantineUntil - g.totalMin)} 模拟分钟，完成后离园进入监测`;
      else if (c.stage === 'monitoring') stageText = `监测中：第 ${c.periodIndex + 1}/${c.periodCount} 期，合格 ${c.qualifiedPeriods} 期 · 本期结束 ${E.formatHM(c.nextPeriodEnd)}`;
      return `<div class="card project-card">
        <div class="row between gap6"><b>${esc(c.name)}</b><span class="badge ok">${esc(stageLabel)}</span></div>
        <div class="small">${esc(stageText)} · 锁定动物组 ${c.qty} 单位（${c.batchUids.length} 批次）</div>
        <div class="row gap6 wrap">${can}${['preparing', 'prepared'].includes(c.stage) ? `<button class="btn small-btn danger" data-act="abortProject" data-pid="${c.pid}">中止合同（不退费）</button>` : ''}</div>
      </div>`;
    }).join('') || `<div class="card small muted">尚无在办保护项目合同。</div>`;
    const cards = (CAT.projects || []).map(def => {
      const el = F.projectEligibility(g, def.id);
      const cd = f.projects.cooldowns[def.id];
      const inContract = active.some(c => c.pid === def.id);
      const sp = D.SPECIES[def.species];
      return `<div class="card project-card">
        <div class="row between gap6"><b>${esc(def.name)}</b><span class="badge">${esc(sp ? sp.name : def.species)}</span></div>
        <div class="small">${esc(playerCopy(def.desc || ''))}</div>
        <div class="small muted">需在园 ${def.minQty}–${def.maxQty} 只/群 · 目标福利 ≥${def.minW || 75} · 前置：保育中心 Lv${def.centerLv || 1} + 口碑 ≥${def.repReq || 0} + 对应研究 Lv${def.researchLv || 1}${cd && E.getDay(g) < cd ? ' · 冷却至第 ' + cd + ' 天' : ''}</div>
        <div class="small">费用：准备 ${def.prepareFee}G（${def.prepareWU} 工时）→ 移交 ${def.transferFee}G（检疫 1440 分）→ 监测 ${def.monitorFee}G×${def.monitorPeriods || 3} 期（每期 ${def.monitorPeriodMin || 4320} 分，需≥2 期合格）</div>
        <div class="small">奖励：保育点 +${def.cp || 0} · 口碑 +${def.rep || 0} · 审计点 +${def.auditPoints || 0} · 0 现金奖励 · 项目完成后物种可解锁身份</div>
        ${inContract ? '<span class="badge ok">已在办</span>' : el.ok ? `<button class="btn primary" data-act="startProject" data-pid="${def.id}">🌍 接纳项目 · 准备费 ${def.prepareFee}G</button>` : `<div class="small danger-text">🔒 ${esc(playerCopy(el.reasons.slice(0, 3).join('；')))}</div>`}
      </div>`;
    }).join('');
    return `<div class="page project-page">
      ${pageHeaderHtml({ title: '保护项目 · 8', right: `<span class="small">保育点 ${g.cp || 0}</span>` })}
      <div class="card small">保育中心：${center.b ? `已建 Lv${center.level} · 合作槽上限 ${center.slots}（实际 ≤3）` : '未建/未连通保育中心'} · 在办占用 ${activeSlotsCount(g)} 槽 · 已完成 ${f.counters.projectsDone || 0} 项</div>
      <div class="section-head"><h2>在办合同（${active.length}）</h2></div>
      ${activeHtml}
      <div class="section-head"><h2>可接纳项目（${(CAT.projects || []).length}）</h2></div>
      ${cards}
      <div class="card small muted">保育点只作资格/研究门槛与认证消耗，不可兑现、不发现金；禁止保育点兑现金。项目合同移交后动物组离园，监测期按期扣费；合格期 <2 则项目失败并释放槽位。</div>
      <div class="row gap6 wrap"><button class="btn small-btn" data-act="gotoWorld" data-tab="rsv">🏕️ 保护区模块与认证</button></div>
    </div>`;
  }
  function activeSlotsCount(g) { const f = F.ensureFull(g); return f.projects.contracts.filter(c => ['preparing', 'prepared', 'quarantine', 'monitoring'].includes(c.stage)).length; }

  // ---------- 派对（bld_party_stage + 本地定向宣传） ----------
  function renderParty() {
    const g = App.game;
    const f = F.ensureFull(g);
    const pv = F.partyPreview(g);
    const localLeft = Math.max(0, (f.party.localAdUntil || 0) - g.totalMin);
    const doneToday = f.party.lastDay === E.getDay(g);
    return `<div class="page party-page">
      ${pageHeaderHtml({ title: '派对与营销' })}
      <div class="card">
        <div class="card-title-row"><h2>🎉 派对日</h2><span class="small muted">每日最多 1 场</span></div>
        ${pv.ok ? `
          <div class="small">舞台 Lv${pv.lvl} · 基础宣传加成 +${pv.base}${pv.excess ? '（滚动 7 日第 4 场起基础减半）' : ''} · 派对主持在岗：${pv.hasHost ? '✅' : '⛔ 未在岗（效果减半）'} · 旗道 ${pv.flags}/3 ${pv.flags >= 3 ? '✅ +3' : ''} · 雕像 ${pv.statue ? '✅ +2' : '未建'}</div>
          <div class="small">预计：<b>宣传加成 +${pv.mAd}</b>（上限 30，可与本地定向宣传叠加）· 参与者满意度 +${pv.saBonus}（派对日 4 邻栖地福利 −10 约束仍按规则提示）</div>
          <button class="btn primary" data-act="startParty" ${(doneToday || f.party.activeToday) ? 'disabled' : ''}>${(doneToday || f.party.activeToday) ? '今日已举办' : '🎉 举办今日派对'}</button>
        ` : `<div class="small danger-text">🔒 ${esc(playerCopy(pv.reason))}</div>`}
      </div>
      <div class="card">
        <div class="card-title-row"><h2>📣 本地定向宣传</h2><span class="small muted">120G / 2 经营日</span></div>
        <div class="small">全园同时仅 1 项，宣传加成 +6（不折半）。当前：${localLeft > 0 ? `生效中，剩余约 ${localLeft} 模拟分钟` : '未开启'}</div>
        <button class="btn" data-act="toggleLocalAd" ${localLeft > 0 ? 'disabled' : ''}>${localLeft > 0 ? '生效中' : '开启本地定向宣传 · 120G'}</button>
      </div>
      <div class="card small">${esc(playerCopy(g.today.partyNote || '派对日：游客更愿意在园停留与消费；舞台需连通；每日最多 1 场，超出每日上限的点击会被禁用。'))}</div>
      <div class="section-head"><h2>本周已举办（滚动 7 日）</h2></div>
      <div class="card small">${(f.party.history || []).slice(-7).map(h => `第 ${h.day} 天：宣传加成 +${h.mAd} · 满意度 +${h.saBonus}`).join('<br>') || '本周还没有举办派对。'}</div>
    </div>`;
  }

  // ---------- 更多 / 存档与设置 P15 ----------
  function renderMore() {
    const g = App.game;
    const f = F ? F.ensureFull(g) : { research: {}, projects: { contracts: [], history: [] }, equipment: { owned: {} }, inventory: { stock: {} }, goods: { stock: {}, listed: {} }, experiences: { open: {} }, reserve: { modules: {}, certifications: {} } };
    const auto = readSlot(AUTO_KEY);
    const manuals = MANUAL_KEYS.map(k => readSlot(k));
    const resActive = Object.keys(f.research || {}).filter(k => f.research[k] && f.research[k].active).length;
    const activeProj = (f.projects && f.projects.contracts ? f.projects.contracts.length : 0);
    const assetMap = (CAT.assets || {});
    const uiIcons = assetMap.uiIcons || {};
    const sampleIconKeys = Object.keys(uiIcons).slice(0, 6);
    const iconSampleHtml = sampleIconKeys.map(k => {
      const it = uiIcons[k]; const sizes = it.sizes || {};
      return `<span class="asset-chip icon-size-chip">${[24, 32, 48].map(sz => sizes[String(sz)] ? `<img src="../assets/pixel/ui-icons/${esc(sizes[String(sz)])}" width="${Math.min(sz, 48)}" height="${Math.min(sz, 48)}" alt="${esc(it.label || '图标')} ${sz}" onerror="this.style.display='none'">` : '').join('')}<span class="small muted">${esc(it.label || '图标')}</span></span>`;
    }).join('');
    const patternKeys = Object.keys(assetMap.patterns || {}).slice(0, 10);
    const patternHtml = patternKeys.map(k => `<span class="asset-chip"><img src="../${esc(assetMap.patterns[k])}" alt="${esc(k.replace(/^pattern_/, ''))}" onerror="this.closest('.asset-chip').classList.add('miss')"><span class="small muted">${esc(k.replace(/^pattern_/, ''))}</span></span>`).join('');
    const badgeKeys = Object.keys(assetMap.badges || {});
    const badgeHtml = badgeKeys.map(k => `<span class="asset-chip"><img src="../${esc(assetMap.badges[k])}" alt="${esc(k.replace(/^badge_/, '').replace(/_/g, ' '))}" onerror="this.closest('.asset-chip').classList.add('miss')"><span class="small muted">${esc(k.replace(/^badge_/, '').replace(/_/g, ' '))}</span></span>`).join('');
    return `
      <div class="page more-page">
        ${pageHeaderHtml({ root: true, title: '更多', right: `<span class="small muted">全量系统与存档</span>` })}
        ${soundCardHtml()}
        <div class="card hub-card">
          <div class="row between gap6"><h2>🧭 全量系统入口</h2><span class="small muted">全量完整版</span></div>
          <div class="quick-grid">
            <button class="btn" data-act="gotoWorld" data-tab="incidents">📚 全量资料库（事故/设备/库存/商品/体验/捐赠/岗位/客群/保护区/认证）</button>
            <button class="btn" data-act="gotoResearch">🔬 研究（5 线 · 进行中 ${resActive}）</button>
            <button class="btn" data-act="gotoProjects">🌍 保护项目（8 项 · 在办 ${activeProj}）</button>
            <button class="btn" data-act="gotoParty">🎉 派对与营销</button>
          </div>
        </div>
        <div class="quick-grid">
          <button class="btn" data-act="gotoStaff">🧑‍🌾 员工与排班（11 岗）</button>
          <button class="btn" data-act="gotoBusiness">🎫 商业与门票</button>
          <button class="btn" data-act="openReceipt">🧾 游客小票</button>
          <button class="btn" data-act="help">📖 帮助与简化说明</button>
        </div>
        <details class="fold-card more-asset-fold">
          <summary>🎨 美术/开发说明 · 像素素材清单（146 动物/47 建筑）</summary>
          <div class="card">
            <div class="small muted">封面与卡片使用根目录 assets/pixel 全量像素图；缺失时自动回退为「[图位：名称]」文本，不阻塞操作。</div>
            <div class="asset-strip">${badgeHtml || '<span class="small muted">徽章加载中…</span>'}</div>
            <div class="asset-strip">${patternHtml || '<span class="small muted">图案加载中…</span>'}</div>
            <div class="asset-strip">${iconSampleHtml || '<span class="small muted">多尺寸图标加载中…</span>'}</div>
          </div>
        </details>
        <div class="card">
          <div class="card-title-row"><h2>💾 存档</h2><span class="small muted">1 自动 + 3 手动</span></div>
          <div class="slot-row">
            <div class="slot-main"><b>自动槽（不可手动覆盖）</b><div class="slot-line small">${auto && auto.wrapper ? slotSummaryHtml(auto) : '尚无自动档'}</div></div>
            <button class="btn small-btn" data-act="saveNow">立即保存</button>
          </div>
          <div class="small muted">自动保存触发：开园前(09:00)、闭园后(18:00)、每日 00:00 日终报告后、重大确认成功后、退出或切后台前；双缓冲保留上一完整自动档（${readSlot(AUTO_PREV_KEY) && readSlot(AUTO_PREV_KEY).wrapper ? '已有备份' : '暂无备份'}）。</div>
          ${manuals.map((m, i) => `
            <div class="slot-row">
              <div class="slot-main"><b>手动槽 ${i + 1}</b><div class="slot-line small">${slotSummaryHtml(m)}</div></div>
              <div class="row gap6 wrap">
                <button class="btn small-btn" data-act="saveManual" data-slot="${i + 1}">${m && m.wrapper ? '覆盖' : '保存'}</button>
                ${m && m.wrapper ? `<button class="btn small-btn" data-act="loadManual" data-slot="${i + 1}">读取</button><button class="btn small-btn danger" data-act="clearManual" data-slot="${i + 1}">清空</button>` : ''}
              </div>
            </div>`).join('')}
          <div class="row gap8 wrap" style="margin-top:8px">
            <button class="btn small-btn" data-act="exportSave">📤 导出 JSON 存档</button>
            <button class="btn small-btn" data-act="triggerImport">📥 导入 JSON 存档</button>
          </div>
          <div class="small muted" style="margin-top:6px">导出/导入全程本机、不联网不上传；导入先校验版本+完整性，再显示摘要确认，默认另存到空手动槽，不覆盖自动槽与旧档。</div>
        </div>
        ${renderSettingsBlock(g, false, false)}
        <div class="card">
          <div class="card-title-row"><h2>其他</h2></div>
          <div class="row gap8 wrap">
            <button class="btn small-btn" data-act="help">📖 帮助 / 版本 / 简化假设</button>
            <button class="btn small-btn" data-act="backToStart">↩ 回到启动页（自动保存）</button>
            <button class="btn small-btn danger" data-act="newGame">🌱 新开一局</button>
          </div>
          <div class="small muted" style="margin-top:6px">新开一局不删除手动槽；当前自动档会转入上一完整自动档备份（双缓冲）。</div>
        </div>
      </div>`;
  }

  // ---------- 遮罩内容 ----------
  // ---------- A3 布置编辑台 / 对象档案（UI 展示层，不修改引擎规则） ----------
  const A3_SLOTS = [
    { key: 'climb', cls: 'a3-zone-climb', color: '#6C8B4A', colorName: '苔绿' },
    { key: 'bamboo', cls: 'a3-zone-bamboo', color: '#3E7D5A', colorName: '竹青' },
    { key: 'water', cls: 'a3-zone-water', color: '#4B8CA8', colorName: '湖蓝' },
    { key: 'hide', cls: 'a3-zone-hide', color: '#9A7A58', colorName: '木褐' },
    { key: 'view', cls: 'a3-zone-view', color: '#C39A3E', colorName: '琥珀' },
    { key: 'empty', cls: 'a3-zone-empty', color: '#A4AA9B', colorName: '留白' },
    { key: 'path', cls: 'a3-zone-path', color: '#5C6B63', colorName: '墨绿' }
  ];
  const A3_PRESETS = {
    land: [
      { kind: 'zone', zh: '攀爬区', facility: '攀爬架（木架+石堆）', cells: 3, color: '#6C8B4A', colorName: '苔绿', icon: 'ic-zone-climb', editable: true,
        detail: '供羊驼磨角、玩耍与高处观察；靠内侧布置，和观景窗留出缓冲，避免游客伸手打扰。', tags: ['丰容', '可旋转', '可换位', '可撤下'] },
      { kind: 'zone', zh: '竹林区', facility: '竹丛+食槽', cells: 2, color: '#3E7D5A', colorName: '竹青', icon: 'ic-zone-bamboo', editable: true,
        detail: '嫩叶与遮阴点，也是喂食丰容位；贴近后勤动线方便补料。', tags: ['采食', '遮阴', '可旋转'] },
      { kind: 'zone', zh: '水池', facility: '清洁饮水池', cells: 1, color: '#4B8CA8', colorName: '湖蓝', icon: 'ic-zone-water', editable: true,
        detail: '清洁饮水与夏季降温；每天由饲养员换水检查。', tags: ['饮水', '可旋转'] },
      { kind: 'zone', zh: '躲避屋', facility: '木屋', cells: 1, color: '#9A7A58', colorName: '木褐', icon: 'ic-zone-hide', editable: true,
        detail: '给羊驼独处与休息的退路；避免正对游客通道。', tags: ['休息', '可旋转'] },
      { kind: 'zone', zh: '观景窗', facility: '玻璃观赏面', cells: 2, color: '#C39A3E', colorName: '琥珀', icon: 'ic-zone-view', editable: true,
        detail: '游客主要观展面；与后勤动线分开，避免饲养员进出干扰观展。', tags: ['观展面', '可旋转'] },
      { kind: 'empty', zh: '可布置空位', facility: '剩余空间', cells: 0, color: '#A4AA9B', colorName: '留白', icon: 'ic-zone-empty', editable: false,
        detail: '可布置空位：可继续添加丰容/景观占位（展示演示，不改规则）。', tags: ['留白'] },
      { kind: 'path', zh: '后勤动线', facility: '饲养员通道', cells: 0, color: '#5C6B63', colorName: '墨绿', icon: 'ic-zone-path', editable: false,
        detail: '饲养员与兽医进出通道；固定保留，与观景窗分开，避免交叉。', tags: ['固定', '不可移动'] }
    ],
    aquarium: [
      { kind: 'zone', zh: '水草区', facility: '水草丛+陶罐', cells: 3, color: '#6C8B4A', colorName: '苔绿', icon: 'ic-zone-bamboo', editable: true,
        detail: '孔雀鱼群躲藏与产幼缓冲；水草区占 3 格，靠内侧布置减少惊扰。', tags: ['躲藏', '可旋转', '可换位', '可撤下'] },
      { kind: 'zone', zh: '缓流区', facility: '缓流沉木', cells: 2, color: '#3E7D5A', colorName: '竹青', icon: 'ic-zone-climb', editable: true,
        detail: '沉木与缓流区供鱼群洄游；与投喂点保持距离，避免残饵堆积。', tags: ['洄游', '可旋转'] },
      { kind: 'zone', zh: '投喂点', facility: '投喂环', cells: 1, color: '#4B8CA8', colorName: '湖蓝', icon: 'ic-zone-water', editable: true,
        detail: '定点投喂，方便水族员观察摄食；靠近后勤补水动线。', tags: ['投喂', '可旋转'] },
      { kind: 'zone', zh: '躲避管', facility: '躲避陶管', cells: 1, color: '#9A7A58', colorName: '木褐', icon: 'ic-zone-hide', editable: true,
        detail: '弱小鱼与夜间休息处；避免正对观赏面强光。', tags: ['休息', '可旋转'] },
      { kind: 'zone', zh: '观赏面', facility: '玻璃观赏面', cells: 2, color: '#C39A3E', colorName: '琥珀', icon: 'ic-zone-view', editable: true,
        detail: '游客主要观展面；与换水/补料通道分开，保持水质与视野清晰。', tags: ['观展面', '可旋转'] },
      { kind: 'empty', zh: '可布置空位', facility: '剩余空间', cells: 0, color: '#A4AA9B', colorName: '留白', icon: 'ic-zone-empty', editable: false,
        detail: '可布置空位：可继续添加水草/沉木占位（展示演示，不改规则）。', tags: ['留白'] },
      { kind: 'path', zh: '补水动线', facility: '换水/补料通道', cells: 0, color: '#5C6B63', colorName: '墨绿', icon: 'ic-zone-path', editable: false,
        detail: '水族员换水、补水质剂与维护过滤的通道；固定保留，不穿过观赏面。', tags: ['固定', '不可移动'] }
    ],
    exhibit: [
      { kind: 'zone', zh: '栖枝区', facility: '攀爬枝条', cells: 3, color: '#6C8B4A', colorName: '苔绿', icon: 'ic-zone-climb', editable: true,
        detail: '竹节虫白天攀附与拟态展示；枝条错落摆放，方便游客找到它们。', tags: ['丰容', '可旋转', '可换位', '可撤下'] },
      { kind: 'zone', zh: '叶片区', facility: '新鲜叶片+食盆', cells: 2, color: '#3E7D5A', colorName: '竹青', icon: 'ic-zone-bamboo', editable: true,
        detail: '新鲜叶片采食区（叶片耗材约 3G/群/日直接计费，可在库存采购管理）；靠近补料动线。', tags: ['采食', '可旋转'] },
      { kind: 'zone', zh: '湿雾区', facility: '喷雾+水碟', cells: 1, color: '#4B8CA8', colorName: '湖蓝', icon: 'ic-zone-water', editable: true,
        detail: '维持箱内湿度与饮水；喷雾避开观察窗电线位置。', tags: ['湿度', '可旋转'] },
      { kind: 'zone', zh: '躲避缝', facility: '树皮躲避处', cells: 1, color: '#9A7A58', colorName: '木褐', icon: 'ic-zone-hide', editable: true,
        detail: '给蜕皮与休息的个体提供隐蔽处；避免频繁打扰。', tags: ['休息', '可旋转'] },
      { kind: 'zone', zh: '观察窗', facility: '亚克力观察面', cells: 2, color: '#C39A3E', colorName: '琥珀', icon: 'ic-zone-view', editable: true,
        detail: '游客主要观察面；与补料/维护动线分开，减少开箱惊扰。', tags: ['观展面', '可旋转'] },
      { kind: 'empty', zh: '可布置空位', facility: '剩余空间', cells: 0, color: '#A4AA9B', colorName: '留白', icon: 'ic-zone-empty', editable: false,
        detail: '可布置空位：可继续添加枝条/叶片占位（展示演示，不改规则）。', tags: ['留白'] },
      { kind: 'path', zh: '补料动线', facility: '补料/维护通道', cells: 0, color: '#5C6B63', colorName: '墨绿', icon: 'ic-zone-path', editable: false,
        detail: '展箱员补叶、清理与维护通道；固定保留，与观察窗分开。', tags: ['固定', '不可移动'] }
    ]
  };
  const A3_DEFAULT_SPECIES = { land: 'ani_alpaca', aquarium: 'ani_aq_guppy', exhibit: 'ani_ex_stick' };
  const A3_CODEX_TAGS = {
    ani_alpaca: ['成群才良好', '需 4 邻景观', '入门招牌'],
    ani_aq_guppy: ['完整群照护', '水族员照护', '低日耗'],
    ani_ex_stick: ['完整群照护', '展箱员照护', '拟态小展']
  };

  function a3Preset(type) { return A3_PRESETS[type] || A3_PRESETS.land; }
  function a3Layout(g, uid) {
    if (!g.ui) g.ui = {};
    if (!g.ui.a3Layouts) g.ui.a3Layouts = {};
    let L = g.ui.a3Layouts[uid];
    if (!L || !Array.isArray(L.order) || L.order.length !== 7 || L.order.some(i => !Number.isInteger(i) || i < 0 || i > 6)) {
      L = { order: [0, 1, 2, 3, 4, 5, 6], removed: {}, rotated: {} };
      g.ui.a3Layouts[uid] = L;
    }
    if (!L.removed || typeof L.removed !== 'object') L.removed = {};
    if (!L.rotated || typeof L.rotated !== 'object') L.rotated = {};
    return L;
  }
  function a3IsDirty(L) {
    if (!L) return false;
    if (Object.keys(L.removed || {}).length || Object.keys(L.rotated || {}).length) return true;
    return (L.order || []).some((v, i) => v !== i);
  }
  function a3GetData(g, uid) {
    if (!g) return null;
    const b = g.buildings.find(x => x.uid === uid);
    if (!b) return null;
    const def = D.BUILDINGS[b.id];
    if (!def || !def.exhibitType) return null;
    const batches = g.animals.filter(a => a.buildingUid === uid);
    const speciesId = batches.length ? batches[0].speciesId : A3_DEFAULT_SPECIES[def.exhibitType];
    const sp = D.SPECIES[speciesId];
    const qty = batches.reduce((s, a) => s + a.qty, 0);
    const conn = E.computeConnectivity(g);
    const wl = E.computeWorkload(g, conn);
    const welfare = E.computeWelfare(g, conn, wl);
    const info = welfare.byBuilding[uid] || null;
    const st = E.buildingStatus(g, b, conn);
    const u = E.buildingUsage(g, uid);
    const roleId = def.exhibitType === 'land' ? 'wrk_keeper' : def.exhibitType === 'aquarium' ? 'wrk_aquarist' : 'wrk_exhibitry';
    const role = D.STAFF_ROLES[roleId];
    const L = a3Layout(g, uid);
    const preset = a3Preset(def.exhibitType);
    const total = def.w * def.h * 9;
    let occupied = 0;
    for (let i = 0; i < 7; i++) {
      const c = preset[L.order[i]];
      if (!c) continue;
      if (L.removed[c.idx != null ? c.idx : L.order[i]]) continue;
      occupied += c.cells || 0;
    }
    const remaining = Math.max(0, total - occupied);
    const roleCount = g.staff.filter(s => s.role === roleId).length;
    const vetCount = g.staff.filter(s => s.role === 'wrk_vet').length;
    let specialDaily = 0;
    let specialText = '无专项耗材';
    if (batches.length) {
      if (speciesId === 'ani_aq_guppy') { specialDaily = 6; specialText = '水质剂约 6G/缸/日'; }
      else if (speciesId === 'ani_ex_stick') { specialDaily = 3 * qty; specialText = `新鲜叶片约 3G/群/日 ×${qty} 群`; }
    } else if (def.exhibitType === 'aquarium') { specialText = '水质剂约 6G/缸/日（入馆后计）'; }
    else if (def.exhibitType === 'exhibit') { specialText = '新鲜叶片约 3G/群/日（入馆后计）'; }
    const dailyBase = batches.length ? sp.daily * qty : 0;
    const dailyCost = dailyBase + specialDaily;
    return {
      b, def, batches, sp, speciesId, qty, unitWord: sp.unitKind === 'group' ? '群' : '只',
      conn, wl, welfare, info, st, u, role, roleId, roleCount, vetCount, L, preset,
      total, occupied, remaining, specialDaily, specialText, dailyBase, dailyCost,
      isTarget: !batches.length
    };
  }
  function a3Current() {
    if (!App.a3) App.a3 = { uid: null, tab: 'a3-1', selectedSlot: 'climb', confirmIdx: null, swapFrom: null, expanded: false, rewardOpen: false, receipt: '点选一个功能分区查看占用与说明；布置编辑只改变展示，不改 完整版 规则和数值。' };
    return App.a3;
  }
  function a3Selected(d) {
    const a3 = a3Current();
    const slotIdx = Math.max(0, A3_SLOTS.findIndex(s => s.key === a3.selectedSlot));
    const slot = A3_SLOTS[slotIdx];
    const contentIdx = d.L.order[slotIdx];
    const content = d.preset[contentIdx];
    return {
      slotIdx, slot, contentIdx, content,
      removed: !!d.L.removed[contentIdx],
      rotated: !!d.L.rotated[contentIdx]
    };
  }
  function a3Status(d) {
    if (d.b.status !== 'done') return { cls: 'warn', text: '● 施工中' };
    if (!d.conn.connected.has(d.b.uid)) return { cls: 'warn', text: '● 未连通' };
    if (!d.batches.length) return { cls: 'muted', text: '● 空馆 · 待入住' };
    if (d.info && d.info.w < 50) return { cls: 'warn', text: '● 在展 · 需关注' };
    return { cls: 'ok', text: '● 在展中' };
  }
  function a3Open(uid) {
    const g = App.game;
    if (!g) return;
    const d = a3GetData(g, uid);
    if (!d) { showToast('该建筑不是展馆，暂无对象档案', 'warn'); return; }
    App.a3 = {
      uid, tab: 'a3-1', selectedSlot: 'climb', confirmIdx: null, swapFrom: null,
      expanded: false, rewardOpen: false,
      receipt: `已打开「${d.sp.name} · ${d.def.name}」布置编辑台：点选色块，在操作专区旋转 / 换位 / 撤下 / 还原。布置只改展示，不改规则与数值。`
    };
    if (App.screen !== 'a3') {
      const rt = routeInit();
      rt.stack.push(routeSnapshot());
      if (rt.stack.length > 24) rt.stack.shift();
    }
    App.screen = 'a3';
    App.overlay = null;
    App.pageEnter = true;
    renderAll();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }

  function renderA3() {
    const g = App.game;
    const a3 = a3Current();
    const d = a3GetData(g, a3.uid);
    if (!d) { App.screen = 'park'; return renderPark(); }
    const I = window.ZooIcons;
    const ico = (name, cls) => (I ? I.icon(name, cls) : '');
    const { b, def, sp, L, preset, role, info, st } = d;
    const status = a3Status(d);
    const sel = a3Selected(d);
    const content = sel.content;
    const isRemoved = sel.removed;
    const isRotated = sel.rotated;
    const dirty = a3IsDirty(L);
    const editable = !!content.editable && !isRemoved;
    const presets = preset;
    const selMeta = isRemoved ? '已撤下' : content.kind === 'empty' ? `余 ${d.remaining} 格` : content.kind === 'path' ? '固定通道' : `${content.cells} 格${isRotated ? ' · 已旋转' : ''}`;
    const selDesc = isRemoved
      ? '该分区已撤下：点「还原」可恢复全部默认布置，或选择其他分区继续查看。'
      : content.kind === 'empty'
        ? `可布置空位（余 ${d.remaining} 格）——撤下分区会增加空位；点选其他色块可旋转 / 换位 / 撤下。`
        : content.kind === 'path'
          ? content.detail
          : content.detail + (isRotated ? '（已旋转 90°：仅改变展示方向，占用格数与规则不变）' : '');
    const wName = def.exhibitType === 'land' ? '温控正常' : def.exhibitType === 'aquarium' ? '水质正常' : '温湿正常';
    const zoneCount = presets.filter(c => c.kind === 'zone' && !L.removed[presets.indexOf(c)]).length;
    const occupiedPct = Math.max(0, Math.min(100, Math.round(d.occupied / Math.max(1, d.total) * 100)));
    const swapMode = a3.confirmIdx == null && a3.swapFrom != null;
    const editStateText = dirty ? '布置态 · 已修改' : '布置态 · 可编辑';

    // 对象档案数据
    const goals = g.weekly && g.weekly.goals ? g.weekly.goals : {};
    const gDef = D.WEEKLY_GOALS.find(x => x.id === 'WG-04') || D.WEEKLY_GOALS[1];
    const gSt = goals['WG-04'] || { progress: 0, completed: false };
    const streak = Math.min(3, (g.weekly && g.weekly.wg04Streak) || 0);
    const goalText = a3Copy(gDef ? gDef.text : '全园在展动物最低福利 ≥ 70，连续保持 3 个经营日');
    const goalNext = gSt.completed ? '已领奖，本周不再重复发放。' : a3Copy(gDef ? gDef.next : '检查照护与景观。');
    const goalReward = a3Copy(gDef ? gDef.reward : '口碑 +2 · 贴纸 · 0 现金 0 保育点');

    const tabs = [
      { id: 'a3-1', label: '简介', icon: 'ic-tab-intro' },
      { id: 'a3-2', label: '习性', icon: 'ic-tab-habits' },
      { id: 'a3-3', label: '花费', icon: 'ic-tab-cost' },
      { id: 'a3-4', label: '图鉴', icon: 'ic-codex' }
    ];

    const zoneButtons = A3_SLOTS.map((s, idx) => {
      const ci = L.order[idx];
      const c = presets[ci];
      const rm = !!L.removed[ci];
      const rot = !!L.rotated[ci];
      const isSel = s.key === a3.selectedSlot;
      const swapSrc = swapMode && a3.swapFrom === s.key;
      const canSwap = c.editable && !rm;
      const cls = ['a3-zone', s.cls, isSel ? 'sel' : '', rm ? 'removed' : '', rot ? 'rotated' : '', swapSrc ? 'swap-src' : '', canSwap ? 'editable' : 'locked-zone'].filter(Boolean).join(' ');
      const meta = rm ? '已撤下' : c.kind === 'empty' ? `余 ${d.remaining} 格` : c.kind === 'path' ? '固定' : `${c.cells} 格`;
      return `<button class="${cls}" data-act="a3SelectZone" data-slot="${s.key}" aria-label="${esc(c.zh)} ${esc(meta)}" aria-pressed="${isSel ? 'true' : 'false'}">
        <span class="a3-z-ic">${ico(c.icon)}</span>
        <span class="a3-z-name">${esc(c.zh)}</span>
        <span class="a3-z-meta">${esc(meta)}</span>
      </button>`;
    }).join('');

    const legendDots = presets.map(c => `<span class="a3-legend-item"><i class="a3-legend-dot" style="background:${c.color}"></i>${esc(c.zh)}</span>`).join('');

    const warnings = info && info.warnings && info.warnings.length
      ? info.warnings.map(w => `⚠ ${esc(a3Copy(w))}`).join('；')
      : (d.isTarget ? '尚未放入动物：先建好展馆并到市场购买目标物种，运输 120 分钟后到园。' : '当前无福利警告。');
    const careTxt = info ? `${info.care}/15` : '—';
    const medTxt = info ? `${info.med}/10` : '—';

    // 习性行
    const socialText = sp.id === 'ani_alpaca' ? '2–4 只成群更佳（单只吸引 ×0.7）' : sp.id === 'ani_aq_guppy' ? '1 群 8 尾，1–5 群；完整群照护' : '1 群 5 只，1–2 群；完整群照护';
    const envText = def.exhibitType === 'land' ? '4-邻需有景观（林荫/花坛/遮阳），否则环境分 0' : def.exhibitType === 'aquarium' ? '水质剂约 6G/缸/日（完整版 直接计费）；需水族员照护' : '新鲜叶片约 3G/群/日（完整版 直接计费）；需展箱员照护';
    const habits = [
      ['社群', socialText],
      ['场馆', `${def.name}：容纳 ${def.capacity} ${sp.unitKind === 'group' ? '群' : '只'} · 观展 ${def.view} 人/日`],
      ['照护', `${role.name}（${role.wage}G/日）：在岗 ${d.roleCount} 人 · 当前照护 ${careTxt}`],
      ['医疗', `兽医在岗 ${d.vetCount} 人 · 当前巡检 ${medTxt}；缺兽医会拉低福利`],
      ['环境', envText],
      ['来源', `兜底价 ${sp.fallbackPrice}G / 单位 · 普通运输 120 模拟分钟`]
    ].map(([k, v]) => `<div class="a3-fact"><div class="a3-fact-key">${esc(k)}</div><div class="a3-fact-val">${esc(v)}</div></div>`).join('');

    // 花费行
    const transportNow = d.qty > 0 ? `${25 + 5 * d.qty}G（25 + 5×${d.qty} 单位）` : '25 + 5 × 交易单位';
    const costRows = [
      ['引进价', `兜底价 ${sp.fallbackPrice}G / 单位（卡价 ${sp.price}G）`],
      ['运输', transportNow],
      ['日基础', d.qty ? `${sp.daily}G × ${d.qty} = ${d.dailyBase}G/日` : `${sp.daily}G / 单位 / 日（入馆后起计）`],
      ['专项耗材', d.specialText + (d.specialDaily ? `（当前 ${d.specialDaily}G/日）` : '')],
      ['建筑维护', `${def.maint}G/日（建筑本体，完工起按分钟应计）`],
      ['普通合规移交', '请在「保护项目」中移交（项目物种需完成项目；保育点只作资格/认证，不兑现金）']
    ].map(([k, v]) => `<div class="a3-fact"><div class="a3-fact-key">${esc(k)}</div><div class="a3-fact-val">${esc(v)}</div></div>`).join('');

    const codexSeen = (g.codexSeen || []).includes(sp.id);
    const codexTags = (A3_CODEX_TAGS[sp.id] || []).map(t => `<span class="a3-tag-sm">${esc(t)}</span>`).join('');
    const themeStamps = [1, 2, 3, 4, 5].map(i => `<span class="a3-stamp" aria-label="科普主题 ${i} 未开放">${i}</span>`).join('');

    const stats = `
      <div class="a3-statwrap">
        <div class="a3-stat">
          <div class="a3-stat-label">吸引力</div>
          <div class="a3-stat-val">${ico('ic-zone-view')}${info ? info.attraction : 0}</div>
          <div class="a3-stat-sub">连通展区贡献</div>
        </div>
        <div class="a3-stat">
          <div class="a3-stat-label">日成本</div>
          <div class="a3-stat-val">${ico('ic-tab-cost')}${fmt(d.dailyCost)}G</div>
          <div class="a3-stat-sub">基础 ${fmt(d.dailyBase)} + 专项 ${fmt(d.specialDaily)}</div>
        </div>
        <div class="a3-stat">
          <div class="a3-stat-label">福利</div>
          <div class="a3-stat-val">${ico('ic-welfare')}${info ? info.w : '—'}</div>
          <div class="a3-stat-sub">满分 100</div>
        </div>
      </div>`;

    const extraRows = [
      ['容量占用', `${d.u.used} / ${def.capacity} ${sp.unitKind === 'group' ? '群' : '只'}${d.u.reserved ? `（在途预留 ${d.u.reserved}）` : ''}`],
      ['建筑占地 / 维护', `${def.w}×${def.h} 格 · ${def.maint}G/日`],
      ['照护 / 医疗', `${careTxt} / ${medTxt}（${role.name}、兽医）`],
      ['空间 / 社群 / 环境', info ? `${info.space}/20 · ${info.social}/15 · ${info.env}/15` : '—（尚无在展动物）'],
      ['4 邻景观格', def.exhibitType === 'land' ? (info ? `${info.scenery4} 格（需 ≥1）` : '—') : '不适用（非陆生栖地）'],
      ['观展容量', `${def.view} 人/日 · 今日已用 ${g.today.viewUsed[b.uid] || 0}`],
      ['位置与状态', `${def.name} · ${a3Copy(st.label)}`],
      ['图鉴 / 保育点', `已见 ${(g.codexSeen || []).length}/${(CAT.animals || []).length} · 保育点 ${g.cp || 0}（项目/认证产出，不兑现金）`]
    ].map(([k, v]) => `<div class="a3-extra-row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');

    const actionSheetRows = [
      { key: 'lineage', icon: 'ic-lineage', title: '看谱系', sub: '批次卡：' + sp.name + ' ×' + d.qty + ' ' + d.unitWord + '（只读，不做遗传）', lock: false },
      { key: 'pairing', icon: 'ic-pairing', title: '配对规划 · 10G 开窗', sub: '需照护等级 1 与成年健康条件', lock: true, badge: '未开放' },
      { key: 'move', icon: 'ic-move-habitat', title: '移馆', sub: '当前批次位置与迁移说明', lock: false },
      { key: 'transfer', icon: 'ic-transfer-reserve', title: '普通合规移交', sub: '保育点奖励仅正式版开放', lock: true, badge: '未开放' },
      { key: 'sell', icon: 'ic-sell', title: '出售 / 移出园区', sub: '当前版本不支持动物出售/个体谱系', lock: true, badge: '简化未开放' }
    ];

    const actionSheetContent = `
      <div class="a3-sheet-intro">对象：<b>${esc(sp.name)} ×${d.qty} ${esc(d.unitWord)}</b> · ${esc(def.name)}。点选后回执显示在操作专区；未开放项不会扣费。</div>
      <div class="a3-sheet-list">
        ${actionSheetRows.map(r => `<button class="a3-sheet-item ${r.lock ? 'locked' : ''}" data-act="a3SheetAction" data-key="${r.key}" aria-disabled="${r.lock ? 'true' : 'false'}">
          ${ico(r.icon)}
          <span class="a3-sheet-item-main">
            <span class="a3-sheet-item-title">${esc(r.title)} <span class="a3-sheet-badge ${r.lock ? '' : 'free'}">${r.lock ? esc(r.badge || '未开放') : '可用'}</span></span>
            <span class="a3-sheet-item-sub">${esc(r.sub)}</span>
          </span>
        </button>`).join('')}
      </div>`;

    const guideRows = presets.map(c => {
      const rm = false;
      return `<div class="a3-guide-row">
        <span class="a3-guide-swatch" style="background:${c.color}22;border-color:${c.color}">${ico(c.icon)}</span>
        <span class="a3-guide-main"><b>${esc(c.zh)}</b> · ${esc(c.facility)} · ${c.kind === 'path' ? '固定通道' : c.kind === 'empty' ? '留白区' : c.cells + ' 格'}<br><span class="muted">${esc(c.detail)}</span></span>
      </div>`;
    }).join('');

    const metricRows = (() => {
      const w = E.computeWelfare(g);
      const reserve = E.computeReserve(g);
      const seen = (g.codexSeen || []).length;
      return `
        <div class="a3-metric-row">${ico('ic-welfare')}<div class="a3-metric-main"><div class="a3-metric-label">在展最低福利</div><div class="a3-metric-sub">全园在展动物中最差的一个展馆；低于 70 会提示检查照护/景观。</div></div><div class="a3-metric-val">${w.minW != null ? w.minW : '—'}</div></div>
        <div class="a3-metric-row">${ico('ic-reserve')}<div class="a3-metric-main"><div class="a3-metric-label">3 日责任预留</div><div class="a3-metric-sub">工资/动物/维护/耗材未来 3 日估算；现金低于此值触发预警。</div></div><div class="a3-metric-val">${fmt(reserve)}G</div></div>
        <div class="a3-metric-row">${ico('ic-codex')}<div class="a3-metric-main"><div class="a3-metric-label">图鉴与科普主题</div><div class="a3-metric-sub">全量 146 物种图鉴；科普主题印章与拍照册为后续完整规则（当前提供项目/研究/资料库入口）。</div></div><div class="a3-metric-val">${seen}/${(CAT.animals || []).length}</div></div>`;
    })();

    if (App._a3Sheets) {
      App._a3Sheets.actions = actionSheetContent;
      App._a3Sheets.guide = guideRows;
      App._a3Sheets.metrics = metricRows;
    } else {
      App._a3Sheets = { actions: actionSheetContent, guide: guideRows, metrics: metricRows };
    }

    return `
      <div class="page a3-page">
        <div class="a3-topbar">
          <button class="btn small-btn" data-act="backToPark">${ico('ic-back')}<span>返回园区</span></button>
          <span class="a3-crumb">OBJECT ARCHIVE · 对象档案</span>
        </div>
        <div class="a3-hero">
          <div class="a3-kicker">布置编辑台</div>
          <h1>${esc(sp.name)} <span class="a3-latin">${esc(sp.en)}</span></h1>
          <p>
            <span class="a3-tag status-${status.cls}">${esc(status.text)}</span>
            <span class="a3-tag">${esc(def.name)}</span>
            <span class="a3-tag">${d.qty > 0 ? `在馆 ${d.qty} ${d.unitWord}` : '目标物种 · 尚未入馆'}</span>
            <span class="a3-tag">${esc(role.name)} ${d.roleCount} 人 · 兽医 ${d.vetCount} 人</span>
          </p>
        </div>

        <div class="a3-section-head">
          <span class="a3-sec-no">01</span>
          <h2>布局展示</h2>
          <span class="a3-section-sub">STUDIO VIEW · ${d.total} 格</span>
        </div>
        <div class="a3-card a3-studio-card">
          <div class="a3-studio-head">
            ${speciesImg(sp.id, 'a3-avatar')}
            <div class="a3-studio-meta">
              <b>${esc(sp.name)} · ${esc(def.name)}</b>
              <span class="small">${esc(capacityTextFriendly(def))}</span>
              <span class="small">${esc(a3Copy(def.desc))}</span>
              <span class="a3-size-chip">${def.w}×${def.h} 占地 · 内部展示 ${d.total} 格 · ${esc(wName)}</span>
            </div>
          </div>
          <div class="a3-plan-wrap">
            <div class="a3-plan-grid ${swapMode ? 'swap-mode' : ''}" role="group" aria-label="栖地布局色块">
              ${zoneButtons}
            </div>
          </div>
          <div class="a3-zone-detail">
            <i class="a3-dot" style="background:${content.color}"></i>
            <div class="a3-zone-detail-main">
              <div class="a3-zone-detail-title">${esc(content.zh)} <span class="small muted">· ${esc(selMeta)}</span> <span class="a3-tags">${content.tags.map(t => `<span class="a3-tag-sm">${esc(t)}</span>`).join('')}</span></div>
              <div class="a3-zone-detail-body">${esc(selDesc)}</div>
            </div>
          </div>
          <div class="a3-summary">
            <div class="a3-summary-line"><span>已占 <b>${d.occupied}</b> / ${d.total} 格 · 余 <b>${d.remaining}</b> 格</span><span class="small muted">${d.isTarget ? '目标物种布局' : '展示编辑 · 不改规则'}</span></div>
            <div class="a3-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${occupiedPct}"><i style="width:${occupiedPct}%"></i></div>
          </div>
          <div class="a3-checks">
            <span class="a3-check">${ico('ic-confirm')}动线分离</span>
            <span class="a3-check">${ico('ic-confirm')}${esc(wName)}</span>
            <span class="a3-check">${ico('ic-confirm')}分区 ${zoneCount} 个</span>
            <span class="a3-check">${ico('ic-zone-empty')}空位 ${d.remaining} 格</span>
          </div>
          <div class="a3-legend-row">
            <div class="a3-legend-items">${legendDots}</div>
            <button class="a3-legend-help" data-act="a3OpenSheet" data-sheet="guide">${ico('ic-legend-help')}<span>图例说明</span></button>
          </div>
        </div>

        <div class="a3-section-head">
          <span class="a3-sec-no">02</span>
          <h2>操作专区</h2>
          <span class="a3-section-sub">CONTEXT · 与选中色块联动</span>
        </div>
        <div class="a3-card a3-op-zone">
          <div class="a3-op-head">
            <div class="a3-op-title">${ico('ic-tools')}<span>操作专区</span></div>
            <div class="a3-op-pills">
              <span class="a3-pill">${esc(editStateText)}</span>
              <button class="a3-op-metrics-btn" data-act="a3OpenSheet" data-sheet="metrics" aria-label="更多指标">${ico('ic-metrics-more')}<span>更多指标</span></button>
            </div>
          </div>
          <div class="a3-sel-row">
            <i class="a3-dot" style="background:${content.color}"></i>
            <span>操作对象</span><b>${esc(content.zh)}</b>
            <span class="small muted">${esc(selMeta)} · ${content.kind === 'zone' ? '可编辑' : content.kind === 'empty' ? '留白' : '固定'}</span>
          </div>
          <div class="a3-group-label">布置工具</div>
          <div class="a3-edit-grid">
            <button class="a3-edit-btn" data-act="a3Edit" data-op="rotate" ${editable && !swapMode ? '' : 'disabled'} aria-label="旋转 90°">${ico('ic-edit-rotate')}<span>旋转 90°</span></button>
            <button class="a3-edit-btn ${swapMode && a3.swapFrom === a3.selectedSlot ? 'active' : ''}" data-act="a3Edit" data-op="move" ${editable && a3.confirmIdx == null ? '' : 'disabled'} aria-label="换位">${ico('ic-edit-move')}<span>${swapMode && a3.swapFrom === a3.selectedSlot ? '选目标格' : '换位'}</span></button>
            <button class="a3-edit-btn" data-act="a3Edit" data-op="remove" ${editable && !swapMode ? '' : 'disabled'} aria-label="撤下">${ico('ic-edit-remove')}<span>撤下</span></button>
            <button class="a3-edit-btn" data-act="a3Edit" data-op="undo" ${dirty ? '' : 'disabled'} aria-label="还原">${ico('ic-edit-undo')}<span>还原</span></button>
          </div>
          ${a3.confirmIdx != null ? `<div class="a3-confirm-bar">
            <div>确认撤下「${esc(content.zh)}」？占用 ${content.cells} 格将回到空位；规则不变，可之后点「还原」恢复。</div>
            <div class="a3-confirm-actions">
              <button class="btn small-btn" data-act="a3CancelRemove">${ico('ic-cancel')}<span>取消</span></button>
              <button class="btn small-btn danger" data-act="a3ConfirmRemove">${ico('ic-edit-remove')}<span>确认撤下</span></button>
            </div>
          </div>` : ''}
          <div class="a3-note">${swapMode ? `换位中：再点另一块可布置分区，与「${esc(content.zh)}」交换位置（占用合计不变）。` : !content.editable ? (isRemoved ? '该分区已撤下：可用「还原」恢复，其他分区仍可编辑。' : `「${esc(content.zh)}」是${content.kind === 'empty' ? '留白区' : '固定后勤动线'}，不可旋转 / 换位 / 撤下。`) : isRemoved ? '该分区已撤下：用「还原」恢复全部默认布置。' : '点选上方色块切换操作对象；旋转/换位/撤下只影响展示布局，不改引擎数值。'}</div>

          <div class="a3-group-label">照护与档案</div>
          <button class="btn primary a3-care-primary" data-act="a3Quick" data-which="go-care">${ico('ic-care-habitat')}<span>去栖地照护 · 定位回园区</span></button>
          <div class="a3-quick-grid">
            <button class="a3-quick-btn" data-act="a3Quick" data-which="care">${ico('ic-care-view')}<span>查看照护</span><span class="a3-quick-sub">${esc(role.name)} ${careTxt}</span></button>
            <button class="a3-quick-btn" data-act="a3Quick" data-which="supply">${ico('ic-inventory')}<span>补料/库存</span><span class="a3-quick-sub">${d.specialDaily ? d.specialDaily + 'G/日' : '见回执'}</span></button>
            <button class="a3-quick-btn locked" data-act="a3Quick" data-which="photo" aria-disabled="true">${ico('ic-camera')}<span>拍照</span><span class="a3-lock-tag">需照护等级 1</span></button>
            <button class="a3-quick-btn" data-act="a3Quick" data-which="codex">${ico('ic-codex')}<span>图鉴</span><span class="a3-quick-sub">${codexSeen ? '已记录' : '未记录'}</span></button>
          </div>
          <div class="a3-quick-reason">${ico('ic-camera')}<span>拍照与个体谱系/繁育为后续完整规则；合规移交请在「更多→保护项目」办理。</span></div>
          <button class="a3-more-btn" data-act="a3OpenSheet" data-sheet="actions">${ico('ic-more-actions')}<span>更多操作</span>${ico('ic-chevron-right')}</button>
          <div class="a3-receipt">
            <div class="a3-receipt-label">${ico('ic-tab-intro')}最近回执 · RECEIPT</div>
            <div>${esc(a3.receipt)}</div>
          </div>
        </div>

        <div class="a3-section-head">
          <span class="a3-sec-no">03</span>
          <h2>对象档案</h2>
          <span class="a3-section-sub">FIELD NOTE · ${esc(sp.en)}</span>
        </div>
        <div class="a3-card a3-profile-card">
          <div class="a3-profile-top">
            ${speciesImg(sp.id, 'a3-profile-avatar')}
            <div class="a3-profile-main">
              <div class="a3-profile-name">${esc(sp.name)} <span class="a3-latin">${esc(sp.en)}</span></div>
              <div class="a3-profile-meta">
                <span class="a3-tag status-${status.cls}">${esc(status.text)}</span>
                <span class="a3-tag-sm">${esc(def.name)}</span>
                <span class="a3-tag-sm">${esc(sp.unitKind === 'group' ? '群居批次卡' : '个体批次卡')}</span>
                <span class="a3-tag-sm">图鉴 ${codexSeen ? '已见' : '未见'}</span>
              </div>
            </div>
          </div>
          <div class="a3-tabs" role="tablist" aria-label="对象档案页签">
            ${tabs.map(t => `<button class="a3-tab ${a3.tab === t.id ? 'active' : ''}" role="tab" aria-selected="${a3.tab === t.id ? 'true' : 'false'}" data-act="a3Tab" data-target="${t.id}">${ico(t.icon)}<span>${t.label}</span></button>`).join('')}
          </div>
          <div class="a3-panel" id="a3-panel-1" role="tabpanel" ${a3.tab === 'a3-1' ? '' : 'hidden'}>
            <p>${esc(a3Copy(sp.desc))}</p>
            <div class="small muted">${esc(a3Copy(sp.requirements))}</div>
            <div class="a3-note">当前：${esc(a3Copy(st.label))} · ${esc(a3Copy(st.detail || ''))}${st.detail ? ' · ' : ''}${esc(capacityTextFriendly(def))}${info ? ` · 福利 ${info.w}/100` : ''}<br>${warnings}</div>
            <div class="small muted">档案说明：${esc(a3Copy(def.desc))}</div>
          </div>
          <div class="a3-panel" id="a3-panel-2" role="tabpanel" ${a3.tab === 'a3-2' ? '' : 'hidden'}>
            <div class="a3-facts">${habits}</div>
          </div>
          <div class="a3-panel" id="a3-panel-3" role="tabpanel" ${a3.tab === 'a3-3' ? '' : 'hidden'}>
            <div class="a3-facts">${costRows}</div>
            <div class="small muted">以上均为当前存档真实数值；兜底价与运输规则按全量简化版执行，本版不提供贷款/重整。</div>
          </div>
          <div class="a3-panel" id="a3-panel-4" role="tabpanel" ${a3.tab === 'a3-4' ? '' : 'hidden'}>
            <div class="row gap6 wrap">${codexTags}</div>
            <div class="a3-facts">
              <div class="a3-fact"><div class="a3-fact-key">图鉴记录</div><div class="a3-fact-val">${codexSeen ? '已记录（首次合格展示）' : '尚未记录：先在连通展区合格展示'}</div></div>
              <div class="a3-fact"><div class="a3-fact-key">当前批次</div><div class="a3-fact-val">${d.qty > 0 ? `${esc(sp.name)} ×${d.qty} ${esc(d.unitWord)}` : '尚未入馆'}</div></div>
              <div class="a3-fact"><div class="a3-fact-key">科普主题</div><div class="a3-fact-val"><div class="a3-stamps">${themeStamps}</div><span class="small muted">0/5 · 科普主题印章与拍照册为后续完整规则</span></div></div>
            </div>
            <div class="small muted">图鉴只做记录，不发钱/保育点；不添加抽卡、碎片或虚假奖励。</div>
          </div>
          ${stats}
          <button class="a3-expand-btn" data-act="a3Expand" aria-expanded="${a3.expanded ? 'true' : 'false'}">${ico('ic-expand-stats')}<span>${a3.expanded ? '收起完整数值' : '展开完整数值'}</span></button>
          <div class="a3-extra" ${a3.expanded ? '' : 'hidden'}>
            ${extraRows}
          </div>
          <div class="a3-goal">
            <div class="a3-goal-head">${ico('ic-tab-intro')}<span>本周观察目标 · ${esc(gDef ? gDef.name : '安心栖地')}</span></div>
            <div class="a3-goal-title">${goalText.replace('70', '<b>70</b>').replace('3 个经营日', '<b>' + streak + '/3</b> 个经营日')}</div>
            <div class="a3-goal-bar" role="progressbar" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${streak}"><i style="width:${Math.round(streak / 3 * 100)}%"></i></div>
            <div class="a3-goal-foot">
              <span>${gSt.completed ? '已完成 · 口碑 +2 与贴纸已发放' : `进度 ${streak}/3 日 · 下一步：${esc(goalNext)}`}</span>
              <button class="a3-goal-reward-btn" data-act="a3Reward" aria-expanded="${a3.rewardOpen ? 'true' : 'false'}">${ico('ic-gift-reward')}<span>${a3.rewardOpen ? '收起奖励' : '查看奖励'}</span></button>
            </div>
            <div class="a3-goal-reward-detail" ${a3.rewardOpen ? '' : 'hidden'}>
              <b>奖励</b>：${esc(goalReward)}。奖励不含现金与保育点，由引擎在日终结算；当前${gSt.completed ? '已完成' : `进度 ${streak}/3 日`}。${gSt.completed ? '' : '不提供额外抽奖或随机奖励。'}
            </div>
          </div>
        </div>
      </div>`;
  }

  function restoreOverlayFocus() {
    const prev = App._pendingFocusRestore;
    if (!prev) return;
    App._pendingFocusRestore = null;
    try {
      let target = prev;
      if (!target || !document.body.contains(target)) {
        target = null;
        if (prev && prev.dataset && prev.dataset.act) {
          const sel = prev.dataset.act === 'openAnimalDetail' && prev.dataset.species
            ? `[data-act="openAnimalDetail"][data-species="${prev.dataset.species}"]`
            : (prev.dataset.sceneAction
              ? `[data-scene-action="${prev.dataset.sceneAction}"]`
              : `[data-act="${prev.dataset.act}"]`);
          target = document.querySelector(sel);
        }
      }
      if ((!target || !document.body.contains(target)) && prev && prev.dataset && prev.dataset.act === 'openDemolish') {
        target = document.querySelector('#view [data-act="sceneSelectBuilding"]') || document.querySelector('#view [data-act="cellClick"]') || document.querySelector('#view button');
      }
      if (target && typeof target.focus === 'function' && document.body.contains(target)) target.focus({ preventScroll: true });
    } catch (e) { /* ignore */ }
  }
  function renderOverlay() {
    const el = $('overlay');
    if (!el) return;
    const ov = App.overlay;
    if (!ov) {
      if (App._overlayOpen) {
        App._overlayOpen = false;
        App._overlayHtml = '';
        App._pendingFocusRestore = App.overlayPrevFocus || null;
        App.overlayPrevFocus = null;
        document.body.classList.remove('overlay-open');
        el.innerHTML = '';
        el.classList.remove('show');
        const ve = document.getElementById('sceneViewEntry');
        if (ve) ve.setAttribute('aria-expanded', 'false');
        syncAudioMood();
      }
      refreshToastOcclusion();
      return;
    }
    const g = App.game;
    let html = '';
    let modalClosable = true;
    const modal = (title, body, foot, opts) => {
      const o = opts || {};
      if (o.closable === false) modalClosable = false;
      const role = o.alert ? 'alertdialog' : 'dialog';
      const desc = (o.alert || o.describedBy) ? ' aria-describedby="modalDesc"' : '';
      return `<div class="modal-backdrop ${o.bottom ? 'bottom-sheet' : ''}"><div class="modal ${o.cls || ''}${o.alert ? ' alert-modal' : ''}" role="${role}" aria-modal="true" aria-labelledby="modalTitle"${desc} tabindex="-1">
        <div class="modal-head"><h2 id="modalTitle">${title}</h2>${o.closable === false ? '' : `<button class="text-btn" data-act="closeOverlay" aria-label="关闭">✖</button>`}</div>
        <div class="modal-body" id="modalDesc">${body}</div>
        ${foot ? `<div class="modal-foot">${foot}</div>` : ''}
      </div></div>`;
    };
    switch (ov.type) {
      case 'newGame': {
        html = modal('🌱 开始新经营 · 确认', `
          <div class="confirm-box">
            <p>新档初始：<b>6000G / 口碑 40 / 保育点 0 / 8×8 主图 / 无员工无动物</b>；自然死亡默认关。</p>
            <p>进入 <b>Day 1 08:00、初始暂停</b>；首次确认后推荐 <b>4×</b>（可随时切回 1×/2×/暂停）。</p>
            <p>退出/切后台 <b>100% 冻结</b>，不补算离线时间；首日筹备闭园仅 09:00 前可选（闭园合法、不强制）。</p>
            ${g ? '<p class="amber-text">当前自动档会先进入“上一完整自动档备份”，手动槽 1–3 保留不动。</p>' : ''}
          </div>`, `
          <button class="btn" data-act="closeOverlay">✖ 取消</button>
          <button class="btn danger-solid" data-act="confirmNewGame">确认开始</button>`, { cls: 'confirm-modal', closable: false, alert: true, focusCancel: true });
        break;
      }
      case 'blueprintConfirm': {
        const chk = E.validateBlueprint(g);
        const rows = [
          ['铺路 8 格（石板路）', '80G'], ['首格改林荫大道', '30G'], ['建设洗手间', '60G'],
          ['建设餐饮店', '90G'], ['增设遮阳棚', '20G'], ['增设花坛', '15G']
        ];
        html = modal('🏗️ 采用 295G 推荐蓝图', `
          <div class="confirm-box">
            ${rows.map(([n, p]) => `<div class="row between"><span>${n}</span><b>${p}</b></div>`).join('')}
            <div class="row between total-row"><b>合计</b><b>295G</b></div>
            <p class="small muted">不建售票处（入口自助 30 人/日）；餐饮店与洗手间工期 240 模拟分钟，其余即时；从入口沿步道连通各建筑，建筑均紧邻连通道路。蓝图不含展馆与动物。</p>
            ${!chk.ok ? `<p class="danger-text">🚫 ${esc(playerCopy(chk.reason))}</p>` : ''}
          </div>`, `
          <button class="btn" data-act="closeOverlay">✖ 取消</button>
          <button class="btn primary" data-act="confirmBlueprint" ${chk.ok ? '' : 'disabled'}>✅ 采用蓝图 · 295G</button>`, { cls: 'confirm-modal' });
        break;
      }
      case 'orderConfirm': {
        const { speciesId, qty, targetUid } = ov;
        const chk = E.validateOrder(g, speciesId, qty, targetUid);
        const unlock = F ? F.canAcquire(g, D.SPECIES[speciesId]) : { ok: true, reasons: [] };
        const okAll = chk.ok && unlock.ok;
        const sp = D.SPECIES[speciesId];
        const b = g.buildings.find(x => x.uid === targetUid);
        const transit = sp.isRare ? 240 : 120;
        html = modal('🛒 确认下单', `
          <div class="confirm-box">
            <p><b>${sp.icon || ''} ${esc(sp.name)} ×${qty}${sp.unitWord || '只'}</b> → ${b ? esc(D.BUILDINGS[b.id].name) : '—'}</p>
            <div class="row between"><span>动物（兜底价 ×0.95）</span><b>${sp.fallbackPrice * qty}G</b></div>
            <div class="row between"><span>运输（25+5×${qty}）</span><b>${25 + 5 * qty}G</b></div>
            <div class="row between total-row"><b>合计（确认即扣）</b><b>${sp.fallbackPrice * qty + 25 + 5 * qty}G</b></div>
            <p class="small">健康证明：普通入园免检疫 · 运输 ${transit} 模拟分钟 · 预计 ${E.formatHM(g.totalMin + transit)} 到园；到园需清洁工或兽医 1 工时接收后入馆。</p>
            <p class="small muted">日基础 ${sp.daily * qty}G/日${sp.specialLabel ? ` · ${esc(playerCopy(sp.specialLabel))}` : ''}（到园起按分钟应计）${sp.isRare ? ' · 珍稀物种：确认时扣库存检疫耗材 ×1' : ''}。</p>
            ${!unlock.ok ? `<p class="danger-text">🔒 ${esc(playerCopy(unlock.reasons.join('；')))}</p>` : ''}
            ${!chk.ok ? `<p class="danger-text">🚫 ${esc(playerCopy(chk.reason))}</p>` : ''}
          </div>`, `
          <button class="btn" data-act="closeOverlay">✖ 取消</button>
          <button class="btn primary" data-act="confirmOrder" ${okAll ? '' : 'disabled'}>✅ 确认下单 · ${sp.fallbackPrice * qty + 25 + 5 * qty}G</button>`, { cls: 'confirm-modal' });
        break;
      }
      case 'demolishConfirm': {
        const info = E.demolishInfo(g, ov.uid);
        const b = g.buildings.find(x => x.uid === ov.uid);
        html = modal('🧹 拆除确认', `
          <div class="confirm-box">
            <p>拆除 <b>${b ? D.BUILDINGS[b.id].name : ''}</b>${info.ok ? `，按已投入 50% 退回 <b>${info.refund}G</b>（不可撤销）。` : '。'}</p>
            ${!info.ok ? `<p class="danger-text">🚫 ${esc(info.reason)}</p>` : '<p class="small muted">拆除后占地释放；有动物/待接收订单的展馆不可拆。</p>'}
          </div>`, `
          <button class="btn" data-act="closeOverlay">✖ 取消</button>
          <button class="btn danger-solid" data-act="confirmDemolish" ${info.ok ? '' : 'disabled'}>确认拆除</button>`, { closable: false, alert: true, focusCancel: true });
        break;
      }
      case 'dismissConfirm': {
        const s = g.staff.find(x => x.uid === ov.uid);
        html = modal('解雇确认', `
          <div class="confirm-box">
            <p>解雇 <b>${s ? D.STAFF_ROLES[s.role].name + ' ' + esc(s.name) : ''}</b>？已发生的工资照付；解雇后覆盖/照护/卫生可能立即出现缺口。</p>
          </div>`, `
          <button class="btn" data-act="closeOverlay">✖ 取消</button>
          <button class="btn danger" data-act="confirmDismiss">确认解雇</button>`, { closable: false });
        break;
      }
      case 'daySummary': {
        const sum = ov.pending ? g.pendingSummary : g.reports.find(r => r.id === ov.id);
        if (!sum) { html = modal('日终摘要', '<p>没有可显示的摘要。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`); break; }
        const isPending = ov.pending || (g.pendingSummary && g.pendingSummary.id === sum.id);
        const inc = sum.income, exp = sum.expense;
        html = modal(`📒 第 ${sum.day} 天 · 日终摘要`, `
          <div class="summary-box">
            <div class="summary-hero"><span>今日净额</span><b class="${sum.net >= 0 ? 'green-text' : 'danger-text'}">${signed(sum.net)}G</b></div>
            <div class="small muted">现金 ${fmt(sum.cashStart)}G → ${fmt(sum.cashEnd)}G · 已入园 ${sum.admitted} 人 · 平均满意 ${sum.sa != null ? sum.sa : '—'}（${sum.hiCount} 位离园）</div>
            <div class="summary-cols">
              <div>
                <b>收入 ${fmt(sum.incomeTotal)}G</b>
                <div class="small">门票 ${inc.ticket} · 餐饮 ${inc.food}<br>零售 ${inc.gift} · 捐赠 ${inc.donation}${inc.goods ? `<br>主题商品 ${inc.goods}` : ''}${inc.experience ? `<br>体验 ${inc.experience}` : ''}</div>
              </div>
              <div>
                <b>支出 ${fmt(sum.expenseTotal)}G</b>
                <div class="small">工资 ${exp.wage} · 动物 ${exp.animal} · 维护 ${exp.maint}<br>耗材 ${exp.supplies} · 餐成本 ${exp.foodCost} · 礼成本 ${exp.giftCost}<br>事故 ${exp.incident} · 建造 ${exp.build} · 购动物 ${exp.animals} · 运输 ${exp.transport}</div>
              </div>
            </div>
            <div class="small"><b>口碑</b>：${sum.repBefore} → ${sum.repAfter}（${sum.repDelta >= 0 ? '+' : ''}${sum.repDelta}）· ${esc(sum.repReason)}</div>
            <div class="small"><b>游客离园原因 TOP</b>：${sum.exitTop.length ? sum.exitTop.map(e => `${esc(e.reason)} ×${e.count}`).join('、') : '无游客入园'}</div>
            ${sum.refusedTicket || sum.refusedCap ? `<div class="small amber-text">未入园：票价被拒 ${sum.refusedTicket} 人 · 限流/容量被拒 ${sum.refusedCap} 人</div>` : ''}
            <div class="small muted">扣分项：${esc(E.topMissText(sum.miss || {}))} · 欠款 ${fmt(sum.debt)}G</div>
            ${sum.fullOps ? `<div class="small">全量日结：${sum.fullOps.goods.map(x => `${esc(x.name)}×${x.sold}（+${x.net}G）`).concat(sum.fullOps.experiences.map(x => `${esc(x.name)}×${x.sold}（+${x.net}G）`)).join('、') || '无商品/体验售出'}</div>` : ''}
            <div class="suggest-box"><b>明日建议</b><ul class="slim-list">${sum.suggestions.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
            ${sum.debt > 0 ? `<div class="small danger-text">⛔ 当前有欠款 ${fmt(sum.debt)}G（连续 ${sum.consecutiveDebtDays || 0} 日）。</div>` : ''}
          </div>`, isPending
          ? `<button class="btn primary full" data-act="continueAfterSummary">▶ 一键继续（原倍速）</button>`
          : `<button class="btn primary full" data-act="closeOverlay">关闭</button>`, { closable: !isPending, cls: 'summary-modal', alert: isPending });
        break;
      }
      case 'incident': {
        const inc = g.incident.pending;
        if (!inc) { html = modal('事故', '<p>没有待处理事故。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`); break; }
        const optMeta = {
          A: { name: '停业消毒+食材封存', fee: '20G', req: '需 ≥1 清洁工在岗', eff: '取消停用，挂接 240 模拟分钟清洁/消毒任务，验收后恢复（不早于 t+240）' },
          B: { name: '医务室救治+后厨复检', fee: '10G', req: '需已建且生效的医务室', eff: '取消停用并挂接 240 分钟修复（本版未开放医务室）' },
          C: { name: '停业整顿', fee: '0G', req: '无员工要求', eff: '停用 1 个营业日（至 t+1440 模拟分钟）后恢复' }
        };
        const opts = ['A', 'B', 'C'].map(k => {
          const av = E.incidentOptionAvailable(g, k);
          return `<div class="incident-option ${av.ok ? '' : 'disabled'}">
            <div class="row between gap6"><b>${k} · ${optMeta[k].name}</b><span class="price">${optMeta[k].fee}</span></div>
            <div class="small muted">${optMeta[k].req}</div>
            <div class="small">${optMeta[k].eff}</div>
            ${!av.ok ? `<div class="small danger-text">🚫 ${esc(av.reason)}</div>` : ''}
            <button class="btn small-btn ${av.ok ? 'primary' : ''}" data-act="chooseIncident" data-key="${k}" ${av.ok ? '' : 'disabled'}>选择 ${k}</button>
          </div>`;
        }).join('');
        const defAvail = E.incidentOptionAvailable(g, 'D');
        html = modal(`🍱 食物中毒 · 严重度 III`, `
          <div class="incident-box">
            <p><b>现场</b>：${inc.affectedGuests} 名游客餐后出现腹痛/呕吐（无血腥），已安排饮水休息；涉事 <b>${esc(inc.targetName)}</b> 已停业待处理。</p>
            <p class="small">触发：今日有游客 + 运营中餐饮店 + 卫生/洗手间未满或未建医务室。已扣：支出 <b>${inc.loss}G</b>、口碑 <b>−${inc.repLoss}</b>、秩序扣分 ${inc.orderPenalty}。事故冷却 ${D.INCIDENT_FOODPOISON.cooldownDays} 个营业日。</p>
            <div class="incident-options">${opts}</div>
            <div class="small amber-text">${esc(inc.defaultText)}</div>
            <button class="btn small-btn" data-act="chooseIncident" data-key="D" ${defAvail.ok ? '' : 'disabled'}>未选 / 按默认处理（停业 2 日）</button>
            <div class="small muted">选择后模拟仍保持暂停，回园区点「继续原倍速」才恢复；事故期间事故店收入为 0。</div>
          </div>`, '', { closable: false, cls: 'incident-modal' });
        break;
      }
      case 'receipt': {
        const recs = g.today.receipts || [];
        if (!recs.length) {
          html = modal('🧾 游客小票', `<div class="empty-card small">今日还没有游客入园。开园（09:00–18:00）且有在展动物后，这里会显示一位真实游客的消费明细。</div>`, `<button class="btn primary" data-act="closeOverlay">关闭</button>`);
          break;
        }
        const idx = ((App.receiptIdx % recs.length) + recs.length) % recs.length;
        const v = recs[idx];
        html = modal('🧾 真实游客小票', `
          <div class="receipt-box">
            <div class="row between gap6"><b>${v.groupIcon} ${esc(v.groupName)} · 第 ${v.seq} 位</b><span class="small muted">${E.formatHM(v.enteredAt)} 入园</span></div>
            <div class="receipt-line"><span>钱包（含票）</span><b>${v.walletStart}G</b></div>
            <div class="receipt-line"><span>门票</span><b>−${v.ticket}G</b></div>
            <div class="receipt-line"><span>餐饮</span><b>${v.food ? '−' + v.food + 'G' : '未消费'}</b></div>
            <div class="receipt-line"><span>零售（基础礼）</span><b>${v.gift ? '−' + v.gift + 'G' : '未消费'}</b></div>
            <div class="receipt-line"><span>捐赠</span><b>${v.donation ? '−' + v.donation + 'G' : '未捐赠'}</b></div>
            <div class="receipt-line total-row"><span>离园余额</span><b>${v.walletLeft}G</b></div>
            <div class="small">剩余时间格 ${v.slotsLeft} · 满意度 ${v.hi} · 离园原因：${esc(v.reason || '—')}${v.noShopReason ? ` · 没买礼品：${esc(v.noShopReason)}` : ''}</div>
            <div class="small muted">满意明细：${v.hiDetail.map(esc).join(' · ') || '无'}</div>
            <div class="small muted">只展示真实成交，不编造金额；当前小票 ${idx + 1}/${recs.length}。</div>
          </div>`, `
          <button class="btn" data-act="nextReceipt">🔄 换一位</button>
          <button class="btn primary" data-act="closeOverlay">关闭</button>`);
        break;
      }
      case 'help': {
        html = modal('📖 帮助 · 动物园派对完整版', `
          <div class="help-box">
            <section class="help-section" data-help-section="play">
              <h3>玩法</h3>
              <ul class="help-list">
                <li>第 1 天 08:00 初始暂停，推荐 4×；用 295 蓝图铺路、洗手间、餐饮、遮阳与花坛。</li>
                <li>招 1 饲养员 + 1 兽医 + 2 清洁工，再建适配展馆（小栖地 / 淡水群缸 / 昆虫展箱 / 鸟舍 / 水族馆等）。</li>
                <li>去市场从 146 种里筛选可引进动物，运输 120 分钟（稀有 / 珍稀 240 分钟）到园入馆，开园迎客。</li>
              </ul>
            </section>
            <section class="help-section" data-help-section="rules">
              <h3>核心规则</h3>
              <ul class="help-list">
                <li>预计客流受口碑、在展吸引、科普与派对加成、票价共同影响。</li>
                <li>游客消费按门票 → 餐饮 → 观展 → 零售 / 体验 → 捐赠流转。</li>
                <li>福利由空间、社群、环境、照护、医疗、健康六项构成；日终口碑按当日游客平均满意度结算。</li>
              </ul>
            </section>
            <section class="help-section" data-help-section="simulator">
              <h3>模拟器口径</h3>
              <ul class="help-list">
                <li>全量完整版 · 146 动物 / 47 建筑 / 11 岗位 / 6 客群 / 47 事故 / 13 设备 / 21 库存 / 11 商品 / 11 体验 / 9 捐赠 / 5 研究线 / 8 保护项目 / 12 观察目标 / 3 认证。</li>
              </ul>
            </section>
            <section class="help-section" data-help-section="system">
              <h3>系统入口</h3>
              <ul class="help-list">
                <li>图鉴：146 动物 + 在园批次 + 布置 / 档案；建造：47 建筑，7 类 + 升级。</li>
                <li>市场：146 动物可搜索 / 筛选，未解锁显示条件；更多 → 全量资料库（事故 / 设备 / 库存 / 商品 / 体验 / 捐赠 / 岗位 / 客群 / 保护区 / 认证），可查看并操作。</li>
                <li>研究（5 线：立项、工作点、研究记录）；保护项目（8 项：准备 / 移交 / 检疫 / 监测，奖励为保育点与口碑，0 现金）。</li>
                <li>派对与营销、员工 11 岗、商业门票、12 项本周观察目标。</li>
              </ul>
            </section>
            <section class="help-section" data-help-section="simplified">
              <h3>简化说明</h3>
              <ul class="help-list">
                <li>全量建筑容量按等级近似；建筑升级即时生效。</li>
                <li>研究自动每 60 分钟 1 工作点、每线每日最多 4 点；体验与商品在日终摘要后补算并写回。</li>
                <li>保护项目准备按每 60 分钟 1 工时由任一合格岗位在岗推进；繁育 / 谱系 / 遗传 / 完整疾病治疗 / 动物出售移交 / 野外摄影 / 员工培训与疲劳暂未开放（部分观察目标仅提供进度钩子或占位提示）；不提供医务室专项。</li>
                <li>保育点不可兑现金；不提供贷款 / 重整 / 账号联网。</li>
              </ul>
            </section>
            <section class="help-section" data-help-section="archive">
              <h3>存档</h3>
              <ul class="help-list">
                <li>本机自动槽（双缓冲保留上一完整档）+ 手动槽 1–3；导出完整 JSON（版本 + 完整性校验），导入先摘要确认，默认另存空手动槽；退出 / 切后台 100% 冻结，不补算离线。</li>
              </ul>
            </section>
          </div>`, `<button class="btn primary" data-act="closeOverlay">知道了</button>`);
        break;
      }
      case 'moreMetrics': {
        const w = E.computeWelfare(g);
        const ob = E.computeDailyObligations(g);
        const reserve = E.computeReserve(g);
        const dem = E.computeDemand(g, w);
        const diag = E.getDiagnosis(g);
        html = modal('⋯ 更多指标', `
          <div class="metrics-grid">
            ${tileInfo('现金', fmt(g.cash) + 'G', '责任预留 ' + fmt(reserve) + 'G')}
            ${tileInfo('预计今日客流', dem.D + ' 人', '已入园 ' + g.today.admitted)}
            ${tileInfo('今日平均满意', diag.sa != null ? diag.sa : '—', '离园 ' + g.today.hiCount + ' 人')}
            ${tileInfo('在展最低福利', w.minW != null ? w.minW : '—', '均值 ' + Math.round(w.avgW))}
            ${tileInfo('保育点', (g.cp || 0) + '', '项目/认证产出，不兑现金')}
            ${tileInfo('日责任', fmt(ob.total) + 'G', '工资/动物/维护/耗材')}
            ${tileInfo('自动暂停', (g.stats.autoPauseCountToday || 0) + ' 次', '今日 · 累计 ' + (g.stats.autoPauseCountTotal || 0))}
            ${tileInfo('首展/首客', g.stats.firstDisplayAt != null ? E.formatHM(g.stats.firstDisplayAt) : '—', g.stats.firstVisitorAt != null ? '首客 ' + E.formatHM(g.stats.firstVisitorAt) : '尚无首客')}
            ${tileInfo('图鉴/物种', (g.codexSeen || []).length + '/' + (CAT.animals || []).length, '全量图鉴已见')}
            ${tileInfo('研究/项目', Object.keys(g.full.research).filter(k => g.full.research[k].level > 0).length + ' 线 / ' + (g.full.counters.projectsDone || 0) + ' 项', '5 研究线 · 8 保护项目')}
            ${tileInfo('设备/库存', Object.keys(g.full.equipment.owned).length + ' 种 / ' + Object.keys(g.full.inventory.stock).length + ' 种', '13 设备 · 21 库存')}
          </div>`, `<button class="btn primary" data-act="closeOverlay">关闭</button>`);
        break;
      }
      case 'building': {
        const b = g.buildings.find(x => x.uid === ov.uid);
        if (!b) { html = modal('建筑', '<p>建筑不存在。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`); break; }
        const def = D.BUILDINGS[b.id];
        const conn = E.computeConnectivity(g);
        const st = E.buildingStatus(g, b, conn);
        const welfare = E.computeWelfare(g, conn);
        const info = welfare.byBuilding[b.uid];
        const u = E.buildingUsage(g, b.uid);
        const dm = E.demolishInfo(g, b.uid);
        const batches = g.animals.filter(a => a.buildingUid === b.uid);
        const bLv = sceneBuildingLevel(b);
        const bUp = sceneUpgradeable(def);
        html = modal(`${def.icon} ${def.name}`, `
          <div class="building-modal${bUp && bLv >= 2 ? ' lv-' + bLv : ''}"${bUp ? ` data-level="${bLv}"` : ''}>
            ${buildingImg(b.id, 'wide')}
            <div class="row between gap6"><span class="status-pill ${st.key}">${st.label}</span>${bUp && bLv >= 2 ? sceneLevelBadgeHtml(bLv, 'modal-lv-badge') : ''}<span class="small muted">位置：园区内 · ${esc(playerCopy(def.capacityText || ''))}</span></div>
            <div class="small">${esc(playerCopy(st.detail || ''))}</div>
            <div class="small">${esc(playerCopy(def.desc || ''))}</div>
            ${def.exhibitType ? `<div class="small">容量 ${u.used}/${def.capacity}（在途预留 ${u.reserved}）· 观展 ${def.view}/日 · 今日观展 ${g.today.viewUsed[b.uid] || 0}</div>` : ''}
            ${info ? `<div class="small">福利 <b>${info.w}</b> ${icon('welfare')}（空间 ${info.space}/20 · 社群 ${info.social}/15 · 环境 ${info.env}/15 · 照护 ${info.care}/15 · 医疗 ${info.med}/10 · 健康 10/10）${info.scenery4 != null ? ` · 4邻景观 ${info.scenery4}` : ''}</div>` : ''}
            ${info && info.warnings.length ? `<div class="small danger-text">${info.warnings.map(w => '⚠️ ' + esc(playerCopy(w))).join('<br>')}</div>` : ''}
            ${def.service ? `<div class="small">${esc(playerCopy(facilityStatusLine(g, b)))}</div>` : ''}
            ${batches.length ? `<div class="small">在馆动物：${batches.map(a => `${D.SPECIES[a.speciesId].name}×${a.qty}${D.SPECIES[a.speciesId].unitKind === 'group' ? '群' : '只'}`).join('、')}</div>` : ''}
            <div class="small muted">Lv${E.levelOf(b)} · 维护 ${E.maintOf(b)}G/日（Lv1/2/3）· 升级费 ${(def.upgradeCosts || []).join(' / ') || '无'} · 已投入 ${b.costPaid || 0}G${b.free ? '（初始免费）' : ''}</div>
            <div class="small">容量 ${E.capOf(b)} · 观展 ${E.viewOf(b)}${(def.unlockRaw ? ' · 解锁：' + esc(playerCopy(def.unlockRaw)) : '')}</div>
            <div class="row gap6 wrap">
              ${E.levelOf(b) < 3 && (def.upgradeCosts || [])[E.levelOf(b) - 1] != null ? `<button class="btn small-btn" data-act="upgradeBuilding" data-uid="${b.uid}" ${g.cash >= def.upgradeCosts[E.levelOf(b) - 1] ? '' : 'disabled'}>升级到 Lv${E.levelOf(b) + 1} · ${def.upgradeCosts[E.levelOf(b) - 1]}G</button>` : ''}
              ${def.exhibitType ? `<button class="btn primary small-btn" data-act="openA3" data-uid="${b.uid}">${I ? I.icon('ic-blueprint') : ''}<span>打开布置编辑台 / 对象档案</span></button>` : ''}
            </div>
            <button class="btn small-btn danger" data-act="openDemolish" data-uid="${b.uid}" ${dm.ok ? '' : 'disabled'}>🧹 拆除（退 ${dm.ok ? dm.refund : 0}G）</button>
            ${!dm.ok ? `<div class="small muted">🚫 ${esc(playerCopy(dm.reason))}</div>` : ''}
          </div>`, `<button class="btn primary" data-act="closeOverlay">关闭</button>`);
        break;
      }
      case 'overwriteManual': {
        const slot = ov.slot;
        html = modal(`覆盖手动槽 ${slot}？`, `
          <div class="confirm-box"><p>手动槽 ${slot} 已有存档：<b>${slotSummaryHtml(readSlot(MANUAL_KEYS[slot - 1]))}</b></p><p>覆盖后旧手动档将丢失（当前自动槽不受影响）。确认覆盖？</p></div>`, `
          <button class="btn" data-act="closeOverlay">✖ 取消</button>
          <button class="btn danger" data-act="confirmSaveManual" data-slot="${slot}">确认覆盖</button>`, { closable: false });
        break;
      }
      case 'manualLoadConfirm': {
        const slot = ov.slot;
        const res = readSlot(MANUAL_KEYS[slot - 1]);
        html = modal(`读取手动槽 ${slot}？`, `
          <div class="confirm-box"><p>${res && res.wrapper ? slotSummaryHtml(res) : '空槽'}</p><p class="amber-text">当前未保存到手动槽的进度将被替换（自动槽仍保留，当前自动档会按保存策略滚动）。</p></div>`, `
          <button class="btn" data-act="closeOverlay">✖ 取消</button>
          <button class="btn primary" data-act="confirmLoadManual" data-slot="${slot}">读取并暂停</button>`, { closable: false });
        break;
      }
      case 'manualClearConfirm': {
        html = modal(`清空手动槽 ${ov.slot}？`, `<div class="confirm-box"><p>将删除手动槽 ${ov.slot} 的本机存档，不可恢复；自动槽与其他手动槽不受影响。</p></div>`, `
          <button class="btn" data-act="closeOverlay">✖ 取消</button>
          <button class="btn danger" data-act="confirmClearManual" data-slot="${ov.slot}">确认清空</button>`, { closable: false });
        break;
      }
      case 'importConfirm': {
        const w = App.importWrapper;
        if (!w) { html = modal('导入', '<p>没有待导入文件。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`); break; }
        const s = w.summary || {};
        const manuals = MANUAL_KEYS.map(k => readSlot(k));
        const emptySlots = manuals.map((m, i) => (m && m.wrapper ? null : i + 1)).filter(Boolean);
        html = modal('📥 导入存档确认', `
          <div class="confirm-box">
            <p><b>文件校验通过</b>：${esc(w.format)} v${w.version} · 完整性 ${esc(w.checksum)}</p>
            <p>摘要：<b>第 ${s.day} 天 ${esc(s.time || '')} · 现金 ${fmt(s.cash)}G · 口碑 ${s.rep} · 欠款 ${fmt(s.debt || 0)}G · 动物 ${s.animals || 0} 批次 · 员工 ${s.staff || 0} 人</b></p>
            <p class="small muted">默认另存到空手动槽，不覆盖自动槽与旧档；载入后处于暂停状态。</p>
            ${emptySlots.length ? `<div class="import-actions">${emptySlots.map(n => `<button class="btn primary" data-act="importSaveSlot" data-slot="${n}">另存到空手动槽 ${n} 并载入</button>`).join('')}</div>` : '<p class="amber-text">手动槽 1–3 都已占用：请选择一个手动槽覆盖（需再次确认），或取消。</p>'}
            <div class="import-actions">${manuals.map((m, i) => m && m.wrapper ? `<button class="btn small-btn danger" data-act="importPickOverwrite" data-slot="${i + 1}">覆盖手动槽 ${i + 1}…（当前：第 ${m.wrapper.summary.day} 天）</button>` : '').join('')}</div>
            ${ov.overwriteSlot ? `<div class="danger-box"><p class="danger-text">⚠️ 即将覆盖手动槽 ${ov.overwriteSlot}：${slotSummaryHtml(readSlot(MANUAL_KEYS[ov.overwriteSlot - 1]))}</p><button class="btn danger" data-act="importConfirmOverwrite">确认覆盖手动槽 ${ov.overwriteSlot} 并载入</button></div>` : ''}
          </div>`, `<button class="btn" data-act="closeOverlay">✖ 取消（不导入）</button>`, { closable: false, cls: 'confirm-modal' });
        break;
      }
      case 'a3Actions': {
        if (!g) { html = modal('更多操作', '<p>请先开始游戏。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`); break; }
        const sheets = App._a3Sheets || {};
        html = modal('更多操作 · 对象档案', sheets.actions || '<p>请返回布置编辑台后重试。</p>', `<button class="btn primary full" data-act="closeOverlay">关闭</button>`, { bottom: true, cls: 'a3-sheet-modal' });
        break;
      }
      case 'a3Guide': {
        const sheet = (App._a3Sheets && App._a3Sheets.guide) || '<p>请返回布置编辑台后重试。</p>';
        html = modal('图例说明 · 功能分区', `<div class="a3-sheet-intro">色块 = 栖地内部功能分区（展示用编辑层，不改变引擎数值/规则）。</div>${sheet}<div class="a3-guide-rule"><b>布置规则</b>：动线分离（后勤动线固定保留，不穿过观景面）；旋转只改变展示方向；换位交换两块可布置分区的内容，占用合计不变；撤下分区会增加空位，可点「还原」恢复默认。</div>`, `<button class="btn primary full" data-act="closeOverlay">关闭</button>`, { bottom: true, cls: 'a3-sheet-modal' });
        break;
      }
      case 'a3Metrics': {
        if (!g) { html = modal('更多指标', '<p>请先开始游戏。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`); break; }
        const sheet = (App._a3Sheets && App._a3Sheets.metrics) || '<p>请返回布置编辑台后重试。</p>';
        html = modal('更多指标 · 全园', `<div class="a3-sheet-intro">以下为当前存档真实计算结果；全量版：保育点由保护项目/认证体系产出，不兑现金。</div>${sheet}`, `<button class="btn primary full" data-act="closeOverlay">关闭</button>`, { bottom: true, cls: 'a3-sheet-modal' });
        break;
      }
      case 'animalDetail': {
        const sp = D.SPECIES[ov.speciesId];
        if (!sp) { html = modal('动物档案', '<p>物种不存在。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`); break; }
        const owned = g.animals.filter(a => a.speciesId === sp.id);
        const lock = F ? F.canAcquire(g, sp) : { ok: true, reasons: [] };
        const proj = sp.projectId ? (CAT.projects || []).find(p => p.id === sp.projectId) : null;
        const bldNames = (sp.buildings || []).map(id => (D.BUILDINGS[id] || {}).name || playerCopy(id));
        const incNames = (sp.incidents || []).map(id => { const it = (CAT.incidents || []).find(x => x.id === id); return it ? it.name : playerCopy(id); });
        const research = (CAT.research || []).find(r => r.id === sp.researchLine);
        const researchName = research ? research.name : '';
        html = modal(`${sp.icon || ''} ${esc(sp.name)} · 图鉴档案`, `
          <div class="animal-detail">
            ${assetImg(sp.image, sp.name, sp.name, 'wide')}
            <div class="row gap6 wrap"><span class="badge ${rarityCls(sp.rarity)}">${rarityName(sp.rarity)}</span><span class="badge">${esc(exhibitTypeName(sp.exhibitType))}</span><span class="badge">${esc(playerCopy(sp.section || ''))}</span>${(g.codexSeen || []).includes(sp.id) ? '<span class="badge ok">图鉴已见</span>' : ''}${owned.length ? '<span class="badge ok">在园</span>' : ''}</div>
            <div class="small muted">${esc(sp.en || '')} · 类别：${esc(exhibitTypeName(sp.exhibitType))}${researchName ? ` · 研究线：${esc(researchName)}` : ''}${sp.district ? ' · 保护区物种' : ''}${sp.engineShy ? ' · 羞怯' : ''}</div>
            <div class="small">${esc(playerCopy(sp.role || sp.desc || ''))}</div>
            <div class="detail-grid">
              <div><span class="muted">卡价</span><b>${sp.price}G</b></div>
              <div><span class="muted">兜底价</span><b>${sp.fallbackPrice}G</b></div>
              <div><span class="muted">日基础费</span><b>${sp.daily}G/日</b></div>
              <div><span class="muted">吸引力</span><b>${sp.attraction}/单位</b></div>
              <div><span class="muted">交易单位</span><b>${esc(sp.unitWord || sp.unitLabel || '只')}</b></div>
              <div><span class="muted">每日限购</span><b>${sp.maxDaily || 2} 单位</b></div>
              <div><span class="muted">群体</span><b>${Math.min(sp.groupMin || 1, sp.groupMax || 1)}–${sp.groupMax || 1}</b></div>
              <div><span class="muted">保护贡献</span><b>+${sp.transferCP || 0}</b></div>
            </div>
            ${sp.specialLabel ? `<div class="small">专项耗材：${esc(playerCopy(sp.specialLabel))}（${sp.specialDaily || 0}G/日）</div>` : ''}
            <div class="small"><b>栖地要求</b>：${esc(playerCopy(sp.housing || '—'))}${bldNames.length ? ` · 可住：${esc(playerCopy(bldNames.join(' / ')))}` : ''}</div>
            <div class="small"><b>混养/社群</b>：${esc(playerCopy(sp.compatibility || '—'))} · 推荐群 ${Math.min(sp.groupMin || 1, sp.groupMax || 1)}–${sp.groupMax || 1}</div>
            <div class="small"><b>福利要点</b>：${esc(playerCopy(sp.welfare || '—'))}</div>
            <div class="small"><b>繁育</b>：${esc(playerCopy(sp.breeding || '—'))}</div>
            <div class="small"><b>关联事故</b>：${esc(playerCopy(incNames.join('、') || '—'))}</div>
            <div class="small"><b>出售/移交</b>：${esc(playerCopy(sp.saleRaw || '—'))}</div>
            <div class="small"><b>优势/短板</b>：${esc(playerCopy(sp.pros || '—'))}</div>
            <div class="small"><b>解锁</b>：${esc(playerCopy(sp.unlockRaw || '初始'))}${lock.ok ? ' <span class="green-text">✅ 当前可引进</span>' : ` <span class="danger-text">🔒 ${esc(playerCopy(lock.reasons.join('；')))}</span>`}</div>
            ${proj ? `<div class="small amber-text">项目物种：${esc(playerCopy(proj.name))}（${proj.minQty}–${proj.maxQty} 只/群；完成项目可取得项目身份）</div>` : ''}
            ${owned.length ? `<div class="small green-text">在园批次：${owned.map(a => { const b = g.buildings.find(x => x.uid === a.buildingUid); return `${b ? D.BUILDINGS[b.id].name : '?'} ×${a.qty}`; }).join('、')}</div>` : ''}
          </div>`, `
          ${owned.length ? `<button class="btn" data-act="openA3" data-uid="${owned[0].buildingUid}">${I ? I.icon('ic-blueprint') : ''}<span>打开布置/档案</span></button>` : ''}
          <button class="btn" data-act="gotoMarketSpecies" data-species="${ov.speciesId}">🏷️ 去市场筛选</button>
          <button class="btn primary" data-act="closeOverlay">关闭</button>`);
        break;
      }
      case 'worldDetail': {
        const kind = ov.kind, id = ov.id;
        const tabMeta = WORLD_TABS.find(t => t.id === kind);
        const obj = tabMeta ? (tabMeta.list() || []).find(x => x.id === id) : null;
        if (!obj) { html = modal('资料详情', '<p>条目不存在。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`); break; }
        const f = F ? F.ensureFull(g) : null;
        let detail = '', actions = '';
        if (kind === 'incidents') {
          detail = `<div class="small"><b>严重度</b>：${esc(obj.severity)} · 分类：${esc(obj.category || '—')} · 自动暂停档：${esc(autoPauseTierName(obj.autoPauseTier))} · 冷却 ${obj.cooldown || '—'} 营业日</div>
            <div class="small">触发概率 ${obj.p0} · 即时损失 ${obj.loss || 0}G · 口碑 −${obj.repLoss || 0} · 秩序扣分 ${obj.orderPenalty || 0} · 福利 −${obj.welfareLoss || 0} · 默认停用 ${Math.round((obj.defaultStopMin || 0) / 1440)} 日</div>
            ${obj.diseaseTag ? '<div class="small amber-text">疾病线事故：疾病研究 Lv3 时概率 ×0.7。</div>' : ''}
            <div class="small"><b>玩家可见提示</b>：${esc(playerCopy(obj.playerText || '—'))}</div>
            <div class="incident-options">${(obj.options || []).map(o => `<div class="incident-option"><div class="row between gap6"><b>${esc(o.key)} · ${esc(o.name || '')}</b><span class="price">${o.fee != null ? o.fee + 'G' : '—'}</span></div><div class="small muted">${esc(playerCopy(o.eff || o.note || ''))}</div></div>`).join('')}</div>
            <div class="small muted">默认处置：停用 ${Math.round((obj.defaultStopMin || 0) / 1440)} 日（不选或全不可用）。同一事故只 1 起；同一目标停用取最晚结束。</div>`;
          actions = `<button class="btn primary" data-act="triggerWorldIncident" data-id="${esc(obj.id)}">⚠️ 演示触发（按规则结算）</button>`;
        } else if (kind === 'equipment') {
          detail = `<div class="small"><b>价格</b>：${obj.cost}G/台 · 已拥有 ×${f.equipment.owned[obj.id] || 0}</div><div class="small">${esc(playerCopy(obj.desc || ''))}</div>`;
          actions = `<button class="btn primary" data-act="buyEquipment" data-id="${esc(obj.id)}" data-qty="1">购买 1 台 · ${obj.cost}G</button>`;
        } else if (kind === 'items') {
          detail = `<div class="small"><b>价格</b>：${obj.cost}G/${esc(playerCopy(obj.unit || '份'))} · 当前库存 ${f.inventory.stock[obj.id] || 0}</div><div class="small">${esc(playerCopy(obj.desc || ''))}</div>${(obj.animals || []).length ? `<div class="small muted">关联动物：${esc((obj.animals || []).map(a => (D.SPECIES[a] || {}).name || a).join('、'))}</div>` : ''}`;
          actions = `<button class="btn primary" data-act="buyItem" data-id="${esc(obj.id)}" data-qty="1">购买 1 · ${obj.cost}G</button><button class="btn" data-act="buyItem" data-id="${esc(obj.id)}" data-qty="5">购买 5 · ${obj.cost * 5}G</button>`;
        } else if (kind === 'goods') {
          detail = `<div class="small"><b>进价</b> ${obj.cost}G · <b>售价</b> ${obj.price}G · 毛利 ${obj.margin}G · 库存 ${f.goods.stock[obj.id] || 0} · ${f.goods.listed[obj.id] ? '已上架' : '未上架'}</div><div class="small">客群偏好：${esc(Object.keys(obj.pref || {}).map(k => `${((D.GUEST_GROUPS.find(x => x.id === ('vst_' + k) || x.id === k) || {}).name || k)} ${Math.round(obj.pref[k] * 100)}%`).join(' · '))}</div>`;
          actions = `<button class="btn primary" data-act="buyGoods" data-id="${esc(obj.id)}" data-qty="5">采购 5 件 · ${obj.cost * 5}G</button><button class="btn" data-act="toggleGoods" data-id="${esc(obj.id)}">${f.goods.listed[obj.id] ? '下架' : '上架销售'}</button>`;
        } else if (kind === 'experiences') {
          detail = `<div class="small"><b>票价</b> ${obj.price}G · 成本 ${obj.unitCost}G · 容量 ${obj.cap}/日 · ${f.experiences.open[obj.id] ? '已开启' : '未开启'}</div><div class="small">前置：${esc(playerCopy(obj.require || '—'))}</div><div class="small muted">${esc(playerCopy(obj.notes || ''))}</div><div class="small">结算：${esc(Object.keys(obj.rates || {}).map(k => `${((D.GUEST_GROUPS.find(x => x.id === k || x.id === 'vst_' + k) || {}).name || k)} ${Math.round(obj.rates[k] * 100)}%`).join(' · '))}</div>`;
          actions = `<button class="btn primary" data-act="toggleExperience" data-id="${esc(obj.id)}">${f.experiences.open[obj.id] ? '关闭体验' : '开启体验（日结结算）'}</button>`;
        } else if (kind === 'donations') {
          detail = `<div class="small"><b>捐赠</b> ${obj.amount}G/人/次 · 当前：${f.donations.preferred === obj.id ? '✅ 定向选中' : '未定向'}</div><div class="small">${esc(playerCopy(obj.desc || ''))}</div>`;
          actions = `<button class="btn primary" data-act="setDonationPreference" data-id="${esc(obj.id)}">设为定向捐赠</button>`;
        } else if (kind === 'staff') {
          const cnt = g.staff.filter(s => s.role === obj.id).length;
          detail = `<div class="small"><b>日薪</b> ${obj.wage}G/日 · 在岗 ×${cnt} · 初级 ${obj.wu} 工时/日 · 覆盖 ${obj.cover || '—'}</div><div class="small">职责：${esc(playerCopy(obj.duty || ''))}</div><div class="small">缺岗影响：${esc(playerCopy(obj.lack || '—'))}</div><div class="small muted">专长：${esc(playerCopy((obj.specialties || []).join('、') || '—'))}</div>`;
          actions = `<button class="btn primary" data-act="hireStaff" data-role="${esc(obj.id)}">招聘 1 名（0G，${obj.wage}G/日）</button>`;
        } else if (kind === 'guests') {
          detail = `<div class="small">占比 ${Math.round((obj.share || 0) * 100)}% · 钱包 ${obj.wallet}G · 入园格数 ${obj.slots} · 餐饮 ${Math.round((obj.foodRate || 0) * 100)}% · 礼品 ${Math.round((obj.giftRate || 0) * 100)}%</div><div class="small">${esc(playerCopy(obj.pref || ''))}</div><div class="small muted">派对参与率 ${Math.round((obj.partyRate || 0) * 100)}% · 导览参与率 ${Math.round((obj.tourRate || 0) * 100)}%${obj.wish ? ' · 心愿物种 ' + esc((D.SPECIES[obj.wish] || {}).name || obj.wish) : ''}</div>`;
        } else if (kind === 'rsv') {
          const lv = (f.reserve.modules[obj.id] && f.reserve.modules[obj.id].level) || 0;
          detail = `<div class="small">当前等级 Lv${lv} · ${obj.costByLevel ? 'Lv1/2/3 造价 ' + obj.costByLevel.join(' / ') + 'G' : '造价 ' + obj.cost + 'G'} · 维护 ${(obj.maintenanceByLevel || []).join('/') || '—'}G/日</div><div class="small">${esc(playerCopy(obj.desc || ''))}</div>`;
          if (obj.id === 'rsv_outpost_station') {
            actions = lv >= 3 ? '<span class="badge ok">已满级</span>' : `<button class="btn primary" data-act="buyRsv" data-id="${obj.id}">${lv === 0 ? '建造' : '升级到 Lv' + (lv + 1)} · ${obj.costByLevel[lv]}G</button>`;
          } else actions = lv >= 1 ? '<span class="badge ok">已拥有</span>' : `<button class="btn primary" data-act="buyRsv" data-id="${obj.id}">建造 · ${obj.cost}G</button>`;
        } else if (kind === 'certifications') {
          const done = !!f.reserve.certifications[obj.id];
          detail = `<div class="small"><b>消耗</b> ${obj.cp} 保育点 · 前置：${esc(playerCopy(obj.req || '—'))}</div><div class="small">效果：${esc(playerCopy(obj.effect || ''))}</div>`;
          actions = done ? '<span class="badge ok">已认证</span>' : `<button class="btn primary" data-act="certifyRsv" data-id="${esc(obj.id)}">申请认证 · ${obj.cp} 保育点</button>`;
        }
        html = modal(`${esc(obj.icon || '📦')} ${esc(playerCopy(obj.name || obj.id))}`, `
          <div class="world-detail">${detail}</div>`, `
          ${actions}<button class="btn primary" data-act="closeOverlay">关闭</button>`);
        break;
      }
      case 'fullIncident': {
        const pend = g.full && g.full.incidents ? g.full.incidents.pending : null;
        if (!pend) { html = modal('事故', '<p>没有待处理事故。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`); break; }
        const optMeta = {
          A: '现场应急（取消停用，挂接 240 分钟修复）', B: '专业处置（按选项费用，取消停用 240 分钟）', C: '保守处置（停用 1 个营业日）'
        };
        const opts = ['A', 'B', 'C'].map(k => {
          const opt = (pend.options || []).find(o => o.key === k) || { key: k, name: k, fee: 0 };
          const av = F.fullOptionAvailable(g, k);
          return `<div class="incident-option ${av.ok ? '' : 'disabled'}">
            <div class="row between gap6"><b>${k} · ${esc(opt.name || optMeta[k])}</b><span class="price">${opt.fee || 0}G</span></div>
            <div class="small muted">${optMeta[k]}${opt.note ? ' · ' + esc(opt.note) : ''}</div>
            ${!av.ok ? `<div class="small danger-text">🚫 ${esc(av.reason)}</div>` : ''}
            <button class="btn small-btn ${av.ok ? 'primary' : ''}" data-act="resolveFullIncident" data-key="${k}" ${av.ok ? '' : 'disabled'}>选择 ${k}</button>
          </div>`;
        }).join('');
        const defAvail = F.fullOptionAvailable(g, 'D');
        html = modal(`⚠️ ${esc(pend.name)} · 严重度 ${esc(pend.severity)}`, `
          <div class="incident-box">
            <p><b>现场</b>：目标 <b>${esc(pend.targetName)}</b> 已触发「${esc(pend.name)}」。即时已扣：损失 <b>${pend.loss || 0}G</b>、口碑 <b>−${pend.repLoss || 0}</b>${pend.orderPenalty ? '、秩序扣分 ' + pend.orderPenalty : ''}${pend.welfareLoss ? '、福利 −' + pend.welfareLoss : ''}。</p>
            <p class="small muted">${esc(pend.playerText || pend.rawText || '')}</p>
            <div class="incident-options">${opts}</div>
            <div class="small amber-text">不选 / 全不可用 → 默认停用 ${Math.round((pend.defaultStopMin || 1440) / 1440)} 日；选项 A/B 挂接 240 模拟分钟，C 停用 1 营业日。</div>
            <button class="btn small-btn" data-act="resolveFullIncident" data-key="D" ${defAvail.ok ? '' : 'disabled'}>未选 / 默认处置（停用 ${Math.round((pend.defaultStopMin || 1440) / 1440)} 日）</button>
            <div class="small muted">事故处理期间模拟保持暂停，处理后可回园区点继续。</div>
          </div>`, '', { closable: false, cls: 'incident-modal' });
        break;
      }
      case 'viewSwitch': {
        const cur = ['scene', 'grid', 'slots'].includes(App.mapMode) ? App.mapMode : 'scene';
        const opts = [
          { mode: 'scene', label: '🏞️ 场景' },
          { mode: 'grid', label: '🗺️ 网格' },
          { mode: 'slots', label: '🗂️ 槽位卡' }
        ].map(o => `<button class="btn view-switch-opt ${cur === o.mode ? 'primary is-on' : ''}" data-act="setMapView" data-mode="${o.mode}" aria-pressed="${cur === o.mode ? 'true' : 'false'}">${o.label}</button>`).join('');
        html = modal('切换视图', `<div class="view-switch-list" role="group" aria-label="园区视图切换">${opts}</div>`, '', { cls: 'view-switch-modal' });
        break;
      }
      default:
        html = modal('提示', '<p>未知操作。</p>', `<button class="btn primary" data-act="closeOverlay">关闭</button>`);
    }
    const wasOpen = !!App._overlayOpen;
    if (wasOpen && App._overlayHtml === html) return;
    if (!wasOpen) App.overlayPrevFocus = App._lastActionEl || document.activeElement || null;
    App._overlayHtml = html;
    App._overlayOpen = true;
    App._modalClosable = modalClosable && ov.closable !== false;
    el.innerHTML = html;
    el.classList.add('show');
    if (I) I.enhance(el);
    document.body.classList.add('overlay-open');
    syncAudioMood();
    refreshToastOcclusion();
    const modalEl = el.querySelector('.modal');
    const focusSel = (ov.type === 'newGame' || ov.type === 'demolishConfirm') ? '.modal-foot [data-act="closeOverlay"]' : null;
    const focusTarget = focusSel ? el.querySelector(focusSel) : null;
    if (focusTarget) {
      try { focusTarget.focus({ preventScroll: true }); } catch (e) { try { focusTarget.focus(); } catch (e2) {} }
    } else if (modalEl && (!wasOpen || !modalEl.contains(document.activeElement))) {
      try { modalEl.focus({ preventScroll: true }); } catch (e) { try { modalEl.focus(); } catch (e2) {} }
    }
  }

  // ---------- 整页渲染 ----------
  function renderView(opts) {
    const live = !!(opts && opts.live);
    const el = $('view');
    if (!el) return;
    const inScene = !!(App.game && App.screen === 'park' && App.mapMode === 'scene');
    if (!inScene && App.scene && App.scene.domMounted) cleanupSceneAll(true);
    let html = '';
    if (!App.game || App.screen === 'start') {
      html = renderStartPage();
    } else {
      switch (App.screen) {
        case 'park': html = renderPark(); break;
        case 'build': html = renderBuild(); break;
        case 'animals': html = renderAnimals(); break;
        case 'market': html = renderMarket(); break;
        case 'orders': html = renderOrders(); break;
        case 'staff': html = renderStaff(); break;
        case 'business': html = renderBusiness(); break;
        case 'manage': html = renderManage(); break;
        case 'more': html = renderMore(); break;
        case 'world': html = renderWorld(); break;
        case 'research': html = renderResearch(); break;
        case 'projects': html = renderProjects(); break;
        case 'party': html = renderParty(); break;
        case 'a3': html = renderA3(); break;
        default: html = renderPark();
      }
    }
    // tick 局部更新：同屏且已有 .page 时用轻量 morph，保留 focus/details/滚动，不重播页面动画
    if (live && App.game && App._viewScreen === App.screen && !inScene && el.querySelector('.page')) {
      if (App._viewRawHtml !== html) {
        App._viewRawHtml = html;
        morphHtmlInto(el, html);
        if (I) I.enhance(el);
      }
      document.body.classList.toggle('scene-park', false);
      refreshToastOcclusion();
      return;
    }
    el.innerHTML = html;
    App._viewScreen = App.screen;
    App._viewRawHtml = html;
    if (I) I.enhance(el);
    document.body.classList.toggle('scene-park', inScene);
    if (inScene) mountSceneAfterRender(App.game);
    if (App.pageEnter && !inScene) {
      const page = el.querySelector('.page');
      if (page) page.classList.add('page-enter');
      App.pageEnter = false;
    } else if (App.pageEnter && inScene) {
      App.pageEnter = false;
    }
    refreshToastOcclusion();
  }
  function renderAll() {
    renderTopbar();
    renderView();
    renderNav();
    renderOverlay();
    restoreOverlayFocus();
    syncAudioMood();
    document.body.classList.toggle('in-game', !!App.game && App.screen !== 'start');
    document.body.classList.toggle('pure-text', !!(App.game && App.game.pureText));
    refreshToastOcclusion();
    App.dirty = false;
  }

  // ---------- 操作处理 ----------
  function pauseForPlanningIfRunning() {
    const g = App.game;
    if (!g) return;
    if (!g.paused) {
      g.prevSpeed = g.speed;
      E.pauseFor(g, 'planning');
    } else if (!['incident', 'day_summary', 'incident_resolved'].includes(g.pauseReason)) {
      g.pauseReason = 'planning';
    }
  }

  function doSaveManual(slot) {
    const g = App.game;
    if (!g) return;
    const wrapper = E.buildWrapper(g, nowIso());
    const ok = safeSetRaw(MANUAL_KEYS[slot - 1], JSON.stringify(wrapper));
    if (ok) { showToast(`💾 已保存到手动槽 ${slot}（第 ${E.getDay(g)} 天 · 现金 ${fmt(g.cash)}G）`, 'ok'); renderAll(); }
    else showToast('⛔ 本机存储未写入，旧档仍在', 'danger');
  }

  function doExport() {
    const g = App.game;
    if (!g) return;
    const wrapper = E.buildWrapper(g, nowIso());
    const blob = new Blob([JSON.stringify(wrapper, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `动物园派对_Full_D${E.getDay(g)}_${g.cash}G.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
    showToast(`📤 已导出存档文件：第 ${E.getDay(g)} 天 · 现金 ${fmt(g.cash)}G（仅保存在本机，不上传）`, 'ok');
  }

  function handleAction(act, ds) {
    const g = App.game;
    if (!g && !['newGame', 'loadSlot', 'triggerImport', 'help', 'closeOverlay', 'confirmNewGame'].includes(act)) return;
    switch (act) {
      case 'nav': {
        const target = ds.target;
        if (!['park', 'animals', 'market', 'manage', 'more'].includes(target)) break;
        playSound('tap');
        navigateTo(target, { root: true });
        break;
      }
      case 'setSpeed': {
        if (g.full && g.full.incidents && g.full.incidents.pending) { openOverlay({ type: 'fullIncident', closable: false }); showToast('⚠️ 请先处理待处理事故', 'warn'); break; }
        const speed = Number(ds.speed);
        if (speed === 0) { E.pauseGame(g); }
        else {
          const r = E.setSpeed(g, speed);
          if (!r.ok) { showToast('⏸ ' + r.reason, 'warn'); if (g.incident.pending) App.overlay = { type: 'incident' }; else if (g.pendingSummary) App.overlay = { type: 'daySummary', pending: true }; }
        }
        renderAll();
        break;
      }
      case 'resume': {
        if (g.full && g.full.incidents && g.full.incidents.pending) { openOverlay({ type: 'fullIncident', closable: false }); showToast('⚠️ 请先处理待处理事故', 'warn'); renderAll(); break; }
        const r = E.resumeGame(g);
        if (!r.ok) showToast('⏸ ' + r.reason, 'warn');
        else showToast(`▶ 继续原倍速 ${g.speed}×`, 'ok');
        renderAll();
        break;
      }
      case 'moreMetrics': openOverlay({ type: 'moreMetrics' }); break;
      case 'help': openOverlay({ type: 'help' }); break;
      case 'openViewSwitch': {
        const ve = document.getElementById('sceneViewEntry');
        if (App.overlay && App.overlay.type === 'viewSwitch') { closeOverlay(); break; }
        openOverlay({ type: 'viewSwitch' });
        if (ve) ve.setAttribute('aria-expanded', 'true');
        break;
      }
      case 'closeOverlay': if (App.overlay && App.overlay.closable !== false) closeOverlay(); break;
      case 'newGame': openOverlay({ type: 'newGame' }); break;
      case 'confirmNewGame': {
        App.game = E.createNewGame(nowIso());
        if (F) F.ensureFull(App.game);
        App.q = { animals: '', market: '', build: '', world: '' };
        App.animalFilter = 'all'; App.marketFilter = 'all'; App.worldFilter = 'all';
        App.screen = 'park'; App.overlay = null; App.mapMode = 'scene';
        routeReset();
        resetSceneState();
        App.build = { cat: 'land', selected: null, x: 1, y: 1, rot: 0 };
        App.market = { qty: {}, targets: {} };
        App.a3 = null;
        App.lastTick = performance.now(); App.lastTickTotalMin = App.game.totalMin;
        App.pageEnter = true;
        saveAuto('new_game');
        renderAll();
        showToast('🌱 新档已开始：Day1 08:00 初始暂停，推荐 4×', 'ok');
        break;
      }
      case 'loadSlot': {
        const slot = ds.slot;
        const key = slot === 'auto' ? AUTO_KEY : slot === 'auto_prev' ? AUTO_PREV_KEY : MANUAL_KEYS[Number(slot.replace('manual_', '')) - 1];
        const res = readSlot(key);
        if (!res || !res.wrapper) { showToast('⛔ 未读取：' + (res && res.error ? res.error : '空槽/存档损坏') + '（旧档未变）', 'danger'); break; }
        loadGameFromWrapper(res.wrapper, slot === 'auto' ? '自动档' : slot === 'auto_prev' ? '上一完整自动档' : '手动槽 ' + slot.replace('manual_', ''));
        break;
      }
      case 'triggerImport': { const inp = $('importFile'); if (inp) { inp.value = ''; inp.click(); } break; }
      case 'gotoBuild': {
        if (!guardBlocking()) break;
        pauseForPlanningIfRunning();
        if (ds.bld) selectBuild(g, ds.bld);
        else if (App.build.selected) selectBuild(g, App.build.selected);
        navigateTo('build');
        break;
      }
      case 'backToPark': {
        App.buildResult = null;
        App.orderResult = null;
        backToParkRoute();
        break;
      }
      case 'clearBuildResult': {
        App.buildResult = null;
        renderAll();
        break;
      }
      case 'pageBack': {
        goBack();
        break;
      }
      case 'sceneSelectAnimal': {
        const sc = sceneState();
        const key = ds.species + '@' + ds.uid;
        const repeat = sc.selectedKey === key && sc.dialog && sc.dialog.kind === 'animal' && sc.dialog.speciesId === ds.species;
        if (!openSceneAnimal(g, ds.species, ds.uid, { skipType: repeat })) { renderView(); break; }
        if (repeat) {
          const d = sc.dialog;
          const b = (g.buildings || []).find(x => x.uid === d.buildingUid);
          const def = b && D.BUILDINGS[b.id] ? D.BUILDINGS[b.id] : null;
          const welfare = safeWelfare(g);
          const info = welfare.byBuilding ? welfare.byBuilding[d.buildingUid] : null;
          applySceneDialogLine(d, sceneAnimalLine(g, d.speciesId, d.buildingUid, info, def, true), true);
          triggerSceneHappy();
          playSound('happy');
        } else {
          playSound('greet');
        }
        renderView();
        break;
      }
      case 'sceneSelectBuilding': {
        openSceneBuilding(g, ds.uid, { skipType: false });
        playSound('greet');
        renderView();
        break;
      }
      case 'sceneSkipType': {
        const sc = sceneState();
        const d = sc.dialog;
        if (!d) break;
        stopSceneType();
        sc.typed = d.fullText.length;
        d.shown = sc.typed;
        d.skipType = true;
        const el = $('sceneBubbleText');
        if (el) { el.textContent = d.fullText; updateTypingAttrs(el, d.fullText, sc.typed, false); }
        setSceneTalking(false);
        break;
      }
      case 'closeSceneDialog': {
        const sc = sceneState();
        cleanupSceneAll(true);
        sc.dialog = null;
        sc.dismissed = true;
        playSound('tap');
        renderView();
        break;
      }
      case 'scenePet': {
        const sc = sceneState();
        const d = sc.dialog;
        if (!d || d.kind !== 'animal') break;
        const b = (g.buildings || []).find(x => x.uid === d.buildingUid);
        const def = b && D.BUILDINGS[b.id] ? D.BUILDINGS[b.id] : null;
        const welfare = safeWelfare(g);
        const info = welfare.byBuilding ? welfare.byBuilding[d.buildingUid] : null;
        applySceneDialogLine(d, sceneAnimalLine(g, d.speciesId, d.buildingUid, info, def, true), true);
        triggerSceneHappy();
        playSound('happy');
        renderView();
        break;
      }
      case 'scenePrimary': {
        const sc = sceneState();
        const d = sc.dialog;
        if (!d) {
          sc.dismissed = false;
          const model = buildSceneModel(g);
          const first = model.exhibits.find(ex => ex.sprites.length > 0);
          if (first) openSceneAnimal(g, first.sprites[0].speciesId, first.b.uid, { skipType: false, welfare: model.welfare });
          else openSceneGuide(g, { skipType: false, model });
          playSound('greet');
          renderView();
          break;
        }
        if (d.kind === 'animal') {
          const b = (g.buildings || []).find(x => x.uid === d.buildingUid);
          const def = b && D.BUILDINGS[b.id] ? D.BUILDINGS[b.id] : null;
          const welfare = safeWelfare(g);
          const info = welfare.byBuilding ? welfare.byBuilding[d.buildingUid] : null;
          applySceneDialogLine(d, sceneAnimalLine(g, d.speciesId, d.buildingUid, info, def, true), true);
          triggerSceneHappy();
          playSound('happy');
        } else if (d.kind === 'assistant') {
          sc.talkSeq++;
          openSceneGuide(g, { cycle: true, skipType: true });
          playSound('greet');
        } else {
          openSceneBuilding(g, d.uid, { skipType: true });
          playSound('greet');
        }
        renderView();
        break;
      }
      case 'sceneCare': {
        const sc = sceneState();
        const d = sc.dialog;
        let roleId = ds.role || 'wrk_keeper';
        if (!ds.role && d) {
          if (d.kind === 'animal') {
            const sp = D.SPECIES[d.speciesId];
            const b = (g.buildings || []).find(x => x.uid === d.buildingUid);
            const def = b && D.BUILDINGS[b.id] ? D.BUILDINGS[b.id] : null;
            roleId = sceneCareRole((def && def.exhibitType) || (sp && sp.exhibitType) || 'land');
          } else if (d.kind === 'building') {
            const b = (g.buildings || []).find(x => x.uid === d.uid);
            const def = b && D.BUILDINGS[b.id] ? D.BUILDINGS[b.id] : null;
            roleId = sceneCareRole((def && def.exhibitType) || 'land');
          }
        }
        const roleDef = D.STAFF_ROLES[roleId] || { name: '饲养员' };
        const count = (g.staff || []).filter(s => s.role === roleId).length;
        cleanupSceneAll(true);
        navigateTo('staff');
        playSound('tap');
        if (count > 0) showToast(`🧑‍🌾 已打开员工与排班：${roleDef.name}当前 ${count} 人`, 'ok');
        else showToast(`🧑‍🌾 已打开员工与排班：还缺${roleDef.name}，在这里招一位吧`, 'warn');
        break;
      }
      case 'sceneFeed': {
        const sc = sceneState();
        const d = sc.dialog;
        if (!d || d.kind !== 'animal') break;
        const item = sceneItemForSpecies(d.speciesId);
        if (!item || !F) {
          playSound('error');
          showToast(item ? `🚫 暂时买不到${item.name}（未扣费），库存列表里看看吧` : '🚫 暂时买不到对应耗材（未扣费），库存列表里看看吧', 'warn');
          break;
        }
        const r = F.buyItem(g, item.id, 1);
        if (!r.ok) {
          playSound('error');
          if (/现金差/.test(String(r.reason || ''))) {
            const diff = Math.max(0, Number(item.cost) - Number(g.cash));
            showToast(`🚫 现金差 ${diff}G：${item.name}需要 ${item.cost}G，现有 ${fmt(g.cash)}G（未扣费）`, 'danger');
          } else {
            showToast(`🚫 暂时买不到${item.name}（未扣费），库存列表里看看吧`, 'warn');
          }
          break;
        }
        saveAuto('inventory');
        const receipt = `${item.name}送到啦！库存 ${r.stock} 份，-${r.cost}G`;
        applySceneDialogLine(d, receipt, true);
        refreshAnimalDialogStatus(g, d);
        addSceneFloat(`+1 ${item.name} · -${r.cost}G`, { left: 50, top: 42, ttl: 2200 });
        triggerSceneHappy();
        playSound('coin');
        renderView();
        showToast(`🌿 ${receipt}`, 'ok');
        break;
      }
      case 'sceneFeedInventory': {
        const d = sceneState().dialog;
        const speciesId = (d && d.kind === 'animal' && d.speciesId) || ds.species || '';
        const item = speciesId ? sceneItemForSpecies(speciesId) : null;
        const stock = item ? sceneStock(g, item.id) : 0;
        cleanupSceneAll(true);
        App.worldTab = 'items';
        App.worldFilter = 'all';
        App.q.world = item ? item.name : '';
        navigateTo('world');
        playSound('open');
        if (item) showToast(`📦 已打开库存：${item.name}当前库存 ${stock} 份`, 'ok');
        else {
          const sp = D.SPECIES[speciesId];
          showToast(`📦 已打开库存列表：${sp ? sp.name : '该物种'}暂无对应库存耗材（未扣费）`, 'ok');
        }
        break;
      }
      case 'scenePhotoLock': {
        playSound('error');
        showToast('📷 拍照册为后续完整规则（当前未扣费）', 'warn');
        break;
      }
      case 'toggleSceneFtue': sceneState().ftueOpen = !sceneState().ftueOpen; renderView(); break;
      case 'toggleSound': {
        if (!audioSupported()) { showToast('⚠️ 当前环境不支持声音', 'warn'); break; }
        const on = toggleAudioEnabled();
        safeSetRaw('zoo_sound_muted', on ? '0' : '1');
        if (on) {
          playSound('tap');
          showToast('🔊 音效已开启', 'ok');
          if (safeGetRaw('zoo_sound_hint_v1') !== '1') {
            safeSetRaw('zoo_sound_hint_v1', '1');
            clearTimeout(App._audioHintTimer);
            App._audioHintTimer = setTimeout(function () {
              App._audioHintTimer = null;
              showToast('🎵 背景音乐和操作音效都能分别开关，音量也能在「声音」里调节。', 'ok');
            }, 600);
          }
        } else {
          showToast('🔇 音效已关闭', 'ok');
        }
        syncAudioAmbientLayer();
        syncAudioMood();
        renderAll();
        break;
      }
      case 'toggleSoundFold': {
        App.soundFoldOpen = !App.soundFoldOpen;
        renderView();
        renderOverlay();
        break;
      }
      case 'toggleAmbient': {
        if (!audioSupported()) { showToast('⚠️ 当前环境不支持声音', 'warn'); break; }
        if (!audioEnabled()) break;
        const A = audioApi();
        const cur = audioAmbientPref();
        const next = !cur;
        if (A && typeof A.setAmbientEnabled === 'function') { try { A.setAmbientEnabled(next); } catch (e) { /* ignore */ } }
        if (A && typeof A.setAmbient === 'function') { try { A.setAmbient(next); } catch (e) { /* ignore */ } }
        safeSetRaw('zoo_ambient', next ? '1' : '0');
        if (next) playSound('tap');
        showToast(next ? '🌿 环境音已开启' : '🌿 环境音已关闭', 'ok');
        renderAll();
        syncAudioMood();
        break;
      }
      case 'toggleBgm': {
        if (!audioSupported()) { showToast('⚠️ 当前环境不支持声音', 'warn'); break; }
        if (!audioEnabled()) break;
        const A = audioApi();
        if (!A || typeof A.setBgmEnabled !== 'function') { showToast('⚠️ 当前环境不支持声音', 'warn'); break; }
        const on = !!A.setBgmEnabled(!A.isBgmEnabled());
        showToast(on ? '🎵 背景音乐已开启' : '🎵 背景音乐已关闭', 'ok');
        renderAll();
        break;
      }
      case 'toggleSfx': {
        if (!audioSupported()) { showToast('⚠️ 当前环境不支持声音', 'warn'); break; }
        if (!audioEnabled()) break;
        const A = audioApi();
        if (!A || typeof A.setSfxEnabled !== 'function') { showToast('⚠️ 当前环境不支持声音', 'warn'); break; }
        const on = !!A.setSfxEnabled(!A.isSfxEnabled());
        if (on) playSound('tap');
        showToast(on ? '🔔 操作音效已开启' : '🔔 操作音效已关闭', 'ok');
        renderAll();
        break;
      }
      case 'setBgmVol': {
        if (!audioSupported() || !audioEnabled()) break;
        const A = audioApi();
        if (!A || typeof A.setBgmVolume !== 'function') break;
        const map = { low: 30, mid: 55, high: 80 };
        A.setBgmVolume(map[ds.level] != null ? map[ds.level] : 55);
        renderAll();
        break;
      }
      case 'setSfxVol': {
        if (!audioSupported() || !audioEnabled()) break;
        const A = audioApi();
        if (!A || typeof A.setSfxVolume !== 'function') break;
        const map = { low: 45, mid: 75, high: 95 };
        A.setSfxVolume(map[ds.level] != null ? map[ds.level] : 75);
        renderAll();
        break;
      }
      case 'openA3': { playSound('open'); a3Open(ds.uid); break; }
      case 'a3SelectZone': {
        const a3 = a3Current();
        const d = a3GetData(g, a3.uid);
        if (!d) break;
        const slotKey = ds.slot;
        const targetIdx = A3_SLOTS.findIndex(s => s.key === slotKey);
        if (targetIdx < 0) break;
        if (a3.swapFrom != null) {
          const srcIdx = A3_SLOTS.findIndex(s => s.key === a3.swapFrom);
          if (slotKey === a3.swapFrom) {
            a3.swapFrom = null;
            a3.receipt = '已取消换位：保持当前布置。';
            renderAll();
            break;
          }
          const srcCI = d.L.order[srcIdx];
          const tgtCI = d.L.order[targetIdx];
          const srcC = d.preset[srcCI];
          const tgtC = d.preset[tgtCI];
          if (!srcC.editable || !tgtC.editable || d.L.removed[srcCI] || d.L.removed[tgtCI]) {
            showToast('换位失败：请选择另一块可布置且未撤下的分区', 'warn');
            break;
          }
          d.L.order[srcIdx] = tgtCI;
          d.L.order[targetIdx] = srcCI;
          a3.swapFrom = null;
          a3.selectedSlot = slotKey;
          a3.confirmIdx = null;
          a3.receipt = `已换位：「${srcC.zh}」↔「${tgtC.zh}」；占用合计不变（展示编辑，不改规则）。`;
          saveAuto('a3_layout');
          renderAll();
          showToast('已换位分区内容', 'ok');
          break;
        }
        a3.selectedSlot = slotKey;
        a3.confirmIdx = null;
        const ci = d.L.order[targetIdx];
        const c = d.preset[ci];
        const isRemoved = !!d.L.removed[ci];
        a3.receipt = `已选中「${c.zh}」：${isRemoved ? '已撤下（可用还原恢复）' : c.kind === 'empty' ? `可布置空位 · 余 ${d.remaining} 格` : c.kind === 'path' ? '固定后勤动线（不可移动/撤下）' : `${c.facility} · ${c.cells} 格 · 可旋转/换位/撤下`}。`;
        renderAll();
        break;
      }
      case 'a3Edit': {
        const a3 = a3Current();
        const d = a3GetData(g, a3.uid);
        if (!d) break;
        const sel = a3Selected(d);
        const op = ds.op;
        if (op === 'undo') {
          if (!a3IsDirty(d.L)) { showToast('当前没有需要还原的布置修改', 'warn'); break; }
          delete g.ui.a3Layouts[a3.uid];
          const fresh = a3Layout(g, a3.uid);
          a3.confirmIdx = null; a3.swapFrom = null;
          a3.receipt = '已还原到默认布置：旋转 / 换位 / 撤下全部恢复，规则与数值不变。';
          saveAuto('a3_layout');
          renderAll();
          showToast('已还原默认布置', 'ok');
          break;
        }
        if (op === 'move') {
          if (!sel.content.editable || sel.removed) { showToast('该分区不可换位', 'warn'); break; }
          if (a3.swapFrom === a3.selectedSlot) {
            a3.swapFrom = null;
            a3.receipt = '已取消换位：保持当前布置。';
          } else {
            a3.swapFrom = a3.selectedSlot;
            a3.confirmIdx = null;
            a3.receipt = `换位模式：已选「${sel.content.zh}」，再点另一块可布置分区完成交换（占用合计不变）。`;
          }
          renderAll();
          break;
        }
        if (!sel.content.editable || sel.removed) { showToast('该分区不可编辑', 'warn'); break; }
        if (op === 'rotate') {
          if (d.L.rotated[sel.contentIdx]) delete d.L.rotated[sel.contentIdx];
          else d.L.rotated[sel.contentIdx] = true;
          a3.swapFrom = null;
          a3.receipt = `已旋转「${sel.content.zh}」90°：仅改变展示方向，占用 ${sel.content.cells} 格与规则不变。`;
          saveAuto('a3_layout');
          renderAll();
          break;
        }
        if (op === 'remove') {
          a3.confirmIdx = sel.contentIdx;
          a3.swapFrom = null;
          renderAll();
          break;
        }
        break;
      }
      case 'a3ConfirmRemove': {
        const a3 = a3Current();
        const d = a3GetData(g, a3.uid);
        if (!d || a3.confirmIdx == null) break;
        const c = d.preset[a3.confirmIdx];
        d.L.removed[a3.confirmIdx] = true;
        a3.confirmIdx = null;
        a3.receipt = `已撤下「${c.zh}」：空出 ${c.cells} 格，空位增至 ${d.total - (d.occupied - c.cells)} 格（可点还原恢复）；规则不变。`;
        saveAuto('a3_layout');
        renderAll();
        showToast(`已撤下「${c.zh}」`, 'ok');
        break;
      }
      case 'a3CancelRemove': { const a3 = a3Current(); a3.confirmIdx = null; renderAll(); break; }
      case 'a3Tab': { const a3 = a3Current(); a3.tab = ds.target; renderView(); break; }
      case 'a3Expand': { const a3 = a3Current(); a3.expanded = !a3.expanded; renderView(); break; }
      case 'a3Reward': { const a3 = a3Current(); a3.rewardOpen = !a3.rewardOpen; renderView(); break; }
      case 'a3OpenSheet': {
        const sh = ds.sheet;
        if (sh === 'actions') openOverlay({ type: 'a3Actions' });
        else if (sh === 'guide') openOverlay({ type: 'a3Guide' });
        else if (sh === 'metrics') openOverlay({ type: 'a3Metrics' });
        break;
      }
      case 'a3Quick': {
        const a3 = a3Current();
        const d = a3GetData(g, a3.uid);
        if (!d) break;
        const which = ds.which;
        if (which === 'go-care') {
          navigateTo('park', { root: true, before: () => { App.mapMode = 'grid'; } });
          showToast(`已回到园区并定位栖地 ${d.def.name}`, 'ok');
          break;
        }
        if (which === 'care') {
          navigateTo('staff');
          showToast(`已打开员工与排班：${d.role.name} ${d.roleCount} 人 · 当前照护 ${d.info ? d.info.care + '/15' : '—'}`, 'ok');
          break;
        }
        if (which === 'supply') {
          const msg = d.specialDaily
            ? `补料/库存：${d.specialText}（当前 ${d.specialDaily}G/日）。专项耗材按日直接计费；库存可在资料库采购。`
            : d.def.exhibitType === 'aquarium'
              ? '补料/库存：水质剂约 6G/缸/日（入馆后按日计费）；水质调节剂可在资料库库存采购。'
              : d.def.exhibitType === 'exhibit'
                ? '补料/库存：新鲜叶片约 3G/群/日（入馆后按日计费）；树叶/精料可在资料库库存采购。'
                : `补料/库存：${d.sp.name} 无专项耗材；日基础 ${d.sp.daily}G/${d.unitWord}/日，已计入日成本。`;
          a3.receipt = msg;
          renderAll();
          showToast(msg, 'ok');
          break;
        }
        if (which === 'photo') {
          a3.receipt = '拍照册与个体谱系/繁育为后续完整规则（当前未扣费）；合规移交请在保护项目办理。';
          renderAll();
          showToast('🔒 拍照册为后续完整规则；当前可查看图鉴与保护项目', 'warn');
          break;
        }
        if (which === 'codex') {
          a3.tab = 'a3-4';
          const seen = (g.codexSeen || []).includes(d.sp.id);
          a3.receipt = `已切到图鉴：${d.sp.name} ${seen ? '已记录（首次合格展示）' : '尚未记录（先在连通展区合格展示）'}；全量图鉴 ${(CAT.animals||[]).length} 种，可在图鉴页搜索查看。`;
          renderAll();
          break;
        }
        break;
      }
      case 'a3SheetAction': {
        const a3 = a3Current();
        const d = a3GetData(g, a3.uid);
        if (!d) { closeOverlay(); break; }
        const key = ds.key;
        if (key === 'lineage') {
          a3.receipt = `谱系（只读）：${d.sp.name} 当前以批次卡管理（${d.qty} ${d.unitWord}）；个体谱系/遗传/年龄为后续完整规则。`;
          closeOverlay(); renderView();
          showToast('已查看批次卡：个体谱系/遗传为后续完整规则', 'ok');
        } else if (key === 'move') {
          a3.receipt = '移馆：动物/展馆迁移未开放；如需调整位置，请在空馆后拆除重建（退回已投入 50%）。';
          closeOverlay(); renderView();
          showToast('暂不支持移馆：可空馆拆除重建（退 50%）', 'warn');
        } else if (key === 'pairing') {
          a3.receipt = '配对规划未开放：繁育/配对/育幼为后续完整规则。';
          closeOverlay(); renderView();
          showToast('🔒 配对/繁育为后续完整规则', 'warn');
        } else if (key === 'transfer') {
          a3.receipt = '普通合规移交请在「更多→保护项目」办理；保育点只作资格/认证，不兑现金。';
          closeOverlay(); renderView();
          showToast('🔒 普通合规移交未开放（不发放保育点）', 'warn');
        } else if (key === 'sell') {
          a3.receipt = '出售/移出园区：当前版本不支持动物出售；请保留批次或办理保护项目。';
          closeOverlay(); renderView();
          showToast('🔒 出售/移出园区未开放', 'warn');
        }
        break;
      }
      case 'setBuildCat': App.build.cat = ds.cat; App.build.selected = null; renderAll(); break;
      case 'selectBuild': {
        if (!guardBlocking()) break;
        const bd = D.BUILDINGS[ds.bld];
        if (bd && F) { const lock = F.checkUnlock(g, bd.unlockRaw || ''); if (!lock.ok) { showToast('🔒 ' + bd.name + ' 未解锁：' + lock.reasons.join('；'), 'warn'); break; } }
        pauseForPlanningIfRunning();
        selectBuild(g, ds.bld);
        renderAll();
        break;
      }
      case 'buildCell': App.build.x = clampInt(Number(ds.x), 1, D.GRID_W); App.build.y = clampInt(Number(ds.y), 1, D.GRID_H); App.build.cat = D.BUILDINGS[App.build.selected] ? D.BUILDINGS[App.build.selected].cat : App.build.cat; renderView(); break;
      case 'buildMove': {
        App.build.x = clampInt(App.build.x + Number(ds.dx), 1, D.GRID_W);
        App.build.y = clampInt(App.build.y + Number(ds.dy), 1, D.GRID_H);
        renderView();
        break;
      }
      case 'buildRotate': {
        const id = App.build.selected;
        if (id && D.BUILDINGS[id].canRotate) { App.build.rot = App.build.rot ? 0 : 1; renderView(); }
        else showToast('该建筑不可旋转');
        break;
      }
      case 'buildAuto': {
        const id = App.build.selected;
        const pos = id ? findAutoPlace(g, id) : null;
        if (pos) { App.build.x = pos.x; App.build.y = pos.y; App.build.rot = pos.rot; renderView(); }
        else showToast('没有找到合法位置：检查空地、连通道路与现金', 'warn');
        break;
      }
      case 'confirmBuild': {
        if (!guardBlocking()) break;
        const id = App.build.selected;
        if (!id) break;
        const r = E.placeBuilding(g, id, App.build.x, App.build.y, App.build.rot);
        if (!r.ok) { showToast('🚫 ' + r.reason, 'danger'); break; }
        const def = D.BUILDINGS[id];
        if (r.upgraded) App.buildResult = { text: `✅ 已升级为林荫大道（${r.cost}G）。` };
        else if (def.buildMin > 0 && r.building) App.buildResult = { text: `✅ 已开工：${def.name}，还剩 ${fmtRemain(Math.max(0, Math.ceil((r.building.doneAt || 0) - g.totalMin)))} 完工。` };
        else App.buildResult = { text: `✅ 已建成：${def.name}。` };
        showToast(r.upgraded ? `✅ 已升级为林荫大道（${r.cost}G）` : (def.buildMin > 0 ? `🏗️ 已开工：${def.name} · 预计 ${E.formatHM(r.building.doneAt)} 完工` : `✅ 已建成：${def.name}`), 'ok');
        App.build.selected = null;
        saveAuto('build');
        renderAll();
        break;
      }
      case 'previewBlueprint': {
        if (!guardBlocking()) break;
        pauseForPlanningIfRunning();
        App.overlay = { type: 'blueprintConfirm' };
        renderAll();
        break;
      }
      case 'confirmBlueprint': {
        const r = E.applyBlueprint(g);
        if (!r.ok) { showToast('🚫 ' + r.reason, 'danger'); break; }
        App.overlay = null;
        saveAuto('blueprint');
        if (App.screen === 'park' && App.mapMode === 'scene' && App.scene && App.scene.dialog && App.scene.dialog.kind === 'assistant') openSceneGuide(g, { skipType: true });
        renderAll();
        showToast('🏗️ 已采用 295G 推荐蓝图：餐饮/洗手间 240 分钟后完工；点继续原倍速', 'ok');
        break;
      }
      case 'cellClick': {
        const uid = ds.uid;
        if (uid) { playSound('open'); App.overlay = { type: 'building', uid, closable: true }; renderOverlay(); }
        break;
      }
      case 'openDemolish': {
        App.overlayPrevFocus = App._lastActionEl || document.activeElement || null;
        if (!guardBlocking()) break;
        pauseForPlanningIfRunning();
        App.overlay = { type: 'demolishConfirm', uid: ds.uid };
        renderAll();
        break;
      }
      case 'confirmDemolish': {
        const r = E.demolishBuilding(g, App.overlay ? App.overlay.uid : ds.uid);
        if (!r.ok) { showToast('🚫 ' + r.reason, 'danger'); break; }
        App.overlay = null;
        saveAuto('demolish');
        renderAll();
        showToast(`🧹 已拆除，退回 ${r.refund}G`, 'ok');
        break;
      }
      case 'gotoMarket': navigateTo('market', { root: true }); break;
      case 'gotoOrders': navigateTo('orders'); break;
      case 'gotoStaff': navigateTo('staff'); break;
      case 'gotoBusiness': navigateTo('business'); break;
      case 'gotoManage': if (ds.tab) App.manageTab = ds.tab; navigateTo('manage', { root: true }); break;
      case 'gotoMore': navigateTo('more', { root: true }); break;
      case 'gotoSpecies': navigateTo('animals', { root: true }); break;
      case 'gotoWorld': if (ds.tab) { App.worldTab = ds.tab; App.worldFilter = 'all'; } navigateTo('world'); break;
      case 'gotoResearch': navigateTo('research'); break;
      case 'gotoProjects': navigateTo('projects'); break;
      case 'gotoParty': navigateTo('party'); break;
      case 'gotoMarketSpecies': {
        const sp = D.SPECIES[ds.species];
        App.overlay = null;
        App.marketFilter = 'all'; App.q.market = sp ? sp.name : '';
        navigateTo('market', { root: true }); break;
      }
      case 'setAnimalFilter': App.animalFilter = ds.filter || 'all'; renderView(); break;
      case 'setMarketFilter': App.marketFilter = ds.filter || 'all'; renderView(); break;
      case 'setWorldTab': App.worldTab = ds.tab || 'incidents'; App.worldFilter = 'all'; renderView(); break;
      case 'setWorldFilter': App.worldFilter = ds.filter || 'all'; renderView(); break;
      case 'openAnimalDetail': if (ds.species) { playSound('open'); App.overlay = { type: 'animalDetail', speciesId: ds.species }; renderOverlay(); } break;
      case 'openWorldDetail': if (ds.kind && ds.id) { App.overlay = { type: 'worldDetail', kind: ds.kind, id: ds.id }; renderOverlay(); } break;
      case 'helpUnlock': openOverlay({ type: 'help' }); break;
      case 'dismissTutorial': if (g.ui.tutorials) g.ui.tutorials[ds.key] = true; renderView(); break;
      case 'hireStaff': {
        const r = E.hireStaff(g, ds.role);
        if (r.ok) { showToast(`🧑‍🌾 已招聘 ${D.STAFF_ROLES[ds.role].name} ${r.staff.name}（${r.staff.wage}G/日，0 招聘费）`, 'ok'); saveAuto('hire'); }
        renderAll();
        break;
      }
      case 'hireRec': {
        const r = E.hireRecommendedStaff(g);
        if (r.ok) { showToast(`🧑‍🌾 已招齐推荐员工（新增 ${r.added.length} 人，0 费，日薪共 ${r.added.reduce((s, x) => s + x.wage, 0)}G/日）`, 'ok'); saveAuto('hire'); }
        else showToast(r.reason, 'warn');
        renderAll();
        break;
      }
      case 'dismissStaff': App.overlay = { type: 'dismissConfirm', uid: ds.uid }; renderOverlay(); break;
      case 'confirmDismiss': {
        const r = E.dismissStaff(g, App.overlay.uid);
        App.overlay = null;
        if (r.ok) { saveAuto('dismiss'); showToast('👋 已解雇；覆盖缺口已更新', 'ok'); }
        renderAll();
        break;
      }
      case 'setOrderQty': App.market.qty[ds.species] = Number(ds.qty); renderView(); break;
      case 'setOrderTarget': App.market.targets[ds.species] = ds.uid; renderView(); break;
      case 'openOrderConfirm': {
        if (!guardBlocking()) break;
        const speciesId = ds.species, qty = Number(ds.qty), targetUid = ds.target;
        const ul = F ? F.canAcquire(g, D.SPECIES[speciesId]) : { ok: true, reasons: [] };
        if (!ul.ok) { showToast('🔒 ' + ul.reasons.join('；'), 'warn'); break; }
        const chk = E.validateOrder(g, speciesId, qty, targetUid);
        if (!chk.ok) { showToast('🚫 ' + chk.reason, 'danger'); break; }
        pauseForPlanningIfRunning();
        App.overlay = { type: 'orderConfirm', speciesId, qty, targetUid };
        renderAll();
        break;
      }
      case 'confirmOrder': {
        const { speciesId, qty, targetUid } = App.overlay;
        const sp = D.SPECIES[speciesId];
        const r = E.placeOrder(g, speciesId, qty, targetUid);
        if (!r.ok) { showToast('🚫 ' + r.reason, 'danger'); break; }
        if (sp && sp.isRare && F) F.useItem(g, 'item_quarantine_kit', 1);
        App.overlay = null;
        saveAuto('order');
        const unit = (sp && (sp.unitWord || sp.unitLabel)) || '只';
        App.orderResult = { text: `✅ 已下单：${sp ? sp.name : '动物'} ${qty}${unit}，还剩 ${fmtRemain(Math.max(0, Math.ceil((r.order.arriveAt || 0) - g.totalMin)))} 到园。` };
        navigateTo('orders');
        showToast(`🛒 已下单：运输 ${sp && sp.isRare ? 240 : 120} 分钟，预计 ${E.formatHM(r.order.arriveAt)} 到园${sp && sp.isRare ? '（已扣检疫耗材 ×1）' : '（健康证明免检疫）'}`, 'ok');
        break;
      }
      case 'changeTicket': {
        const delta = Number(ds.delta);
        const base = g.pendingTicketPrice != null ? g.pendingTicketPrice : g.ticketPrice;
        const nv = Math.max(0, Math.min(80, Math.round((base + delta) / 5) * 5));
        if (nv === g.ticketPrice) g.pendingTicketPrice = null; else g.pendingTicketPrice = nv;
        showToast(`🎫 门票价设为 ${nv}G：下一个 15 分钟批次生效，已售票不追补`, 'ok');
        renderAll();
        break;
      }
      case 'changeCap': {
        if (ds.mode === 'auto') {
          if (g.entryCap === 0) g.pendingEntryCap = null; else g.pendingEntryCap = 0;
        } else {
          const delta = Number(ds.delta);
          const base = g.pendingEntryCap != null ? g.pendingEntryCap : g.entryCap;
          let nv = base + delta;
          if (nv < 0) nv = 0;
          if (nv === g.entryCap) g.pendingEntryCap = null; else g.pendingEntryCap = nv;
        }
        const pv = g.pendingEntryCap != null ? g.pendingEntryCap : g.entryCap;
        showToast(`🚧 入园限流设为 ${pv === 0 ? '自动' : pv + ' 人/日'}：下一个 15 分钟批次生效`, 'ok');
        renderAll();
        break;
      }
      case 'openReceipt': {
        App.receiptIdx = Math.max(0, (g.today.receipts || []).length - 1);
        App.overlay = { type: 'receipt' };
        renderOverlay();
        break;
      }
      case 'nextReceipt': App.receiptIdx = (App.receiptIdx + 1) % Math.max(1, (g.today.receipts || []).length); renderOverlay(); break;
      case 'toggleFirstDayClosed': {
        const r = E.setFirstDayClosed(g, !g.firstDayClosed);
        if (!r.ok) showToast('🚫 ' + r.reason, 'warn'); else showToast(g.firstDayClosed ? '🌱 今日筹备闭园：不接待游客，责任照常' : '🌱 今日正常开园', 'ok');
        renderAll();
        break;
      }
      case 'collapseFtue': g.ui.ftueCollapsed = !g.ui.ftueCollapsed; renderView(); break;
      case 'toggleNextStop': g.ui.hideNextStop = !g.ui.hideNextStop; renderView(); break;
      case 'dismissPhase': {
        if (g.phaseReminder) {
          g.ui.phaseDismissed = g.ui.phaseDismissed || [];
          if (!g.ui.phaseDismissed.includes(g.phaseReminder.day)) g.ui.phaseDismissed.push(g.phaseReminder.day);
          g.phaseReminder = null;
        }
        renderView();
        break;
      }
      case 'setMapView': {
        const mode = ['scene', 'grid', 'slots'].includes(ds.mode) ? ds.mode : 'scene';
        App.mapMode = mode;
        playSound('tap');
        const wasView = !!(App.overlay && App.overlay.type === 'viewSwitch');
        if (wasView) App.overlay = null;
        if (mode === 'scene') refreshSceneDialogForEnter(g);
        else cleanupSceneAll(true);
        renderView();
        if (wasView) { renderOverlay(); restoreOverlayFocus(); syncAudioMood(); }
        break;
      }
      case 'setManageTab': App.manageTab = ds.tab; renderView(); break;
      case 'setAutoPauseMode': g.autoPauseMode = ds.mode; showToast(`自动暂停频率：${ds.mode === 'major' ? '仅重大' : '标准'}（仅提示层）`, 'ok'); renderView(); break;
      case 'toggleObserveDay': {
        const d = Number(ds.day);
        g.observeDays = g.observeDays || [];
        if (g.observeDays.includes(d)) g.observeDays = g.observeDays.filter(x => x !== d);
        else { g.observeDays.push(d); g.observeDays.sort((a, b) => a - b); }
        renderView();
        break;
      }
      case 'togglePureText': g.pureText = !g.pureText; showToast(g.pureText ? '纯文字模式：所有图位显示 [图位：中文名]' : '已恢复图片显示（缺失仍自动回退）', 'ok'); renderAll(); break;
      case 'openIncident': if (g.incident.pending) { App.overlay = { type: 'incident' }; renderOverlay(); } break;
      case 'chooseIncident': {
        const r = E.resolveIncident(g, ds.key);
        if (!r.ok) { showToast('🚫 ' + r.reason, 'danger'); break; }
        App.overlay = null;
        saveAuto('incident');
        navigateTo('park', { root: true });
        showToast(`✅ 已处理：${r.label}${r.fee ? `（${r.fee}G）` : ''}；点「继续原倍速」恢复`, 'ok');
        break;
      }
      case 'demoIncident': {
        const r = E.triggerFoodPoison(g, { demo: true });
        if (!r.ok) { showToast('🚫 ' + r.reason, 'danger'); break; }
        App.overlay = { type: 'incident' };
        saveAuto('incident');
        renderAll();
        break;
      }
      case 'openPendingSummary': if (g.pendingSummary) { App.overlay = { type: 'daySummary', pending: true }; renderOverlay(); } break;
      case 'openReport': { App.overlay = { type: 'daySummary', id: ds.id, pending: false }; renderOverlay(); break; }
      case 'continueAfterSummary': {
        const r = E.acknowledgeSummary(g);
        if (!r.ok) { showToast('⏸ ' + r.reason, 'warn'); break; }
        App.overlay = null;
        saveAuto('summary_continue');
        renderAll();
        showToast(`▶ 继续经营（${g.speed}×）`, 'ok');
        break;
      }
      case 'saveNow': if (saveAuto('manual_now')) showToast('💾 已保存到自动槽', 'ok'); renderAll(); break;
      case 'saveManual': {
        const slot = Number(ds.slot);
        const res = readSlot(MANUAL_KEYS[slot - 1]);
        if (res && res.wrapper) App.overlay = { type: 'overwriteManual', slot };
        else doSaveManual(slot);
        renderOverlay();
        break;
      }
      case 'confirmSaveManual': { const slot = Number(ds.slot || (App.overlay && App.overlay.slot)); App.overlay = null; doSaveManual(slot); break; }
      case 'loadManual': App.overlay = { type: 'manualLoadConfirm', slot: Number(ds.slot) }; renderOverlay(); break;
      case 'confirmLoadManual': {
        const slot = Number(ds.slot);
        const res = readSlot(MANUAL_KEYS[slot - 1]);
        if (!res || !res.wrapper) { showToast('⛔ 未读取：' + (res && res.error ? res.error : '空槽') + '（旧档未变）', 'danger'); closeOverlay(); break; }
        App.overlay = null;
        loadGameFromWrapper(res.wrapper, '手动槽 ' + slot);
        break;
      }
      case 'clearManual': App.overlay = { type: 'manualClearConfirm', slot: Number(ds.slot) }; renderOverlay(); break;
      case 'confirmClearManual': {
        const slot = Number(ds.slot);
        safeRemove(MANUAL_KEYS[slot - 1]);
        App.overlay = null;
        showToast(`🧹 已清空手动槽 ${slot}`, 'ok');
        renderAll();
        break;
      }
      case 'exportSave': doExport(); break;
      case 'importSaveSlot': {
        const slot = Number(ds.slot);
        if (!App.importWrapper) break;
        const w = App.importWrapper;
        w.exportedAt = w.exportedAt || nowIso();
        const ok = safeSetRaw(MANUAL_KEYS[slot - 1], JSON.stringify(w));
        if (!ok) { showToast('⛔ 本机存储未写入，旧档仍在', 'danger'); break; }
        App.overlay = null;
        loadGameFromWrapper(w, `导入存档（已另存手动槽 ${slot}）`);
        break;
      }
      case 'importPickOverwrite': App.overlay = { type: 'importConfirm', overwriteSlot: Number(ds.slot) }; renderOverlay(); break;
      case 'importConfirmOverwrite': {
        const slot = App.overlay.overwriteSlot;
        if (!App.importWrapper || !slot) break;
        const w = App.importWrapper;
        const ok = safeSetRaw(MANUAL_KEYS[slot - 1], JSON.stringify(w));
        if (!ok) { showToast('⛔ 本机存储未写入，旧档仍在', 'danger'); break; }
        App.overlay = null;
        loadGameFromWrapper(w, `导入存档（已覆盖手动槽 ${slot}）`);
        break;
      }
      case 'backToStart': {
        if (g && !g.paused) { g.prevSpeed = g.speed; E.pauseFor(g, 'exit'); }
        saveAuto('back_to_start');
        App.game = null;
        App.screen = 'start';
        App.overlay = null;
        routeReset();
        App.pageEnter = false;
        renderAll();
        break;
      }
      case 'startResearch': {
        if (!F) break; const r = F.startResearch(g, ds.line);
        if (r.ok) { saveAuto('research'); showToast(`🔬 研究立项：${r.line} Lv${r.level}，需 ${r.needed} 工作点`, 'ok'); } else showToast('🚫 ' + r.reason, 'warn');
        renderAll(); break;
      }
      case 'researchPoint': {
        if (!F) break; const r = F.researchPoint(g, ds.line, Number(ds.times) || 1);
        if (r.ok) { saveAuto('research'); showToast(`🔬 投入 ${r.made} 工作点（支付 ${r.paid}G）：${r.points}/${r.needed}${r.active ? '' : ' · 完成 Lv' + r.level}`, 'ok'); } else showToast('⚠️ ' + r.reason, 'warn');
        renderAll(); break;
      }
      case 'startProject': {
        if (!F) break; const r = F.startProject(g, ds.pid);
        if (r.ok) { saveAuto('project'); showToast(`🌍 已接纳保护项目：${r.contract.name}`, 'ok'); } else showToast('🔒 ' + r.reason, 'warn');
        renderAll(); break;
      }
      case 'transferProject': {
        if (!F) break; const r = F.transferProject(g, ds.pid);
        if (r.ok) { saveAuto('project'); showToast('🚚 已移交检疫：1440 模拟分钟后离园进入监测期', 'ok'); } else showToast('⚠️ ' + r.reason, 'warn');
        renderAll(); break;
      }
      case 'abortProject': {
        if (!F) break; const r = F.abortProject(g, ds.pid);
        if (r.ok) { saveAuto('project'); showToast('🌍 项目已中止，动物组释放', 'warn'); } else showToast('⚠️ ' + r.reason, 'warn');
        renderAll(); break;
      }
      case 'buyEquipment': {
        if (!F) break; const r = F.buyEquipment(g, ds.id, Number(ds.qty) || 1);
        if (r.ok) { saveAuto('equipment'); showToast(`🧰 已购买设备：${F.equipmentDef(ds.id).name} ×${r.qty}（${r.cost}G）`, 'ok'); } else showToast('🚫 ' + r.reason, 'warn');
        App.overlay = null; renderAll(); break;
      }
      case 'buyItem': {
        if (!F) break; const r = F.buyItem(g, ds.id, Number(ds.qty) || 1);
        if (r.ok) { saveAuto('inventory'); showToast(`📦 已采购：${F.itemDef(ds.id).name} ×${r.qty}（${r.cost}G）`, 'ok'); } else showToast('🚫 ' + r.reason, 'warn');
        App.overlay = null; renderAll(); break;
      }
      case 'buyGoods': {
        if (!F) break; const r = F.buyGoods(g, ds.id, Number(ds.qty) || 1);
        if (r.ok) { saveAuto('goods'); showToast(`🎁 已采购主题商品 ×${r.qty}（${r.cost}G）`, 'ok'); } else showToast('🚫 ' + r.reason, 'warn');
        App.overlay = null; renderAll(); break;
      }
      case 'toggleGoods': {
        if (!F) break; const on = F.toggleGoods(g, ds.id); saveAuto('goods');
        showToast(on ? '🎁 已上架，日结时自动销售' : '🎁 已下架', 'ok'); App.overlay = null; renderAll(); break;
      }
      case 'toggleExperience': {
        if (!F) break; const on = F.toggleExperience(g, ds.id); saveAuto('experience');
        showToast(on ? '🎟️ 已开启体验，日结时按客群偏好与容量结算' : '🎟️ 已关闭体验', 'ok'); App.overlay = null; renderAll(); break;
      }
      case 'setDonationPreference': {
        if (!F) break; F.ensureFull(g).donations.preferred = ds.id; saveAuto('donation');
        const d = (CAT.donations || []).find(x => x.id === ds.id);
        showToast(`💝 定向捐赠已设为：${d ? d.name : ds.id}`, 'ok'); App.overlay = null; renderAll(); break;
      }
      case 'buyRsv': {
        if (!F) break; const r = F.buyRsv(g, ds.id);
        if (r.ok) { saveAuto('rsv'); showToast(`🏕️ 保护区模块已${r.level > 1 ? '升级到 Lv' + r.level : '建造'}（${r.cost}G）`, 'ok'); } else showToast('🚫 ' + r.reason, 'warn');
        App.overlay = null; renderAll(); break;
      }
      case 'certifyRsv': {
        if (!F) break; const r = F.certifyRsv(g, ds.id);
        if (r.ok) { saveAuto('certify'); showToast('📜 认证完成（保育点已扣除，不发现金）', 'ok'); } else showToast('🚫 ' + r.reason, 'warn');
        App.overlay = null; renderAll(); break;
      }
      case 'upgradeBuilding': {
        if (!F) break; const uid = ds.uid; const r = F.upgradeBuilding(g, uid);
        if (r.ok) {
          saveAuto('upgrade');
          showToast(`⬆️ 已升级到 Lv${r.level}（${r.cost}G）`, 'ok');
          const inScene = App.screen === 'park' && App.mapMode === 'scene' && App.scene && App.scene.domMounted && document.getElementById('sceneStage');
          App.overlay = null;
          if (inScene) {
            renderOverlay();
            syncSceneLevelVisuals(g);
            try {
              const sc = sceneState();
              if (sc.dialog && sc.dialog.kind === 'building' && sc.dialog.uid === uid) {
                const nd = sceneDialogForBuilding(g, uid);
                if (nd) {
                  sc.dialog.sub = nd.sub;
                  sc.dialog.statusText = nd.statusText;
                  const subEl = document.querySelector('#sceneBubble .bubble-sub');
                  if (subEl) subEl.textContent = nd.sub;
                  const stEl = document.getElementById('sceneBubbleStatus');
                  if (stEl) stEl.textContent = nd.statusText;
                }
              }
            } catch (e) { /* ignore */ }
            renderTopbar(); renderNav();
            try { updateSceneLive(g); } catch (e) { /* ignore */ }
            restoreOverlayFocus();
            syncAudioMood();
          } else {
            renderAll();
          }
        } else {
          showToast('🚫 ' + r.reason, 'warn');
          App.overlay = null; renderAll();
        }
        break;
      }
      case 'startParty': {
        if (!F) break; const r = F.startParty(g);
        if (r.ok) { saveAuto('party'); showToast(`🎉 今日派对已举办：宣传加成 +${r.mAd} · 参与者满意度 +${r.saBonus}`, 'ok'); } else showToast('🔒 ' + r.reason, 'warn');
        renderAll(); break;
      }
      case 'toggleLocalAd': {
        if (!F) break; const r = F.toggleLocalAd(g);
        if (r.ok) { saveAuto('marketing'); showToast('📣 本地定向宣传已开启：宣传加成 +6，持续 2 经营日', 'ok'); } else showToast('⚠️ ' + r.reason, 'warn');
        renderAll(); break;
      }
      case 'triggerWorldIncident': {
        if (!F || !guardBlocking()) break;
        const id = ds.id;
        if (id === 'inc_foodpoison') {
          const r = E.triggerFoodPoison(g, { demo: true });
          if (!r.ok) { showToast('⚠️ ' + r.reason, 'warn'); break; }
          App.overlay = { type: 'incident', closable: false };
        } else {
          const r = F.triggerFullIncident(g, id, { demo: true });
          if (!r.ok) { showToast('⚠️ ' + r.reason, 'warn'); break; }
          App.overlay = { type: 'fullIncident', closable: false };
        }
        saveAuto('incident'); renderAll(); break;
      }
      case 'resolveFullIncident': {
        if (!F) break; const r = F.resolveFullIncident(g, ds.key);
        if (r.ok) { App.overlay = null; saveAuto('incident'); showToast(`✅ 事故已处理：${r.label}${r.fee ? '（' + r.fee + 'G）' : ''}`, 'ok'); } else showToast('⚠️ ' + r.reason, 'warn');
        renderAll(); break;
      }
      case 'openFullIncident': App.overlay = { type: 'fullIncident', closable: false }; renderOverlay(); break;
      default:
        break;
    }
  }

  function clampInt(v, min, max) { return Math.max(min, Math.min(max, Math.round(v || min))); }

  // ---------- 隐藏文件输入 & 事件 ----------
  function setupFileInput() {
    const inp = $('importFile');
    if (!inp) return;
    inp.addEventListener('change', function (ev) {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        let obj;
        try { obj = JSON.parse(String(reader.result)); }
        catch (e) { showToast('⛔ 未导入，旧档未变：文件不是有效 JSON', 'danger'); return; }
        const v = E.validateWrapper(obj);
        if (!v.ok) { showToast('⛔ 未导入，旧档未变：' + v.reason, 'danger'); return; }
        App.importWrapper = obj;
        App.overlay = { type: 'importConfirm' };
        renderOverlay();
        showToast('✅ 存档校验通过：请确认另存位置（不覆盖自动槽/旧档）', 'ok');
      };
      reader.onerror = function () { showToast('⛔ 读取文件失败：未导入，旧档未变', 'danger'); };
      reader.readAsText(file);
      inp.value = '';
    });
  }

  function checkAutoEvents() {
    const g = App.game;
    if (!g) return;
    const cur = g.totalMin;
    const prev = App.lastTickTotalMin;
    if (prev !== cur) {
      const dayStart = Math.floor(prev / 1440) * 1440;
      const marks = [dayStart + D.OPEN_START, dayStart + D.OPEN_END, dayStart + 1440, dayStart + 2880];
      for (const m of marks) {
        if (prev < m && cur >= m) { saveAuto('boundary'); break; }
      }
      App.lastTickTotalMin = cur;
    }
    if (F && g.full && g.full.incidents && g.full.incidents.pending) {
      if (!App.overlay || App.overlay.type !== 'fullIncident') {
        App.overlay = { type: 'fullIncident', closable: false };
        renderAll();
        saveAuto('full_incident');
      }
    } else if (g.incident.pending) {
      if (!App.overlay || (App.overlay.type !== 'incident' && App.overlay.type !== 'building' && App.overlay.type !== 'daySummary' && App.overlay.type !== 'fullIncident')) {
        App.overlay = { type: 'incident' };
        renderAll();
        saveAuto('incident');
      } else if (App.overlay.type !== 'incident' && App.overlay.type !== 'daySummary' && App.overlay.type !== 'fullIncident') {
        // 让事故优先弹出
        App.overlay = { type: 'incident' };
        renderOverlay();
        App.dirty = true;
        saveAuto('incident');
      }
    } else if (g.pendingSummary) {
      if (!App.overlay || App.overlay.type !== 'daySummary') {
        App.overlay = { type: 'daySummary', pending: true };
        renderAll();
        saveAuto('day_report');
      }
    }
  }

  // ---------- 主循环 ----------
  function tick() {
    const now = performance.now();
    let dt = (now - App.lastTick) / 1000;
    App.lastTick = now;
    if (dt < 0) dt = 0;
    if (dt > 0.5) dt = 0.5; // 避免长卡顿后跳跃；隐藏时已暂停
    const g = App.game;
    if (g && !g.paused && !document.hidden) {
      g.simFrac = (g.simFrac || 0) + dt * g.speed;
      const whole = Math.floor(g.simFrac + 1e-9);
      if (whole > 0) {
        g.simFrac -= whole;
        if (g.simFrac < 0) g.simFrac = 0;
        E.advanceMinutes(g, whole);
        if (F) { F.ensureFull(g); F.advance(g, whole); F.syncDay(g); }
        if (F && g.pendingSummary && !g.pendingSummary.fullSettled) F.settleOperationsForSummary(g, g.pendingSummary);
        App.dirty = true;
      }
    }
    checkAutoEvents();
    if (App.dirty && now - App.lastViewRender > 250) {
      App.lastViewRender = now;
      if (!document.hidden) {
        const active = document.activeElement;
        const isInput = active && /INPUT|TEXTAREA|SELECT/.test(active.tagName);
        if (!isInput) {
          const isScenePark = !!(App.game && App.screen === 'park' && App.mapMode === 'scene');
          if (isScenePark) {
            // 场景模式：不整页重绘 #view，避免重置 CSS 动画 / 逐字 / 选中 / 滚动；仅局部更新动态文本
            renderTopbar();
            renderNav();
            updateSceneLive(App.game);
            if (I) { I.enhance($('topbar')); I.enhance($('bottomnav')); }
          } else {
            renderTopbar();
            renderView({ live: true });
            renderNav();
            if (I) { I.enhance($('topbar')); I.enhance($('view')); I.enhance($('bottomnav')); }
            try { syncAudioMood(); } catch (e) { /* ignore */ }
          }
          document.body.classList.toggle('in-game', !!App.game && App.screen !== 'start');
          App.dirty = false;
        }
      }
    }
    requestAnimationFrame(tick);
  }

  // ---------- 启动 ----------
  function init() {
    try {
      window.addEventListener('scroll', scheduleToastOcclusion, { passive: true });
      window.addEventListener('resize', scheduleToastOcclusion);
    } catch (e) { /* ignore */ }
    if (I) I.injectSprite();
    setupFileInput();
    document.addEventListener('click', function (e) {
      const el = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!el) return;
      if (el.disabled) return;
      const act = el.getAttribute('data-act');
      const ds = {};
      for (const k of Object.keys(el.dataset || {})) ds[k] = el.dataset[k];
      // dataset 已包含 act；复制一次便于 switch 使用
      ds.act = act;
      App._lastActionEl = el;
      try { handleAction(act, ds, el); }
      catch (err) {
        console.error(err);
        showToast('⛔ 操作出错：' + (err && err.message ? err.message : '未知错误'), 'danger');
      }
      finally { App._lastActionEl = null; }
    });
    document.addEventListener('click', function (e) {
      if (!App.overlay || !App._overlayOpen || App._modalClosable === false) return;
      const bd = e.target.closest ? e.target.closest('.modal-backdrop') : null;
      if (bd && !(e.target.closest && e.target.closest('.modal'))) {
        e.preventDefault();
        closeOverlay();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (!App.overlay || !App._overlayOpen) return;
      if (e.key === 'Escape' || e.key === 'Esc') {
        if (App._modalClosable !== false) { e.preventDefault(); closeOverlay(); }
        return;
      }
      if (e.key === 'Tab') {
        const modal = document.querySelector('#overlay .modal');
        if (!modal) return;
        const focusables = Array.from(modal.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter(function (n) {
          const r = n.getBoundingClientRect();
          const cs = getComputedStyle(n);
          return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
        });
        if (!focusables.length) { e.preventDefault(); try { modal.focus(); } catch (err) {} return; }
        const first = focusables[0], last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === modal || !modal.contains(active))) {
          e.preventDefault(); try { last.focus(); } catch (err) {}
        } else if (!e.shiftKey && (active === last || !modal.contains(active))) {
          e.preventDefault(); try { first.focus(); } catch (err) {}
        }
      }
    });
    document.addEventListener('toggle', function (e) {
      const d = e.target;
      if (d && d.matches && d.matches('details.goal-fold')) {
        const sm = d.querySelector('summary');
        if (sm) sm.setAttribute('aria-expanded', d.open ? 'true' : 'false');
      }
    }, true);
    document.addEventListener('input', function (e) {
      const el = e.target && e.target.closest ? e.target.closest('[data-search]') : null;
      if (!el) return;
      const kind = el.getAttribute('data-search');
      App.q[kind] = el.value || '';
      const pos = el.selectionStart;
      clearTimeout(App.searchTimer);
      App.searchTimer = setTimeout(function () {
        const active = document.activeElement;
        App.dirty = false;
        renderView();
        const n = document.querySelector('[data-search="' + kind + '"]');
        if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) {} }
      }, 120);
    });
    document.addEventListener('visibilitychange', function () {
      const g = App.game;
      if (document.hidden) {
        if (g) {
          if (!g.paused) {
            g.prevSpeed = g.speed;
            E.pauseFor(g, 'background');
            App.bgPaused = true;
          }
          saveAuto('hidden');
        }
      } else {
        if (App.bgPaused) {
          App.bgPaused = false;
          App.lastTick = performance.now();
          showToast('⏸ 已暂停：切到后台，模拟已冻结，不补算离开时间；点「继续原倍速」恢复', 'warn');
          renderAll();
        }
      }
    });
    window.addEventListener('resize', function () {
      const tb = $('topbar');
      if (tb && !tb.classList.contains('hidden')) {
        try { document.documentElement.style.setProperty('--topbar-h', Math.round(tb.getBoundingClientRect().height) + 'px'); } catch (e) { /* ignore */ }
      }
    });
    window.addEventListener('beforeunload', function () {
      const g = App.game;
      if (g) {
        if (!g.paused) { g.prevSpeed = g.speed; E.pauseFor(g, 'exit'); }
        else if (g.pauseReason !== 'incident' && g.pauseReason !== 'day_summary') g.pauseReason = 'exit';
        saveAuto('exit');
      }
    });
    renderAll();
    App.lastTick = performance.now();
    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* 动物园派对 · 完整版引擎（纯逻辑，可在 Node 中直接测试）
 * 不依赖 DOM / localStorage；所有时间单位为「绝对模拟分钟」，Day1 00:00 = 0，新档从 480（Day1 08:00）开始。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'));
  else root.ZooEngine = factory(root.ZooData);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (D) {
  'use strict';

  const B = D.BUILDINGS;
  const S = D.SPECIES;
  const STAFF = D.STAFF_ROLES;
  const GROUPS = D.GUEST_GROUPS;
  const INCIDENT = D.INCIDENT_FOODPOISON;

  function clamp(min, max, v) { return Math.min(max, Math.max(min, v)); }
  function sumObj(o) { return Object.keys(o || {}).reduce((s, k) => s + (Number(o[k]) || 0), 0); }
  // 全量建筑等级/有效数值（无 level 时等价 Lv1）
  function levelOf(b) { return Math.min(3, Math.max(1, (b && b.level) || 1)); }
  function capOf(b) {
    const def = B[b.id] || {};
    const arr = def.capByLevel;
    if (Array.isArray(arr) && arr.length) return arr[Math.min(arr.length - 1, levelOf(b) - 1)] || 0;
    return def.capacity || 0;
  }
  function viewOf(b) {
    const def = B[b.id] || {};
    const arr = def.viewByLevel;
    if (Array.isArray(arr) && arr.length) return arr[Math.min(arr.length - 1, levelOf(b) - 1)] || 0;
    return def.view || 0;
  }
  function maintOf(b) {
    const def = B[b.id] || {};
    const arr = def.maintList;
    if (Array.isArray(arr) && arr.length) return arr[Math.min(arr.length - 1, levelOf(b) - 1)] || 0;
    return def.maint || 0;
  }

  // ---------- 随机数（确定性，存档只保存 rngState） ----------
  function rngNext(state) {
    let t = (state.rngState >>> 0) + 0x6D2B79F5;
    state.rngState = t >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ---------- 存档完整性 ----------
  function stableStringify(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
    const keys = Object.keys(v).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ':' + stableStringify(v[k])).join(',') + '}';
  }
  function hashString(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function checksumState(state) { return hashString(stableStringify(state)); }
  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }

  // ---------- 时间 ----------
  function getDay(state) { return Math.floor(state.totalMin / 1440) + 1; }
  function getMinuteOfDay(state) { return state.totalMin % 1440; }
  function isOpenTime(state) {
    const m = getMinuteOfDay(state);
    return m >= D.OPEN_START && m < D.OPEN_END;
  }
  function formatHM(totalMin) {
    const m = ((totalMin % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }
  function formatClock(state) {
    const day = getDay(state);
    const mod = getMinuteOfDay(state);
    const open = mod >= D.OPEN_START && mod < D.OPEN_END;
    let phase = '闭园';
    if (day === 1 && state.firstDayClosed) phase = '筹备闭园';
    else if (open) phase = '开园';
    return { day, hhmm: formatHM(state.totalMin), phase, minuteOfDay: mod };
  }
  function canToggleFirstDayClosed(state) {
    const day = getDay(state);
    return day === 1 && getMinuteOfDay(state) < D.OPEN_START;
  }
  function setFirstDayClosed(state, closed) {
    if (!canToggleFirstDayClosed(state)) return { ok: false, reason: '仅 Day1 09:00 前可切换筹备闭园' };
    state.firstDayClosed = !!closed;
    addLog(state, closed ? '🌱 今日暂不开园（筹备建设）：施工/运输/责任照常，09:00 后不再接待游客。' : '🌱 已取消筹备闭园：今日 09:00 起正常开园。');
    return { ok: true };
  }

  // ---------- 初始状态 ----------
  function initialToday(day, cashStart) {
    const groupCounts = {};
    GROUPS.forEach(g => { groupCounts[g.id] = 0; });
    return {
      day,
      cashStart: cashStart == null ? 0 : cashStart,
      income: { ticket: 0, food: 0, gift: 0, donation: 0 },
      expense: { wage: 0, animal: 0, maint: 0, supplies: 0, foodCost: 0, giftCost: 0, incident: 0, build: 0, animals: 0, transport: 0, other: 0 },
      admitted: 0, refusedTicket: 0, refusedCap: 0,
      hiSum: 0, hiCount: 0, exits: {},
      groupCounts, groupTrialOrdinal: 0,
      visitorAccum: 0, foodAcc: 0, giftAcc: 0, donAcc: 0,
      snackSold: 0, giftSold: 0, restUsed: 0, viewUsed: {},
      receipts: [], visitors: [],
      miss: { food: 0, rest: 0, view: 0, queue: 0, congestion: 0, noExhibit: 0, price: 0, cap: 0, retail: 0 },
      priceRefusals: {},
      lastDemand: 0,
      debtWageAdded: 0
    };
  }

  function freshWeekly(weekStartDay) {
    const goals = {};
    D.WEEKLY_GOALS.forEach(g => { goals[g.id] = { progress: 0, completed: false }; });
    return { weekStartDay: weekStartDay || 1, goals, wg04Streak: 0, bestSA: 0, stickersTotal: 0 };
  }

  function createNewGame(nowIso) {
    const now = nowIso || new Date().toISOString();
    const state = {
      saveVersion: D.SAVE_VERSION,
      createdAt: now, updatedAt: now,
      uidSeq: 0,
      totalMin: 480, // Day1 08:00
      paused: true, speed: 4, prevSpeed: 4, pauseReason: 'new_game',
      ticketPrice: 20, pendingTicketPrice: null,
      entryCap: 0, pendingEntryCap: null,
      observeDays: [7, 30],
      firstDayClosed: false,
      cash: 6000, rep: 40, cp: 0, debt: 0, consecutiveDebtDays: 0,
      accrual: { wage: 0, animal: 0, maint: 0, supplies: 0 },
      debtWageToday: false,
      rngState: 0x1234abcd,
      buildings: [], animals: [], orders: [], staff: [],
      today: initialToday(1, 6000),
      reports: [],
      codexSeen: [],
      stats: { firstDisplayAt: null, firstVisitorAt: null, autoPauseCountToday: 0, autoPauseCountTotal: 0, clicks: 0 },
      incident: { pending: null, history: [], lastTriggeredAt: -99999 },
      weekly: freshWeekly(1),
      autoPauseMode: 'standard',
      pureText: false,
      ui: {
        tutorials: { market: false, staff: false, build: false, manage: false },
        hideNextStop: false, ftueCollapsed: false, phaseDismissed: [], blueprintAdopted: false
      },
      pendingSummary: null,
      phaseReminder: null,
      log: [],
      lastClosedLogDay: 0
    };
    // 初始免费道路 (1,1)
    state.buildings.push(makeBuilding(state, 'bld_stone_path', 1, 1, 0, { status: 'done', free: true, costPaid: 0, doneAt: 0, startedAt: 0 }));
    addLog(state, '🌱 新档已建立：Day1 08:00，初始暂停。现金 6000G / 口碑 40 / 保育点 0。');
    return state;
  }

  function nextUid(state, prefix) {
    state.uidSeq = (state.uidSeq || 0) + 1;
    return prefix + '_' + state.uidSeq;
  }
  function addLog(state, text) {
    state.log.push({ t: state.totalMin, day: getDay(state), text });
    if (state.log.length > 80) state.log.shift();
  }

  function makeBuilding(state, id, x, y, rot, opts) {
    const def = B[id];
    const r = ((rot || 0) % 2 + 2) % 2;
    const w = def.canRotate && r === 1 ? def.h : def.w;
    const h = def.canRotate && r === 1 ? def.w : def.h;
    const cells = [];
    for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) cells.push({ x: x + dx, y: y + dy });
    const o = opts || {};
    return {
      uid: nextUid(state, 'b'), id, x, y, rot: r, w, h, cells,
      status: o.status || (def.buildMin > 0 ? 'building' : 'done'),
      startedAt: o.startedAt != null ? o.startedAt : state.totalMin,
      doneAt: o.doneAt != null ? o.doneAt : state.totalMin + (def.buildMin || 0),
      costPaid: o.costPaid != null ? o.costPaid : def.cost,
      free: !!o.free,
      level: o.level || 1,
      closedUntil: null
    };
  }

  function cellKey(x, y) { return x + ',' + y; }
  function footprintCells(id, x, y, rot) {
    const def = B[id];
    const r = ((rot || 0) % 2 + 2) % 2;
    const w = def.canRotate && r === 1 ? def.h : def.w;
    const h = def.canRotate && r === 1 ? def.w : def.h;
    const cells = [];
    for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) cells.push({ x: x + dx, y: y + dy });
    return cells;
  }
  function occupancy(state) {
    const map = new Map();
    for (const b of state.buildings) for (const c of b.cells) map.set(cellKey(c.x, c.y), b);
    return map;
  }
  function neighbors(x, y) { return [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }]; }

  function computeConnectivity(state) {
    const map = occupancy(state);
    const reachableRoads = new Set();
    const startKey = cellKey(1, 1);
    const startB = map.get(startKey);
    if (startB && startB.status === 'done' && B[startB.id].cat === 'road') {
      reachableRoads.add(startKey);
      const queue = [startKey];
      while (queue.length) {
        const k = queue.shift();
        const [x, y] = k.split(',').map(Number);
        for (const n of neighbors(x, y)) {
          if (n.x < 1 || n.y < 1 || n.x > D.GRID_W || n.y > D.GRID_H) continue;
          const nk = cellKey(n.x, n.y);
          if (reachableRoads.has(nk)) continue;
          const b = map.get(nk);
          if (b && b.status === 'done' && B[b.id].cat === 'road') {
            reachableRoads.add(nk);
            queue.push(nk);
          }
        }
      }
    }
    const connected = new Set();
    for (const b of state.buildings) {
      if (b.status !== 'done') continue;
      const def = B[b.id];
      if (def.cat === 'road') {
        if (reachableRoads.has(cellKey(b.x, b.y))) connected.add(b.uid);
        continue;
      }
      let ok = false;
      for (const c of b.cells) {
        for (const n of neighbors(c.x, c.y)) {
          if (reachableRoads.has(cellKey(n.x, n.y))) { ok = true; break; }
        }
        if (ok) break;
      }
      if (ok) connected.add(b.uid);
    }
    let minRoadCap = Infinity;
    for (const b of state.buildings) {
      if (b.status === 'done' && B[b.id].cat === 'road' && reachableRoads.has(cellKey(b.x, b.y))) {
        minRoadCap = Math.min(minRoadCap, B[b.id].roadCap || 0);
      }
    }
    const gateB = map.get(startKey);
    const gateCap = gateB && gateB.status === 'done' && B[gateB.id].cat === 'road' ? (B[gateB.id].roadCap || 0) : 0;
    return {
      map, reachableRoads, connected,
      minRoadCap: minRoadCap === Infinity ? 0 : minRoadCap,
      gateCap
    };
  }

  function animalBatchesIn(state, uid) { return state.animals.filter(a => a.buildingUid === uid); }
  function occupiedExhibitBuildings(state) {
    const uids = new Set(state.animals.map(a => a.buildingUid));
    return state.buildings.filter(b => b.status === 'done' && uids.has(b.uid) && B[b.id].exhibitType);
  }
  function roleForExhibit(def) {
    if (def.exhibitType === 'land') return 'wrk_keeper';
    if (def.exhibitType === 'aviary') return 'wrk_aviculturist';
    if (def.exhibitType === 'aquarium') return 'wrk_aquarist';
    if (def.exhibitType === 'exhibit') return 'wrk_exhibitry';
    return null;
  }
  function isBuildingClosed(state, b) {
    if (state.incident.pending && state.incident.pending.targetUid === b.uid) return true;
    if (b.closedUntil && state.totalMin < b.closedUntil) return true;
    return false;
  }

  // ---------- 员工工作量 / 覆盖 ----------
  function computeWorkload(state, connOpt) {
    const conn = connOpt || computeConnectivity(state);
    const penalty = state.debtWageToday ? 0.5 : 1;
    const byRole = {};
    for (const role of D.STAFF_ORDER) {
      const def = STAFF[role];
      const count = state.staff.filter(s => s.role === role).length;
      const capWU = Math.floor(count * def.wu * penalty);
      byRole[role] = {
        role, name: def.name, count, capWU, requiredWU: 0, objects: 0,
        coverCap: count * (def.cover || 999), short: false,
        load: 0, cap: count * (def.capacity || 0) * penalty, rate: null
      };
    }
    const occupied = occupiedExhibitBuildings(state);
    occupied.sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0) || String(a.uid).localeCompare(String(b.uid)));
    const infoByB = {};
    for (const b of occupied) {
      const def = B[b.id];
      const batches = animalBatchesIn(state, b.uid);
      const units = batches.reduce((s, a) => s + a.qty, 0);
      const wu = 2 + Math.ceil(units / 4);
      const role = roleForExhibit(def);
      infoByB[b.uid] = { role, wu, units };
      if (role && byRole[role]) {
        byRole[role].requiredWU += wu;
        byRole[role].objects += 1;
      }
      byRole.wrk_vet.requiredWU += 1;
      byRole.wrk_vet.objects += 1;
    }
    const careByBuilding = {};
    for (const role of ['wrk_keeper', 'wrk_aviculturist', 'wrk_aquarist', 'wrk_exhibitry']) {
      const r = byRole[role];
      if (!r) continue;
      let remWU = r.capWU, covered = 0;
      for (const b of occupied) {
        if (infoByB[b.uid].role !== role) continue;
        const need = infoByB[b.uid].wu;
        if (covered < r.coverCap && remWU >= need) {
          careByBuilding[b.uid] = 15; remWU -= need; covered++;
        } else if (covered < r.coverCap && remWU > 0) {
          careByBuilding[b.uid] = 6; remWU = 0; covered++;
        } else {
          careByBuilding[b.uid] = 0;
        }
      }
      r.short = r.requiredWU > r.capWU || r.objects > r.coverCap;
    }
    // 兽医
    const v = byRole.wrk_vet;
    const medByBuilding = {};
    let vetRem = v.capWU, vetCovered = 0;
    for (const b of occupied) {
      if (vetCovered < v.coverCap && vetRem >= 1) { medByBuilding[b.uid] = 10; vetRem -= 1; vetCovered++; }
      else medByBuilding[b.uid] = 0;
    }
    v.short = v.requiredWU > v.capWU || v.objects > v.coverCap;
    // 清洁负荷
    const c = byRole.wrk_cleaner;
    const roadTiles = conn.reachableRoads.size;
    const animalExhibits = occupied.length;
    const facilityCount = state.buildings.filter(b => b.status === 'done' && conn.connected.has(b.uid) && B[b.id].service).length;
    const load = (roadTiles / 15 * 2) + animalExhibits * 2 + facilityCount * 2;
    c.load = Math.round(load * 100) / 100;
    c.cap = Math.round(c.count * 12 * penalty * 100) / 100;
    c.rate = load <= 0 ? (c.count > 0 ? 1 : 0) : (c.count > 0 ? Math.min(1, c.cap / load) : 0);
    c.short = c.cap < load;
    return { conn, byRole, careByBuilding, medByBuilding, occupied, infoByB };
  }

  // ---------- 福利 / 吸引 ----------
  function countSceneryNeighbors(state, b, map) {
    const cells = new Set();
    for (const c of b.cells) {
      for (const n of neighbors(c.x, c.y)) {
        const nb = map.get(cellKey(n.x, n.y));
        if (nb && nb.status === 'done' && (B[nb.id].scenery || 0) > 0) cells.add(cellKey(n.x, n.y));
      }
    }
    return cells.size;
  }

  function computeWelfare(state, connOpt, workloadOpt) {
    const conn = connOpt || computeConnectivity(state);
    const wl = workloadOpt || computeWorkload(state, conn);
    const byBuilding = {};
    let wSum = 0, wN = 0, minW = null, Ssum = 0;
    const displayedSpecies = new Set();
    const displayedBuildings = [];
    for (const b of state.buildings) {
      if (b.status !== 'done') continue;
      const def = B[b.id];
      if (!def.exhibitType) continue;
      const batches = animalBatchesIn(state, b.uid);
      if (!batches.length) continue;
      const connected = conn.connected.has(b.uid);
      const totalQty = batches.reduce((s, a) => s + a.qty, 0);
      const effCap = capOf(b);
      const space = totalQty <= effCap ? 20 : 0;
      let social = 15, socialWarn = null;
      const alpacaQty = batches.filter(a => a.speciesId === 'ani_alpaca').reduce((s, a) => s + a.qty, 0);
      if (alpacaQty > 0 && alpacaQty < 2) { social = 0; socialWarn = '羊驼少于 2 只：群居福利下降'; }
      let scenery4 = 1;
      if (def.exhibitType === 'land') scenery4 = countSceneryNeighbors(state, b, conn.map);
      const env = def.exhibitType === 'land' ? (scenery4 >= 1 ? 15 : 0) : 15;
      const care = wl.careByBuilding[b.uid] != null ? wl.careByBuilding[b.uid] : 0;
      const med = wl.medByBuilding[b.uid] != null ? wl.medByBuilding[b.uid] : 0;
      const health = 10;
      const w = clamp(0, 100, 15 + space + social + env + care + med + health);
      const warnings = [];
      if (!connected) warnings.push('未连通道路：不产生观赏收入');
      if (def.exhibitType === 'land' && scenery4 < 1) warnings.push('缺邻接景观：4-邻需林荫/花坛/遮阳');
      if (care < 15) warnings.push('照护不足：检查饲养员/水族员/展箱员是否覆盖');
      if (med < 10) warnings.push('医疗巡检不足：缺兽医或超过覆盖上限');
      if (socialWarn) warnings.push(socialWarn);
      let bS = 0;
      if (connected) {
        const wMult = w >= 75 ? 1 : w >= 50 ? 0.8 : w >= 30 ? 0.5 : 0.2;
        for (const a of batches) {
          const sp = S[a.speciesId];
          if (!sp) continue;
          let mult = wMult;
          if (a.speciesId === 'ani_alpaca' && a.qty < 2) mult *= 0.7;
          bS += sp.attraction * a.qty * mult;
          displayedSpecies.add(a.speciesId);
        }
        displayedBuildings.push(b.uid);
        if (minW === null || w < minW) minW = w;
      }
      wSum += w * totalQty; wN += totalQty;
      Ssum += bS;
      byBuilding[b.uid] = {
        uid: b.uid, b, def, batches, w, connected, scenery4, care, med, social, env, space,
        capacity: effCap, used: totalQty, warnings, attraction: Math.round(bS * 100) / 100,
        viewCap: viewOf(b)
      };
    }
    return {
      byBuilding, avgW: wN ? wSum / wN : 0,
      minW, S_all: Math.round(Ssum * 100) / 100,
      displayedSpecies: [...displayedSpecies], displayedBuildings
    };
  }

  // ---------- 卫生 / 事故风险 ----------
  function computeHygiene(state, connOpt, workloadOpt) {
    const conn = connOpt || computeConnectivity(state);
    const wl = workloadOpt || computeWorkload(state, conn);
    const restrooms = state.buildings.filter(b => b.status === 'done' && conn.connected.has(b.uid) && b.id === 'bld_restroom' && !isBuildingClosed(state, b));
    const wcCap = restrooms.reduce((s, b) => s + capOf(b), 0);
    const cleanRate = wl.byRole.wrk_cleaner.rate;
    let rWc = 0;
    if (wcCap > 0) {
      const base = Math.min(1, wcCap / Math.max(1, state.today.admitted || 0));
      rWc = base * (cleanRate >= 0.5 ? 1 : 0.5);
    }
    return { conn, workload: wl, restrooms, wcCap, cleanRate: Math.round(cleanRate * 100) / 100, rWc: Math.round(rWc * 100) / 100 };
  }

  function operatingFacilities(state, service, connOpt) {
    const conn = connOpt || computeConnectivity(state);
    return state.buildings.filter(b => b.status === 'done' && conn.connected.has(b.uid) && B[b.id].service === service && !isBuildingClosed(state, b));
  }
  function operatingShades(state, connOpt) {
    const conn = connOpt || computeConnectivity(state);
    return state.buildings.filter(b => b.status === 'done' && conn.connected.has(b.uid) && b.id === 'bld_shade');
  }

  function computeFoodPoisonRisk(state) {
    const conn = computeConnectivity(state);
    const snacks = operatingFacilities(state, 'food', conn);
    const base = { eligible: false, pDay: 0, cleanRate: 0, rWc: 0, snackCount: snacks.length, reason: '' };
    if (!snacks.length) { base.reason = '没有运营中的餐饮店'; return base; }
    if ((state.today.admitted || 0) <= 0) { base.reason = '今日尚无入园游客'; return base; }
    const hy = computeHygiene(state, conn);
    let p = INCIDENT.p0;
    p *= hy.cleanRate >= 1 ? 0.6 : hy.cleanRate >= 0.75 ? 1.0 : 1.5;
    p *= hy.rWc >= 1 ? 0.7 : hy.rWc >= 0.8 ? 1.0 : 1.3;
    p *= 1.3; // firstaid_ok = 0（本版未开放医务室）
    p *= snacks.length >= 3 ? 1.3 : snacks.length === 2 ? 1.15 : 1.0;
    p = clamp(0, 0.25, p);
    const cooldownUntil = (state.incident.lastTriggeredAt || -99999) + INCIDENT.cooldownDays * 1440;
    return {
      eligible: true, pDay: Math.min(0.5, p), cleanRate: hy.cleanRate, rWc: hy.rWc,
      snackCount: snacks.length, cooldownUntil,
      onCooldown: state.totalMin < cooldownUntil,
      reason: state.totalMin < cooldownUntil ? '事故冷却中' : ''
    };
  }

  function rollIncident(state) {
    const inc = state.incident;
    if (inc.pending) return false;
    const r = computeFoodPoisonRisk(state);
    if (!r.eligible || r.onCooldown) return false;
    if (state.totalMin - (inc.lastTriggeredAt || -99999) < 1440) return false;
    const pBatch = 1 - Math.pow(1 - r.pDay, 1 / 96);
    if (rngNext(state) < pBatch) {
      triggerFoodPoison(state, { random: true });
      return true;
    }
    return false;
  }

  function triggerFoodPoison(state, opts) {
    const o = opts || {};
    if (state.incident.pending) return { ok: false, reason: '已有待处理事故' };
    const conn = computeConnectivity(state);
    const candidates = state.buildings
      .filter(b => b.status === 'done' && conn.connected.has(b.uid) && b.id === 'bld_snack')
      .sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0) || String(a.uid).localeCompare(String(b.uid)));
    if (!candidates.length) return { ok: false, reason: '需先建好并连通餐饮店' };
    const operating = candidates.filter(b => !isBuildingClosed(state, b));
    if (!operating.length) return { ok: false, reason: '餐饮店当前停业/整改中，无法触发' };
    const target = operating[0];
    const N = state.today.admitted || 0;
    const m = Math.min(10, Math.max(3, Math.floor(N * 0.08)));
    const L = INCIDENT.baseLoss;
    const r = INCIDENT.repLoss;
    payCost(state, L, 'incident');
    state.rep = clamp(0, 100, state.rep - r);
    state.incident.lastTriggeredAt = state.totalMin;
    state.incident.pending = {
      id: 'inc_' + state.totalMin,
      type: 'inc_foodpoison',
      triggeredAt: state.totalMin,
      targetUid: target.uid,
      targetName: B[target.id].name,
      affectedGuests: m,
      loss: L,
      orderPenalty: INCIDENT.orderPenalty,
      repLoss: r,
      options: INCIDENT.options,
      defaultText: INCIDENT.defaultText
    };
    addLog(state, `🍱 食物中毒：${m} 名游客餐后不适（无血腥）。支出 ${L}G、口碑 −${r}；涉事餐饮店已停业待处理。`);
    pauseFor(state, 'incident');
    state.stats.autoPauseCountToday = (state.stats.autoPauseCountToday || 0) + 1;
    state.stats.autoPauseCountTotal = (state.stats.autoPauseCountTotal || 0) + 1;
    return { ok: true, incident: state.incident.pending };
  }

  function incidentOptionAvailable(state, key) {
    const inc = state.incident.pending;
    if (!inc) return { ok: false, reason: '没有待处理事故' };
    if (key === 'A') {
      if (!state.staff.some(s => s.role === 'wrk_cleaner')) return { ok: false, reason: '缺：至少 1 名清洁工在岗' };
      if (state.cash < 20) return { ok: false, reason: `现金差 ${20 - state.cash}G` };
      return { ok: true };
    }
    if (key === 'B') return { ok: false, reason: '缺：已建且生效的医务室（本版未开放医务室）' };
    if (key === 'C') return { ok: true };
    if (key === 'D') return { ok: true };
    return { ok: false, reason: '未知方案' };
  }

  function resolveIncident(state, key) {
    const inc = state.incident.pending;
    if (!inc) return { ok: false, reason: '没有待处理事故' };
    const avail = incidentOptionAvailable(state, key);
    if (!avail.ok) return avail;
    let fee = 0, closedUntil = inc.triggeredAt + 2880, label = '默认处置：停业 2 日';
    if (key === 'A') { fee = 20; label = '停业消毒+食材封存'; closedUntil = inc.triggeredAt + 240; }
    else if (key === 'C') { fee = 0; label = '停业整顿 1 日'; closedUntil = inc.triggeredAt + 1440; }
    else if (key === 'D') { fee = 0; label = '默认处置：停业 2 日'; closedUntil = inc.triggeredAt + 2880; }
    if (fee > 0) payCost(state, fee, 'incident');
    const b = state.buildings.find(x => x.uid === inc.targetUid);
    if (b) b.closedUntil = closedUntil;
    state.incident.history.push(Object.assign({}, inc, { choice: key, label, fee, closedUntil, resolvedAt: state.totalMin }));
    state.incident.pending = null;
    state.paused = true;
    state.pauseReason = 'incident_resolved';
    addLog(state, `✅ 事故处理：${label}${fee ? `（${fee}G）` : ''}；${inc.targetName}停业至 ${formatHM(closedUntil)}（第 ${Math.floor(closedUntil / 1440) + 1} 天）。`);
    return { ok: true, fee, closedUntil, label };
  }

  // ---------- 财务 ----------
  function earn(state, amount, category) {
    if (amount <= 0) return;
    state.cash += amount;
    state.today.income[category] = (state.today.income[category] || 0) + amount;
  }
  function payCost(state, amount, category) {
    if (amount <= 0) return;
    state.today.expense[category] = (state.today.expense[category] || 0) + amount;
    if (state.cash >= amount) state.cash -= amount;
    else {
      const short = amount - state.cash;
      state.cash = 0;
      state.debt += short;
    }
  }

  // ---------- 建造 ----------
  function canPlace(state, bldId, x, y, rot) {
    const def = B[bldId];
    if (!def) return { ok: false, reason: '未知建筑' };
    const r = ((rot || 0) % 2 + 2) % 2;
    const cells = footprintCells(bldId, x, y, r);
    for (const c of cells) {
      if (c.x < 1 || c.y < 1 || c.x > D.GRID_W || c.y > D.GRID_H) return { ok: false, reason: '越界：超出 8×8 地图', cells };
    }
    const map = occupancy(state);
    if (def.cat === 'road') {
      const target = { x, y };
      const occ = map.get(cellKey(x, y));
      if (def.id === 'bld_avenue') {
        if (occ) {
          if (occ.id === 'bld_stone_path' && occ.status === 'done') {
            const cost = 30;
            if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G`, cells, cost };
            return { ok: true, mode: 'upgrade', targetUid: occ.uid, cost, cells, w: 1, h: 1 };
          }
          return { ok: false, reason: '此处已有建筑/道路，无法升级', cells };
        }
        const conn = computeConnectivity(state);
        const adj = neighbors(x, y).some(n => conn.reachableRoads.has(cellKey(n.x, n.y)));
        if (!adj) return { ok: false, reason: '新道路必须紧邻已连通道路', cells };
        const cost = 30;
        if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G`, cells, cost };
        return { ok: true, mode: 'new', cost, cells, w: 1, h: 1 };
      }
      if (occ) return { ok: false, reason: '此处已有道路/建筑', cells };
      const conn = computeConnectivity(state);
      const adj = neighbors(x, y).some(n => conn.reachableRoads.has(cellKey(n.x, n.y)));
      if (!adj) return { ok: false, reason: '新道路必须紧邻已连通道路', cells };
      const cost = def.cost;
      if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G`, cells, cost };
      return { ok: true, mode: 'new', cost, cells, w: 1, h: 1 };
    }
    for (const c of cells) {
      const occ = map.get(cellKey(c.x, c.y));
      if (occ) {
        const def2 = B[occ.id];
        return { ok: false, reason: `不能放在这里：与「${def2.name}」重叠`, cells, overlap: occ.uid };
      }
    }
    const conn = computeConnectivity(state);
    const adj = cells.some(c => neighbors(c.x, c.y).some(n => conn.reachableRoads.has(cellKey(n.x, n.y))));
    if (!adj) return { ok: false, reason: '未连通：建筑至少一格需 4-邻已连通道路', cells };
    const cost = def.cost;
    if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G（现有 ${state.cash}G）`, cells, cost };
    return { ok: true, mode: 'new', cost, cells, w: def.canRotate && r === 1 ? def.h : def.w, h: def.canRotate && r === 1 ? def.w : def.h };
  }

  function placeBuilding(state, bldId, x, y, rot) {
    const chk = canPlace(state, bldId, x, y, rot);
    if (!chk.ok) return chk;
    const def = B[bldId];
    if (chk.mode === 'upgrade') {
      const occ = state.buildings.find(b => b.uid === chk.targetUid);
      payCost(state, chk.cost, 'build');
      occ.id = 'bld_avenue';
      occ.costPaid = (occ.costPaid || 0) + chk.cost;
      occ.doneAt = state.totalMin;
      occ.startedAt = state.totalMin;
      addLog(state, `🛣️ 石板路已原位升级为林荫大道（${chk.cost}G）。`);
      return { ok: true, upgraded: true, building: occ, cost: chk.cost };
    }
    payCost(state, chk.cost, 'build');
    const b = makeBuilding(state, bldId, x, y, rot, { status: def.buildMin > 0 ? 'building' : 'done' });
    state.buildings.push(b);
    if (def.buildMin > 0) addLog(state, `🏗️ 已开工：${def.name}，造价 ${chk.cost}G，预计 ${formatHM(b.doneAt)} 完工。`);
    else addLog(state, `🏗️ 已建成：${def.name}（${chk.cost}G）。`);
    return { ok: true, building: b, cost: chk.cost };
  }

  function validateBlueprint(state) {
    if (state.ui && state.ui.blueprintAdopted) return { ok: false, reason: '已采用推荐蓝图' };
    if (state.cash < D.BLUEPRINT.totalCost) return { ok: false, reason: `现金差 ${D.BLUEPRINT.totalCost - state.cash}G（需要 ${D.BLUEPRINT.totalCost}G）` };
    const map = occupancy(state);
    const freeKey = cellKey(1, 1);
    const freeB = map.get(freeKey);
    if (!freeB || freeB.id !== 'bld_stone_path') return { ok: false, reason: '入口首格不是原始石板路，无法按蓝图改造' };
    for (const r of D.BLUEPRINT.newStoneRoads) {
      if (map.has(cellKey(r.x, r.y))) return { ok: false, reason: `蓝图地块 (${r.x},${r.y}) 已被占用，请手动补齐` };
    }
    for (const bi of D.BLUEPRINT.buildings) {
      const def = B[bi.id];
      for (const c of footprintCells(bi.id, bi.x, bi.y, bi.rot)) {
        if (c.x < 1 || c.y < 1 || c.x > D.GRID_W || c.y > D.GRID_H) return { ok: false, reason: '蓝图越界' };
        if (map.has(cellKey(c.x, c.y))) return { ok: false, reason: `蓝图地块 (${c.x},${c.y}) 已被占用，请手动补齐` };
      }
      if (!def) return { ok: false, reason: '蓝图建筑缺失' };
    }
    return { ok: true, cost: D.BLUEPRINT.totalCost };
  }

  function applyBlueprint(state) {
    const chk = validateBlueprint(state);
    if (!chk.ok) return chk;
    payCost(state, D.BLUEPRINT.totalCost, 'build');
    // 8 格石板路
    for (const r of D.BLUEPRINT.newStoneRoads) {
      const b = makeBuilding(state, 'bld_stone_path', r.x, r.y, 0, { status: 'done', costPaid: 10 });
      state.buildings.push(b);
    }
    // 首格升级林荫
    const first = state.buildings.find(b => b.cells.some(c => c.x === 1 && c.y === 1));
    if (first) { first.id = 'bld_avenue'; first.costPaid = 30; }
    // 设施建筑
    for (const bi of D.BLUEPRINT.buildings) {
      const def = B[bi.id];
      const b = makeBuilding(state, bi.id, bi.x, bi.y, bi.rot, {
        status: def.buildMin > 0 ? 'building' : 'done',
        costPaid: def.cost
      });
      state.buildings.push(b);
    }
    state.ui.blueprintAdopted = true;
    addLog(state, `🏗️ 已采用 295G 推荐蓝图：道路 8 格+首格林荫、洗手间、餐饮店、遮阳棚、花坛；餐饮/WC 预计 ${formatHM(state.totalMin + 240)} 完工。不建售票处（入口自助 30 人/日）。`);
    return { ok: true, cost: 295 };
  }

  function demolishInfo(state, uid) {
    const b = state.buildings.find(x => x.uid === uid);
    if (!b) return { ok: false, reason: '建筑不存在' };
    const def = B[b.id];
    if (b.free) return { ok: false, reason: '初始免费道路不可拆除' };
    if (def.cat === 'road') return { ok: false, reason: '道路不可拆除（原型简化）' };
    if (animalBatchesIn(state, uid).length > 0) return { ok: false, reason: '有动物在馆：原型不支持搬迁/出售，不能拆除' };
    if (state.orders.some(o => o.targetUid === uid && ['transit', 'waiting_receive', 'waiting_space'].includes(o.status))) {
      return { ok: false, reason: '有在途/待接收订单指向此建筑，不能拆除' };
    }
    const refund = Math.floor((b.costPaid || 0) * 0.5);
    return { ok: true, refund };
  }
  function demolishBuilding(state, uid) {
    const info = demolishInfo(state, uid);
    if (!info.ok) return info;
    const idx = state.buildings.findIndex(b => b.uid === uid);
    const b = state.buildings[idx];
    const def = B[b.id];
    state.buildings.splice(idx, 1);
    state.cash += info.refund;
    state.today.expense.build = (state.today.expense.build || 0) - info.refund;
    addLog(state, `🧹 已拆除 ${def.name}，按已投入 50% 退回 ${info.refund}G。`);
    return { ok: true, refund: info.refund };
  }

  // ---------- 员工 ----------
  function hireStaff(state, role) {
    if (!STAFF[role]) return { ok: false, reason: '未知岗位' };
    const def = STAFF[role];
    const count = state.staff.filter(s => s.role === role).length;
    const names = D.STAFF_NAMES[role] || [def.name];
    let name = names[count % names.length];
    if (count >= names.length) name += '·' + (Math.floor(count / names.length) + 1);
    const s = { uid: nextUid(state, 's'), role, name, hiredAt: state.totalMin, wage: def.wage };
    state.staff.push(s);
    addLog(state, `🧑‍🌾 已招聘 ${def.name} ${name}（${def.wage}G/日，自 ${formatHM(state.totalMin)} 起按分钟记账）。`);
    return { ok: true, staff: s };
  }
  function hireRecommendedStaff(state) {
    const added = [];
    for (const role of Object.keys(D.BLUEPRINT.staff)) {
      const need = D.BLUEPRINT.staff[role];
      let have = state.staff.filter(s => s.role === role).length;
      while (have < need) { const r = hireStaff(state, role); if (r.ok) added.push(r.staff); have++; }
    }
    if (!added.length) return { ok: false, reason: '推荐员工（1饲养员+1兽医+2清洁工）已齐' };
    return { ok: true, added };
  }
  function dismissStaff(state, uid) {
    const idx = state.staff.findIndex(s => s.uid === uid);
    if (idx < 0) return { ok: false, reason: '员工不存在' };
    const s = state.staff[idx];
    state.staff.splice(idx, 1);
    addLog(state, `👋 已解雇 ${STAFF[s.role].name} ${s.name}；已发生的工资照付，不再产生后续工资。`);
    return { ok: true };
  }
  function recommendedStaffReady(state) {
    return Object.keys(D.BLUEPRINT.staff).every(role => state.staff.filter(s => s.role === role).length >= D.BLUEPRINT.staff[role]);
  }

  // ---------- 市场 / 订单 ----------
  function buildingUsage(state, uid) {
    const animals = state.animals.filter(a => a.buildingUid === uid);
    const used = animals.reduce((s, a) => s + a.qty, 0);
    let reserved = 0;
    for (const o of state.orders) {
      if (o.targetUid === uid && ['transit', 'waiting_receive', 'waiting_space'].includes(o.status)) reserved += o.qty;
    }
    const b = state.buildings.find(x => x.uid === uid);
    const cap = b ? capOf(b) : 0;
    return { used, reserved, total: used + reserved, cap, free: cap - used - reserved };
  }

  function suitableBuildings(state, speciesId, connOpt) {
    const sp = S[speciesId];
    const conn = connOpt || computeConnectivity(state);
    if (!sp) return [];
    return state.buildings.filter(b => {
      const def = B[b.id];
      if (!def.exhibitType) return false;
      if (Array.isArray(sp.buildings) && sp.buildings.length) return sp.buildings.includes(b.id);
      return def.exhibitType === sp.exhibitType;
    }).map(b => {
      const u = buildingUsage(state, b.uid);
      const def = B[b.id];
      let ok = true, reason = '';
      if (b.status !== 'done') { ok = false; reason = '施工中'; }
      else if (!conn.connected.has(b.uid)) { ok = false; reason = '未连通道路'; }
      else if (u.free <= 0) { ok = false; reason = '已满'; }
      return { uid: b.uid, name: def.name, x: b.x, y: b.y, cap: capOf(b), usage: u, ok, reason };
    });
  }

  function validateOrder(state, speciesId, qty, targetUid, connOpt) {
    const sp = S[speciesId];
    if (!sp) return { ok: false, reason: '未知物种' };
    const q = Number(qty);
    if (!Number.isInteger(q) || q < 1) return { ok: false, reason: '数量需为正整数' };
    const maxDaily = sp.maxDaily || 2;
    if (q > maxDaily) return { ok: false, reason: `P1 兜底每日最多 ${maxDaily}${sp.unitKind === 'group' ? ' 群' : ' 只'}` };
    const conn = connOpt || computeConnectivity(state);
    const b = state.buildings.find(x => x.uid === targetUid);
    if (!b) return { ok: false, reason: '请先选择目标展馆' };
    const def = B[b.id];
    if (Array.isArray(sp.buildings) && sp.buildings.length) {
      if (!sp.buildings.includes(b.id)) return { ok: false, reason: `不适配：${sp.name}需要 ${sp.buildings.map(id => (B[id] ? B[id].name : id)).join(' / ')}` };
    } else if (def.exhibitType !== sp.exhibitType) return { ok: false, reason: `不适配：${sp.name}需要${exhibitName(sp.exhibitType)}` };
    if (b.status !== 'done') return { ok: false, reason: '目标展馆施工中，完工后才能下单' };
    if (!conn.connected.has(b.uid)) return { ok: false, reason: '目标展馆未连通道路' };
    const u = buildingUsage(state, b.uid);
    if (u.free < q) return { ok: false, reason: `空间不足：剩余 ${Math.max(0, u.free)}${sp.unitLabel.startsWith('群') ? ' 群' : ' 只'}` };
    if (!state.staff.some(s => s.role === 'wrk_cleaner' || s.role === 'wrk_vet')) {
      return { ok: false, reason: '需先招 1 名清洁工或兽医负责到园接收' };
    }
    const animalPrice = (sp.fallbackPrice != null ? sp.fallbackPrice : sp.price) * q;
    const transport = 25 + 5 * q;
    const total = animalPrice + transport;
    if (state.cash < total) return { ok: false, reason: `现金差 ${total - state.cash}G（需要 ${total}G）`, total, animalPrice, transport };
    const arrivalMin = (sp.rarity === 'R4' || sp.rarity === 'R5') ? 240 : 120;
    return {
      ok: true, species: sp, qty: q, target: b, animalPrice, transport, total,
      arrivalMin, arrivalAt: state.totalMin + arrivalMin
    };
  }
  function exhibitName(t) { return t === 'land' ? '陆生/半水栖地' : t === 'aviary' ? '飞行鸟舍' : t === 'aquarium' ? '水族缸' : '小型展箱'; }

  function placeOrder(state, speciesId, qty, targetUid) {
    const chk = validateOrder(state, speciesId, qty, targetUid);
    if (!chk.ok) return chk;
    payCost(state, chk.animalPrice, 'animals');
    payCost(state, chk.transport, 'transport');
    const o = {
      uid: nextUid(state, 'o'), speciesId, qty: chk.qty, targetUid,
      animalPrice: chk.animalPrice, transport: chk.transport, total: chk.total,
      orderedAt: state.totalMin, arriveAt: state.totalMin + chk.arrivalMin,
      status: 'transit', waitReason: ''
    };
    state.orders.push(o);
    addLog(state, `🛒 已下单：${chk.species.name} ×${chk.qty}${chk.species.unitKind === 'group' ? '群' : '只'}，动物 ${chk.animalPrice}G + 运输 ${chk.transport}G；运输 ${chk.arrivalMin} 分钟，预计 ${formatHM(o.arriveAt)} 到园。`);
    return { ok: true, order: o };
  }

  function tryReceiveOrder(state, order, conn) {
    const b = state.buildings.find(x => x.uid === order.targetUid);
    if (!b || b.status !== 'done' || !conn.connected.has(b.uid)) {
      order.status = 'waiting_space'; order.waitReason = '目标展馆不存在/未连通'; return false;
    }
    const used = state.animals.filter(a => a.buildingUid === b.uid).reduce((s, a) => s + a.qty, 0);
    const capNow = capOf(b);
    if (used + order.qty > capNow) {
      order.status = 'waiting_space'; order.waitReason = `目标空间不足（现有 ${used}/${capNow}）`; return false;
    }
    if (!state.staff.some(s => s.role === 'wrk_cleaner' || s.role === 'wrk_vet')) {
      order.status = 'waiting_receive'; order.waitReason = '等待接收：需 1 名清洁工或兽医'; return false;
    }
    order.status = 'arrived';
    order.arrivedAt = state.totalMin;
    order.waitReason = '';
    state.animals.push({
      uid: nextUid(state, 'a'), speciesId: order.speciesId, qty: order.qty,
      buildingUid: b.uid, arrivedAt: state.totalMin
    });
    addLog(state, `✅ ${S[order.speciesId].name} ×${order.qty}${S[order.speciesId].unitKind === 'group' ? '群' : '只'} 已到园入馆：${B[b.id].name}（P1 健康证明免检疫，1 工时接收）。`);
    return true;
  }
  function processOrders(state, conn) {
    let changed = false;
    for (const o of state.orders) {
      if (o.status === 'arrived') continue;
      if (state.totalMin < o.arriveAt) continue;
      if (o.status === 'transit') {
        o.status = 'waiting_receive';
        addLog(state, `🚚 ${S[o.speciesId].name} ×${o.qty} 已到达园区，等待接收。`);
        changed = true;
      }
      if (tryReceiveOrder(state, o, conn)) changed = true;
    }
    return changed;
  }

  // ---------- 客流 ----------
  function computeDemand(state, welfareOpt, connOpt) {
    const welfare = welfareOpt || computeWelfare(state, connOpt);
    const Sall = welfare.S_all;
    if (Sall <= 0 || welfare.displayedSpecies.length === 0) {
      return { D: 0, S_all: Sall, freshMult: 1, priceMult: Math.max(0, 1 - state.ticketPrice / 80), base: 0 };
    }
    const freshMult = 1.0; // 全量：新鲜度按 50 固定 → .95+.001×50=1.0
    const full = state.full || null;
    const eduLv = (full && full.research && full.research.education) ? Math.min(3, full.research.education.level || 0) : 0;
    const mAd = (full && full.party && full.party.activeToday) ? Math.max(0, Math.min(30, full.party.mAd || 0)) : 0;
    const base = 10 + 0.4 * state.rep + 3 * Math.sqrt(Sall) + 2 * eduLv + mAd;
    const priceMult = Math.max(0, 1 - state.ticketPrice / 80);
    const D = Math.max(0, Math.floor(base * freshMult * priceMult + 1e-9));
    return { D, S_all: Sall, freshMult, priceMult, base, eduLv, mAd };
  }

  function computeEntryCapacity(state, connOpt) {
    const conn = connOpt || computeConnectivity(state);
    const roadCap = conn.minRoadCap || 0;
    let ticketCap = 0;
    const ticketStaff = state.staff.filter(s => s.role === 'wrk_ticketer').length;
    const tickets = state.buildings.filter(b => b.status === 'done' && conn.connected.has(b.uid) && b.id === 'bld_ticket').slice(0, ticketStaff);
    for (const b of tickets) ticketCap += capOf(b);
    const selfService = D.ENTRY_SELF_SERVICE_CAP + ticketCap;
    const autoCap = Math.min(selfService, roadCap);
    const manual = state.entryCap > 0 ? state.entryCap : 0;
    const effectiveCap = manual > 0 ? Math.min(manual, autoCap) : autoCap;
    return { autoCap, roadCap, manual, effectiveCap, selfServiceCap: D.ENTRY_SELF_SERVICE_CAP, ticketCap };
  }

  function groupCountsFor(n) {
    const raw = GROUPS.map(g => g.share * n);
    const fl = raw.map(Math.floor);
    let rem = n - fl.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => ({ i, frac: v - fl[i] })).sort((a, b) => (b.frac - a.frac) || (a.i - b.i));
    for (let k = 0; k < rem; k++) fl[order[k].i]++;
    return fl;
  }
  function nextGroupIndex(state) {
    const prevN = state.today.groupTrialOrdinal || 0;
    const n = prevN + 1;
    const cur = groupCountsFor(n), prev = groupCountsFor(prevN);
    state.today.groupTrialOrdinal = n;
    let best = 0, bestDiff = -Infinity;
    for (let i = 0; i < GROUPS.length; i++) {
      const d = cur[i] - prev[i];
      if (d > bestDiff) { bestDiff = d; best = i; }
    }
    return best;
  }

  function settleVisitor(state, gi, fac, welfare) {
    const grp = GROUPS[gi];
    const t = state.today;
    let wallet = grp.wallet - state.ticketPrice;
    earn(state, state.ticketPrice, 'ticket');
    let slots = grp.slots;
    let hi = 50;
    const hiDetail = [];
    const flags = { missedFood: false, missedRest: false, missedView: false, queue: false, congestion: false, noExhibit: false, budget: false };
    const buy = { ticket: state.ticketPrice, food: 0, gift: 0, donation: 0, viewed: 0 };
    let noShopReason = null;

    // 餐饮
    t.foodAcc += grp.foodRate;
    if (t.foodAcc >= 1 - 1e-9) {
      t.foodAcc -= 1; if (t.foodAcc < 0) t.foodAcc = 0;
      const snackCap = fac.snacks.reduce((s, b) => s + capOf(b), 0);
      if (snackCap > 0 && t.snackSold < snackCap && wallet >= 15 && slots >= 1) {
        wallet -= 15; t.snackSold++; buy.food = 15;
        earn(state, 15, 'food');
        payCost(state, 8, 'foodCost');
        hi += 5; hiDetail.push('餐饮 +5'); slots -= 1;
      } else {
        flags.missedFood = true; hi -= 2; hiDetail.push('未满足餐饮 −2'); t.miss.food++;
      }
    }
    // 休憩
    const restCap = fac.shades.reduce((s, b) => s + (B[b.id].restCap || 0), 0);
    if (restCap > 0 && t.restUsed < restCap && slots >= 1) {
      t.restUsed++; hi += 3; hiDetail.push('休憩 +3'); slots -= 1;
    } else {
      flags.missedRest = true; hi -= 2; hiDetail.push('未休憩 −2'); t.miss.rest++;
    }
    // 观展
    const displayed = welfare.displayedBuildings;
    if (displayed.length > 0) {
      if (slots >= 2) {
        let targetUid = null, wishMatch = false;
        for (const uid of displayed) {
          const bb = welfare.byBuilding[uid];
          if (bb && bb.batches.some(a => a.speciesId === grp.wish)) { targetUid = uid; wishMatch = true; break; }
        }
        if (!targetUid) targetUid = displayed[0];
        const info = welfare.byBuilding[targetUid];
        const used = t.viewUsed[targetUid] || 0;
        if (used < (info.viewCap || 0)) {
          t.viewUsed[targetUid] = used + 1; slots -= 2; buy.viewed = 1;
          const gain = wishMatch ? 8 : 2;
          hi += gain; hiDetail.push(wishMatch ? `观赏${S[grp.wish].name}(愿望) +8` : '观赏其他展区 +2');
        } else {
          flags.queue = true; flags.missedView = true; hi -= 3; hiDetail.push('排队放弃 −3'); t.miss.queue++;
        }
      } else {
        flags.missedView = true; hi -= 3; hiDetail.push('时间不足放弃观展 −3'); t.miss.view++;
      }
    } else {
      flags.noExhibit = true; t.miss.noExhibit++;
    }
    // 零售（基础礼）
    t.giftAcc += grp.giftRate;
    if (t.giftAcc >= 1 - 1e-9) {
      t.giftAcc -= 1; if (t.giftAcc < 0) t.giftAcc = 0;
      const giftCap = fac.gifts.reduce((s, b) => s + capOf(b), 0);
      if (giftCap > 0 && t.giftSold < giftCap && wallet >= 22 && slots >= 1) {
        wallet -= 22; t.giftSold++; buy.gift = 22;
        earn(state, 22, 'gift');
        payCost(state, 11, 'giftCost');
        hi += 1; hiDetail.push('纪念品 +1'); slots -= 1;
      } else {
        t.miss.retail = (t.miss.retail || 0) + 1;
        if (giftCap <= 0) noShopReason = '未建纪念品店';
        else if (wallet < 22) noShopReason = '钱包不够';
        else if (slots < 1) noShopReason = '时间格不足';
        else noShopReason = '当日零售名额未轮到';
      }
    }
    // 捐赠（单客一次 2G；捐率 0.03×W均值/100）
    const donRate = clamp(0, 0.35, 0.03 * (welfare.avgW / 100));
    if (wallet >= 2) {
      t.donAcc += donRate;
      if (t.donAcc >= 1 - 1e-9) {
        t.donAcc -= 1; if (t.donAcc < 0) t.donAcc = 0;
        wallet -= 2; buy.donation = 2;
        earn(state, 2, 'donation');
      }
    }
    hi = clamp(0, 100, Math.round(hi));
    if (wallet < 22 && slots < 1) flags.budget = true;
    return {
      id: 'v_' + state.totalMin + '_' + (t.admitted + 1),
      seq: t.admitted + 1, groupId: grp.id, groupName: grp.name, groupIcon: grp.icon,
      enteredAt: state.totalMin, walletStart: grp.wallet, walletLeft: wallet, slotsLeft: slots,
      ticket: state.ticketPrice, food: buy.food, gift: buy.gift, donation: buy.donation, viewed: buy.viewed,
      hi, hiDetail, flags, noShopReason,
      leaveAt: state.totalMin + Math.max(1, grp.slots - slots) * 30,
      reason: null
    };
  }

  function finalizeVisitor(state, v) {
    const t = state.today;
    let reason;
    if (v.hi < 40) reason = '满意度低';
    else if (v.flags.noExhibit) reason = '没有可看展区';
    else if (v.flags.missedFood && v.food === 0) reason = '缺餐/餐饮不足';
    else if (v.flags.congestion) reason = '主路拥堵';
    else if (v.flags.queue) reason = '排队放弃';
    else if (v.walletStart - state.ticketPrice < 22 && !v.gift) reason = '预算有限';
    else reason = '游玩结束';
    v.reason = reason;
    t.hiSum += v.hi; t.hiCount += 1;
    t.exits[reason] = (t.exits[reason] || 0) + 1;
    t.receipts.push(v);
    if (t.receipts.length > 12) t.receipts.shift();
    t.visitors.push(v);
  }

  function processVisitorBatch(state, ctx) {
    const t = state.today;
    const welfare = ctx.welfare || computeWelfare(state, ctx.conn, ctx.workload);
    const demand = computeDemand(state, welfare, ctx.conn);
    t.lastDemand = demand.D;
    if (demand.D <= 0) return;
    t.visitorAccum += demand.D / 36;
    if (t.visitorAccum < 1 - 1e-9) return;
    const capInfo = computeEntryCapacity(state, ctx.conn);
    const fac = {
      snacks: operatingFacilities(state, 'food', ctx.conn),
      gifts: operatingFacilities(state, 'retail', ctx.conn),
      shades: operatingShades(state, ctx.conn)
    };
    const newVisitors = [];
    while (t.visitorAccum >= 1 - 1e-9) {
      t.visitorAccum -= 1; if (t.visitorAccum < 0) t.visitorAccum = 0;
      if (t.admitted >= capInfo.effectiveCap) {
        t.refusedCap++; t.miss.cap++;
        continue;
      }
      const gi = nextGroupIndex(state);
      const grp = GROUPS[gi];
      if (grp.wallet < state.ticketPrice) {
        t.refusedTicket++;
        t.miss.price++;
        t.priceRefusals[grp.name] = (t.priceRefusals[grp.name] || 0) + 1;
        continue;
      }
      t.admitted += 1;
      t.groupCounts[grp.id] = (t.groupCounts[grp.id] || 0) + 1;
      const v = settleVisitor(state, gi, fac, welfare);
      newVisitors.push(v);
      if (state.stats.firstVisitorAt == null) {
        state.stats.firstVisitorAt = state.totalMin;
        addLog(state, `🎉 首位游客已入园（${grp.name}，门票 ${state.ticketPrice}G）。`);
      }
    }
    // 入口主路拥堵（仅入口首格）
    const batchCap = (ctx.conn.gateCap || 0) / 36;
    const load = batchCap > 0 ? newVisitors.length / batchCap : (newVisitors.length ? 99 : 0);
    if (load > 0.85 && newVisitors.length > 0) {
      for (const v of newVisitors) {
        v.flags.congestion = true;
        v.hi = clamp(0, 100, v.hi - 4);
        v.hiDetail.push('入口主路拥堵 −4');
        t.miss.congestion++;
      }
    }
    for (const v of newVisitors) finalizeVisitor(state, v);
  }

  // ---------- 观察本 / 展示记录 ----------
  function completeGoal(state, id) {
    const g = state.weekly.goals[id];
    if (!g || g.completed) return false;
    const def = D.WEEKLY_GOALS.find(x => x.id === id);
    g.completed = true;
    state.weekly.stickersTotal = (state.weekly.stickersTotal || 0) + 1;
    const before = state.rep;
    state.rep = clamp(0, 100, state.rep + 2);
    addLog(state, `📒 本周观察完成：${def ? def.name : id}。口碑 +2（${before}→${state.rep}），贴纸 +1（0 现金 · 0 保育点）。`);
    return true;
  }

  function updateDisplayState(state, welfareOpt, connOpt, workloadOpt) {
    const welfare = welfareOpt || computeWelfare(state, connOpt, workloadOpt);
    let changed = false;
    for (const uid of welfare.displayedBuildings) {
      const info = welfare.byBuilding[uid];
      if (!info || info.w < 50) continue;
      for (const a of info.batches) {
        if (!state.codexSeen.includes(a.speciesId)) {
          state.codexSeen.push(a.speciesId);
          if (state.stats.firstDisplayAt == null) {
            state.stats.firstDisplayAt = state.totalMin;
            addLog(state, `🎉 首次合规展示：${S[a.speciesId].name}（${info.def.name}，福利 ${info.w}）。`);
          } else {
            addLog(state, `🔎 图鉴新增：${S[a.speciesId].name}。`);
          }
          const g = state.weekly.goals['WG-12'];
          if (g) { g.progress = 1; completeGoal(state, 'WG-12'); }
          changed = true;
        }
      }
    }
    return changed;
  }

  function resetWeekly(state, weekStartDay) {
    const stickers = state.weekly.stickersTotal || 0;
    state.weekly = freshWeekly(weekStartDay);
    state.weekly.stickersTotal = stickers;
    addLog(state, `📒 新的一周观察本已翻开（从第 ${weekStartDay} 天起）：3 项本地目标，0 现金 · 0 保育点。`);
  }

  // ---------- 周期应计 ----------
  function activeMinutesInBatch(t0, start, end) {
    if (t0 == null) return 0;
    return Math.max(0, Math.min(15, end - Math.max(start, t0)));
  }

  function payAccrual(state, key, rawAmount, isWage) {
    const acc = (state.accrual[key] || 0) + rawAmount;
    let pay = Math.floor(acc + 1e-7);
    let rem = acc - pay;
    if (rem < 0) rem = 0;
    state.accrual[key] = rem;
    if (pay <= 0) return;
    state.today.expense[key] = (state.today.expense[key] || 0) + pay;
    if (state.cash >= pay) {
      state.cash -= pay;
    } else {
      const short = pay - state.cash;
      state.cash = 0;
      state.debt += short;
      if (isWage) {
        state.debtWageToday = true;
        state.today.debtWageAdded = (state.today.debtWageAdded || 0) + short;
        addLog(state, `⛔ 工资未足额支付，新增欠款 ${short}G：今日员工效率 ×0.5（可用工时减半）。`);
      }
    }
  }

  function accrueBatch(state) {
    const end = state.totalMin, start = end - 15;
    let wage = 0;
    for (const s of state.staff) wage += s.wage * activeMinutesInBatch(s.hiredAt, start, end) / 1440;
    let animal = 0;
    for (const a of state.animals) {
      const sp = S[a.speciesId];
      if (sp) animal += sp.daily * a.qty * activeMinutesInBatch(a.arrivedAt, start, end) / 1440;
    }
    let maint = 0;
    for (const b of state.buildings) {
      const m = maintOf(b);
      if (m > 0) maint += m * activeMinutesInBatch(b.doneAt, start, end) / 1440;
    }
    let supplies = 0;
    const tankEarliest = {};
    for (const a of state.animals) {
      if (a.speciesId === 'ani_aq_guppy') {
        if (!tankEarliest[a.buildingUid] || a.arrivedAt < tankEarliest[a.buildingUid]) tankEarliest[a.buildingUid] = a.arrivedAt;
      } else if (a.speciesId === 'ani_ex_stick') {
        supplies += 3 * a.qty * activeMinutesInBatch(a.arrivedAt, start, end) / 1440;
      }
    }
    for (const uid of Object.keys(tankEarliest)) {
      supplies += 6 * activeMinutesInBatch(tankEarliest[uid], start, end) / 1440;
    }
    payAccrual(state, 'wage', wage, true);
    payAccrual(state, 'animal', animal, false);
    payAccrual(state, 'maint', maint, false);
    payAccrual(state, 'supplies', supplies, false);
  }

  function applyPendingControls(state) {
    if (state.pendingTicketPrice != null) {
      if (state.pendingTicketPrice !== state.ticketPrice) {
        addLog(state, `🎫 门票价生效：${state.ticketPrice}G → ${state.pendingTicketPrice}G（下一合法批次起，已售票不追补）。`);
      }
      state.ticketPrice = state.pendingTicketPrice;
      state.pendingTicketPrice = null;
    }
    if (state.pendingEntryCap != null) {
      if (state.pendingEntryCap !== state.entryCap) {
        addLog(state, `🚧 入园限流生效：${state.pendingEntryCap === 0 ? '自动' : state.pendingEntryCap + ' 人/日'}。`);
      }
      state.entryCap = state.pendingEntryCap;
      state.pendingEntryCap = null;
    }
  }

  function buildSuggestions(state, summary) {
    const out = [];
    if (summary.sa != null && summary.sa < 72) out.push(`平均满意 ${summary.sa}<72：先补餐饮/遮阳/洗手间，或调低票价；打开游客小票看扣分项。`);
    if (summary.refusedTicket > 0) out.push(`有 ${summary.refusedTicket} 位游客因票价买不起票被拒：考虑下调门票价。`);
    if (state.codexSeen.length === 0) out.push('还没有合格展示：建一座展馆并买动物，让首位住客入馆。');
    else {
      const welfare = computeWelfare(state);
      if (welfare.minW != null && welfare.minW < 70) out.push(`在展福利最低 ${welfare.minW}<70：检查饲养员/水族员/展箱员与兽医覆盖，或给栖地补 4-邻景观。`);
    }
    const reserve = computeReserve(state);
    if (state.cash < reserve) out.push(`现金 ${state.cash}G 低于 3 日责任预留 ${reserve}G：先别扩建，关注欠款预警。`);
    if (state.staff.filter(s => s.role === 'wrk_cleaner').length < 2 && state.today.admitted > 15) out.push('清洁工不足 2 名：卫生满足率下降会提高餐饮事故风险。');
    if (!state.buildings.some(b => b.id === 'bld_snack' && b.status === 'done')) out.push('还没有餐饮店：游客的餐费没地方花；（若蓝图在建，等待完工）。');
    if (!out.length) out.push('经营平稳：看看观察本与下一站建议，决定扩建第二个展馆。');
    return out.slice(0, 3);
  }

  function computeDailyObligations(state) {
    const wages = state.staff.reduce((s, x) => s + x.wage, 0);
    let animals = 0;
    for (const a of state.animals) { const sp = S[a.speciesId]; if (sp) animals += sp.daily * a.qty; }
    let maint = 0;
    for (const b of state.buildings) if (b.status === 'done' || b.status === 'building') maint += maintOf(b);
    let supplies = 0;
    const tanks = new Set();
    for (const a of state.animals) {
      if (a.speciesId === 'ani_aq_guppy') tanks.add(a.buildingUid);
      if (a.speciesId === 'ani_ex_stick') supplies += 3 * a.qty;
    }
    supplies += tanks.size * 6;
    const total = wages + animals + maint + supplies;
    return { wages, animals, maint, supplies, total };
  }
  function computeReserve(state) {
    const ob = computeDailyObligations(state);
    return Math.max(300, ob.total * 3);
  }

  // ---------- 日结 ----------
  function closeDay(state) {
    const t = state.today;
    const dayNum = t.day;
    const sa = t.hiCount > 0 ? Math.round(t.hiSum / t.hiCount) : null;
    const repBefore = state.rep;
    let repDelta = 0, repReason = '今日没有游客入园，口碑不变';
    if (sa != null) {
      repDelta = Math.round(clamp(-6, 6, (sa - 72) * 0.25));
      state.rep = clamp(0, 100, state.rep + repDelta);
      if (repDelta < 0) repReason = `平均满意 ${sa}<72：口碑下降 ${repDelta}`;
      else if (repDelta > 0) repReason = `平均满意 ${sa}>72：口碑上升 +${repDelta}`;
      else repReason = `平均满意 ${sa}≈72：口碑持平`;
    }
    // 观察本：WG-01 / WG-04
    state.weekly.bestSA = Math.max(state.weekly.bestSA || 0, sa || 0);
    if (state.weekly.goals['WG-01']) state.weekly.goals['WG-01'].progress = state.weekly.bestSA;
    if (sa != null && sa >= 75) completeGoal(state, 'WG-01');
    let wMin = null;
    try { wMin = computeWelfare(state).minW; } catch (e) { wMin = null; }
    if (wMin != null && wMin >= 70) state.weekly.wg04Streak = (state.weekly.wg04Streak || 0) + 1;
    else state.weekly.wg04Streak = 0;
    if (state.weekly.goals['WG-04']) state.weekly.goals['WG-04'].progress = Math.min(3, state.weekly.wg04Streak || 0);
    if ((state.weekly.wg04Streak || 0) >= 3) completeGoal(state, 'WG-04');

    const incomeTotal = sumObj(t.income);
    const expenseTotal = sumObj(t.expense);
    const net = state.cash - t.cashStart;
    const exitArr = Object.keys(t.exits).map(k => ({ reason: k, count: t.exits[k] })).sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)).slice(0, 3);
    if (state.debt > 1e-9) state.consecutiveDebtDays = (state.consecutiveDebtDays || 0) + 1;
    else state.consecutiveDebtDays = 0;
    const summary = {
      id: 'r_' + dayNum + '_' + state.totalMin,
      day: dayNum,
      closedAt: state.totalMin,
      income: Object.assign({}, t.income),
      expense: Object.assign({}, t.expense),
      incomeTotal, expenseTotal, net,
      cashStart: t.cashStart, cashEnd: state.cash,
      sa, hiCount: t.hiCount,
      repBefore, repAfter: state.rep, repDelta, repReason,
      exitTop: exitArr,
      miss: Object.assign({}, t.miss),
      admitted: t.admitted, refusedTicket: t.refusedTicket, refusedCap: t.refusedCap,
      snackSold: t.snackSold, giftSold: t.giftSold,
      debt: state.debt, consecutiveDebtDays: state.consecutiveDebtDays,
      suggestions: []
    };
    summary.suggestions = buildSuggestions(state, summary);
    state.reports.push(summary);
    if (state.reports.length > 30) state.reports.shift();

    // 周切换：第 7 天结束进入第 8 天时换周
    const newDay = dayNum + 1;
    const oldWeek = Math.floor((dayNum - 1) / 7);
    const newWeek = Math.floor((newDay - 1) / 7);
    if (newWeek !== oldWeek) resetWeekly(state, newWeek * 7 + 1);

    state.today = initialToday(newDay, state.cash);
    state.debtWageToday = false;
    state.stats.autoPauseCountToday = 0;
    state.pendingSummary = summary;

    // 观察日提醒（P1 卡，不额外暂停；日终摘要本身按 完整版简化暂停）
    state.phaseReminder = null;
    if ((state.observeDays || []).includes(newDay) && !(state.ui.phaseDismissed || []).includes(newDay)) {
      state.phaseReminder = {
        day: newDay,
        text: `第 ${newDay} 天阶段回顾`,
        cash: state.cash, rep: state.rep, codex: state.codexSeen.length, stickers: state.weekly.stickersTotal || 0
      };
    }
    addLog(state, `📒 第 ${dayNum} 天结束：收入 ${incomeTotal}G，支出 ${expenseTotal}G，净 ${net >= 0 ? '+' : ''}${net}G；${repReason}。`);
    // 完整版 简化：日终摘要弹出时暂停，点「一键继续」恢复原倍速
    if (!state.incident.pending) {
      state.prevSpeed = state.speed;
      state.paused = true;
      state.pauseReason = 'day_summary';
    }
    return summary;
  }

  // ---------- 暂停 / 速度 ----------
  function pauseFor(state, reason) {
    if (!state.paused) state.prevSpeed = state.speed;
    state.paused = true;
    state.pauseReason = reason || 'manual';
  }
  function pauseGame(state) { pauseFor(state, 'manual'); }
  function canResume(state) {
    if (state.incident.pending) return { ok: false, reason: '请先处理食物中毒事故（A/B/C 或按默认处理）' };
    if (state.pendingSummary) return { ok: false, reason: '请先查看日终摘要并点「一键继续」' };
    return { ok: true };
  }
  function resumeGame(state) {
    const chk = canResume(state);
    if (!chk.ok) return chk;
    state.paused = false;
    state.pauseReason = null;
    if (!state.speed || state.speed < 1) state.speed = 1;
    return { ok: true };
  }
  function setSpeed(state, speed) {
    if (speed <= 0) { pauseGame(state); return { ok: true, paused: true }; }
    const chk = canResume(state);
    if (!chk.ok) return chk;
    state.speed = speed;
    state.paused = false;
    state.pauseReason = null;
    return { ok: true, speed };
  }
  function acknowledgeSummary(state) {
    state.pendingSummary = null;
    if (state.incident.pending) return { ok: false, reason: '仍有待处理事故' };
    state.paused = false;
    state.pauseReason = null;
    if (!state.speed || state.speed < 1) state.speed = 4;
    return { ok: true };
  }

  // ---------- 单分钟推进 ----------
  function stepOneMinute(state) {
    state.totalMin += 1;
    const mod = state.totalMin % 1440;
    const day = Math.floor(state.totalMin / 1440) + 1;
    // ① 完工
    for (const b of state.buildings) {
      if (b.status === 'building' && b.doneAt <= state.totalMin) {
        b.status = 'done';
        addLog(state, `🏗️ ${B[b.id].name} 已完工（${formatHM(state.totalMin)}），可开始运营/容纳动物。`);
      }
    }
    // 连通与订单
    let conn = computeConnectivity(state);
    let arrivedChanged = processOrders(state, conn);
    if (arrivedChanged) {
      conn = computeConnectivity(state);
      const wl = computeWorkload(state, conn);
      const welfare = computeWelfare(state, conn, wl);
      updateDisplayState(state, welfare, conn, wl);
    }
    // ② 15 分钟批次
    if (state.totalMin % 15 === 0) {
      applyPendingControls(state);
      accrueBatch(state);
      if (mod === 0) {
        closeDay(state);
        return;
      }
      if (mod === 1080 && state.lastClosedLogDay !== day) {
        state.lastClosedLogDay = day;
        addLog(state, '🔒 18:00 闭园：停止新游客入园（在园游客与责任继续）。');
      }
      // 展示/图鉴（每 15 分钟刷新一次）
      conn = computeConnectivity(state);
      let wl = computeWorkload(state, conn);
      let welfare = computeWelfare(state, conn, wl);
      updateDisplayState(state, welfare, conn, wl);
      const isOpen = mod >= D.OPEN_START && mod <= D.OPEN_END - 15;
      const firstDayClosed = day === 1 && state.firstDayClosed;
      if (isOpen && !firstDayClosed) {
        processVisitorBatch(state, { conn, workload: wl, welfare });
        rollIncident(state);
      }
    }
  }

  function advanceMinutes(state, minutes) {
    let processed = 0;
    for (let i = 0; i < minutes; i++) {
      if (state.paused) break;
      stepOneMinute(state);
      processed++;
      if (state.paused) break;
    }
    return processed;
  }

  // 测试/离线模拟用：强制推进指定分钟（仅在调用者明确需要时使用；正常 UI 只走 advanceMinutes）
  function forceAdvanceMinutes(state, minutes) {
    const wasPaused = state.paused;
    state.paused = false;
    let n = 0;
    for (let i = 0; i < minutes; i++) {
      state.paused = false;
      stepOneMinute(state);
      n++;
    }
    if (wasPaused) { /* 测试辅助：不恢复暂停标记，由测试自行检查 */ }
    return n;
  }

  // ---------- 状态摘要 / 玩家可见辅助 ----------
  function buildingStatus(state, b, connOpt) {
    const def = B[b.id];
    if (b.status === 'building') {
      return { key: 'building', label: '🚧 施工中', detail: `剩余 ${Math.max(0, b.doneAt - state.totalMin)} 分钟（预计 ${formatHM(b.doneAt)}）` };
    }
    if (isBuildingClosed(state, b)) {
      const remain = Math.max(0, (b.closedUntil || 0) - state.totalMin);
      return { key: 'closed', label: '🔒 停业整改', detail: remain > 0 ? `剩余 ${remain} 分钟（至 ${formatHM(b.closedUntil)}）` : '待事故处理' };
    }
    if (def.cat === 'road') return { key: 'done', label: '✅ 通行', detail: `日容量 ${def.roadCap} 人/格` };
    const conn = connOpt || computeConnectivity(state);
    if (!conn.connected.has(b.uid)) return { key: 'unconnected', label: '🔶 未连通', detail: '未连通道路，不产生服务/观赏' };
    return { key: 'done', label: '✅ 运营中', detail: '' };
  }

  function getNextStopSuggestions(state) {
    const out = [];
    const welfare = computeWelfare(state);
    const conn = computeConnectivity(state);
    const workload = computeWorkload(state, conn);
    const reserve = computeReserve(state);
    if (!state.codexSeen.length) {
      const hasExhibitBuilding = state.buildings.some(b => B[b.id].exhibitType);
      if (!hasExhibitBuilding) {
        if (state.cash >= 120) out.push('建第一座展馆：小型栖地 120G / 淡水鱼群缸 180G / 昆虫展箱 130G；推荐蓝图不包含展馆。');
        else out.push(`现金 ${state.cash}G 还不够建展馆（最便宜小型栖地 120G，差 ${120 - state.cash}G）。`);
      } else {
        const completed = state.buildings.some(b => B[b.id].exhibitType && b.status === 'done' && conn.connected.has(b.uid));
        if (!completed) out.push('展馆施工约 240 分钟（4 模拟小时）：可先招人、用 4× 等完工。');
        else if (!state.animals.length && !state.orders.some(o => o.status !== 'arrived')) out.push('展馆已就绪：去市场买 P1 兜底动物（羊驼 2只 / 孔雀鱼 1群 / 竹节虫 1群），有健康证明免检疫。');
        else out.push('动物已下单/在馆：等到园入馆后即产生观赏与客流。');
      }
      if (!recommendedStaffReady(state)) out.push('招齐推荐员工：1 饲养员 + 1 兽医 + 2 清洁工（招聘 0 费，日薪共 165G/日，按分钟记账）。');
    } else {
      const w = welfare;
      if (w.minW != null && w.minW < 70) out.push(`在展福利 ${w.minW}<70：检查照护/兽医是否到位，以及栖地 4-邻是否有林荫/花坛/遮阳。`);
      const secondCost = Math.min(120, 130, 180);
      if (state.cash >= 120) out.push(`现金 ${state.cash}G 够建第二个展馆（小型栖地 120G / 昆虫展箱 130G / 淡水群缸 180G），增加吸引与客流。`);
      else out.push(`第二座展馆还差 ${Math.max(0, 120 - state.cash)}G（小型栖地 120G）。`);
      if (state.today.admitted > 0 && state.ticketPrice >= 50) out.push(`当前票价 ${state.ticketPrice}G 偏高：学生/本地/长者客群钱包不足会被拒票，可试 20–45G。`);
      if (state.cash < reserve) out.push(`现金 ${state.cash}G 低于 3 日责任预留 ${reserve}G：先别扩建，避免欠薪降效。`);
      if (!state.buildings.some(b => b.id === 'bld_gift' && b.status === 'done')) out.push('想让游客多花一点：建纪念品店（110G，基础礼 22G/件，成本 11G），补全零售消费链。');
    }
    return out.slice(0, 3);
  }

  function getDiagnosis(state) {
    const welfare = computeWelfare(state);
    const conn = computeConnectivity(state);
    const wl = computeWorkload(state, conn);
    const hy = computeHygiene(state, conn, wl);
    const reserve = computeReserve(state);
    const ob = computeDailyObligations(state);
    const sa = state.today.hiCount > 0 ? Math.round(state.today.hiSum / state.today.hiCount) : null;
    const risk = computeFoodPoisonRisk(state);
    const cap = computeEntryCapacity(state, conn);
    const demand = computeDemand(state, welfare, conn);
    const lines = [];
    if (state.cash < reserve) lines.push(`现金 ${state.cash}G 低于 3 日责任预留 ${reserve}G（未来 3 日约 ${Math.round(ob.total)}G/日）。`);
    if (sa != null && sa < 72) lines.push(`今日平均满意 ${sa}<72：口碑将下降；主要扣分：${topMissText(state.today.miss)}。`);
    if (welfare.minW != null && welfare.minW < 70) lines.push(`在展福利最低 ${welfare.minW}<70：检查照护/兽医与邻接景观。`);
    if (hy.cleanRate < 1) lines.push(`卫生满足率 ${Math.round(hy.cleanRate * 100)}%：建议补 1 名清洁工或减少卫生负荷。`);
    if (risk.eligible) lines.push(`餐饮卫生风险约 ${(risk.pDay * 100).toFixed(1)}%/日（清洁满足率 ${Math.round(risk.cleanRate * 100)}% / 洗手间满足率 ${Math.round(risk.rWc * 100)}%）；补清洁工/洗手间可降低。`);
    if (state.pendingTicketPrice != null) lines.push(`门票价 ${state.pendingTicketPrice}G 将在下一个 15 分钟批次生效。`);
    if (!lines.length) lines.push('今日暂无红灯：可以按观察本/下一站建议扩建或调价。');
    return {
      welfare, conn, workload: wl, hygiene: hy, reserve, obligations: ob, sa, risk, capacity: cap, demand, lines
    };
  }
  function topMissText(miss) {
    const map = { food: '缺餐', rest: '缺休憩', view: '时间不足没看展', queue: '排队放弃', congestion: '入口拥堵', noExhibit: '无展区', retail: '没买礼品', price: '票价被拒', cap: '限流' };
    return Object.keys(miss).filter(k => miss[k] > 0).sort((a, b) => miss[b] - miss[a]).slice(0, 3).map(k => `${map[k] || k}×${miss[k]}`).join('、') || '无明显扣分';
  }

  // ---------- 存档包装 ----------
  function buildWrapper(state, nowIso) {
    return {
      format: D.SAVE_FORMAT,
      version: D.SAVE_VERSION,
      exportedAt: nowIso || new Date().toISOString(),
      summary: {
        day: getDay(state), time: formatHM(state.totalMin), cash: state.cash, rep: state.rep,
        debt: state.debt, animals: state.animals.length, staff: state.staff.length
      },
      checksum: checksumState(state),
      state: deepClone(state)
    };
  }
  function validateWrapper(obj) {
    if (!obj || typeof obj !== 'object') return { ok: false, reason: '文件不是有效的存档 JSON' };
    if (obj.format !== D.SAVE_FORMAT) return { ok: false, reason: '存档格式不匹配（不是动物园派对存档）' };
    if (obj.version !== D.SAVE_VERSION) return { ok: false, reason: `存档版本不兼容（需要 v${D.SAVE_VERSION}，实际 v${obj.version}）` };
    if (!obj.state || typeof obj.state !== 'object') return { ok: false, reason: '存档缺少游戏状态' };
    const sum = checksumState(obj.state);
    if (sum !== obj.checksum) return { ok: false, reason: '完整性校验失败：文件可能被修改或损坏' };
    const st = obj.state;
    if (typeof st.totalMin !== 'number' || typeof st.cash !== 'number' || typeof st.rep !== 'number' || !Array.isArray(st.buildings)) {
      return { ok: false, reason: '存档状态字段缺失/损坏' };
    }
    return { ok: true };
  }

  return {
    // 工具
    clamp, rngNext, stableStringify, hashString, checksumState, deepClone,
    getDay, getMinuteOfDay, isOpenTime, formatHM, formatClock,
    canToggleFirstDayClosed, setFirstDayClosed,
    createNewGame, nextUid, addLog, makeBuilding, cellKey, footprintCells, occupancy, neighbors,
    computeConnectivity, computeWorkload, computeWelfare, countSceneryNeighbors,
    computeHygiene, operatingFacilities, operatingShades, isBuildingClosed,
    computeFoodPoisonRisk, rollIncident, triggerFoodPoison, incidentOptionAvailable, resolveIncident,
    earn, payCost,
    canPlace, placeBuilding, validateBlueprint, applyBlueprint, demolishInfo, demolishBuilding,
    hireStaff, hireRecommendedStaff, dismissStaff, recommendedStaffReady,
    buildingUsage, suitableBuildings, validateOrder, placeOrder, processOrders,
    computeDemand, computeEntryCapacity, groupCountsFor, processVisitorBatch,
    updateDisplayState, resetWeekly, completeGoal,
    accrueBatch, applyPendingControls, computeDailyObligations, computeReserve,
    closeDay, pauseGame, pauseFor, canResume, resumeGame, setSpeed, acknowledgeSummary,
    stepOneMinute, advanceMinutes, forceAdvanceMinutes,
    levelOf, capOf, viewOf, maintOf,
    buildingStatus, getNextStopSuggestions, getDiagnosis, topMissText,
    buildWrapper, validateWrapper
  };
});

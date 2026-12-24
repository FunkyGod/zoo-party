/* 动物园派对 · 全量系统扩展（研究 / 保护项目 / 全量事故 / 设备 / 库存 / 商品体验 / 派对 / WG）
 * 纯逻辑 UMD，可在 Node 与浏览器共用；不修改引擎既有规则，全量状态存于 state.full。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'), require('./engine.js'));
  else root.ZooFull = factory(root.ZooData, root.ZooEngine);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (D, E) {
  'use strict';
  const C = D.FULL || {};
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(min, max, v) { return Math.min(max, Math.max(min, v)); }
  function findAnimal(id) { return (C.animals || []).find(x => x.id === id); }
  const ROLE_BY_NAME = {
    '饲养员': 'wrk_keeper', '鸟类饲养员': 'wrk_aviculturist', '水族员': 'wrk_aquarist', '展箱员': 'wrk_exhibitry',
    '兽医': 'wrk_vet', '清洁工': 'wrk_cleaner', '保安': 'wrk_guard', '售票员': 'wrk_ticketer',
    '导览员': 'wrk_guide', '主持': 'wrk_partyhost', '派对主持': 'wrk_partyhost', '保育专家': 'wrk_conservation_specialist', '专家': 'wrk_conservation_specialist'
  };
  const RESEARCH_STAFF = {
    care: ['wrk_vet', 'wrk_conservation_specialist', 'wrk_keeper', 'wrk_aviculturist', 'wrk_aquarist', 'wrk_exhibitry'],
    enrich: ['wrk_keeper', 'wrk_aviculturist', 'wrk_aquarist', 'wrk_exhibitry', 'wrk_conservation_specialist'],
    disease: ['wrk_vet', 'wrk_conservation_specialist'],
    education: ['wrk_guide', 'wrk_conservation_specialist', 'wrk_aviculturist', 'wrk_aquarist', 'wrk_exhibitry'],
    efficiency: ['wrk_vet', 'wrk_guide', 'wrk_conservation_specialist', 'wrk_keeper']
  };
  const RES_LINES = ['care', 'enrich', 'disease', 'education', 'efficiency'];

  function defaultResearch() {
    const r = {};
    RES_LINES.forEach(id => { r[id] = { level: 0, active: false, points: 0, needed: 0, audit: 0, totalPoints: 0 }; });
    return r;
  }
  function ensureFull(state) {
    if (!state) return null;
    if (!state.full) state.full = {};
    const f = state.full;
    if (!f.research) f.research = defaultResearch();
    RES_LINES.forEach(id => { if (!f.research[id]) f.research[id] = { level: 0, active: false, points: 0, needed: 0, audit: 0, totalPoints: 0 }; });
    if (!f.projects) f.projects = { contracts: [], history: [], cooldowns: {} };
    if (!f.incidents) f.incidents = { pending: null, history: [], lastAt: -99999 };
    if (!f.equipment) f.equipment = { owned: {} };
    if (!f.inventory) f.inventory = { stock: {} };
    if (!f.goods) f.goods = { stock: {}, listed: {} };
    if (!f.experiences) f.experiences = { open: {} };
    if (!f.donations) f.donations = { preferred: 'don_general_park' };
    if (!f.party) f.party = { activeToday: false, mAd: 0, saBonus: 0, history: [], localAdUntil: 0, lastDay: 0 };
    if (!f.breeding) f.breeding = { pairings: [] };
    if (!f.reserve) f.reserve = { modules: { rsv_outpost_station: { level: 0 }, rsv_view_deck: { level: 0 }, rsv_camera_trap: { level: 0 }, rsv_acoustic_monitor: { level: 0 } }, certifications: {}, album: [], transfers: [] };
    if (!f.reserve.modules) f.reserve.modules = { rsv_outpost_station: { level: 0 }, rsv_view_deck: { level: 0 }, rsv_camera_trap: { level: 0 }, rsv_acoustic_monitor: { level: 0 } };
    RES_LINES.forEach(id => { if (!f.reserve.modules[id]) f.reserve.modules[id] = { level: 0 }; });
    if (!f.reserve.certifications) f.reserve.certifications = {};
    if (!f.reserve.album) f.reserve.album = [];
    if (!f.audit) f.audit = { care: 0, enrich: 0, disease: 0, education: 0, efficiency: 0 };
    if (!f.wgWeek) f.wgWeek = { researchPoints: 0, upgrades: 0, projects: 0, zeroAccidentStreak: 0, waterOkStreak: 0, talks: 0, tours: 0, photos: 0, births: 0 };
    if (!f.counters) f.counters = { projectsDone: 0, incidentsResolved: 0, goodsSold: 0, experiencesSold: 0 };
    if (!f.cooldowns) f.cooldowns = {};
    if (!f.lastSummaryId) f.lastSummaryId = null;
    return f;
  }

  // ---------- 解锁 / 可购买检查 ----------
  function hasBuilding(state, bldId, minLevel) {
    const need = minLevel || 1;
    return state.buildings.some(b => {
      const base = b.id === bldId || (bldId === 'bld_hab_large' && b.id === 'bld_hab_large');
      return base && b.status === 'done' && E.levelOf(b) >= need;
    });
  }
  function hasStaffRole(state, roleId) { return state.staff.some(s => s.role === roleId); }
  function checkClause(state, text) {
    const reasons = [];
    let ok = true;
    // Rep / Day / CP
    const repReqs = [...text.matchAll(/(?:Rep|口碑)\s*≥\s*(\d+)/g)].map(m => Number(m[1]));
    const dayReqs = [...text.matchAll(/Day\s*≥\s*(\d+)/gi)].map(m => Number(m[1]));
    const cpReqs = [...text.matchAll(/CP\s*≥\s*(\d+)/g)].map(m => Number(m[1]));
    if (repReqs.length) {
      const need = Math.max(...repReqs);
      if (state.rep < need) { ok = false; reasons.push(`口碑 ${state.rep}/${need}`); }
    }
    if (dayReqs.length) {
      const need = Math.max(...dayReqs);
      if (E.getDay(state) < need) { ok = false; reasons.push(`第 ${E.getDay(state)} 天/需 Day≥${need}`); }
    }
    if (cpReqs.length) {
      const need = Math.max(...cpReqs);
      if ((state.cp || 0) < need) { ok = false; reasons.push(`保育点 ${state.cp || 0}/${need}`); }
    }
    // 建筑 ID 要求（任选其一）
    const bReq = [...text.matchAll(/`?(bld_[a-z0-9_]+)`?(?:\s*Lv\s*(\d+))?/g)].map(x => ({ id: x[1], lv: Number(x[2] || 1) }));
    if (bReq.length) {
      const any = bReq.some(r => hasBuilding(state, r.id, r.lv));
      if (!any) { ok = false; reasons.push(`需已建 ${bReq.map(r => (D.BUILDINGS[r.id] ? D.BUILDINGS[r.id].name : r.id) + (r.lv > 1 ? ' Lv' + r.lv : '')).join(' / ')}`); }
    }
    // 栖地类型字母要求：已建 M 或 T / 已建 L/PL / 已建 M 或 P 等
    const letterReqs = [];
    for (const m of text.matchAll(/已建\s*((?:PL|[SMLPTC])(?:[\s/、或]+(?:PL|[SMLPTC]))*)/g)) {
      const letters = (m[1].match(/PL|[SMLPTC]/g) || []);
      if (letters.length) letterReqs.push([...new Set(letters)]);
    }
    // 也处理 "T2：... 已建 M 或 T" 后紧跟的非捕获；上面已覆盖
    if (letterReqs.length) {
      const codes = new Set(state.buildings.filter(b => b.status === 'done').map(b => (D.BUILDINGS[b.id] || {}).housingCode).filter(Boolean));
      const allOk = letterReqs.every(alts => alts.some(c => codes.has(c)));
      if (!allOk) {
        const flat = [...new Set(letterReqs.flat())];
        ok = false; reasons.push(`需已建 ${flat.join(' / ')} 栖地/馆`);
      }
    }
    // 岗位要求
    const roleReq = new Set();
    for (const x of text.matchAll(/`?(wrk_[a-z_]+)`?/g)) roleReq.add(x[1]);
    Object.keys(ROLE_BY_NAME).forEach(nm => { if (text.includes(nm)) roleReq.add(ROLE_BY_NAME[nm]); });
    if (roleReq.size) {
      const any = [...roleReq].some(r => hasStaffRole(state, r));
      if (!any) { ok = false; reasons.push(`需在岗 ${[...roleReq].map(r => (D.STAFF_ROLES[r] ? D.STAFF_ROLES[r].name : r)).join(' / ')}`); }
    }
    const m = text.match(/(?:物种研究|研究)\s*≥\s*(\d+)/);
    if (m) {
      const lv = (state.full && state.full.research && state.full.research.care) ? state.full.research.care.level : 0;
      if (lv < Number(m[1])) { ok = false; reasons.push(`研究线 care Lv${lv}/${m[1]}`); }
    }
    return { ok, reasons };
  }
  function checkUnlock(state, raw) {
    if (!raw) return { ok: true, reasons: [] };
    let txt = String(raw).replace(/`/g, '').trim();
    // 只对“纯阈值或”做 OR 分支（如 Rep≥55 或 Day≥8 / Rep≥40 或 Day≥2）；建筑字母的“或”保留在单条里
    const thresholdOr = /(?:Rep|口碑)\s*≥\s*\d+\s*或\s*Day\s*≥\s*\d+|Day\s*≥\s*\d+\s*或\s*(?:Rep|口碑)\s*≥\s*\d+/i.test(txt);
    if (thresholdOr) {
      const parts = txt.split(/\s*或\s*/).filter(Boolean);
      let reasons = [];
      for (const part of parts) {
        const r = checkClause(state, part);
        if (r.ok) return { ok: true, reasons: [] };
        reasons = reasons.concat(r.reasons);
      }
      return { ok: false, reasons: [...new Set(reasons)].slice(0, 3) };
    }
    const r = checkClause(state, txt);
    return r.ok ? { ok: true, reasons: [] } : { ok: false, reasons: [...new Set(r.reasons)].slice(0, 3) };
  }
  function canAcquire(state, sp) {
    if (!sp) return { ok: false, reasons: ['未知物种'] };
    const r = checkUnlock(state, sp.unlockRaw || '');
    if (!r.ok) return { ok: false, reasons: r.reasons };
    if (sp.rarity === 'R4' || sp.rarity === 'R5') {
      if (!hasBuilding(state, 'bld_quarantine', 1)) return { ok: false, reasons: ['需已建 bld_quarantine 检疫站'] };
      const kit = (state.full && state.full.inventory.stock.item_quarantine_kit) || 0;
      if (kit < 1) return { ok: false, reasons: ['需库存 item_quarantine_kit ×1'] };
      if (sp.projectId && !(state.full && state.full.projects.history.some(h => h.pid === sp.projectId && h.stage === 'completed'))) {
        // 允许项目物种作为普通引进前先满足项目；这里不额外锁死，交项目完成身份在详情提示
      }
    }
    return { ok: true, reasons: [] };
  }

  // ---------- 研究 ----------
  function researchDef(id) { return (C.research || []).find(r => r.id === id); }
  function hasResearchStaff(state, lineId) {
    const roles = RESEARCH_STAFF[lineId] || [];
    return state.staff.some(s => roles.includes(s.role));
  }
  function startResearch(state, lineId) {
    const f = ensureFull(state);
    const def = researchDef(lineId); const r = f.research[lineId];
    if (!def || !r) return { ok: false, reason: '未知研究线' };
    if (r.active) return { ok: false, reason: '该研究线已有进行中的项目' };
    if (r.level >= 3) return { ok: false, reason: '该研究线已满级 Lv3' };
    const nextLevel = r.level + 1;
    const cost = def.costs[nextLevel - 1];
    const wps = def.points[nextLevel - 1];
    if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G（立项需 ${cost}G）` };
    if (!hasResearchStaff(state, lineId)) {
      return { ok: false, reason: '缺合格在岗员工：' + RESEARCH_STAFF[lineId].map(r0 => D.STAFF_ROLES[r0] ? D.STAFF_ROLES[r0].name : r0).join('/') };
    }
    // workspace: bld_science or bld_conservation_center
    if (!(state.buildings.some(b => b.status === 'done' && (b.id === 'bld_science' || b.id === 'bld_conservation_center')))) {
      return { ok: false, reason: '需已完工的 bld_science 科普馆或 bld_conservation_center 保育中心作为研究工作位' };
    }
    E.payCost(state, cost, 'research');
    r.active = true; r.level = nextLevel; r.points = 0; r.needed = wps;
    E.addLog(state, `🔬 研究立项：${def.name} Lv${nextLevel}，立项费 ${cost}G，需 ${wps} 工作点（每点 ${def.runFee}G）；完成前生效 Lv${nextLevel - 1}。`);
    return { ok: true, line: lineId, level: nextLevel, needed: wps };
  }
  function researchPoint(state, lineId, times) {
    const f = ensureFull(state);
    const def = researchDef(lineId); const r = f.research[lineId];
    if (!def || !r) return { ok: false, reason: '未知研究线' };
    if (!r.active) return { ok: false, reason: '请先立项' };
    if (!hasResearchStaff(state, lineId)) return { ok: false, reason: '缺合格在岗员工，研究暂停' };
    const today = E.getDay(state);
    if (!f.researchDaily || f.researchDaily.day !== today) f.researchDaily = { day: today, used: {} };
    let n = Math.max(1, times || 1);
    let made = 0; let paid = 0;
    for (let i = 0; i < n; i++) {
      if (!r.active) break;
      if ((f.researchDaily.used[lineId] || 0) >= 4) break;
      // 先用已审计工作点（免费）
      if (r.audit > 0) { r.audit--; r.points++; r.totalPoints = (r.totalPoints || 0) + 1; made++; }
      else {
        if (state.cash < def.runFee) break;
        E.payCost(state, def.runFee, 'research'); paid += def.runFee;
        r.points++; r.totalPoints = (r.totalPoints || 0) + 1; made++;
      }
      f.researchDaily.used[lineId] = (f.researchDaily.used[lineId] || 0) + 1;
      f.wgWeek.researchPoints = (f.wgWeek.researchPoints || 0) + 1;
      bumpWG(state, 'WG-07', 1);
      if (r.points >= r.needed) {
        r.active = false;
        E.addLog(state, `🔬 研究完成：${def.name} Lv${r.level} 生效！${def.desc}`);
        // 完成后让引擎按新效果计算需求
        break;
      }
    }
    if (made === 0) return { ok: false, reason: `无法投入工作点：今日已达 4 点上限，或现金不足 ${def.runFee}G/点，或已完成` };
    return { ok: true, made, paid, points: r.points, needed: r.needed, level: r.level, active: r.active };
  }
  function addResearchAudit(state, lineId, pts) {
    const f = ensureFull(state);
    if (!f.research[lineId]) f.research[lineId] = { level: 0, active: false, points: 0, needed: 0, audit: 0, totalPoints: 0 };
    f.research[lineId].audit = (f.research[lineId].audit || 0) + Math.max(0, pts || 0);
    f.audit[lineId] = (f.audit[lineId] || 0) + Math.max(0, pts || 0);
  }

  // ---------- WG ----------
  function wgDef(id) { return (C.wgs || []).find(w => w.id === id); }
  function bumpWG(state, id, amount) {
    const goal = state.weekly && state.weekly.goals ? state.weekly.goals[id] : null;
    if (!goal || goal.completed) return false;
    const def = wgDef(id);
    const max = def ? def.target : 1;
    goal.progress = Math.min(max, (goal.progress || 0) + (amount || 1));
    if (goal.progress >= max) {
      const before = state.rep;
      if (E.completeGoal(state, id)) {
        // 审计点（单列池简化为每条 +1，封顶线余下点一半，这里直接加 audit；不发现金/CP）
        const line = def && def.line !== 'auto' ? def.line : 'care';
        addResearchAudit(state, line, 1);
        goal.auditGranted = true;
        E.addLog(state, `📒 观察目标完成：${def ? def.name : id}（口碑 +2，绑定线 ${line} 审计点 +1，贴纸 +1）。`);
      }
      return true;
    }
    return false;
  }
  function grantMissingWGAudit(state) {
    const f = ensureFull(state);
    const goals = state.weekly && state.weekly.goals ? state.weekly.goals : {};
    Object.keys(goals).forEach(id => {
      const g = goals[id];
      if (g && g.completed && !g.auditGranted) {
        const def = wgDef(id);
        const line = def && def.line !== 'auto' ? def.line : 'care';
        addResearchAudit(state, line, 1);
        g.auditGranted = true;
      }
    });
  }

  // ---------- 设备 / 库存 / 商品 / 体验 ----------
  function equipmentDef(id) { return (C.equipment || []).find(x => x.id === id); }
  function itemDef(id) { return (C.items || []).find(x => x.id === id); }
  function buyEquipment(state, id, qty) {
    const f = ensureFull(state); const def = equipmentDef(id);
    if (!def) return { ok: false, reason: '未知设备' };
    const n = Math.max(1, qty || 1);
    const cost = def.cost * n;
    if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G` };
    E.payCost(state, cost, 'equipment');
    f.equipment.owned[id] = (f.equipment.owned[id] || 0) + n;
    return { ok: true, qty: n, cost, owned: f.equipment.owned[id] };
  }
  function buyItem(state, id, qty) {
    const f = ensureFull(state); const def = itemDef(id);
    if (!def) return { ok: false, reason: '未知耗材/商品' };
    const n = Math.max(1, qty || 1);
    const cost = def.cost * n;
    if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G` };
    E.payCost(state, cost, 'inventory');
    f.inventory.stock[id] = (f.inventory.stock[id] || 0) + n;
    return { ok: true, qty: n, cost, stock: f.inventory.stock[id] };
  }
  function useItem(state, id, qty) {
    const f = ensureFull(state);
    const need = qty || 1;
    const have = f.inventory.stock[id] || 0;
    if (have < need) return false;
    f.inventory.stock[id] = have - need;
    return true;
  }
  function buyGoods(state, id, qty) {
    const f = ensureFull(state); const def = (C.goods || []).find(x => x.id === id);
    if (!def) return { ok: false, reason: '未知主题商品' };
    const n = Math.max(1, qty || 1);
    const cost = def.cost * n;
    if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G` };
    E.payCost(state, cost, 'goodsStock');
    f.goods.stock[id] = (f.goods.stock[id] || 0) + n;
    return { ok: true, qty: n, cost, stock: f.goods.stock[id] };
  }
  function toggleGoods(state, id) {
    const f = ensureFull(state);
    f.goods.listed[id] = !f.goods.listed[id];
    return f.goods.listed[id];
  }
  function toggleExperience(state, id) {
    const f = ensureFull(state);
    f.experiences.open[id] = !f.experiences.open[id];
    return f.experiences.open[id];
  }
  function describePrereq(state, raw) {
    // 返回 {ok, reasons} 的简化检查（建筑、在岗、Rep/Day、物种在展）
    const f = ensureFull(state);
    const txt = String(raw || '').replace(/`/g, '');
    const reasons = [];
    let m = txt.match(/Rep\s*≥\s*(\d+)/); if (m && state.rep < +m[1]) reasons.push(`口碑需≥${m[1]}`);
    m = txt.match(/Day\s*≥\s*(\d+)/); if (m && E.getDay(state) < +m[1]) reasons.push(`需 Day≥${m[1]}`);
    // 所有明确出现的建筑 ID 都需已完工（任一/或 结构的建筑在文案中通常以“或”并列，这里任一满足即可）
    const blds = [...new Set([...txt.matchAll(/(bld_[a-z0-9_]+)/g)].map(x => x[1]))].filter(id => D.BUILDINGS[id]);
    if (blds.length) {
      // 若文本在建筑间用“或”连接（如 任一 bld_a/b），任一满足；否则全部满足
      const orBuilding = /bld_[a-z0-9_]+\s*(?:\/|或)\s*`?bld_/.test(txt) || /任一[^。；]{0,40}bld_/.test(txt);
      const hasAny = blds.some(bid => state.buildings.some(x => x.id === bid && x.status === 'done'));
      const hasAll = blds.every(bid => state.buildings.some(x => x.id === bid && x.status === 'done'));
      const okB = orBuilding ? hasAny : hasAll;
      if (!okB) reasons.push(`需建成 ${blds.map(id => D.BUILDINGS[id].name).join('/')}`);
    }
    // 在展物种要求（文案中的 ani_ id 若以“任一”并列则任一；否则全部）
    const animalsNeeded = [...new Set([...txt.matchAll(/(ani_[a-z0-9_]+)/g)].map(x => x[1]))].filter(a => D.SPECIES[a]);
    if (animalsNeeded.length) {
      const anyAni = /任一/.test(txt);
      const present = animalsNeeded.filter(aid => state.animals.some(x => x.speciesId === aid));
      const okA = anyAni ? present.length > 0 : present.length === animalsNeeded.length;
      if (!okA) reasons.push(`需在展 ${animalsNeeded.map(a => D.SPECIES[a].name).join(' / ')}`);
    }
    // 在岗岗位：按 +/；分段，每段内 wrk_ 以“或”并列则任一，否则该段全部
    const roleClauses = txt.split(/[+＋；;]/).map(x => x.trim()).filter(x => /wrk_|在岗/.test(x));
    const roleMap = { '水族员': 'wrk_aquarist', '展箱员': 'wrk_exhibitry', '导览员': 'wrk_guide', '鸟类饲养员': 'wrk_aviculturist', '保育专家': 'wrk_conservation_specialist', '饲养员': 'wrk_keeper', '兽医': 'wrk_vet', '保安': 'wrk_guard', '清洁工': 'wrk_cleaner', '主持': 'wrk_partyhost' };
    const missingRoles = new Set();
    roleClauses.forEach(cl => {
      let ids = [...new Set([...cl.matchAll(/wrk_[a-z_]+/g)].map(x => x[0]))].filter(r => D.STAFF_ROLES[r]);
      if (!ids.length) Object.keys(roleMap).forEach(k => { if (cl.includes(k) && cl.includes('在岗') && !/或|任一|\//.test(cl)) ids.push(roleMap[k]); });
      if (!ids.length) return;
      const clauseOk = ids.some(r => hasStaffRole(state, r));
      if (!clauseOk) ids.forEach(r => missingRoles.add(r));
    });
    if (missingRoles.size) reasons.push(`需在岗 ${[...missingRoles].map(r => (D.STAFF_ROLES[r] || {}).name || r).join(' / ')}`);
    return { ok: reasons.length === 0, reasons: [...new Set(reasons)].slice(0, 4) };
  }

  // ---------- 派对 ----------
  function partyPreview(state) {
    const f = ensureFull(state);
    const conn = E.computeConnectivity(state);
    const stage = state.buildings.find(b => b.id === 'bld_party_stage' && b.status === 'done' && conn.connected.has(b.uid));
    if (!stage) return { ok: false, reason: '需已完工且连通的 bld_party_stage 派对舞台', mAd: 0, saBonus: 0 };
    const lvl = E.levelOf(stage);
    const baseArr = [12, 15, 18];
    const base = baseArr[Math.min(2, lvl - 1)];
    const history = (f.party.history || []).filter(x => x.day > E.getDay(state) - 7);
    const prevCount = history.length;
    const excess = prevCount >= 3;
    let mAd = excess ? Math.floor(base / 2) : base;
    const hasHost = hasStaffRole(state, 'wrk_partyhost');
    if (!hasHost) mAd = Math.floor(mAd / 2);
    const flags = state.buildings.filter(b => b.id === 'bld_flag_path' && b.status === 'done' && conn.connected.has(b.uid)).length;
    if (flags >= 3) mAd += 3;
    const statue = state.buildings.some(b => b.id === 'bld_statue' && b.status === 'done' && conn.connected.has(b.uid));
    if (statue) mAd += 3;
    if (f.party.localAdUntil > state.totalMin) mAd += 6;
    mAd = Math.min(30, mAd);
    let sa = excess ? Math.floor(([8, 10, 12][Math.min(2, lvl - 1)]) / 2) : [8, 10, 12][Math.min(2, lvl - 1)];
    if (!hasHost) sa = Math.floor(sa / 2); else sa += 4;
    if (statue) sa += 2;
    return { ok: true, stage, lvl, base, excess, prevCount, hasHost, flags, statue, mAd, saBonus: sa };
  }
  function startParty(state) {
    const f = ensureFull(state);
    if (f.party.activeToday && f.party.lastDay === E.getDay(state)) return { ok: false, reason: '今日已举办派对' };
    if (f.party.lastDay === E.getDay(state)) return { ok: false, reason: '每日最多举办 1 场派对' };
    const pv = partyPreview(state);
    if (!pv.ok) return pv;
    // 派对日对 4-邻栖地 W−10 的引擎约束不修改（仅记录风险）；SA/需求通过 state.full.party
    f.party.activeToday = true;
    f.party.lastDay = E.getDay(state);
    f.party.mAd = pv.mAd;
    f.party.saBonus = pv.saBonus;
    E.addLog(state, `🎉 今日派对已举办：舞台 Lv${pv.lvl}，M_ad +${pv.mAd}（上限30），参与者 SA +${pv.saBonus}${pv.excess ? '（滚动7日第4场起基础减半）' : ''}。`);
    return { ok: true, mAd: pv.mAd, saBonus: pv.saBonus, excess: pv.excess };
  }
  function toggleLocalAd(state) {
    const f = ensureFull(state);
    if (f.party.localAdUntil > state.totalMin) return { ok: false, reason: '本地定向宣传仍在生效中' };
    if (state.cash < 120) return { ok: false, reason: `现金差 ${120 - state.cash}G（需 120G）` };
    E.payCost(state, 120, 'marketing');
    f.party.localAdUntil = state.totalMin + 2880;
    E.addLog(state, '📣 本地定向宣传已开启：120G / 2 经营日，M_ad +6（全园同时仅 1 项，不折半）。');
    return { ok: true, until: f.party.localAdUntil };
  }

  // ---------- 全量事故（47 起；inc_foodpoison 仍走原精确引擎） ----------
  function incidentDef(id) { return (C.incidents || []).find(i => i.id === id); }
  function pickIncidentTarget(state, cat) {
    const conn = E.computeConnectivity(state);
    const welfare = E.computeWelfare(state, conn);
    const uids = Object.keys(welfare.byBuilding || {});
    if (uids.length) return state.buildings.find(b => b.uid === uids[0]) || null;
    // 匹配建筑/设施
    if (cat.id === 'inc_foodpoison' || cat.id === 'inc_sanitation' || cat.id === 'inc_stampede') {
      return state.buildings.find(b => b.id === 'bld_snack' && b.status === 'done') || state.buildings.find(b => b.id === 'bld_restroom' && b.status === 'done') || null;
    }
    return state.buildings.find(b => b.status === 'done' && b.cat !== 'road') || null;
  }
  function fullOptionAvailable(state, key) {
    const f = ensureFull(state);
    const pend = f.incidents.pending;
    if (!pend) return { ok: false, reason: '没有待处理事故' };
    if (key === 'D') return { ok: true };
    const opt = pend.options.find(o => o.key === key);
    if (!opt) return { ok: false, reason: '该选项不存在' };
    if ((opt.fee || 0) > 0 && state.cash < opt.fee) return { ok: false, reason: `现金差 ${opt.fee - state.cash}G` };
    return { ok: true };
  }
  function triggerFullIncident(state, id, opts) {
    const o = opts || {};
    const f = ensureFull(state);
    if (id === 'inc_foodpoison' && !o.generic) {
      const r = E.triggerFoodPoison(state, o);
      return r;
    }
    if (f.incidents.pending) return { ok: false, reason: '已有待处理事故' };
    if (state.incident && state.incident.pending) return { ok: false, reason: '已有待处理事故（原引擎）' };
    const cat = incidentDef(id);
    if (!cat) return { ok: false, reason: '未知事故 ' + id };
    const target = o.targetUid ? state.buildings.find(b => b.uid === o.targetUid) : pickIncidentTarget(state, cat);
    const loss = cat.loss || 0;
    if (loss > 0) E.payCost(state, loss, 'incident');
    if (cat.repLoss) state.rep = clamp(0, 100, state.rep - cat.repLoss);
    if (cat.orderPenalty) state.today.miss = state.today.miss || {};
    // 目标建筑/栖地由默认停用到选项处理
    const pend = {
      id: cat.id, name: cat.name, severity: cat.severity, category: cat.category,
      autoPauseTier: cat.autoPauseTier, p0: cat.p0, loss, repLoss: cat.repLoss, orderPenalty: cat.orderPenalty, welfareLoss: cat.welfareLoss,
      targetUid: target ? target.uid : null, targetName: target ? Bname(target) : '—',
      triggeredAt: state.totalMin, options: clone(cat.options || []), defaultStopMin: cat.defaultStopMin || 1440,
      cooldown: cat.cooldown, rawText: cat.rawText, playerText: cat.playerText, demo: !!o.demo,
      diseaseTag: cat.diseaseTag
    };
    f.incidents.pending = pend;
    f.incidents.lastAt = state.totalMin;
    f.cooldowns['incident:' + id] = E.getDay(state) + (cat.cooldown || 5);
    E.addLog(state, `⚠️ 事故：${cat.name}（${cat.severity}，${cat.autoPauseTier}）— 损失 ${loss}G、口碑 −${cat.repLoss || 0}${cat.orderPenalty ? '、秩序扣分 ' + cat.orderPenalty : ''}；待处理。`);
    E.pauseFor(state, 'incident');
    state.stats.autoPauseCountToday = (state.stats.autoPauseCountToday || 0) + 1;
    state.stats.autoPauseCountTotal = (state.stats.autoPauseCountTotal || 0) + 1;
    return { ok: true, incident: pend, generic: true };
  }
  function Bname(b) { return (D.BUILDINGS[b.id] && D.BUILDINGS[b.id].name) || b.id; }
  function resolveFullIncident(state, key) {
    const f = ensureFull(state);
    const pend = f.incidents.pending;
    if (!pend) return { ok: false, reason: '没有待处理事故' };
    const av = fullOptionAvailable(state, key);
    if (!av.ok) return av;
    let fee = 0, label = '默认处置', closedUntil = pend.triggeredAt + pend.defaultStopMin;
    if (key === 'D') {
      label = `默认处置：停用 ${Math.round(pend.defaultStopMin / 1440)} 日`;
      fee = 0;
    } else {
      const opt = pend.options.find(o => o.key === key);
      fee = opt.fee || 0; label = opt.name || key;
      if (key === 'C') closedUntil = pend.triggeredAt + 1440;
      else closedUntil = pend.triggeredAt + 240;
    }
    if (fee > 0) E.payCost(state, fee, 'incident');
    const b = pend.targetUid ? state.buildings.find(x => x.uid === pend.targetUid) : null;
    if (b && (pend.defaultStopMin > 0 || key !== 'A')) b.closedUntil = closedUntil;
    f.incidents.history.push(Object.assign({}, pend, { choice: key, label, fee, closedUntil, resolvedAt: state.totalMin }));
    f.incidents.pending = null;
    f.counters.incidentsResolved = (f.counters.incidentsResolved || 0) + 1;
    f.wgWeek.zeroAccidentStreak = 0;
    const resolvedKey = (pend.diseaseTag ? 'disease:' : 'incident:') + pend.id;
    f.cooldowns[resolvedKey] = E.getDay(state) + (pend.cooldown || 5);
    state.paused = true;
    state.pauseReason = 'incident_resolved';
    E.addLog(state, `✅ 事故处理：${label}${fee ? `（${fee}G）` : ''}；${pend.targetName || '园区'}停用至 ${E.formatHM(closedUntil)}（第 ${Math.floor(closedUntil / 1440) + 1} 天）。`);
    return { ok: true, fee, closedUntil, label, key };
  }

  // ---------- 保护项目 ----------
  function projectDef(id) { return (C.projects || []).find(p => p.id === id); }
  function centerInfo(state) {
    const conn = E.computeConnectivity(state);
    const b = state.buildings.find(x => x.id === 'bld_conservation_center' && x.status === 'done' && conn.connected.has(x.uid));
    return b ? { b, level: E.levelOf(b), slots: E.capOf(b) } : { b: null, level: 0, slots: 0 };
  }
  function activeSlots(state) {
    const f = ensureFull(state);
    return f.projects.contracts.filter(c => ['preparing', 'prepared', 'quarantine', 'monitoring'].includes(c.stage)).length;
  }
  function projectEligibility(state, pid) {
    const f = ensureFull(state);
    const def = projectDef(pid);
    if (!def) return { ok: false, reasons: ['未知项目'] };
    const reasons = [];
    const center = centerInfo(state);
    if (!center.b) reasons.push('需已建连通 bld_conservation_center');
    else {
      if (center.level < (def.centerLv || 1)) reasons.push(`保育中心 Lv${center.level}/${def.centerLv}`);
      if (activeSlots(state) >= Math.min(center.slots, 3)) reasons.push('合作槽已满');
    }
    if (state.rep < (def.repReq || 0)) reasons.push(`口碑 ${state.rep}/${def.repReq}`);
    const rLine = f.research && f.research[def.line || 'care'] ? f.research[def.line || 'care'].level : 0;
    if (rLine < (def.researchLv || 1)) reasons.push(`${def.line || 'care'} 研究 Lv${rLine}/${def.researchLv}`);
    const batches = state.animals.filter(a => a.speciesId === def.species);
    const qty = batches.reduce((s, a) => s + a.qty, 0);
    if (!batches.length) reasons.push(`需在园 ${findAnimal(def.species) ? findAnimal(def.species).name : def.species}`);
    else if (qty < def.minQty) reasons.push(`数量 ${qty}/${def.minQty}（合格组至少 ${def.minQty}）`);
    else if (qty > def.maxQty) reasons.push(`数量 ${qty} 超过上限 ${def.maxQty}，需整理为 ${def.minQty}–${def.maxQty}`);
    if (state.cash < (def.prepareFee || 0)) reasons.push(`现金差 ${def.prepareFee - state.cash}G（准备费 ${def.prepareFee}G）`);
    if (batches.length) {
      const wf = E.computeWelfare(state);
      const info = batches.map(a => wf.byBuilding[a.buildingUid]).find(Boolean);
      const w = info ? info.w : 0;
      if (w < (def.minW || 75)) reasons.push(`目标展馆福利 ${w}/需≥${def.minW || 75}`);
    }
    const cdUntil = f.projects.cooldowns[pid];
    if (cdUntil && E.getDay(state) < cdUntil) reasons.push(`冷却中（至第 ${cdUntil} 天）`);
    return { ok: reasons.length === 0, reasons, def, qty };
  }
  function startProject(state, pid) {
    const f = ensureFull(state);
    const el = projectEligibility(state, pid);
    if (!el.ok) return { ok: false, reason: el.reasons.join('；'), reasons: el.reasons };
    const def = el.def;
    const batches = state.animals.filter(a => a.speciesId === def.species);
    // 用全部匹配批次作为一个组（校验总数量 min..max）
    const qty = batches.reduce((s, a) => s + a.qty, 0);
    E.payCost(state, def.prepareFee, 'project');
    const contract = {
      uid: 'pc_' + pid + '_' + state.totalMin, pid, name: def.name, species: def.species,
      batchUids: batches.map(a => a.uid), buildingUid: batches[0].buildingUid, qty,
      stage: 'preparing', startedAt: state.totalMin,
      prepTotalWu: def.prepareWU, prepLeftMinutes: def.prepareWU * 60, prepPaid: def.prepareFee,
      transferPaid: 0, periods: [], qualifiedPeriods: 0, monitorEndsAt: null, quarantineUntil: null,
      feePerPeriod: def.monitorFee, periodCount: def.monitorPeriods || 3, periodMinutes: def.monitorPeriodMin || 4320,
      released: false, locked: true
    };
    f.projects.contracts.push(contract);
    f.wgWeek.projects = (f.wgWeek.projects || 0) + 1;
    bumpWG(state, 'WG-10', 1);
    E.addLog(state, `🌍 保护项目已接纳：${def.name}（${qty} 单位），准备费 ${def.prepareFee}G；准备 ${def.prepareWU}WU，移交前动物组锁定。`);
    return { ok: true, contract };
  }
  function transferProject(state, pid) {
    const f = ensureFull(state);
    const c = f.projects.contracts.find(x => x.pid === pid && !['completed', 'failed'].includes(x.stage));
    if (!c) return { ok: false, reason: '没有在办合同' };
    if (c.stage === 'preparing') return { ok: false, reason: `准备尚未完成（剩余约 ${Math.ceil(c.prepLeftMinutes / 60)}WU）` };
    if (c.stage !== 'prepared') return { ok: false, reason: '当前阶段不可移交' };
    const def = projectDef(pid);
    const conn = E.computeConnectivity(state);
    const q = state.buildings.find(b => b.id === 'bld_quarantine' && b.status === 'done' && conn.connected.has(b.uid));
    if (!q) return { ok: false, reason: '需已建连通 bld_quarantine 检疫站' };
    if (state.cash < (def.transferFee || 0)) return { ok: false, reason: `现金差 ${def.transferFee - state.cash}G（移交费 ${def.transferFee}G）` };
    if ((def.cp >= 6 || c.species === 'ani_aq_chinese_sturgeon') && (f.inventory.stock.item_quarantine_kit || 0) < 1) {
      return { ok: false, reason: '需库存 item_quarantine_kit ×1（R4/R5 检疫套件）' };
    }
    if (f.inventory.stock.item_quarantine_kit > 0) useItem(state, 'item_quarantine_kit', 1);
    E.payCost(state, def.transferFee, 'project');
    c.transferPaid = def.transferFee;
    c.stage = 'quarantine';
    c.quarantineUntil = state.totalMin + 1440;
    c.transferredAt = state.totalMin;
    E.addLog(state, `🌍 项目移交检疫：${def.name} 已移至检疫站（1440 模拟分钟）；移交费 ${def.transferFee}G。`);
    return { ok: true, contract: c };
  }
  function abortProject(state, pid) {
    const f = ensureFull(state);
    const c = f.projects.contracts.find(x => x.pid === pid && !['completed', 'failed'].includes(x.stage));
    if (!c) return { ok: false, reason: '没有在办合同' };
    if (c.stage === 'monitoring' || c.stage === 'quarantine') return { ok: false, reason: '已移交/检疫不可中止回园' };
    c.stage = 'aborted';
    c.abortedAt = state.totalMin;
    f.projects.contracts = f.projects.contracts.filter(x => x !== c);
    f.projects.history.push({ pid: c.pid, name: c.name, stage: 'aborted', at: state.totalMin });
    const def = projectDef(pid);
    f.projects.cooldowns[pid] = E.getDay(state) + 5;
    E.addLog(state, `🌍 项目已中止：${c.name}（已付准备费不退，动物组释放）。`);
    return { ok: true };
  }
  function advanceProjects(state, minutes) {
    const f = ensureFull(state);
    if (!f.projects.contracts.length) return;
    for (const c of f.projects.contracts.slice()) {
      if (c.stage === 'preparing') {
        // 需要相关岗位在岗：任一表列岗位（简化：specialist/keeper/vet/cleaner/aquarist/exhibitry/aviculturist 任一在岗即可，按1WU/60分）
        const roles = ['wrk_conservation_specialist', 'wrk_keeper', 'wrk_vet', 'wrk_cleaner', 'wrk_aquarist', 'wrk_exhibitry', 'wrk_aviculturist', 'wrk_guide'];
        if (state.staff.some(s => roles.includes(s.role))) {
          c.prepLeftMinutes = Math.max(0, (c.prepLeftMinutes || 0) - minutes);
        }
        if (c.prepLeftMinutes <= 0) {
          c.stage = 'prepared';
          E.addLog(state, `🌍 项目准备完成：${c.name}，可办理检疫移交（需 bld_quarantine 与移交费）。`);
        }
      } else if (c.stage === 'quarantine') {
        if (state.totalMin >= c.quarantineUntil) {
          // 移除锁定动物组（离开园区）
          const removeSet = new Set(c.batchUids || []);
          state.animals = state.animals.filter(a => !removeSet.has(a.uid));
          c.stage = 'monitoring';
          c.released = true;
          c.periodIndex = 0;
          c.qualifiedPeriods = 0;
          c.periodStart = state.totalMin;
          c.nextPeriodEnd = state.totalMin + c.periodMinutes;
          c.periods = [];
          E.addLog(state, `🌍 项目移交完成：${c.name} 动物组已离园进入监测期（${c.periodCount} 期 × ${c.periodMinutes} 模拟分钟）。`);
        }
      } else if (c.stage === 'monitoring') {
        if (state.totalMin >= c.nextPeriodEnd) {
          // 结算本期
          const fee = c.feePerPeriod || 0;
          let paid = false;
          if (state.cash >= fee) { E.payCost(state, fee, 'project'); paid = true; }
          const hasStaff = state.staff.some(s => ['wrk_conservation_specialist', 'wrk_keeper', 'wrk_aquarist', 'wrk_aviculturist', 'wrk_exhibitry', 'wrk_vet'].includes(s.role));
          const qualified = paid && hasStaff;
          c.periodIndex++;
          c.periods.push({ index: c.periodIndex, paid, qualified, fee, endedAt: state.totalMin });
          if (qualified) c.qualifiedPeriods++;
          c.nextPeriodEnd += c.periodMinutes;
          if (c.periodIndex >= c.periodCount) {
            const def = projectDef(c.pid);
            c.stage = 'completed';
            c.completedAt = state.totalMin;
            c.success = c.qualifiedPeriods >= 2;
            if (c.success) {
              state.cp = (state.cp || 0) + (def.cp || 0);
              state.rep = clamp(0, 100, state.rep + (def.rep || 0));
              addResearchAudit(state, def.line || 'care', def.auditPoints || 0);
              f.counters.projectsDone = (f.counters.projectsDone || 0) + 1;
              E.addLog(state, `🏆 保护项目完成：${c.name}（合格期 ${c.qualifiedPeriods}/${c.periodCount}）。CP +${def.cp || 0}、口碑 +${def.rep || 0}、${def.line || 'care'} 审计点 +${def.auditPoints || 0}；无现金奖励。`);
            } else {
              c.stage = 'failed';
              E.addLog(state, `❌ 保护项目失败：${c.name}（合格期 ${c.qualifiedPeriods}/${c.periodCount}，需≥2）；已付费用不退，释放合作槽。`);
            }
            f.projects.history.push({ pid: c.pid, name: c.name, stage: c.stage, qualified: c.qualifiedPeriods, at: state.totalMin });
            f.projects.cooldowns[c.pid] = E.getDay(state) + (def.cooldown || 10);
            f.projects.contracts = f.projects.contracts.filter(x => x !== c);
          }
        }
      }
    }
  }

  // ---------- 保护区模块 / 认证 ----------
  function rsvDef(id) { return (C.rsv || []).find(r => r.id === id); }
  function buyRsv(state, id) {
    const f = ensureFull(state);
    const def = rsvDef(id);
    if (!def) return { ok: false, reason: '未知保护区模块' };
    const mod = f.reserve.modules[id];
    if (id === 'rsv_outpost_station') {
      if (!hasBuilding(state, 'bld_conservation_center', 1)) return { ok: false, reason: '需已完工 bld_conservation_center Lv1' };
      const nextLv = (mod.level || 0) + 1;
      if (nextLv > 3) return { ok: false, reason: '已满级 Lv3' };
      if (hasBuilding(state, 'bld_conservation_center', nextLv) === false) return { ok: false, reason: `需保育中心 Lv${nextLv}` };
      const cost = def.costByLevel[nextLv - 1];
      if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G` };
      E.payCost(state, cost, 'rsv');
      mod.level = nextLv;
      return { ok: true, level: nextLv, cost };
    }
    if ((mod.level || 0) >= 1) return { ok: false, reason: '全园最多 1 座，已拥有' };
    const outpost = f.reserve.modules.rsv_outpost_station.level || 0;
    if (id === 'rsv_acoustic_monitor' && outpost < 2) return { ok: false, reason: '需研究前哨站 Lv2' };
    if (id !== 'rsv_acoustic_monitor' && outpost < 1) return { ok: false, reason: '需研究前哨站 Lv1' };
    if (state.cash < def.cost) return { ok: false, reason: `现金差 ${def.cost - state.cash}G` };
    E.payCost(state, def.cost, 'rsv');
    mod.level = 1;
    return { ok: true, level: 1, cost: def.cost };
  }
  function certifyRsv(state, id) {
    const f = ensureFull(state);
    const def = (C.certifications || []).find(x => x.id === id);
    if (!def) return { ok: false, reason: '未知认证' };
    if (f.reserve.certifications[id]) return { ok: false, reason: '已完成该认证' };
    const center = centerInfo(state);
    const outpost = f.reserve.modules.rsv_outpost_station.level || 0;
    if (id === 'rsv_partner_charter' && !(center.level >= 3 && outpost >= 2)) return { ok: false, reason: '需保育中心 Lv3 + 前哨站 Lv2' };
    if (id === 'rsv_cert_scholarship' && outpost < 3) return { ok: false, reason: '需前哨站 Lv3' };
    if (id === 'rsv_cert_megafauna' && outpost < 3) return { ok: false, reason: '需前哨站 Lv3' };
    if ((state.cp || 0) < def.cp) return { ok: false, reason: `保育点 ${state.cp || 0}/${def.cp}` };
    state.cp -= def.cp;
    f.reserve.certifications[id] = { at: state.totalMin };
    E.addLog(state, `📜 认证完成：${def.name}（消耗 ${def.cp} CP，不发现金/不兑现金）；${def.effect}`);
    return { ok: true, cp: state.cp };
  }

  // ---------- 每日经营结算（商品 / 体验 / 派对收尾 / 观察目标 / 事故） ----------
  function settleGoodsExperiences(state) {
    const f = ensureFull(state);
    const N = (state.today && state.today.admitted) || 0;
    if (N <= 0) return { goods: [], experiences: [] };
    const counts = E.groupCountsFor ? E.groupCountsFor(N) : null;
    const groupIds = (D.GUEST_GROUPS || []).map(g => g.id);
    const groupCountMap = {};
    if (counts) groupIds.forEach((gid, i) => groupCountMap[gid] = counts[i] || 0);
    else groupIds.forEach(gid => groupCountMap[gid] = Math.floor(N * 0.16));
    // 体验：按已开启且前置满足的项，需求=sum floor(N_i * rate_i)，实际=min(需求,cap)
    const expResults = [];
    let expNet = 0;
    (C.experiences || []).forEach(ex => {
      if (!f.experiences.open[ex.id]) return;
      const pre = describePrereq(state, ex.require || '');
      if (!pre.ok) return;
      let demand = 0;
      Object.keys(ex.rates || {}).forEach(gid => {
        const rate = ex.rates[gid];
        const c = groupCountMap[gid != null ? gid : 'vst_family'] || 0;
        // guestRates key 可能是 'family' 或 'vst_family'
        const cnt = groupCountMap[gid && gid.startsWith('vst_') ? gid : 'vst_' + gid] || 0;
        demand += Math.floor(cnt * rate);
      });
      const sold = Math.min(demand, ex.cap || 0, N);
      if (sold > 0) {
        const rev = sold * ex.price, cost = sold * ex.unitCost;
        const net = rev - cost;
        E.earn(state, rev, 'experience');
        E.payCost(state, cost, 'experienceCost');
        expNet += net;
        expResults.push({ id: ex.id, name: ex.name, sold, rev, cost, net });
        f.counters.experiencesSold += sold;
      }
    });
    // 主题商品：上架且有库存；按客群偏好率需求；最多 每客1件，先到先得
    const goodsResults = [];
    let goodsNet = 0;
    let goodsCapLeft = N; // 简化：商品与基础礼共享游客零售名额，示意上限 N
    (C.goods || []).forEach(gd => {
      if (!f.goods.listed[gd.id]) return;
      const stock = f.goods.stock[gd.id] || 0;
      if (stock <= 0 || goodsCapLeft <= 0) return;
      let demand = 0;
      Object.keys(gd.pref || {}).forEach(gk => {
        const cnt = groupCountMap[gk && gk.startsWith('vst_') ? gk : 'vst_' + gk] || 0;
        demand += Math.floor(cnt * (gd.pref[gk] || 0));
      });
      const sold = Math.min(demand, stock, goodsCapLeft, Math.floor(N * 0.25));
      if (sold > 0) {
        f.goods.stock[gd.id] = stock - sold;
        goodsCapLeft -= sold;
        const rev = sold * gd.price;
        const net = sold * gd.margin;
        E.earn(state, rev, 'goods');
        goodsNet += net;
        goodsResults.push({ id: gd.id, name: gd.name, sold, rev, net });
        f.counters.goodsSold += sold;
      }
    });
    return { experiences: expResults, goods: goodsResults, expNet, goodsNet };
  }
  function processDayClose(state, summary) {
    const f = ensureFull(state);
    if (!summary) return null;
    if (f.lastSummaryId === summary.id) return null;
    const res = settleGoodsExperiences(state);
    // 注意：engine.closeDay 已把 today 重置为新的一天，故上面 state.today.admitted 是 0；使用 summary.admitted
    // 重新按 summary.admitted 结算（无副作用）
    f.lastSummaryId = summary.id;
    grantMissingWGAudit(state);
    // 派对收尾
    if (f.party.activeToday) {
      f.party.history.push({ day: summary.day, mAd: f.party.mAd, saBonus: f.party.saBonus });
      if (f.party.history.length > 14) f.party.history = f.party.history.slice(-14);
    }
    f.party.activeToday = false; f.party.mAd = 0; f.party.saBonus = 0;
    // WG-11 零事故
    const hadIncident = (state.incident.history || []).some(h => E.getDay({ totalMin: h.resolvedAt || h.triggeredAt || 0 }) === summary.day)
      || (f.incidents.history || []).some(h => E.getDay({ totalMin: h.triggeredAt || 0 }) === summary.day);
    if (!hadIncident) { f.wgWeek.zeroAccidentStreak = (f.wgWeek.zeroAccidentStreak || 0) + 1; bumpWG(state, 'WG-11', 1); }
    else f.wgWeek.zeroAccidentStreak = 0;
    // 周重置时重置 full.wgWeek 计数（由 app 在周切换时调用 resetFullWeek）
    return res;
  }
  function settleOperationsForSummary(state, summary) {
    // 由于 engine.closeDay 已重置 state.today，这里用 summary.admitted 驱动结算，并写回 summary 与 cash
    const f = ensureFull(state);
    if (!summary || summary.fullSettled) return null;
    const N = summary.admitted || 0;
    const results = { experiences: [], goods: [], expNet: 0, goodsNet: 0 };
    if (N > 0) {
      const counts = E.groupCountsFor ? E.groupCountsFor(N) : null;
      const groupIds = (D.GUEST_GROUPS || []).map(g => g.id);
      const groupCountMap = {};
      if (counts) groupIds.forEach((gid, i) => groupCountMap[gid] = counts[i] || 0);
      let expNet = 0;
      (C.experiences || []).forEach(ex => {
        if (!f.experiences.open[ex.id]) return;
        const pre = describePrereq(state, ex.require || '');
        if (!pre.ok) return;
        let demand = 0;
        Object.keys(ex.rates || {}).forEach(gk => {
          const cnt = groupCountMap[gk.startsWith('vst_') ? gk : 'vst_' + gk] || 0;
          demand += Math.floor(cnt * (ex.rates[gk] || 0));
        });
        const sold = Math.min(demand, ex.cap || 0, N);
        if (sold > 0) {
          const rev = sold * ex.price, cost = sold * ex.unitCost;
          state.cash += (rev - cost);
          expNet += (rev - cost);
          results.experiences.push({ id: ex.id, name: ex.name, sold, rev, cost, net: rev - cost });
          f.counters.experiencesSold += sold;
        }
      });
      let goodsNet = 0; let capLeft = N;
      (C.goods || []).forEach(gd => {
        if (!f.goods.listed[gd.id]) return;
        const stock = f.goods.stock[gd.id] || 0;
        if (stock <= 0 || capLeft <= 0) return;
        let demand = 0;
        Object.keys(gd.pref || {}).forEach(gk => {
          const cnt = groupCountMap[gk.startsWith('vst_') ? gk : 'vst_' + gk] || 0;
          demand += Math.floor(cnt * (gd.pref[gk] || 0));
        });
        const sold = Math.min(demand, stock, capLeft, Math.floor(N * 0.25));
        if (sold > 0) {
          f.goods.stock[gd.id] = stock - sold;
          capLeft -= sold;
          const rev = sold * gd.price, net = sold * gd.margin;
          state.cash += rev;
          goodsNet += net;
          results.goods.push({ id: gd.id, name: gd.name, sold, rev, net });
          f.counters.goodsSold += sold;
        }
      });
      results.expNet = expNet; results.goodsNet = goodsNet;
      const extraNet = expNet + goodsNet;
      if (extraNet !== 0) {
        summary.income.experience = (summary.income.experience || 0) + results.experiences.reduce((s, x) => s + x.rev, 0);
        summary.income.goods = (summary.income.goods || 0) + results.goods.reduce((s, x) => s + x.rev, 0);
        summary.expense.experienceCost = (summary.expense.experienceCost || 0) + results.experiences.reduce((s, x) => s + x.cost, 0);
        summary.incomeTotal = (summary.incomeTotal || 0) + results.experiences.reduce((s, x) => s + x.rev, 0) + results.goods.reduce((s, x) => s + x.rev, 0);
        summary.expenseTotal = (summary.expenseTotal || 0) + results.experiences.reduce((s, x) => s + x.cost, 0);
        summary.net = (summary.net || 0) + extraNet;
        summary.cashEnd = (summary.cashEnd || state.cash) + extraNet;
        summary.fullOps = { experiences: results.experiences, goods: results.goods, expNet, goodsNet };
      }
    }
    summary.fullSettled = true;
    processDayClose(state, summary);
    return results;
  }
  function resetFullWeek(state) {
    const f = ensureFull(state);
    f.wgWeek = { researchPoints: 0, upgrades: 0, projects: 0, zeroAccidentStreak: 0, waterOkStreak: 0, talks: 0, tours: 0, photos: 0, births: 0 };
  }

  // ---------- 推进（每个模拟分钟/批量） ----------
  function advance(state, minutes) {
    const f = ensureFull(state);
    const n = Math.max(0, minutes || 0);
    if (n <= 0) return;
    advanceProjects(state, n);
    // 结算已支付完但尚未处理的事故冷却等
    // 每日 00:00 的派对历史清空在 processDayClose 处理（由 app 检测日终触发）
    // 研究：按每 60 模拟分钟 1 WU 自动投入（若存在 active 且员工在岗 & 现金足够）
    RES_LINES.forEach(line => {
      const r = f.research[line];
      if (!r || !r.active) return;
      r.autoAcc = (r.autoAcc || 0) + n;
      while (r.autoAcc >= 60 && r.active) {
        r.autoAcc -= 60;
        const res = researchPoint(state, line, 1);
        if (!res.ok) break;
      }
    });
  }
  // 用于模拟一天结束后的 hook；由 app 在花日结检测
  function syncDay(state) {
    const f = ensureFull(state);
    const day = E.getDay(state);
    if (f.party.lastDay && f.party.lastDay !== day && f.party.activeToday) {
      f.party.activeToday = false; f.party.mAd = 0; f.party.saBonus = 0;
    }
    // 冷却清理无需
  }

  function upgradeBuilding(state, uid) {
    const f = ensureFull(state);
    const b = state.buildings.find(x => x.uid === uid);
    if (!b) return { ok: false, reason: '建筑不存在' };
    if (b.status !== 'done') return { ok: false, reason: '施工完成后才能升级' };
    const def = D.BUILDINGS[b.id];
    if (!def) return { ok: false, reason: '未知建筑' };
    const lv = E.levelOf(b);
    if (lv >= 3) return { ok: false, reason: '已达最高 Lv3' };
    const costs = def.upgradeCosts || [];
    const cost = costs[lv - 1];
    if (cost == null) return { ok: false, reason: '该建筑没有升级档位' };
    if (state.cash < cost) return { ok: false, reason: `现金差 ${cost - state.cash}G` };
    E.payCost(state, cost, 'upgrade');
    b.level = lv + 1;
    f.wgWeek.upgrades = (f.wgWeek.upgrades || 0) + 1;
    bumpWG(state, 'WG-09', 1);
    E.addLog(state, `⬆️ 建筑升级：${def.name} Lv${lv} → Lv${lv + 1}（${cost}G；原型简化：立即生效，原规则 240 分钟工期）。容量 ${E.capOf(b)} · 观展 ${E.viewOf(b)} · 维护 ${E.maintOf(b)}G/日。`);
    return { ok: true, level: lv + 1, cost };
  }
  return {
    ensureFull, checkUnlock, canAcquire, hasBuilding, hasStaffRole,
    researchDef, hasResearchStaff, startResearch, researchPoint, addResearchAudit,
    wgDef, bumpWG, grantMissingWGAudit, resetFullWeek,
    equipmentDef, itemDef, buyEquipment, buyItem, useItem, buyGoods, toggleGoods, toggleExperience, describePrereq,
    partyPreview, startParty, toggleLocalAd,
    incidentDef, fullOptionAvailable, triggerFullIncident, resolveFullIncident,
    projectDef, centerInfo, activeSlots, projectEligibility, startProject, transferProject, abortProject, advanceProjects,
    rsvDef, buyRsv, certifyRsv, upgradeBuilding,
    settleGoodsExperiences, processDayClose, settleOperationsForSummary,
    advance, syncDay
  };
});

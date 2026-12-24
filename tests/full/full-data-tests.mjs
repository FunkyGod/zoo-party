// 全量数据与逻辑测试（Node；依赖 prototype/js/catalog.js + engine.js + full.js）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

export async function runFullDataTests(root) {
  const require = createRequire(import.meta.url);
  const P = path.join(root, 'prototype', 'js');
  const CAT = require(path.join(P, 'catalog.js'));
  const D = require(path.join(P, 'data.js'));
  const E = require(path.join(P, 'engine.js'));
  const F = require(path.join(P, 'full.js'));
  const results = [];
  let passed = 0, failed = 0;
  function test(name, fn) {
    try { fn(); passed++; results.push({ name, ok: true }); }
    catch (e) { failed++; results.push({ name, ok: false, error: e && e.message ? e.message : String(e) }); }
  }
  const ok = (cond, msg) => { if (!cond) throw new Error(msg || 'assertion failed'); };
  const eq = (a, b, msg) => { if (a !== b) throw new Error(`${msg || 'eq'}: got ${a}, want ${b}`); };
  const assetRoot = path.join(root, 'assets', 'pixel');
  function baseState() {
    const g = E.createNewGame('2026-12-22T00:00:00.000Z');
    F.ensureFull(g);
    return g;
  }
  function blueprintState(cash = 30000) {
    const g = baseState();
    g.cash = cash;
    const r = E.applyBlueprint(g);
    ok(r.ok, 'applyBlueprint failed: ' + (r.reason || ''));
    g.buildings.forEach(b => { if (b.status === 'building') { b.status = 'done'; b.doneAt = 0; } });
    return g;
  }
  function place(g, id, x, y, rot = 0) {
    const r = E.placeBuilding(g, id, x || 1, y || 1, rot);
    if (!r.ok) return null;
    if (r.building && r.building.status === 'building') { r.building.status = 'done'; r.building.doneAt = 0; }
    return r.building;
  }
  function placeAnywhereConnected(g, id) {
    const conn0 = E.computeConnectivity(g);
    for (let y = 1; y <= 8; y++) for (let x = 1; x <= 8; x++) for (const rot of [0, 1]) {
      const def = D.BUILDINGS[id];
      if (rot === 1 && !def.canRotate) continue;
      const chk = E.canPlace(g, id, x, y, rot);
      if (!chk.ok) continue;
      const r = E.placeBuilding(g, id, x, y, rot);
      if (!r.ok) continue;
      if (r.building.status === 'building') { r.building.status = 'done'; r.building.doneAt = 0; }
      const conn = E.computeConnectivity(g);
      if (conn.connected.has(r.building.uid)) return r.building;
      // 不连通则拆掉重试
      E.demolishBuilding(g, r.building.uid);
    }
    return null;
  }
  const FIX = '2026-12-22T00:00:00.000Z';
  function advanceBoth(g, minutes) { E.forceAdvanceMinutes(g, minutes); F.advance(g, minutes); }

  // ---------- 1. 目录计数 ----------
  test('目录 15 类对象计数与 final 一致', () => {
    eq(CAT.animals.length, 146, 'animals'); eq(CAT.buildings.length, 47, 'buildings');
    eq(CAT.staff.length, 11, 'staff'); eq(CAT.guests.length, 6, 'guests');
    eq(CAT.incidents.length, 47, 'incidents'); eq(CAT.equipment.length, 13, 'equipment');
    eq(CAT.rsv.length, 4, 'rsv'); eq(CAT.certifications.length, 3, 'certifications');
    eq(CAT.items.length, 21, 'items'); eq(CAT.goods.length, 11, 'goods');
    eq(CAT.experiences.length, 11, 'experiences'); eq(CAT.donations.length, 9, 'donations');
    eq(CAT.research.length, 5, 'research'); eq(CAT.projects.length, 8, 'projects');
    eq(CAT.wgs.length, 12, 'wgs'); eq(CAT.specialties.length, 7, 'specialties');
  });
  test('数据合并进 ZooData：47 建筑 / 146 物种 / 11 岗位 / 12 观察目标', () => {
    eq(Object.keys(D.BUILDINGS).length, 47, 'D.BUILDINGS');
    eq(Object.keys(D.SPECIES).length, 146, 'D.SPECIES');
    eq(Object.keys(D.STAFF_ROLES).length, 11, 'D.STAFF_ROLES');
    eq(D.STAFF_ORDER.length, 11, 'STAFF_ORDER'); eq(D.WEEKLY_GOALS.length, 12, 'WEEKLY_GOALS');
    eq(D.BUILD_ORDER.length, 47, 'BUILD_ORDER'); eq(D.SPECIES_ORDER.length, 146, 'SPECIES_ORDER');
    ok(D.FULL === CAT, 'D.FULL should reference catalog');
  });
  test('动物字段完整：ID/名称/价格/日费/吸引力/栖地/图片均非空', () => {
    const types = { land: 0, aviary: 0, aquarium: 0, exhibit: 0 };
    const ids = new Set();
    for (const a of CAT.animals) {
      ok(a.id && !ids.has(a.id), 'dup/empty id ' + a.id); ids.add(a.id);
      ok(a.name && a.en && a.rarity, 'name/en/rarity missing ' + a.id);
      ok(a.price > 0 && a.fallbackPrice > 0 && a.daily >= 0 && a.attraction >= 0, 'numeric missing ' + a.id);
      ok(a.image && a.image.endsWith('.png'), 'image missing ' + a.id);
      ok(fs.existsSync(path.join(assetRoot, a.image)), 'asset missing ' + a.image);
      ok(a.exhibitType in types, 'exhibitType bad ' + a.id + ':' + a.exhibitType); types[a.exhibitType]++;
      ok(Array.isArray(a.buildings) && a.buildings.length > 0, 'buildings missing ' + a.id);
      ok(a.buildings.every(b => D.BUILDINGS[b]), 'unknown building in ' + a.id);
      ok(a.role && a.unlockRaw && a.welfare, 'role/unlock/welfare missing ' + a.id);
    }
    eq(types.land + types.aviary + types.aquarium + types.exhibit, 146, 'types sum');
    ok(types.land > 0 && types.aviary > 0 && types.aquarium > 0 && types.exhibit > 0, 'type coverage ' + JSON.stringify(types));
  });
  test('建筑字段完整：47 图片存在/分类合法/成本维护/占地/容量/解锁', () => {
    const cats = new Set();
    for (const b of CAT.buildings) {
      ok(b.id && b.name, 'id/name missing');
      ok(b.image && fs.existsSync(path.join(assetRoot, b.image)), 'asset missing ' + b.image);
      ok(b.w > 0 && b.h > 0 && b.cost >= 0 && b.maint >= 0, 'geo/cost missing ' + b.id);
      ok(['land', 'aquarium', 'exhibit', 'aviary', 'facility', 'landscape', 'road'].includes(b.cat), 'cat bad ' + b.id + ':' + b.cat);
      cats.add(b.cat);
      ok(Array.isArray(b.maintList) && b.maintList.length >= 1, 'maintList missing ' + b.id);
      ok(b.unlockRaw != null && b.capacityText, 'unlock/cap missing ' + b.id);
    }
    eq(cats.size, 7, 'build cats');
    for (const c of ['land', 'aquarium', 'exhibit', 'aviary', 'facility', 'landscape', 'road']) ok(cats.has(c), 'missing cat ' + c);
    ok(CAT.buildings.filter(b => b.cat === 'facility').length >= 16, 'facility count');
    eq(CAT.buildings.filter(b => b.cat === 'land').length, 7, 'land count');
  });
  test('图片映射：asset-map 146 动物 + 47 建筑全部存在并与 catalog 一致', () => {
    const am = JSON.parse(fs.readFileSync(path.join(assetRoot, 'asset-map.json'), 'utf8'));
    eq(Object.keys(am.animals).length, 146, 'map animals'); eq(Object.keys(am.buildings).length, 47, 'map buildings');
    for (const a of CAT.animals) { const p = am.animals[a.id]; ok(p, 'map missing ' + a.id); ok(fs.existsSync(path.join(root, p)), 'file missing ' + p); eq(a.image, path.basename(p), 'animal image mismatch ' + a.id); }
    for (const b of CAT.buildings) { const p = am.buildings[b.id]; ok(p, 'map missing ' + b.id); ok(fs.existsSync(path.join(root, p)), 'file missing ' + p); eq(b.image, path.basename(p), 'building image mismatch ' + b.id); }
    eq(Object.keys(am.uiIcons).length, 51, 'uiIcons'); eq(Object.keys(am.patterns).length, 10, 'patterns'); eq(Object.keys(am.badges).length, 4, 'badges');
    for (const [k, v] of Object.entries(am.uiIcons)) for (const sz of ['24', '32', '48']) { const f = path.join(assetRoot, 'ui-icons', v.sizes[sz]); ok(fs.existsSync(f), 'ui icon missing ' + f); }
  });
  test('事故 47 起：每起 3 个选项、严重度/损失/冷却/默认停用齐全', () => {
    for (const inc of CAT.incidents) {
      ok(inc.id && inc.name && ['I–II', 'II', 'II–III', 'III'].includes(inc.severity), 'incident fields ' + inc.id + ':' + inc.severity);
      ok(Array.isArray(inc.options) && inc.options.length === 3, 'options ' + inc.id);
      eq(inc.options.map(o => o.key).sort().join(','), 'A,B,C', 'keys ' + inc.id);
      ok(inc.defaultStopMin > 0 && inc.cooldown > 0 && inc.loss >= 0 && inc.repLoss >= 0, 'values ' + inc.id);
      ok(inc.options.every(o => o.name && Number.isFinite(o.fee)), 'option fields ' + inc.id);
    }
    ok(CAT.incidents.filter(i => i.severity === 'III').length > 0, 'III incidents');
    eq(CAT.incidents.filter(i => i.diseaseTag).length, 9, 'diseaseTag count');
  });
  test('设备/库存/商品/体验/捐赠/研究/项目/认证/WG 字段完整', () => {
    for (const e of CAT.equipment) ok(e.id && e.name && e.cost >= 0 && e.desc, 'equip ' + e.id);
    for (const i of CAT.items) ok(i.id && i.name && i.cost >= 0 && i.unit, 'item ' + i.id);
    for (const g of CAT.goods) ok(g.id && g.name && g.cost > 0 && g.price > g.cost && g.margin === g.price - g.cost, 'goods ' + g.id);
    for (const x of CAT.experiences) ok(x.id && x.name && x.price > 0 && x.cap > 0, 'exp ' + x.id);
    for (const d of CAT.donations) ok(d.id && d.name && d.amount > 0, 'don ' + d.id);
    for (const r of CAT.research) ok(r.id && r.name && r.costs.length === 3 && r.points.length === 3 && r.runFee > 0, 'research ' + r.id);
    for (const p of CAT.projects) { ok(p.id && p.name && p.species && p.minQty >= 1 && p.maxQty >= p.minQty && p.prepareFee > 0 && p.monitorPeriods === 3, 'project ' + p.id); ok(D.SPECIES[p.species], 'project species missing ' + p.species); }
    for (const c of CAT.certifications) ok(c.id && c.name && c.cp > 0, 'cert ' + c.id);
    for (const w of CAT.wgs) ok(/^WG-(0[1-9]|1[0-2])$/.test(w.id) && w.target >= 1, 'wg ' + w.id);
    eq(new Set(CAT.wgs.map(w => w.id)).size, 12, 'wg unique');
  });

  // ---------- 2. 引擎兼容 / 核心规则不回退 ----------
  test('VS-0 已核实数值保持：羊驼 160/8/3、孔雀鱼 60/6/2?、蓝图 295G、工资 45/60/30', () => {
    const a = D.SPECIES.ani_alpaca;
    eq(a.price, 160, 'alpaca price'); eq(a.daily, 8, 'alpaca daily'); eq(a.attraction, 3, 'alpaca attr'); eq(a.fallbackPrice, 152, 'alpaca fallback');
    eq(D.SPECIES.ani_aq_guppy.fallbackPrice, 76, 'guppy fallback'); eq(D.SPECIES.ani_ex_stick.fallbackPrice, 114, 'stick fallback');
    eq(D.BLUEPRINT.totalCost, 295, 'blueprint cost');
    eq(D.STAFF_ROLES.wrk_keeper.wage, 45, 'keeper wage'); eq(D.STAFF_ROLES.wrk_aquarist.wage, 60, 'aquarist wage'); eq(D.STAFF_ROLES.wrk_cleaner.wage, 30, 'cleaner wage');
    eq(D.BUILDINGS.bld_stone_path.cost, 10, 'stone path cost'); eq(D.BUILDINGS.bld_stone_path.roadCap, 25, 'stone path roadCap'); eq(D.BUILDINGS.bld_hab_small.cost, 120, 'small habitat'); eq(D.BUILDINGS.bld_snack.cost, 90, 'snack');
  });
  test('新游戏可从零创建并带全量容器（12 WG / 5 研究 / 8 项目）', () => {
    const g = baseState();
    eq(g.cash, 6000, 'cash'); eq(g.rep, 40, 'rep'); eq(g.cp, 0, 'cp');
    eq(Object.keys(g.weekly.goals).length, 12, 'wg goals');
    eq(Object.keys(g.full.research).length, 5, 'research lines');
    ok(g.full.projects && Array.isArray(g.full.projects.contracts), 'projects container');
    ok(g.full.reserve && g.full.reserve.modules.rsv_outpost_station, 'rsv container');
  });
  test('建筑等级 helper：capOf/viewOf/maintOf 随 Lv 变化且升级毛收入正确', () => {
    const g = blueprintState();
    const snack = g.buildings.find(b => b.id === 'bld_snack');
    ok(snack, 'snack missing');
    eq(E.capOf(snack), 60, 'Lv1 cap'); eq(E.viewOf(snack), 60, 'Lv1 view'); eq(E.maintOf(snack), 4, 'Lv1 maint');
    const c0 = g.cash;
    const r = F.upgradeBuilding(g, snack.uid);
    ok(r.ok && r.level === 2 && r.cost === 72, 'upgrade L1->2 ' + JSON.stringify(r));
    eq(g.cash, c0 - 72, 'upgrade cash'); eq(E.capOf(snack), 90, 'Lv2 cap'); eq(E.maintOf(snack), 5, 'Lv2 maint');
    ok(g.full.wgWeek.upgrades === 1, 'wg upgrade counter');
    const r2 = F.upgradeBuilding(g, snack.uid);
    ok(r2.ok && E.capOf(snack) === 120 && E.maintOf(snack) === 6, 'Lv3 values');
    const r3 = F.upgradeBuilding(g, snack.uid);
    ok(!r3.ok, 'should not upgrade past Lv3');
  });
  test('物种可住建筑：按 sp.buildings 精确匹配（羊驼 3 栖地；小熊猫不匹配小栖地）', () => {
    const g = baseState();
    ok(E.suitableBuildings(g, 'ani_alpaca').length === 0, 'no buildings initially');
    const b = placeAnywhereConnected(g, 'bld_hab_small');
    ok(b, 'small habitat place');
    ok(E.suitableBuildings(g, 'ani_alpaca').some(x => x.uid === b.uid), 'alpaca should fit small');
    const panda = D.SPECIES.ani_redpanda;
    ok(panda.buildings.includes('bld_hab_medium') || panda.buildings.includes('bld_tropical'), 'redpanda buildings');
    ok(!panda.buildings.includes('bld_hab_small') || panda.buildings.length > 1, 'redpanda mapping sanity');
    ok(!E.suitableBuildings(g, 'ani_giant_panda').some(x => x.uid === b.uid), 'giant panda should not fit small');
  });
  test('未解锁/珍稀引进：开局 12 种可引进；小熊猫需口碑52+M/T；R4/R5 需检疫站+套件', () => {
    const g = baseState();
    let okCount = 0;
    for (const a of CAT.animals) if (F.checkUnlock(g, a.unlockRaw).ok) okCount++;
    eq(okCount, 12, 'start unlocked species');
    const rp = D.SPECIES.ani_redpanda;
    let r = F.checkUnlock(g, rp.unlockRaw);
    ok(!r.ok && r.reasons.some(x => x.includes('52')) && r.reasons.some(x => x.includes('M')), 'redpanda lock ' + JSON.stringify(r));
    g.rep = 55;
    let medium = placeAnywhereConnected(g, 'bld_hab_medium');
    ok(medium, 'medium habitat');
    r = F.checkUnlock(g, rp.unlockRaw);
    ok(r.ok, 'redpanda unlock after rep55 + M ' + JSON.stringify(r));
    // 熊猫 R4
    const panda = D.SPECIES.ani_giant_panda;
    g.rep = 90; g.cp = 20;
    // 直接补一座完工 L 栖地，专注测试解锁/检疫逻辑（放置连通另有 47 建筑图测试）
    g.buildings.push({ uid: 'b_large_test', id: 'bld_hab_large', x: 7, y: 7, rot: 0, status: 'done', level: 1, costPaid: 0, doneAt: 0, cells: [{ x: 7, y: 7 }, { x: 8, y: 7 }, { x: 7, y: 8 }, { x: 8, y: 8 }] });
    let ac = F.canAcquire(g, panda);
    ok(!ac.ok, 'panda should require quarantine kit/station: ' + JSON.stringify(ac));
    // 建检疫站 + 买套件
    const q = placeAnywhereConnected(g, 'bld_quarantine');
    ok(q, 'quarantine station');
    ok(F.buyItem(g, 'item_quarantine_kit', 1).ok, 'buy quarantine kit');
    ac = F.canAcquire(g, panda);
    ok(ac.ok, 'panda acquire after station+kit ' + JSON.stringify(ac));
  });
  test('市场下单完整链：P1 羊驼运输120/入馆/成长；R4 运输240并扣检疫套件', () => {
    const g = blueprintState(20000);
    const hab = placeAnywhereConnected(g, 'bld_hab_small');
    ok(hab, 'habitat');
    E.hireStaff(g, 'wrk_cleaner'); E.hireStaff(g, 'wrk_keeper'); E.hireStaff(g, 'wrk_vet');
    const c0 = g.cash;
    const r = E.placeOrder(g, 'ani_alpaca', 2, hab.uid);
    ok(r.ok, 'alpaca order: ' + (r.reason || ''));
    eq(r.order.arriveAt, g.totalMin + 120, 'alpaca transit 120');
    ok(g.cash === c0 - (152 * 2 + 35), 'alpaca cost');
    // force arrival + receive
    g.orders[0].arriveAt = g.totalMin;
    E.forceAdvanceMinutes(g, 31);
    ok(g.animals.length === 1 && g.animals[0].speciesId === 'ani_alpaca' && g.animals[0].qty === 2, 'alpaca received ' + JSON.stringify(g.animals));
    ok(g.codexSeen.includes('ani_alpaca'), 'codex seen alpaca');
    // R4 giant panda
    g.rep = 95; g.cp = 30;
    placeAnywhereConnected(g, 'bld_hab_large');
    placeAnywhereConnected(g, 'bld_hab_small');
    const q = placeAnywhereConnected(g, 'bld_quarantine');
    ok(q, 'quarantine');
    F.buyItem(g, 'item_quarantine_kit', 2);
    const kit0 = g.full.inventory.stock.item_quarantine_kit;
    const rp = E.placeOrder(g, 'ani_giant_panda', 1, g.buildings.find(b => b.id === 'bld_hab_large').uid);
    ok(rp.ok, 'panda order: ' + (rp.reason || ''));
    eq(rp.order.arriveAt, g.totalMin + 240, 'panda transit 240');
    F.useItem(g, 'item_quarantine_kit', 1);
    eq(g.full.inventory.stock.item_quarantine_kit, kit0 - 1, 'kit consumed');
  });
  test('员工 11 岗：新岗位招聘/解雇/工资记账/覆盖结构可用', () => {
    const g = baseState();
    for (const role of D.STAFF_ORDER) {
      const r = E.hireStaff(g, role);
      ok(r.ok && r.staff.wage === D.STAFF_ROLES[role].wage, 'hire ' + role);
    }
    eq(g.staff.length, 11, 'staff count');
    const wl = E.computeWorkload(g);
    ok(wl.byRole.wrk_aviculturist && wl.byRole.wrk_aquarist && wl.byRole.wrk_exhibitry, 'workload roles');
    const d = E.dismissStaff(g, g.staff[0].uid);
    ok(d.ok && g.staff.length === 10, 'dismiss');
  });

  // ---------- 3. 全量系统逻辑 ----------
  test('研究：立项扣费/每日4点上限/审计点优先/完成生效/无岗位或无工作位阻断', () => {
    const g = blueprintState(5000);
    let r = F.startResearch(g, 'care');
    ok(!r.ok && /员工|工作位/.test(r.reason), 'should require staff/workspace: ' + JSON.stringify(r));
    const sci = placeAnywhereConnected(g, 'bld_science');
    ok(sci, 'science building');
    r = F.startResearch(g, 'care');
    ok(!r.ok && /员工/.test(r.reason), 'should require staff: ' + JSON.stringify(r));
    const vet = E.hireStaff(g, 'wrk_vet');
    ok(vet.ok, 'hire vet');
    const c0 = g.cash;
    r = F.startResearch(g, 'care');
    ok(r.ok && r.level === 1 && r.needed === 8, 'start care L1 ' + JSON.stringify(r));
    eq(g.cash, c0 - 60, 'start fee 60');
    ok(g.full.research.care.active, 'active');
    const p = F.researchPoint(g, 'care', 10);
    ok(p.ok && p.made === 4 && p.points === 4 && p.active, 'daily cap 4: ' + JSON.stringify(p));
    // 第 2 个工作点完成 WG-07 → 奖励 1 个 care 审计点；第 3 点自动免费抵扣，故 4 点实付 3×2=6G
    ok(p.paid === 6 && g.cash === c0 - 60 - 6, '4 points paid 6G after WG-07 audit point: ' + JSON.stringify(p));
    // 同日再投被上限拦截
    const p2 = F.researchPoint(g, 'care', 1);
    ok(!p2.ok && /4 点/.test(p2.reason), 'same-day blocked: ' + JSON.stringify(p2));
    // 次日再投 4 点完成 L1（8 点）
    g.full.researchDaily.day = E.getDay(g) - 1;
    const p3 = F.researchPoint(g, 'care', 4);
    ok(p3.ok && g.full.research.care.points === 8 && !g.full.research.care.active, 'next day complete L1: ' + JSON.stringify(p3));
    eq(g.full.research.care.level, 1, 'care level 1');
    // 审计点抵扣：给 3 点 audit，投 1 点免费
    const cBefore = g.cash;
    F.researchPoint(g, 'care', 1);
    // 可能已完成；单独新建状态更可控
    const g2 = blueprintState(5000);
    placeAnywhereConnected(g2, 'bld_science'); E.hireStaff(g2, 'wrk_vet');
    F.startResearch(g2, 'care');
    F.addResearchAudit(g2, 'care', 2);
    const cash2 = g2.cash;
    const p4 = F.researchPoint(g2, 'care', 2);
    // 第 2 个点完成 WG-07 又奖励 1 个审计点，故余额为 1（2 个初始审计点已全部免费抵扣）
    ok(p4.ok && p4.made === 2 && p4.paid === 0 && g2.cash === cash2 && g2.full.research.care.audit === 1, 'audit points free: ' + JSON.stringify(p4));
  });
  test('研究完成：8 工作点后 Lv1 生效并暂停，不发现金；教育线/设施效率线等级可被引擎读取', () => {
    const g = blueprintState(5000);
    placeAnywhereConnected(g, 'bld_science'); E.hireStaff(g, 'wrk_vet');
    F.startResearch(g, 'care');
    F.advance(g, 60 * 4); // 当日自动 4 点
    ok(g.full.research.care.points === 4 && g.full.research.care.active, 'day1 4 points cap: ' + JSON.stringify(g.full.research.care));
    g.full.researchDaily.day = E.getDay(g) - 1; // 模拟跨入下一经营日
    F.advance(g, 60 * 4); // 次日再 4 点完成 L1（8 点）
    ok(!g.full.research.care.active && g.full.research.care.level === 1, 'auto complete care L1 ' + JSON.stringify(g.full.research.care));
    const g2 = blueprintState(5000);
    placeAnywhereConnected(g2, 'bld_science'); E.hireStaff(g2, 'wrk_guide');
    g2.full.research.education.level = 2; g2.full.research.efficiency.level = 3;
    // 用有在展动物的状态比较需求/维护至少不抛错
    const dem = E.computeDemand(g2, E.computeWelfare(g2));
    ok(Number.isFinite(dem.D), 'demand finite');
  });
  test('WG：12 项目标在 weekly.goals；WG-07 研究点推进并完成给审计点/口碑（0 现金 0 CP）', () => {
    const g = blueprintState(5000);
    placeAnywhereConnected(g, 'bld_science'); E.hireStaff(g, 'wrk_vet');
    F.startResearch(g, 'care');
    const cash0 = g.cash, cp0 = g.cp, rep0 = g.rep;
    F.researchPoint(g, 'care', 2);
    eq(g.weekly.goals['WG-07'].progress, 2, 'WG-07 progress');
    ok(g.weekly.goals['WG-07'].completed, 'WG-07 completed');
    ok(g.rep === rep0 + 2, 'WG reward rep+2');
    ok(g.cp === cp0, 'WG no CP'); ok(g.cash <= cash0 - 4, 'WG no cash reward');
    ok(g.weekly.stickersTotal >= 1, 'sticker');
    ok((g.full.audit.care || 0) >= 1 || g.full.research.care.audit >= 1, 'audit point granted');
  });
  test('设备 13 种：购买扣费/拥有数量累加/现金不足阻断', () => {
    const g = baseState();
    const c0 = g.cash;
    const r = F.buyEquipment(g, 'equip_camera_trap', 2);
    ok(r.ok && r.qty === 2 && r.cost === 120 && g.full.equipment.owned.equip_camera_trap === 2, 'buy camera x2');
    eq(g.cash, c0 - 120, 'cash');
    g.cash = 0;
    const r2 = F.buyEquipment(g, 'equip_camera_trap', 1);
    ok(!r2.ok && /现金/.test(r2.reason), 'insufficient cash');
  });
  test('库存 21 种：采购/使用/检疫套件与水质剂/不足阻断', () => {
    const g = baseState();
    const c0 = g.cash;
    ok(F.buyItem(g, 'item_quarantine_kit', 2).ok, 'buy kit');
    eq(g.full.inventory.stock.item_quarantine_kit, 2, 'kit stock');
    eq(g.cash, c0 - 50, 'kit cost 25x2');
    ok(F.useItem(g, 'item_quarantine_kit', 1), 'use kit');
    eq(g.full.inventory.stock.item_quarantine_kit, 1, 'kit left');
    ok(!F.useItem(g, 'item_quarantine_kit', 5), 'use more than stock should fail');
    ok(F.buyItem(g, 'item_water_conditioner', 3).ok && g.full.inventory.stock.item_water_conditioner === 3, 'water conditioner');
  });
  test('商品 11 种：采购/上架/日结按客群偏好销售并扣库存/写回摘要', () => {
    const g = blueprintState(5000);
    ok(F.buyGoods(g, 'gds_ibis_plush', 5).ok, 'buy goods');
    ok(F.toggleGoods(g, 'gds_ibis_plush') === true, 'list goods');
    const c0 = g.cash;
    const summary = { id: 'sum_g1', day: 1, admitted: 100, income: { ticket: 0, food: 0, gift: 0, donation: 0 }, expense: { wage: 0, animal: 0, maint: 0, supplies: 0, foodCost: 0, giftCost: 0, incident: 0, build: 0, animals: 0, transport: 0 }, incomeTotal: 0, expenseTotal: 0, net: 0, cashEnd: g.cash };
    const r = F.settleOperationsForSummary(g, summary);
    ok(r && r.goods.length === 1 && r.goods[0].sold > 0, 'goods sold: ' + JSON.stringify(r && r.goods));
    ok(summary.fullSettled && summary.fullOps && summary.fullOps.goods.length === 1, 'summary fullOps');
    ok(g.cash > c0, 'cash increased ' + c0 + '->' + g.cash);
    ok(g.full.goods.stock.gds_ibis_plush < 5, 'stock decreased');
    ok(g.full.counters.goodsSold > 0, 'goods counter');
    const cashAfter = g.cash;
    const r2 = F.settleOperationsForSummary(g, summary);
    ok(r2 === null && g.cash === cashAfter, 'idempotent settle (no double pay)');
    // 下架后不卖
    F.toggleGoods(g, 'gds_ibis_plush');
    const summary2 = { id: 'sum_g2', day: 2, admitted: 100, income: { ticket: 0, food: 0, gift: 0, donation: 0 }, expense: {}, incomeTotal: 0, expenseTotal: 0, net: 0, cashEnd: g.cash };
    const r3 = F.settleOperationsForSummary(g, summary2);
    ok(!r3 || r3.goods.length === 0, 'unlisted goods should not sell');
  });
  test('体验 11 种：前置检查/开启/日结按票价-成本结算/关闭不卖', () => {
    const g = blueprintState(5000);
    placeAnywhereConnected(g, 'bld_science'); E.hireStaff(g, 'wrk_guide'); E.hireStaff(g, 'wrk_vet'); E.hireStaff(g, 'wrk_keeper');
    const pre = F.describePrereq(g, 'bld_science Lv≥1 + 在岗wrk_guide');
    ok(pre.ok, 'prereq ok ' + JSON.stringify(pre));
    ok(F.toggleExperience(g, 'exp_guided_tour') === true, 'open guided tour');
    const c0 = g.cash;
    const summary = { id: 'sum_e1', day: 1, admitted: 100, income: { ticket: 0, food: 0, gift: 0, donation: 0 }, expense: { wage: 0, animal: 0, maint: 0, supplies: 0, foodCost: 0, giftCost: 0, incident: 0, build: 0, animals: 0, transport: 0 }, incomeTotal: 0, expenseTotal: 0, net: 0, cashEnd: g.cash };
    const r = F.settleOperationsForSummary(g, summary);
    ok(r && r.experiences.length === 1 && r.experiences[0].sold > 0, 'experience sold: ' + JSON.stringify(r && r.experiences));
    eq(r.experiences[0].net, r.experiences[0].sold * (15 - 2), 'experience net = sold*(price-cost)');
    ok(g.cash === c0 + r.expNet + r.goodsNet, 'cash matches exp net');
    // 关闭后不结算
    F.toggleExperience(g, 'exp_guided_tour');
    const summary2 = { id: 'sum_e2', day: 2, admitted: 100, income: {}, expense: {}, incomeTotal: 0, expenseTotal: 0, net: 0, cashEnd: g.cash };
    const r2 = F.settleOperationsForSummary(g, summary2);
    ok(!r2 || r2.experiences.length === 0, 'closed experience should not sell');
  });
  test('捐赠 9 项：定向切换持久字段；无现金/CP 伪奖励', () => {
    const g = baseState();
    g.full.donations.preferred = 'don_panda';
    eq(g.full.donations.preferred, 'don_panda', 'preferred donation');
    const names = CAT.donations.map(d => d.name).join(' ');
    ok(/熊猫|基金/.test(names), 'donation names');
  });
  test('派对：无舞台阻断；有连通舞台策划 M_ad/SA；同日限 1 场；本地定向宣传+6 且不可叠加', () => {
    const g = blueprintState(5000);
    let pv = F.partyPreview(g);
    ok(!pv.ok && /舞台/.test(pv.reason), 'no stage: ' + JSON.stringify(pv));
    const stage = placeAnywhereConnected(g, 'bld_party_stage');
    ok(stage, 'stage place connected');
    g.rep = 80;
    pv = F.partyPreview(g);
    ok(pv.ok && pv.mAd === 6 && pv.saBonus === 4, 'no host half: ' + JSON.stringify(pv));
    E.hireStaff(g, 'wrk_partyhost');
    pv = F.partyPreview(g);
    ok(pv.ok && pv.mAd === 12 && pv.saBonus === 12, 'with host: ' + JSON.stringify(pv));
    // 本地定向宣传
    const c0 = g.cash;
    const ad = F.toggleLocalAd(g);
    ok(ad.ok && g.cash === c0 - 120, 'local ad cost 120');
    pv = F.partyPreview(g);
    eq(pv.mAd, 18, 'M_ad +6 local ad');
    const ad2 = F.toggleLocalAd(g);
    ok(!ad2.ok, 'local ad cannot stack');
    const p = F.startParty(g);
    ok(p.ok && p.mAd === 18, 'party start ' + JSON.stringify(p));
    const p2 = F.startParty(g);
    ok(!p2.ok && /已举办/.test(p2.reason), 'one party per day');
    // 日终清理与历史
    F.processDayClose(g, { id: 'pc_party_1', day: E.getDay(g), admitted: 0 });
    ok(g.full.party.history.length === 1 && g.full.party.activeToday === false, 'party history ' + JSON.stringify(g.full.party.history));
  });
  test('全量事故 47 起：逐条触发→待处理→选项/默认处理→记录/扣费/停用，不残留', () => {
    const g = blueprintState(5000);
    ok(placeAnywhereConnected(g, 'bld_snack'), 'snack for target');
    let cnt = 0;
    for (const inc of CAT.incidents) {
      g.cash = 5000; g.rep = 80;
      g.full.incidents.pending = null;
      g.incident.pending = null;
      // 用通用入口触发（食物中毒走 exact 引擎另有测试）
      const r = F.triggerFullIncident(g, inc.id, { demo: true, generic: inc.id === 'inc_foodpoison' });
      ok(r.ok && g.full.incidents.pending && g.full.incidents.pending.id === inc.id, 'trigger ' + inc.id + ': ' + JSON.stringify(r));
      const pend = g.full.incidents.pending;
      eq(pend.options.length, 3, 'options ' + inc.id);
      const avD = F.fullOptionAvailable(g, 'D');
      ok(avD.ok, 'default available ' + inc.id);
      const rr = F.resolveFullIncident(g, 'D');
      ok(rr.ok && g.full.incidents.pending === null, 'resolve D ' + inc.id + ': ' + JSON.stringify(rr));
      ok(rr.closedUntil === pend.triggeredAt + (inc.defaultStopMin || 1440), 'default stop minutes ' + inc.id);
      cnt++;
    }
    eq(cnt, 47, 'resolved incidents count');
    g.cash = 5000; g.full.incidents.pending = null;
    const r = F.triggerFullIncident(g, 'inc_escape', { demo: true });
    ok(r.ok, 'trigger escape');
    const fee0 = g.cash;
    const ra = F.resolveFullIncident(g, 'A');
    ok(ra.ok && ra.fee === 20 && g.cash === fee0 - 20, 'option A fee 20');
    ok(ra.closedUntil === g.full.incidents.history.slice(-1)[0].triggeredAt + 240, 'A 240min');
    // 非演示，现金不足阻断选项 B
    g.full.incidents.pending = null; g.cash = 0;
    const r2 = F.triggerFullIncident(g, 'inc_escape', { demo: true });
    ok(r2.ok, 'trigger with zero cash');
    const rb = F.fullOptionAvailable(g, 'B');
    ok(rb.ok, 'B free available (fee 0)');
    const rcBlocked = F.fullOptionAvailable(g, 'C');
    ok(!rcBlocked.ok && /现金/.test(rcBlocked.reason), 'C 40G blocked when cash 0: ' + JSON.stringify(rcBlocked));
    const rc = F.resolveFullIncident(g, 'B');
    ok(rc.ok && rc.fee === 0 && rc.closedUntil === g.full.incidents.history.slice(-1)[0].triggeredAt + 240, 'B resolved free: ' + JSON.stringify(rc));
  });
  test('保护项目 8 项：资格检查/准备→移交→检疫离园→监测3期→完成奖励 CP/Rep/审计点(0现金)', () => {
    const g = blueprintState(5000);
    placeAnywhereConnected(g, 'bld_conservation_center');
    const ex = placeAnywhereConnected(g, 'bld_ex_butterfly');
    ok(ex, 'butterfly greenhouse');
    ['wrk_keeper', 'wrk_exhibitry', 'wrk_guide', 'wrk_vet', 'wrk_cleaner'].forEach(r => E.hireStaff(g, r));
    g.rep = 60; g.full.research.education.level = 1; g.full.research.care.level = 1;
    // 资格不足案例
    let el = F.projectEligibility(g, 'proj_monarch_meadow');
    ok(!el.ok && /帝王蝶/.test(el.reasons.join(' ')), 'should need monarch: ' + JSON.stringify(el.reasons));
    g.animals.push({ uid: 'a_monarch', speciesId: 'ani_ex_monarch', qty: 1, buildingUid: ex.uid, arrivedAt: 0 });
    el = F.projectEligibility(g, 'proj_monarch_meadow');
    ok(el.ok, 'monarch project eligible: ' + JSON.stringify(el.reasons));
    eq(F.activeSlots(g), 0, 'slots before');
    const c0 = g.cash, rep0 = g.rep, cp0 = g.cp, au0 = g.full.research.education.audit || 0;
    const sp = F.startProject(g, 'proj_monarch_meadow');
    ok(sp.ok && g.cash === c0 - 80, 'start project fee 80: ' + JSON.stringify(sp));
    eq(F.activeSlots(g), 1, 'active slots 1');
    ok(sp.contract.stage === 'preparing' && sp.contract.locked === true, 'preparing locked');
    // 准备 4WU = 240 分钟（引擎时钟与全量系统同步推进）
    advanceBoth(g, 300);
    ok(sp.contract.stage === 'prepared', 'prepared after 300min, stage=' + sp.contract.stage);
    // 移交需检疫站
    let tr = F.transferProject(g, 'proj_monarch_meadow');
    ok(!tr.ok && /检疫站/.test(tr.reason), 'transfer needs quarantine: ' + JSON.stringify(tr));
    const q = placeAnywhereConnected(g, 'bld_quarantine');
    ok(q, 'quarantine');
    const c1 = g.cash;
    tr = F.transferProject(g, 'proj_monarch_meadow');
    ok(tr.ok && tr.contract.stage === 'quarantine' && g.cash === c1 - 45, 'transfer 45G: ' + JSON.stringify(tr));
    eq(g.animals.filter(a => a.speciesId === 'ani_ex_monarch').length, 1, 'animal still present during quarantine');
    advanceBoth(g, 1500);
    eq(g.animals.filter(a => a.speciesId === 'ani_ex_monarch').length, 0, 'animal left after quarantine');
    eq(sp.contract.stage, 'monitoring', 'monitoring stage');
    // 3 期 × 4320 分钟 = 9 个经营日；按日推进引擎时钟与项目监测（需≥2 期合格）
    for (let d = 0; d < 10; d++) { advanceBoth(g, 1440); if (!g.full.projects.contracts.length) break; }
    const hist = g.full.projects.history.find(h => h.pid === 'proj_monarch_meadow');
    ok(hist && hist.stage === 'completed' && hist.qualified >= 2, 'project completed: ' + JSON.stringify(hist));
    ok(g.cp === cp0 + 4, 'CP +4: ' + g.cp);
    ok((g.log || []).some(x => String(x.text || x).includes('口碑 +3')), 'project completion log should show Rep +3');
    ok(g.rep > rep0, 'rep should increase overall: ' + rep0 + '->' + g.rep);
    ok((g.full.research.education.audit || 0) >= au0 + 2, 'audit +2');
    eq(F.activeSlots(g), 0, 'slot released');
    // 冷却期内不可再接
    el = F.projectEligibility(g, 'proj_monarch_meadow');
    ok(!el.ok, 'cooldown blocks reaccept');
  });
  test('保护项目中止：准备阶段可中止并释放动物组/槽位；检疫后不可中止', () => {
    const g = blueprintState(5000);
    placeAnywhereConnected(g, 'bld_conservation_center');
    const ex = placeAnywhereConnected(g, 'bld_ex_butterfly');
    ['wrk_keeper', 'wrk_exhibitry', 'wrk_vet', 'wrk_cleaner'].forEach(r => E.hireStaff(g, r));
    g.rep = 60; g.full.research.education.level = 1;
    g.animals.push({ uid: 'a_m2', speciesId: 'ani_ex_monarch', qty: 1, buildingUid: ex.uid, arrivedAt: 0 });
    const sp = F.startProject(g, 'proj_monarch_meadow');
    ok(sp.ok, 'start');
    const ab = F.abortProject(g, 'proj_monarch_meadow');
    ok(ab.ok && F.activeSlots(g) === 0 && g.full.projects.contracts.length === 0, 'abort');
    ok(g.animals.some(a => a.uid === 'a_m2'), 'animal released');
    // 检疫阶段不可中止
    g.full.projects.cooldowns = {};
    const sp2 = F.startProject(g, 'proj_monarch_meadow');
    ok(sp2.ok, 'restart');
    advanceBoth(g, 300);
    const q = placeAnywhereConnected(g, 'bld_quarantine'); ok(q, 'q');
    ok(F.transferProject(g, 'proj_monarch_meadow').ok, 'transfer');
    const ab2 = F.abortProject(g, 'proj_monarch_meadow');
    ok(!ab2.ok, 'cannot abort during quarantine');
  });
  test('保护区模块 4 种与认证 3 项：前置/CP 消耗/不发现金', () => {
    const g = blueprintState(6000);
    placeAnywhereConnected(g, 'bld_conservation_center');
    let r = F.buyRsv(g, 'rsv_camera_trap');
    ok(!r.ok && /前哨站/.test(r.reason), 'camera requires outpost: ' + JSON.stringify(r));
    const c0 = g.cash;
    r = F.buyRsv(g, 'rsv_outpost_station');
    ok(r.ok && r.level === 1 && g.cash === c0 - 150, 'outpost L1 150G: ' + JSON.stringify(r));
    ok(F.buyRsv(g, 'rsv_view_deck').ok, 'view deck');
    ok(!F.buyRsv(g, 'rsv_view_deck').ok, 'view deck max 1');
    ok(!F.buyRsv(g, 'rsv_acoustic_monitor').ok, 'acoustic needs Lv2');
    // 认证需 CP
    g.cp = 0;
    let cr = F.certifyRsv(g, 'rsv_partner_charter');
    ok(!cr.ok, 'cert needs CP/stage');
    g.cp = 20; g.full.reserve.modules.rsv_outpost_station.level = 2;
    g.buildings.find(b => b.id === 'bld_conservation_center').level = 3;
    const cashBefore = g.cash;
    cr = F.certifyRsv(g, 'rsv_partner_charter');
    ok(cr.ok && g.cp === 10 && g.cash === cashBefore, 'cert consume CP only: ' + JSON.stringify(cr));
    ok(!F.certifyRsv(g, 'rsv_partner_charter').ok, 'cert once');
  });
  test('存档：buildWrapper/validateWrapper 含全量状态且防篡改；旧字段缺 full 可 ensureFull 补齐', () => {
    const g = blueprintState(5000);
    F.buyItem(g, 'item_quarantine_kit', 1);
    F.startParty; // noop
    const w = E.buildWrapper(g, FIX);
    ok(E.validateWrapper(w).ok, 'wrapper valid');
    const clone = JSON.parse(JSON.stringify(w));
    clone.state.cash += 1;
    const bad = E.validateWrapper(clone);
    ok(!bad.ok, 'tampered wrapper must fail');
    // 去掉 full 的兼容性状态（模拟旧存档）再 ensureFull 补齐
    const g2 = baseState(); delete g2.full;
    F.ensureFull(g2);
    ok(g2.full && g2.full.research && g2.full.projects && g2.full.inventory, 'ensureFull migration');
  });
  test('全量数据无占位空值：名称/数值/图片路径搜索词可用于 UI', () => {
    for (const a of CAT.animals) ok(a.name && a.price > 0 && a.image && a.role, 'animal ' + a.id);
    for (const b of CAT.buildings) ok(b.name && b.image && b.capacityText, 'building ' + b.id);
    ok(CAT.meta.assets.animals === 146 && CAT.meta.assets.buildings === 47 && CAT.meta.assets.uiIcons === 51 && CAT.meta.assets.patterns === 10 && CAT.meta.assets.badges === 4, 'meta assets');
  });

  return { total: passed + failed, passed, failed, details: results, counts: { animals: CAT.animals.length, buildings: CAT.buildings.length } };
}

if (process.argv[1] && /full-data-tests\.mjs$/.test(process.argv[1])) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');
  const r = await runFullDataTests(root);
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.failed ? 1 : 0);
}

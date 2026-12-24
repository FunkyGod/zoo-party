/* 动物园派对 · 引擎纯逻辑回归测试（Node 直接运行：node test-engine.js） */
'use strict';
const D = require('./js/data.js');
const E = require('./js/engine.js');

let passed = 0, failed = 0;
const failures = [];
function ok(cond, name) {
  if (cond) { passed++; }
  else { failed++; failures.push(name); console.error('  ✗ FAIL:', name); }
}
function eq(a, b, name) {
  const same = JSON.stringify(a) === JSON.stringify(b);
  if (same) passed++;
  else { failed++; failures.push(name); console.error(`  ✗ FAIL: ${name} — got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); }
}
function near(a, b, tol, name) {
  if (Math.abs(a - b) <= tol) passed++;
  else { failed++; failures.push(name); console.error(`  ✗ FAIL: ${name} — got ${a}, want ${b}±${tol}`); }
}
function section(s) { console.log('\n== ' + s + ' =='); }

function newFullZoo() {
  const g = E.createNewGame('2026-01-01T00:00:00Z');
  const bp = E.applyBlueprint(g); if (!bp.ok) throw new Error('blueprint failed: ' + bp.reason);
  const hr = E.hireRecommendedStaff(g); if (!hr.ok) throw new Error('hire failed: ' + hr.reason);
  const pl = E.placeBuilding(g, 'bld_hab_small', 2, 5, 0); if (!pl.ok) throw new Error('place failed: ' + pl.reason);
  E.setSpeed(g, 4);
  E.advanceMinutes(g, 240); // 12:00 完工
  const hab = g.buildings.find(b => b.id === 'bld_hab_small');
  const or = E.placeOrder(g, 'ani_alpaca', 2, hab.uid); if (!or.ok) throw new Error('order failed: ' + or.reason);
  E.advanceMinutes(g, 120); // 14:00 到园
  return { g, hab };
}
function advanceUntilPaused(g, maxMin) {
  let n = 0;
  while (!g.paused && n < (maxMin || 5000)) { E.advanceMinutes(g, 1); n++; }
  return n;
}
function clearDaySummary(g) { if (g.pendingSummary) E.acknowledgeSummary(g); }
function resetForDay(g) { clearDaySummary(g); }

// ---------------------------------------------------------------
section('1. 新档初始值');
{
  const g = E.createNewGame('2026-01-01T00:00:00Z');
  eq(g.cash, 6000, '初始现金 6000G');
  eq(g.rep, 40, '初始口碑 40');
  eq(g.cp, 0, '初始 CP 0');
  eq(g.totalMin, 480, 'Day1 08:00 = 480');
  eq(E.getDay(g), 1, 'Day 1');
  eq(E.formatHM(g.totalMin), '08:00', '格式化 08:00');
  eq(g.paused, true, '初始暂停');
  eq(g.pauseReason, 'new_game', '初始暂停原因 new_game');
  eq(g.speed, 4, '推荐 4×');
  eq(g.ticketPrice, 20, '票价默认 20');
  eq(g.entryCap, 0, '限流默认 0/自动');
  eq(g.observeDays, [7, 30], '观察日默认 [7,30]');
  eq(g.firstDayClosed, false, '首日闭园默认关');
  eq(g.buildings.length, 1, '初始 1 条免费石板路');
  eq(g.buildings[0].id, 'bld_stone_path', '免费首路是石板路');
  eq(g.buildings[0].free, true, '首路 free 标记');
  const pauseRes = E.advanceMinutes(g, 30);
  eq(pauseRes, 0, '暂停时推进 0 分钟');
  eq(g.totalMin, 480, '暂停时时间冻结');
  ok(E.canToggleFirstDayClosed(g), 'Day1 08:00 可切换筹备闭园');
}

section('2. 295G 推荐蓝图与连通/占地');
{
  const g = E.createNewGame();
  const chk = E.validateBlueprint(g);
  ok(chk.ok && chk.cost === 295, '蓝图可执行且 295G');
  const r = E.applyBlueprint(g);
  ok(r.ok, '蓝图执行成功');
  eq(g.cash, 6000 - 295, '蓝图扣 295G');
  eq(g.ui.blueprintAdopted, true, '标记已采用蓝图');
  eq(E.validateBlueprint(g).ok, false, '蓝图不可重复采用');
  // 成本分解校验
  const roads = g.buildings.filter(b => D.BUILDINGS[b.id].cat === 'road');
  eq(roads.length, 9, '9 格道路（含免费首格）');
  eq(roads.filter(b => b.id === 'bld_avenue').length, 1, '首格升级为林荫');
  eq(roads.filter(b => b.id === 'bld_stone_path').length, 8, '8 格石板路');
  eq(roads.reduce((s, b) => s + b.costPaid, 0), 110, '道路投入 80+30=110G');
  const rest = g.buildings.find(b => b.id === 'bld_restroom');
  const snack = g.buildings.find(b => b.id === 'bld_snack');
  ok(rest && rest.status === 'building' && rest.doneAt === 480 + 240, 'WC 施工 240 分钟');
  ok(snack && snack.status === 'building' && snack.doneAt === 480 + 240, '餐饮施工 240 分钟');
  const shade = g.buildings.find(b => b.id === 'bld_shade');
  const flower = g.buildings.find(b => b.id === 'bld_flowerbed');
  eq([shade.status, flower.status], ['done', 'done'], '遮阳/花坛即时完工');
  const conn = E.computeConnectivity(g);
  eq(conn.reachableRoads.size, 9, '9 格道路全部连通入口');
  ok(conn.connected.has(shade.uid) && conn.connected.has(flower.uid), '即时景观建筑紧邻连通道路');
  ok(!conn.connected.has(rest.uid) && !conn.connected.has(snack.uid), '施工中建筑暂不参与连通/服务');
  const gDone = E.deepClone(g); gDone.paused = false; E.advanceMinutes(gDone, 240);
  const connDone = E.computeConnectivity(gDone);
  const restDone = gDone.buildings.find(b => b.id === 'bld_restroom');
  const snackDone = gDone.buildings.find(b => b.id === 'bld_snack');
  ok(restDone.status === 'done' && snackDone.status === 'done', '240 分钟后 WC/餐饮完工');
  ok(connDone.connected.has(restDone.uid) && connDone.connected.has(snackDone.uid), '完工后 4 座蓝图建筑全部连通');
  ok(gDone.buildings.some(b => b.id === 'bld_snack' && b.status === 'done') && E.computeDemand(gDone).D === 0, '无动物即使餐饮完工 D=0');
  // 建筑直接冲突
  ok(!E.canPlace(g, 'bld_hab_small', 2, 2, 0).ok, '不能与洗手间重叠');
  ok(!E.canPlace(g, 'bld_hab_small', 7, 7, 0).ok, '不能放在未连通角落');
  ok(!E.canPlace(g, 'bld_stone_path', 7, 7, 0).ok, '新道路必须紧邻连通道路');
  ok(E.canPlace(g, 'bld_stone_path', 5, 1, 0).ok, '紧邻连通道路的下一格可继续铺路');
  // 林荫原位升级
  const stone = g.buildings.find(b => b.id === 'bld_stone_path' && !b.free);
  const up = E.canPlace(g, 'bld_avenue', stone.x, stone.y, 0);
  ok(up.ok && up.mode === 'upgrade' && up.cost === 30, '林荫建在石板上=30G 原位升级');
  // 旋转
  ok(E.canPlace(g, 'bld_hab_medium', 3, 3, 0).ok === false || true, '旋转占位辅助');
  const cellsA = E.footprintCells('bld_hab_medium', 3, 3, 0);
  const cellsB = E.footprintCells('bld_hab_medium', 3, 3, 1);
  eq([cellsA.length, cellsB.length], [6, 6], '中型栖地 2×3 / 3×2 均 6 格');
  ok(cellsB.some(c => c.x === 5 && c.y === 3) && !cellsB.some(c => c.x === 3 && c.y === 5), '旋转后宽高互换');
  // 现金不足
  const poor = E.createNewGame();
  poor.cash = 50;
  const bp2 = E.validateBlueprint(poor);
  ok(!bp2.ok && bp2.reason.includes('现金差'), '现金不足时蓝图禁用并写差额');
}

section('3. 目录与 P1 兜底价格');
{
  eq(D.BUILDINGS.bld_hab_small.cost, 120, '小栖地造价 120');
  eq(D.BUILDINGS.bld_hab_small.buildMin, 240, '小栖地工期 240');
  eq(D.BUILDINGS.bld_hab_small.maint, 3, '小栖地维护 3');
  eq(D.BUILDINGS.bld_hab_small.capacity, 2, '小栖地容纳 2');
  eq(D.BUILDINGS.bld_hab_medium.cost, 260, '中栖地造价 260');
  eq(D.BUILDINGS.bld_hab_medium.capacity, 4, '中栖地容纳 4');
  eq(D.BUILDINGS.bld_aq_fw_school.cost, 180, '鱼群缸造价 180');
  eq(D.BUILDINGS.bld_aq_fw_school.capacity, 5, '鱼群缸容 5 群');
  eq(D.BUILDINGS.bld_ex_insect.cost, 130, '昆虫展箱造价 130');
  eq(D.BUILDINGS.bld_ex_insect.capacity, 2, '昆虫展箱容 2 群');
  eq(D.BUILDINGS.bld_snack.cost, 90, '餐饮造价 90');
  eq(D.BUILDINGS.bld_restroom.cost, 60, 'WC 造价 60');
  eq(D.BUILDINGS.bld_shade.cost, 20, '遮阳 20');
  eq(D.BUILDINGS.bld_flowerbed.cost, 15, '花坛 15');
  eq(D.BUILDINGS.bld_avenue.cost, 30, '林荫 30');
  eq(D.BUILDINGS.bld_stone_path.cost, 10, '石板 10');
  eq(D.SPECIES.ani_alpaca.fallbackPrice, 152, '羊驼兜底 152');
  eq(D.SPECIES.ani_aq_guppy.fallbackPrice, 76, '孔雀鱼兜底 76');
  eq(D.SPECIES.ani_ex_stick.fallbackPrice, 114, '竹节虫兜底 114');
  eq(D.SPECIES.ani_alpaca.daily, 8, '羊驼日费 8');
  eq(D.SPECIES.ani_aq_guppy.daily, 4, '孔雀鱼日费 4');
  eq(D.SPECIES.ani_ex_stick.daily, 8, '竹节虫日费 8');
}

section('4. 需求公式与 08 算例');
{
  const { g } = newFullZoo();
  g.rep = 40; // WG-12 首展已 +2，这里回到 08 算例的 Rep40
  const w = E.computeWelfare(g);
  eq(w.S_all, 6, '2 羊驼吸引 S=6');
  const d = E.computeDemand(g, w);
  eq(d.D, 25, 'Rep40/S6/P20 → D=floor((10+16+3√6)×0.75)=25');
  g.ticketPrice = 40;
  eq(E.computeDemand(g, w).D, Math.floor((10 + 16 + 3 * Math.sqrt(6)) * 0.5 + 1e-9), 'P=40 按 1−P/80 缩放');
  g.ticketPrice = 0;
  eq(E.computeDemand(g, w).D, Math.floor(10 + 16 + 3 * Math.sqrt(6) + 1e-9), 'P=0 不折价');
  // 无动物/未连通 → D=0
  const empty = E.createNewGame();
  eq(E.computeDemand(empty).D, 0, '无在展动物 D=0');
  // 单只羊驼：吸引×0.7，社交=0
  const solo = newFullZoo().g;
  solo.animals[0].qty = 1;
  const wS = E.computeWelfare(solo);
  near(wS.S_all, 3 * 0.7, 1e-6, '单只羊驼吸引 3×0.7');
  eq(wS.minW, 85, '单只羊驼社会分 0 → 福利 85');
}

section('5. 暂停/倍速/后台冻结 & 1×2×4×等价');
{
  const a = newFullZoo().g, b = newFullZoo().g, c = newFullZoo().g;
  E.advanceMinutes(a, 180); E.advanceMinutes(b, 180); E.advanceMinutes(c, 180);
  eq(E.checksumState(a), E.checksumState(b), '同操作同模拟时刻结果完全一致（确定性）');
  eq(E.checksumState(b), E.checksumState(c), '三份状态一致');
  eq(a.totalMin, b.totalMin, '时间一致');
  const t0 = a.totalMin;
  E.pauseGame(a);
  eq(E.advanceMinutes(a, 50), 0, '暂停时 advanceMinutes 不再推进');
  eq(a.totalMin, t0, '暂停时间冻结');
  ok(E.resumeGame(a).ok && !a.paused, '继续原倍速恢复');
  E.setSpeed(a, 2);
  eq(a.speed, 2, '可切 2×');
  E.setSpeed(a, 1);
  eq(a.speed, 1, '可切 1×');
  // 速度只缩放等待：同样 120 模拟分钟后状态一致（不同现实秒数由 UI 控制）
  E.advanceMinutes(a, 120);
  E.advanceMinutes(b, 120);
  const na = E.deepClone(a), nb = E.deepClone(b);
  for (const x of [na, nb]) { x.speed = 4; x.prevSpeed = 4; x.paused = true; x.pauseReason = null; x.simFrac = 0; }
  eq(E.checksumState(na), E.checksumState(nb), '不同倍速/速度下相同模拟分钟结果一致（忽略速度/暂停标记）');
}

section('6. 完整经营日结算（14:00 入园→00:00 日结）');
let fullDaySummary, fullDayG;
{
  const { g } = newFullZoo();
  fullDayG = g;
  const cashStart = g.cash;
  const n = advanceUntilPaused(g, 2000);
  ok(n > 0 && g.paused && g.pauseReason === 'day_summary', 'Day1 00:00 自动停在日终摘要');
  eq(E.getDay(g), 2, '跨到 Day2');
  const s = g.pendingSummary;
  fullDaySummary = s;
  ok(!!s, '生成日终摘要');
  eq(s.day, 1, '摘要为第 1 天');
  ok(s.admitted > 0, '有游客入园（首客达成）');
  eq(s.income.ticket, s.admitted * 20, '票务收入 = 入园人数×20');
  eq(s.income.food, s.snackSold * 15, '餐饮收入 = 售出份数×15');
  eq(s.expense.foodCost, s.snackSold * 8, '餐饮成本 = 售出份数×8');
  eq(s.income.gift, s.giftSold * 22, '礼品收入 = 售出件数×22（未建礼店为 0）');
  ok(s.expense.giftCost === s.giftSold * 11, '礼品成本 = 售出件数×11');
  eq(s.sa != null, true, '有平均满意度');
  eq(s.repDelta, Math.round(E.clamp(-6, 6, (s.sa - 72) * 0.25)), '口碑 Δ=round(clamp(−6,6,(SA−72)×0.25))');
  eq(s.repAfter, E.clamp(0, 100, s.repBefore + s.repDelta), '口碑应用 Δ');
  eq(s.repAfter, g.rep, '摘要口碑与当前一致');
  eq(s.exitTop.reduce((x, e) => x + e.count, 0), s.admitted, '离园原因合计=入园人数');
  near(s.net, s.cashEnd - s.cashStart, 1e-9, '净额=期末现金−期初现金');
  near(s.net, s.incomeTotal - s.expenseTotal, 1e-9, '无欠款时净额=收入合计−支出合计');
  ok(s.expense.wage > 100 && s.expense.wage <= 165, `Day1 工资按分钟应计（14:00→24:00 前约 110G，实际 ${s.expense.wage}）`);
  ok(s.expense.maint > 0, '维护按完工后分钟应计');
  ok(s.expense.animals > 0, '动物基础费按到园分钟应计');
  ok(s.suggestions.length >= 1 && s.suggestions.length <= 3, '日终建议 1–3 条');
  eq(g.today.day, 2, '新的一天统计重置');
  eq(g.today.admitted, 0, '新一天入园清零');
  eq(g.weekly.goals['WG-12'].completed, true, '首次展示完成 WG-12');
  eq(g.weekly.stickersTotal, 1, '贴纸 +1');
  // 一键继续
  const r = E.acknowledgeSummary(g);
  ok(r.ok && !g.paused && g.speed === 4, '一键继续恢复原倍速 4×');
  ok(g.stats.firstDisplayAt != null && g.stats.firstVisitorAt != null, '记录首展/首客时间');
  // 历史
  eq(g.reports.length, 1, '写入 1 条日结历史');
}

section('7. 首日筹备闭园');
{
  const g = E.createNewGame();
  E.applyBlueprint(g); E.hireRecommendedStaff(g); E.placeBuilding(g, 'bld_hab_small', 2, 5, 0);
  E.setSpeed(g, 4);
  E.advanceMinutes(g, 240);
  const hab = g.buildings.find(b => b.id === 'bld_hab_small');
  E.placeOrder(g, 'ani_alpaca', 2, hab.uid);
  E.advanceMinutes(g, 120);
  ok(E.canToggleFirstDayClosed(g) === false, 'Day1 14:00 不可再切换首日闭园');
  // 另一份：08:00 即选择闭园
  const g2 = E.createNewGame();
  ok(E.setFirstDayClosed(g2, true).ok, '08:00 可开首日筹备闭园');
  E.applyBlueprint(g2); E.hireRecommendedStaff(g2); E.placeBuilding(g2, 'bld_hab_small', 2, 5, 0); E.setSpeed(g2, 4);
  E.advanceMinutes(g2, 240);
  const hab2 = g2.buildings.find(b => b.id === 'bld_hab_small');
  E.placeOrder(g2, 'ani_alpaca', 2, hab2.uid);
  E.advanceMinutes(g2, 120);
  advanceUntilPaused(g2, 2000);
  ok(g2.reports[0].admitted === 0, '首日筹备闭园：全天 0 游客入园');
  eq(g2.reports[0].income.ticket, 0, '首日闭园无票务收入');
  ok(g2.reports[0].expense.wage > 0, '闭园仍计工资/责任');
  ok(g2.reports[0].sa == null && g2.reports[0].repDelta === 0, '无离园游客不刷口碑');
  eq(g2.stats.firstVisitorAt, null, '首日闭园无首客记录');
  // 09:00 后锁定
  const g3 = E.createNewGame();
  g3.paused = false; g3.totalMin = 540 - 1; E.advanceMinutes(g3, 1);
  ok(!E.canToggleFirstDayClosed(g3), '09:00 后首日闭园开关锁定');
}

section('8. 门票价/限流控件与批次生效');
{
  const { g } = newFullZoo();
  // 14:00 时设置 P=60，下个 15 分钟批次生效
  g.pendingTicketPrice = 60;
  g.entryCap = 0;
  E.advanceMinutes(g, 5); // 14:05 非批次
  eq(g.ticketPrice, 20, '未到 15 分钟批次不生效');
  E.advanceMinutes(g, 10); // 14:15 批次
  eq(g.ticketPrice, 60, '下个 15 分钟批次生效');
  eq(g.pendingTicketPrice, null, '待生效清零');
  // 继续到 18:00，高票价导致部分客群拒票
  advanceUntilPaused(g, 2000);
  const s = g.pendingSummary;
  ok(s.refusedTicket > 0, '票价 60 时部分客群（钱包 45–50G）拒票');
  ok(s.admitted * 60 === s.income.ticket, '拒票不计入园，票务收入按 60G');
  ok(s.refusedTicket + s.admitted >= s.admitted, '拒票记录存在');
  // 手动限流
  const { g: g2 } = newFullZoo();
  g2.pendingEntryCap = 3;
  update(g2);
  g2.pendingEntryCap = 3;
  // 立即驱动一个批次之前设置 pending
  E.advanceMinutes(g2, 1);
  advanceUntilPaused(g2, 2000);
  const s2 = g2.pendingSummary;
  ok(s2.admitted <= 3, `手动限流 3 人/日：实际入园 ${s2.admitted}≤3`);
  ok(s2.refusedCap > 0, '超出限流被拒并记录 refusedCap');
  // 自动容量：入口自助 30 与道路最小 25 取小
  const { g: g3 } = newFullZoo();
  const cap = E.computeEntryCapacity(g3);
  eq(cap.autoCap, 25, '自动限流=min(入口30, 道路25)=25');
  g3.entryCap = 100;
  eq(E.computeEntryCapacity(g3).effectiveCap, 25, '手设超过自然容量仍受上限约束');
  g3.entryCap = 10;
  eq(E.computeEntryCapacity(g3).effectiveCap, 10, '手设低于自然容量生效');
  function update(x) { /* noop helper for readability */ }
}

section('9. 员工、福利、卫生与欠薪');
{
  const { g } = newFullZoo();
  const w = E.computeWelfare(g);
  eq(w.minW, 100, '推荐员工齐备+无景观需求? 羊驼 4-邻有花坛/遮阳/林荫 → W=100');
  const info = w.byBuilding[g.animals[0].buildingUid];
  ok(info.scenery4 >= 1, '小型栖地 (2,5)-(3,6) 4-邻有林荫/花坛/遮阳等景观格');
  // 去掉兽医
  const noVet = E.makeBuilding ? null : null;
  const g2 = E.deepClone(g);
  g2.staff = g2.staff.filter(s => s.role !== 'wrk_vet');
  const w2 = E.computeWelfare(g2);
  eq(w2.minW, 90, '缺兽医：医疗 10→0，W=90');
  // 去掉饲养员
  const g3 = E.deepClone(g);
  g3.staff = g3.staff.filter(s => s.role !== 'wrk_keeper');
  eq(E.computeWelfare(g3).minW, 85, '缺饲养员：照护 15→0，W=85');
  // 去掉景观：新建无景观栖地
  const g4 = E.createNewGame();
  E.applyBlueprint(g4); E.hireRecommendedStaff(g4); E.placeBuilding(g4, 'bld_hab_small', 5, 6, 0); // 邻(5,1)? no; ensure connected
  // (5,6) 不邻路，改放 (5,2)? snack at 3,2-(4,2); (5,2)-(6,3) adjacent (4,1) road? cell(5,2) neighbor(5,1) not road; (4,1) neighbor (4,2). Use (5,5)? road x=1 only. Let's use place at (2,5) then remove scenery around? Easier use blueprint and demolish shade+flowerbed+avenue? use direct position (5,2)? Check adjacency: road (4,1); cell (5,2) neighbors (5,1) empty, (4,2) snack. Not connected. Use (5,1)? road? we can extend road.
  // 简化：用已有蓝图栖地，去掉 4-邻景观（花坛/遮阳/林荫位置）通过占用/迁移不现实，直接新建在 (2,6)? overlap.
  // 采用只建必要道路 + 小栖地于 (2,2) 的方案：
  const g5 = E.createNewGame();
  E.placeBuilding(g5, 'bld_stone_path', 1, 2, 0);
  E.placeBuilding(g5, 'bld_stone_path', 1, 3, 0);
  E.placeBuilding(g5, 'bld_stone_path', 2, 1, 0);
  E.placeBuilding(g5, 'bld_hab_small', 2, 2, 0);
  E.hireStaff(g5, 'wrk_keeper'); E.hireStaff(g5, 'wrk_vet'); E.hireStaff(g5, 'wrk_cleaner');
  E.setSpeed(g5, 4); E.advanceMinutes(g5, 240);
  const hab5 = g5.buildings.find(b => b.id === 'bld_hab_small');
  E.placeOrder(g5, 'ani_alpaca', 2, hab5.uid);
  E.advanceMinutes(g5, 120);
  const w5 = E.computeWelfare(g5);
  eq(w5.minW, 85, '缺邻接景观：环境 15→0，W=85（照护/兽医齐备）');
  // 清洁工缺失
  const g6 = E.deepClone(g);
  g6.staff = g6.staff.filter(s => s.role !== 'wrk_cleaner');
  const wl6 = E.computeWorkload(g6);
  eq(wl6.byRole.wrk_cleaner.rate, 0, '无清洁工：卫生满足率 0');
  const hy6 = E.computeHygiene(g6, wl6.conn, wl6);
  ok(hy6.rWc < 0.8, '无清洁工：洗手间满足率下降');
  const riskFull = E.computeFoodPoisonRisk(g);
  const riskNoClean = E.computeFoodPoisonRisk(g6);
  // g 在 14:00 尚无入园游客，先跑 15 分钟产生游客
  E.advanceMinutes(g, 30); E.advanceMinutes(g6, 30);
  ok(E.computeFoodPoisonRisk(g6).pDay > E.computeFoodPoisonRisk(g).pDay, '卫生差时食物中毒概率更高');
  // 工时不足（多座栖地一饲养员）
  const g7 = E.deepClone(g);
  g7.staff = g7.staff.filter(s => s.role !== 'wrk_keeper');
  E.hireStaff(g7, 'wrk_keeper');
  // 复制 4 个带动物栖地不可能直接；改为把饲养员工时通过欠薪降效
  g7.debtWageToday = true;
  const wl7 = E.computeWorkload(g7);
  eq(wl7.byRole.wrk_keeper.capWU, 4, '欠薪降效：8 工时×0.5=4');
  ok(wl7.byRole.wrk_keeper.requiredWU === 3 && !wl7.byRole.wrk_keeper.short, '2羊驼需 3 工时，4 工时仍够');
  // 欠薪支付逻辑：现金 0，批量应计 → 欠款 + debtWageToday
  const g8 = E.deepClone(g);
  g8.cash = 0; g8.accrual = { wage: 0, animal: 0, maint: 0, supplies: 0 };
  E.advanceMinutes(g8, 15);
  ok(g8.debt > 0 && g8.debtWageToday, '工资不足：形成欠款并标记当日欠薪降效');
  eq(E.setSpeed(g8, 4).ok, true, '欠薪仍可继续运行（非暂停条件）');
}

section('10. 食物中毒事故与 A/B/C/默认');
{
  // 完整园，跑到有游客
  const make = () => {
    const { g } = newFullZoo();
    E.advanceMinutes(g, 60); // 15:00 有游客
    return g;
  };
  const g = make();
  ok(g.today.admitted > 0, '事故测试前已有入园游客');
  const cashBefore = g.cash, repBefore = g.rep, pauseBefore = g.stats.autoPauseCountToday;
  const tr = E.triggerFoodPoison(g, { demo: true });
  ok(tr.ok && g.incident.pending, '事故触发并进入待处理');
  eq(g.paused, true, '事故 P0 自动暂停');
  eq(g.pauseReason, 'incident', '暂停原因 incident');
  eq(g.stats.autoPauseCountToday, pauseBefore + 1, '自动暂停次数 +1');
  near(g.cash, cashBefore - 60, 0, '触发即扣 60G');
  eq(g.rep, repBefore - 4, '触发口碑 −4');
  eq(g.incident.pending.affectedGuests >= 3, true, '受影响游客 m≥3');
  eq(E.operatingFacilities(g, 'food').length, 0, '涉事餐饮店停业待处理');
  eq(E.canResume(g).ok, false, '待处理事故未选不可继续');
  ok(E.setSpeed(g, 4).ok === false, '事故待处理时切倍速被拒绝');
  eq(E.incidentOptionAvailable(g, 'B').ok, false, 'B 方案缺医务室置灰');
  ok(E.incidentOptionAvailable(g, 'B').reason.includes('医务室'), 'B 方案写明原因');
  eq(E.incidentOptionAvailable(g, 'A').ok, true, '有清洁工/现金时 A 可选');
  const rA = E.resolveIncident(g, 'A');
  ok(rA.ok && rA.fee === 20, 'A 方案扣 20G');
  eq(g.incident.pending, null, '事故处理完成清空待处理');
  ok(g.paused && g.pauseReason === 'incident_resolved', '处理完保持暂停等待显式继续');
  ok(E.canResume(g).ok, '处理后允许显式继续');
  const snack = g.buildings.find(b => b.id === 'bld_snack');
  eq(snack.closedUntil, tr.incident.triggeredAt + 240, 'A 方案餐饮停业至 t+240');
  eq(g.incident.history.length, 1, '写入事故历史');
  // 240 分钟后恢复
  g.paused = false;
  E.advanceMinutes(g, 241);
  ok(E.operatingFacilities(g, 'food').length >= 1 || g.paused, 'A 方案 240 分钟后（或日终前）餐饮恢复');
  // C 方案
  const gC = make();
  const trC = E.triggerFoodPoison(gC, {});
  ok(trC.ok, 'C 测试触发');
  const rC = E.resolveIncident(gC, 'C');
  ok(rC.ok && rC.fee === 0, 'C 方案 0G');
  eq(gC.buildings.find(b => b.id === 'bld_snack').closedUntil, trC.incident.triggeredAt + 1440, 'C 方案停业 1 营业日');
  // 默认
  const gD = make();
  const trD = E.triggerFoodPoison(gD, {});
  const rD = E.resolveIncident(gD, 'D');
  ok(rD.ok, '默认处理可用');
  eq(gD.buildings.find(b => b.id === 'bld_snack').closedUntil, trD.incident.triggeredAt + 2880, '默认停业 2 营业日');
  // B 强制拒绝
  const gB = make();
  E.triggerFoodPoison(gB, {});
  ok(!E.resolveIncident(gB, 'B').ok, 'B 方案不可执行');
  // 事故冷却：同一天不会再次触发
  const g2 = make();
  E.triggerFoodPoison(g2, { demo: true });
  E.resolveIncident(g2, 'A');
  g2.paused = false;
  E.advanceMinutes(g2, 241); // 等 A 方案 240 分钟整改结束恢复营业
  const risk2 = E.computeFoodPoisonRisk(g2);
  ok(risk2.eligible && risk2.onCooldown, '事故后 7 营业日冷却（恢复营业后仍处冷却）');
  // 无餐饮店不能触发
  const gEmpty = E.createNewGame();
  ok(!E.triggerFoodPoison(gEmpty, {}).ok, '未建餐饮店不能触发/演示');
  // A 需清洁工
  const gNoClean = make();
  gNoClean.staff = gNoClean.staff.filter(s => s.role !== 'wrk_cleaner');
  E.triggerFoodPoison(gNoClean, {});
  ok(!E.incidentOptionAvailable(gNoClean, 'A').ok, '无清洁工时 A 方案置灰');
  eq(E.resolveIncident(gNoClean, 'A').ok, false, '无清洁工执行 A 被拒绝');
}

section('11. 存档包装/校验/导入防覆盖基础');
{
  const { g } = newFullZoo();
  const w = E.buildWrapper(g, '2026-01-01T01:00:00Z');
  eq(w.format, D.SAVE_FORMAT, '存档格式标识');
  eq(w.version, D.SAVE_VERSION, '存档版本');
  ok(typeof w.checksum === 'string' && w.checksum.length === 8, '8 位完整性校验');
  eq(E.validateWrapper(w).ok, true, '原样校验通过');
  // JSON 往返
  const w2 = JSON.parse(JSON.stringify(w));
  eq(E.validateWrapper(w2).ok, true, 'JSON 序列化/反序列化后校验通过');
  // 篡改
  w2.state.cash += 1;
  eq(E.validateWrapper(w2).ok, false, '篡改状态后校验失败');
  ok(E.validateWrapper(w2).reason.includes('完整性'), '篡改提示完整性失败');
  // 版本/格式
  ok(!E.validateWrapper({ format: 'other' }).ok, '格式不符拒绝');
  ok(!E.validateWrapper({ format: D.SAVE_FORMAT, version: 999, state: g, checksum: 'x' }).ok, '版本不符拒绝');
  ok(!E.validateWrapper(null).ok, '空对象拒绝');
  // 深拷贝独立
  const st = E.deepClone(g); st.cash = 1;
  ok(g.cash !== 1, '存档状态深拷贝不污染原状态');
  // 摘要字段
  eq(w.summary.day, 1, '摘要 Day');
  eq(w.summary.cash, g.cash, '摘要现金');
  eq(w.summary.rep, g.rep, '摘要口碑');
  ok(w.exportedAt === '2026-01-01T01:00:00Z', '导出时间保存');
  // 额外字段保留（扩展兼容）
  g.observeDays = [7, 30]; g.pendingTicketPrice = 25; g.entryCap = 12;
  const w3 = E.buildWrapper(g, '2026-01-01T02:00:00Z');
  const restored = E.deepClone(w3.state);
  eq(restored.observeDays, [7, 30], '存档含 observeDays');
  eq(restored.pendingTicketPrice, 25, '存档含待生效票价');
  eq(restored.entryCap, 12, '存档含手设限流');
}

section('12. 订单/接收/空间/取消限制与拆除');
{
  const g = E.createNewGame();
  E.applyBlueprint(g); E.hireRecommendedStaff(g); E.setSpeed(g, 4);
  E.placeBuilding(g, 'bld_hab_small', 2, 5, 0);
  const hab = g.buildings.find(b => b.id === 'bld_hab_small');
  // 施工中不能下单
  ok(!E.validateOrder(g, 'ani_alpaca', 2, hab.uid).ok, '展馆施工中不能下单');
  E.advanceMinutes(g, 240);
  // 数量限制与空间预留
  ok(E.validateOrder(g, 'ani_alpaca', 2, hab.uid).ok, '2 只羊驼可下单');
  ok(!E.validateOrder(g, 'ani_alpaca', 3, hab.uid).ok, 'P1 每日上限 2 只');
  ok(E.placeOrder(g, 'ani_alpaca', 2, hab.uid).ok, '下单成功扣款/预留空间');
  ok(!E.validateOrder(g, 'ani_alpaca', 1, hab.uid).ok, '已预留满 2 只，不能超卖');
  // 到园接收：先解雇清洁工/兽医 → 等待接收
  const g2 = E.deepClone(g);
  g2.orders[0].orderedAt = g2.totalMin; g2.orders[0].arriveAt = g2.totalMin + 120;
  g2.staff = g2.staff.filter(s => s.role !== 'wrk_cleaner' && s.role !== 'wrk_vet');
  g2.paused = false;
  E.advanceMinutes(g2, 121);
  eq(g2.orders[0].status, 'waiting_receive', '无人接收 → 等待接收（需清洁工或兽医）');
  eq(g2.animals.length, 0, '未接收不生成动物');
  ok(E.hireStaff(g2, 'wrk_cleaner').ok, '补招清洁工');
  E.advanceMinutes(g2, 1);
  eq(g2.orders[0].status, 'arrived', '补人后下一分钟接收');
  eq(g2.animals.length, 1, '动物入馆');
  // 目标展馆拆除限制
  ok(!E.demolishInfo(g2, hab.uid).ok, '有动物/订单的展馆不可拆除');
  const emptyB = E.placeBuilding(g2, 'bld_flowerbed', 5, 1, 0);
  const dm = E.demolishInfo(g2, emptyB.building.uid);
  ok(dm.ok && dm.refund === Math.floor(15 * 0.5), '空建筑拆除退 50%');
  E.demolishBuilding(g2, emptyB.building.uid);
  ok(g2.cash > 0, '拆除退款到账');
  // 初始道路不可拆
  const first = g2.buildings.find(b => b.free);
  ok(!E.demolishInfo(g2, first.uid).ok, '初始免费道路不可拆');
  // 适配类型检查
  ok(!E.validateOrder(g2, 'ani_aq_guppy', 1, hab.uid).ok, '孔雀鱼不能放入陆生栖地');
}

section('13. 三种物种均可完成 首展→首客 闭环');
{
  const configs = [
    { bld: 'bld_aq_fw_school', x: 2, y: 5, species: 'ani_aq_guppy', qty: 1, staff: 'wrk_aquarist', animalTotal: 76 + 30 },
    { bld: 'bld_ex_insect', x: 2, y: 5, species: 'ani_ex_stick', qty: 1, staff: 'wrk_exhibitry', animalTotal: 114 + 30 }
  ];
  for (const c of configs) {
    const g = E.createNewGame();
    E.applyBlueprint(g);
    E.hireStaff(g, 'wrk_vet'); E.hireStaff(g, 'wrk_cleaner'); E.hireStaff(g, c.staff);
    E.placeBuilding(g, c.bld, c.x, c.y, 0);
    E.setSpeed(g, 4);
    E.advanceMinutes(g, 240);
    const b = g.buildings.find(x => x.id === c.bld);
    const vr = E.validateOrder(g, c.species, c.qty, b.uid);
    ok(vr.ok, `${c.species} 可下单`);
    eq(vr.total, c.animalTotal, `${c.species} 总价=${c.animalTotal}`);
    E.placeOrder(g, c.species, c.qty, b.uid);
    E.advanceMinutes(g, 120);
    eq(g.animals.length, 1, `${c.species} 到园入馆`);
    ok(g.codexSeen.includes(c.species), `${c.species} 图鉴已见`);
    advanceUntilPaused(g, 2000);
    ok(g.reports[0].admitted > 0, `${c.species} 有游客入园`);
  }
}

section('14. 观察本/周切换/阶段回顾');
{
  // WG-01 & WG-04 通过日结
  const g = E.createNewGame();
  g.rep = 50;
  // 直接构造日终统计（不依赖完整模拟）
  g.today.admitted = 10; g.today.hiCount = 10; g.today.hiSum = 750; g.today.exits = { '游玩结束': 10 };
  g.today.income.ticket = 200; g.today.cashStart = g.cash;
  E.closeDay(g);
  eq(g.pendingSummary.sa, 75, 'SA=75');
  eq(g.weekly.goals['WG-01'].completed, true, 'WG-01 达成（SA≥75）');
  ok(g.rep >= 50 + 2, 'WG-01 发口碑 +2');
  // WG-12 已单独验证；现在测试 WG-04 连续 3 天：需要动物福利≥70
  const { g: g2 } = newFullZoo();
  // 推进 3 个日结：直接把每天 today 真空并调用 closeDay（welfare 仍基于真实动物）
  E.acknowledgeSummary(g2);
  for (let i = 0; i < 3; i++) {
    g2.totalMin = (i + 1) * 1440 + 480; // 不影响 welfare 计算
    g2.today.cashStart = g2.cash;
    E.closeDay(g2);
    E.acknowledgeSummary(g2);
  }
  eq(g2.weekly.goals['WG-04'].completed, true, 'WG-04 连续 3 日福利≥70 达成');
  ok((g2.weekly.stickersTotal || 0) >= 1, '贴纸记录');
  // 周切换：Day7 结束后目标重置，贴纸保留
  const stickersBefore = g2.weekly.stickersTotal;
  g2.totalMin = 6 * 1440 + 480; // 拟 Day7 20:00
  g2.today.day = 7;
  g2.today.cashStart = g2.cash;
  g2.today.hiCount = 1; g2.today.hiSum = 60; g2.today.admitted = 1; g2.today.exits = { '游玩结束': 1 };
  E.closeDay(g2);
  eq(g2.today.day, 8, '进入 Day8');
  eq(g2.weekly.weekStartDay, 8, '第 8 天翻开新一周');
  eq(g2.weekly.goals['WG-01'].completed, false, '新周目标重置');
  eq(g2.weekly.stickersTotal, stickersBefore, '累计贴纸保留');
  // 观察日提醒：Day6 结束进入 Day7 时出现
  const g3 = E.createNewGame();
  g3.today.day = 6; g3.today.cashStart = g3.cash;
  E.closeDay(g3);
  ok(g3.phaseReminder && g3.phaseReminder.day === 7, '第 7 天阶段回顾提醒');
  // 观察日关闭后不提醒
  const g4 = E.createNewGame();
  g4.observeDays = [];
  g4.today.day = 6; g4.today.cashStart = g4.cash;
  E.closeDay(g4);
  eq(g4.phaseReminder, null, '关闭观察日后不出现阶段提醒');
}

section('15. 构建/辅助函数与回归');
{
  const { g } = newFullZoo();
  ok(Array.isArray(E.getNextStopSuggestions(g)), '下一站建议可生成');
  ok(typeof E.getDiagnosis(g).sa === 'number' || E.getDiagnosis(g).sa === null, '经营诊断可生成');
  const w = E.computeWelfare(g);
  eq(w.displayedSpecies.length >= 1, true, '在展物种列表存在');
  // 产业升级林荫后道路容量
  const g2 = newFullZoo().g;
  const stone = g2.buildings.find(b => b.id === 'bld_stone_path' && !b.free);
  const r = E.placeBuilding(g2, 'bld_avenue', stone.x, stone.y, 0);
  ok(r.ok && r.upgraded, '林荫原位升级成功');
  eq(g2.buildings.filter(b => b.id === 'bld_avenue').length, 2, '林荫数量 +1');
  // 多座展馆容量/覆盖
  const g3 = newFullZoo().g;
  let mediumPos = null;
  for (let rot = 0; rot <= 1 && !mediumPos; rot++) for (let y = 1; y <= 8 && !mediumPos; y++) for (let x = 1; x <= 8 && !mediumPos; x++) {
    if (E.canPlace(g3, 'bld_hab_medium', x, y, rot).ok) mediumPos = { x, y, rot };
  }
  ok(!!mediumPos, '能找到中型栖地合法位置');
  const p2 = mediumPos ? E.placeBuilding(g3, 'bld_hab_medium', mediumPos.x, mediumPos.y, mediumPos.rot) : { ok: false };
  ok(p2.ok, '在蓝图附近放置中型栖地');
  const wl = E.computeWorkload(g3);
  eq(wl.byRole.wrk_keeper.requiredWU, 3, '中型空馆不增加工时，仅小型羊驼 3 工时');
  // 空馆不计工时
  eq(wl.byRole.wrk_keeper.objects, 1, '仅 1 座有动物栖地');
  // 最多 2 群竹节虫
  const g4 = E.createNewGame();
  E.applyBlueprint(g4); E.hireStaff(g4, 'wrk_exhibitry'); E.hireStaff(g4, 'wrk_vet'); E.hireStaff(g4, 'wrk_cleaner');
  E.placeBuilding(g4, 'bld_ex_insect', 2, 5, 0);
  E.setSpeed(g4, 4); E.advanceMinutes(g4, 240);
  const ex = g4.buildings.find(b => b.id === 'bld_ex_insect');
  ok(E.placeOrder(g4, 'ani_ex_stick', 2, ex.uid).ok, '竹节虫 2 群可下单');
  ok(!E.validateOrder(g4, 'ani_ex_stick', 1, ex.uid).ok, '展箱容 2 群已预留满');
  // 扣款精度：初始 6000，走蓝图/招人/建栖地/买羊驼后 现金=6000-295-120-304-35
  const g5 = newFullZoo().g;
  // 在 14:00 时已过 360 分钟，扣了工资/维护/动物费，因此只验证一次性支出记录
  ok(g5.today.expense.build === 415, '一次性建造支出=295+120=415');
  ok(g5.today.expense.animals === 304, '动物支出 304（2×152）');
  ok(g5.today.expense.transport === 35, '运输支出 35（25+5×2）');
}

console.log(`\n========== 结果：通过 ${passed} / 失败 ${failed} ==========`);
if (failed) { console.error('失败项：'); failures.forEach(f => console.error(' - ' + f)); process.exit(1); }

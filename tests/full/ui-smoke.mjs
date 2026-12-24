// 全量 UI 冒烟测试（headless Chrome CDP；390×844 主流程 + 320/430 溢出 + 全部对象查看/筛选/操作）
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './cdp.mjs';

export async function runUiSmoke(root) {
  const env = await launch({ root, width: 390, height: 844 });
  const { page, baseUrl } = env;
  const details = [];
  let passed = 0, failed = 0;
  const coverage = {};
  async function test(name, fn) {
    try { await fn(); passed++; details.push({ name, ok: true }); }
    catch (e) { failed++; details.push({ name, ok: false, error: e && e.message ? e.message : String(e) }); }
  }
  const ok = (cond, msg) => { if (!cond) throw new Error(msg || 'assertion failed'); };
  async function nav(target) {
    const sel = `#bottomnav [data-act="nav"][data-target="${target}"]`;
    try {
      await waitUntil(async () => await page.evaluate(`!!document.querySelector(${JSON.stringify(sel)})`), 3000, 'nav button ' + target);
    } catch (e) {
      const diag = await page.evaluate(`(() => ({ screen: window.ZooApp ? window.ZooApp.screen : null, hasGame: !!(window.ZooApp && window.ZooApp.game), title: document.title, body: (document.body.innerText || '').slice(0, 120), navHtml: (document.getElementById('bottomnav') || {}).innerHTML || '' }))()`);
      throw new Error('nav ' + target + ' missing: ' + JSON.stringify(diag));
    }
    const r = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`);
    await page.wait(260);
    ok(r, 'nav ' + target);
  }
  async function gotoMoreAction(sel) {
    await nav('more');
    const r = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`);
    await page.wait(280);
    ok(r, 'more action ' + sel);
  }
  async function closeModal() {
    await page.evaluate(`(() => { const el = document.querySelector('#overlay [data-act="closeOverlay"]'); if (el) el.click(); })()`);
    await page.wait(160);
  }
  const evalFn = async (fn, arg) => {
    const hasArg = arg !== undefined;
    return await page.evaluate(`(${fn.toString()})(${hasArg ? JSON.stringify(arg) : ''})`);
  };
  async function waitUntil(fn, timeoutMs = 3000, label = 'wait') {
    const t0 = Date.now();
    let lastErr = null;
    while (Date.now() - t0 < timeoutMs) {
      try { const v = await fn(); if (v) return v; } catch (e) { lastErr = e; }
      await page.wait(80);
    }
    throw new Error('timeout ' + label + (lastErr ? ': ' + lastErr.message : ''));
  }
  const overlaps = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
  const rectOf = async (sel) => await evalFn(function (s) {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  }, sel);
  let cat, counts;
  try {
    const { createRequire } = await import('node:module');
    const require = createRequire(import.meta.url);
    cat = require(path.join(root, 'prototype', 'js', 'catalog.js'));
    counts = {
      animals: cat.animals.length, buildings: cat.buildings.length, staff: cat.staff.length, guests: cat.guests.length,
      incidents: cat.incidents.length, equipment: cat.equipment.length, rsv: cat.rsv.length, certifications: cat.certifications.length,
      items: cat.items.length, goods: cat.goods.length, experiences: cat.experiences.length, donations: cat.donations.length,
      research: cat.research.length, projects: cat.projects.length, wgs: cat.wgs.length
    };
    const rareCount = cat.animals.filter(a => a.rarity === 'R4' || a.rarity === 'R5').length;
    const aqCount = cat.animals.filter(a => a.exhibitType === 'aquarium').length;

    await test('启动页标题/封面为全量完整版并加载像素素材', async () => {
      await page.navigate(baseUrl + '/prototype/');
      const title = await page.evaluate('document.title');
      ok(/全量完整版/.test(title) && !/VS-0/.test(title), 'title=' + title);
      const cover = await page.evaluate(`[...document.querySelectorAll('.cover img')].map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 }))`);
      ok(cover.length >= 4 && cover.every(x => x.ok), 'cover imgs not all loaded: ' + JSON.stringify(cover));
      const bodyText = await page.evaluate('document.body.innerText');
      ok(!/VS-0/.test(bodyText), 'start page still contains VS-0');
    });

    await test('新档：开始新经营→确认弹窗→topbar/5槽导航/park', async () => {
      ok(await page.click('[data-act="newGame"]'), 'newGame button');
      ok(await page.visible('.modal-backdrop'), 'newGame modal visible');
      const modalText = await page.evaluate('document.querySelector(".modal")?.innerText || ""');
      ok(!/VS-0/.test(modalText), 'newGame modal contains VS-0');
      ok(await page.click('[data-act="confirmNewGame"]'), 'confirmNewGame');
      await page.wait(350);
      const screen = await page.evaluate('window.ZooApp.screen');
      ok(screen === 'park', 'screen=' + screen);
      const top = await page.evaluate('document.getElementById("topbar").innerText');
      ok(/Day/.test(top) && /口碑/.test(top), 'topbar=' + top.slice(0, 80));
      const navs = await page.evaluate('[...document.querySelectorAll("#bottomnav button")].map(b => b.innerText.trim())');
      ok(navs.length === 5, 'navs=' + navs.join(','));
      ok(navs.join(',').includes('图鉴'), 'nav label should be 图鉴: ' + navs.join(','));
      const of = await page.overflow(); ok(!of.overflow, 'park overflow at 390: ' + JSON.stringify(of));
      const body = await page.evaluate('document.body.innerText');
      ok(!/VS-0/.test(body), 'park still contains VS-0');
    });

    await test('动物图鉴：146 卡片/搜索/筛选/详情/无旧 0/3', async () => {
      await nav('animals');
      const h1 = await page.evaluate('document.querySelector("#view h1")?.innerText || ""');
      ok(h1.includes('动物图鉴') && h1.includes('146'), 'h1=' + h1);
      let n = await page.evaluate('document.querySelectorAll(".codex-card").length');
      ok(n === 146, 'animal cards=' + n);
      coverage.animals = 146;
      ok(await page.setInput('[data-search="animals"]', '小熊猫'), 'search input');
      n = await page.evaluate('document.querySelectorAll(".codex-card").length');
      ok(n >= 1 && n < 20, 'search 小熊猫 cards=' + n);
      const hit = await page.evaluate('document.querySelector(".codex-card")?.innerText || ""');
      ok(hit.includes('小熊猫'), 'search result=' + hit.slice(0, 50));
      await page.setInput('[data-search="animals"]', '');
      // 筛选 R4/R5
      await page.evaluate(`document.querySelector('[data-act="setAnimalFilter"][data-filter="rare"]').click()`);
      await page.wait(200);
      const rareRendered = await page.evaluate('document.querySelectorAll(".codex-card").length');
      ok(rareRendered === rareCount, `rare cards ${rareRendered} != ${rareCount}`);
      await page.evaluate(`document.querySelector('[data-act="setAnimalFilter"][data-filter="all"]').click()`);
      await page.wait(200);
      ok(await page.click('.codex-card'), 'open animal detail');
      ok(await page.visible('.animal-detail'), 'animal detail modal');
      const mt = await page.evaluate('document.querySelector(".modal")?.innerText || ""');
      ok(/卡价/.test(mt) && /解锁/.test(mt) && /福利/.test(mt), 'detail fields missing');
      await closeModal();
      const body = await page.evaluate('document.body.innerText');
      ok(!/0\/3|1\/3|已见 0\/3/.test(body), 'old /3 text present');
      const of = await page.overflow(); ok(!of.overflow, 'animals overflow: ' + JSON.stringify(of));
    });

    await test('市场：146 卡片/搜索/筛选/未解锁条件', async () => {
      await nav('market');
      const h1 = await page.evaluate('document.querySelector("#view h1")?.innerText || ""');
      ok(h1.includes('本地市场') && h1.includes('146'), 'h1=' + h1);
      let n = await page.evaluate('document.querySelectorAll(".market-card").length');
      ok(n === 146, 'market cards=' + n);
      const locked = await page.evaluate('document.querySelectorAll(".market-card.locked-card").length');
      ok(locked > 0 && locked < 146, 'locked cards=' + locked);
      await page.setInput('[data-search="market"]', '羊驼');
      n = await page.evaluate('document.querySelectorAll(".market-card").length');
      ok(n === 1, 'search 羊驼 cards=' + n);
      await page.setInput('[data-search="market"]', '');
      await page.evaluate(`document.querySelector('[data-act="setMarketFilter"][data-filter="aquarium"]').click()`);
      await page.wait(200);
      const aqRendered = await page.evaluate('document.querySelectorAll(".market-card").length');
      ok(aqRendered === aqCount, `aquarium cards ${aqRendered} != ${aqCount}`);
      await page.evaluate(`document.querySelector('[data-act="setMarketFilter"][data-filter="all"]').click()`);
      await page.wait(200);
      const lockText = await page.evaluate('document.querySelector(".market-card.locked-card")?.innerText || ""');
      ok(/🔒/.test(lockText), 'locked card reason missing');
      const of = await page.overflow(); ok(!of.overflow, 'market overflow: ' + JSON.stringify(of));
    });

    await test('建造：7 类合计 47 建筑/搜索/未解锁拦截', async () => {
      await nav('park');
      ok(await page.click('[data-act="gotoBuild"]'), 'gotoBuild');
      await page.wait(220);
      ok((await page.evaluate('window.ZooApp.screen')) === 'build', 'not build screen');
      const cats = await page.evaluate('window.ZooApp && [...document.querySelectorAll("[data-act=setBuildCat]")].map(b => b.getAttribute("data-cat"))');
      let total = 0;
      for (const c of cats) {
        await page.evaluate(`document.querySelector('[data-act="setBuildCat"][data-cat="${c}"]').click()`);
        await page.wait(180);
        total += await page.evaluate('document.querySelectorAll(".build-card").length');
      }
      ok(total === 47, `build cards across cats=${total}`);
      coverage.buildings = total;
      // 搜索售票处
      await page.evaluate(`document.querySelector('[data-act="setBuildCat"][data-cat="facility"]').click()`);
      await page.wait(180);
      ok(await page.setInput('[data-search="build"]', '售票处'), 'build search');
      const n = await page.evaluate('document.querySelectorAll(".build-card").length');
      ok(n >= 1, 'search 售票处 cards=' + n);
      await page.setInput('[data-search="build"]', '');
      // 未解锁拦截（派对舞台 Day>=10 && Rep>=60）
      const locked = await page.evaluate(`(() => { const el = document.querySelector('[data-act="selectBuild"][data-bld="bld_party_stage"]'); if (!el) return 'missing'; el.click(); return window.ZooApp.build.selected || ''; })()`);
      await page.wait(150);
      ok(locked === '' || locked === null, 'locked building should not be selected, got ' + locked);
      const of = await page.overflow(); ok(!of.overflow, 'build overflow: ' + JSON.stringify(of));
    });

    await test('资料库：10 标签全部对象数量可查看/搜索（15 类覆盖）', async () => {
      await gotoMoreAction('[data-act="gotoWorld"]');
      ok((await page.evaluate('window.ZooApp.screen')) === 'world', 'not world');
      const tabs = await page.evaluate('[...document.querySelectorAll("[data-act=setWorldTab]")].map(b => b.getAttribute("data-tab"))');
      ok(tabs.length === 10, 'world tabs=' + tabs.length);
      const expect = { incidents: counts.incidents, equipment: counts.equipment, items: counts.items, goods: counts.goods, experiences: counts.experiences, donations: counts.donations, staff: counts.staff, guests: counts.guests, rsv: counts.rsv, certifications: counts.certifications };
      for (const t of tabs) {
        await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="${t}"]').click()`);
        await page.wait(180);
        const n = await page.evaluate('document.querySelectorAll(".codex-card").length');
        ok(n === expect[t], `world ${t} cards ${n} != ${expect[t]}`);
        // 搜索框存在
        ok(await page.evaluate('!!document.querySelector(\'[data-search="world"]\')'), 'world search missing in ' + t);
      }
      coverage.incidents = counts.incidents; coverage.equipment = counts.equipment; coverage.inventory = counts.items;
      coverage.goods = counts.goods; coverage.experiences = counts.experiences; coverage.donations = counts.donations;
      coverage.staff = counts.staff; coverage.guests = counts.guests; coverage.rsvModules = counts.rsv; coverage.cpCertifications = counts.certifications;
    });

    await test('资料库操作：库存购买/设备购买/商品采购上架/体验开启/捐赠定向/招聘', async () => {
      // items
      await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="items"]').click()`);
      await page.wait(180);
      await page.setInput('[data-search="world"]', '检疫套件');
      let n = await page.evaluate('document.querySelectorAll(".codex-card").length');
      ok(n === 1, 'search 检疫套件=' + n);
      await page.click('.codex-card');
      ok(await page.visible('.world-detail'), 'item detail');
      const before = await page.evaluate('window.ZooApp.game.cash');
      ok(await page.clickText('购买 1', '#overlay button'), 'buy item btn');
      await page.wait(220);
      const afterBuy = await page.evaluate('({cash: window.ZooApp.game.cash, stock: window.ZooApp.game.full.inventory.stock.item_quarantine_kit || 0})');
      ok(afterBuy.stock === 1 && afterBuy.cash === before - 25, 'item buy result ' + JSON.stringify(afterBuy) + ' before ' + before);
      // equipment tab
      await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="equipment"]').click()`);
      await page.wait(180);
      await page.setInput('[data-search="world"]', '监测相机');
      n = await page.evaluate('document.querySelectorAll(".codex-card").length');
      ok(n === 1, 'search camera=' + n);
      await page.click('.codex-card');
      ok(await page.clickText('购买 1 台', '#overlay button'), 'buy equipment');
      await page.wait(200);
      ok((await page.evaluate('window.ZooApp.game.full.equipment.owned.equip_camera_trap || 0')) === 1, 'equipment owned');
      // goods
      await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="goods"]').click()`);
      await page.wait(180);
      await page.setInput('[data-search="world"]', '朱鹮毛绒');
      await page.click('.codex-card');
      ok(await page.clickText('采购 5 件', '#overlay button'), 'buy goods');
      await page.wait(200);
      await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="goods"]').click()`); // noop if modal closed
      await page.wait(100);
      // 重新打开并上架
      await page.click('.codex-card');
      ok(await page.clickText('上架销售', '#overlay button'), 'toggle goods');
      await page.wait(200);
      const gd = await page.evaluate('({stock: window.ZooApp.game.full.goods.stock.gds_ibis_plush || 0, listed: !!window.ZooApp.game.full.goods.listed.gds_ibis_plush})');
      ok(gd.stock === 5 && gd.listed, 'goods state ' + JSON.stringify(gd));
      // experiences
      await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="experiences"]').click()`);
      await page.wait(180);
      await page.setInput('[data-search="world"]', '');
      await page.click('.codex-card');
      ok(await page.clickText('开启体验', '#overlay button'), 'toggle experience');
      await page.wait(200);
      ok(Object.values(await page.evaluate('window.ZooApp.game.full.experiences.open')).some(Boolean), 'experience not open');
      // donations
      await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="donations"]').click()`);
      await page.wait(180);
      await page.click('.codex-card');
      ok(await page.clickText('设为定向捐赠', '#overlay button'), 'donation preference');
      await page.wait(200);
      ok((await page.evaluate('window.ZooApp.game.full.donations.preferred')) === 'don_general_park', 'donation pref');
      // staff
      await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="staff"]').click()`);
      await page.wait(180);
      await page.setInput('[data-search="world"]', '鸟类饲养员');
      await page.click('.codex-card');
      const staffBefore = await page.evaluate('window.ZooApp.game.staff.length');
      ok(await page.clickText('招聘 1 名', '#overlay button'), 'hire staff btn');
      await page.wait(200);
      const staffAfter = await page.evaluate('window.ZooApp.game.staff.length');
      ok(staffAfter === staffBefore + 1, `staff ${staffBefore}->${staffAfter}`);
      const body = await page.evaluate('document.body.innerText');
      ok(!/VS-0/.test(body), 'world screen still VS-0');
    });

    await test('事故：47 条详情可打开；演示触发→P0 暂停→选项 A 处理→恢复记录', async () => {
      await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="incidents"]').click()`);
      await page.wait(180);
      await page.setInput('[data-search="world"]', '');
      // 逐条打开 47 起事故详情验证渲染
      const ids = cat.incidents.map(i => i.id);
      for (const id of ids) {
        const opened = await page.evaluate(`(() => { const el = document.querySelector('.codex-card[data-id="${id}"]'); if (!el) return false; el.click(); return true; })()`);
        ok(opened, 'incident card missing ' + id);
        await page.wait(35);
        const head = await page.evaluate('document.querySelector("#overlay .modal-head")?.innerText || ""');
        ok(head.length > 2, 'incident detail head empty ' + id);
        await page.evaluate(`(() => { const el = document.querySelector('#overlay [data-act="closeOverlay"]'); if (el) el.click(); })()`);
        await page.wait(35);
      }
      // 触发动物逃逸
      await page.evaluate(`document.querySelector('.codex-card[data-id="inc_escape"]').click()`);
      await page.wait(170);
      ok(await page.clickText('演示触发', '#overlay button'), 'trigger incident btn');
      await page.wait(250);
      const pend = await page.evaluate('window.ZooApp.game.full.incidents.pending && window.ZooApp.game.full.incidents.pending.id');
      ok(pend === 'inc_escape', 'pending=' + pend);
      ok(await page.visible('.incident-modal'), 'incident modal not visible');
      const cashBefore = await page.evaluate('window.ZooApp.game.cash');
      ok(await page.evaluate(`(() => { const el = document.querySelector('#overlay [data-act="resolveFullIncident"][data-key="A"]'); if (!el || el.disabled) return false; el.click(); return true; })()`), 'resolve A');
      await page.wait(260);
      const st = await page.evaluate('({pending: window.ZooApp.game.full.incidents.pending, hist: window.ZooApp.game.full.incidents.history.length, cash: window.ZooApp.game.cash, closed: (window.ZooApp.game.buildings.find(b=>b.uid===window.ZooApp.game.full.incidents.history[0]?.targetUid)||{}).closedUntil || 0, modal: !!document.querySelector(".incident-modal")})');
      ok(st.pending === null && st.hist >= 1 && !st.modal, 'after resolve ' + JSON.stringify(st));
      ok(st.cash === cashBefore - 20, `option A fee 20 not charged: ${cashBefore}->${st.cash}`);
    });

    await test('研究：5 线展示，立项→投入工作点→每日 4 点上限', async () => {
      await gotoMoreAction('[data-act="gotoResearch"]');
      ok((await page.evaluate('window.ZooApp.screen')) === 'research', 'not research');
      ok((await page.evaluate('document.querySelectorAll(".research-card").length')) === 5, 'research cards != 5');
      // 注入工作位与合格员工以测试可操作路径（纯测试夹具，不改规则）
      await page.evaluate(`(() => { const g = window.ZooApp.game; g.cash = 2000; g.buildings.push({ uid: 'b_test_science', id: 'bld_science', x: 6, y: 6, rot: 0, status: 'done', level: 1, costPaid: 0, doneAt: 0, startedAt: 0, free: true, cells: [{ x: 6, y: 6 }, { x: 7, y: 6 }] }); g.staff.push({ uid: 's_test_vet', role: 'wrk_vet', name: '测试兽医', hiredAt: 0, wage: 60 }); })()`);
      await gotoMoreAction('[data-act="gotoResearch"]');
      const startEnabled = await page.evaluate(`(() => { const el = document.querySelector('[data-act="startResearch"][data-line="care"]'); return !!el && !el.disabled; })()`);
      ok(startEnabled, 'startResearch care disabled');
      const cash0 = await page.evaluate('window.ZooApp.game.cash');
      ok(await page.click('[data-act="startResearch"][data-line="care"]'), 'click startResearch');
      await page.wait(250);
      const r1 = await page.evaluate('({active: window.ZooApp.game.full.research.care.active, level: window.ZooApp.game.full.research.care.level, cash: window.ZooApp.game.cash})');
      ok(r1.active && r1.level === 1 && r1.cash === cash0 - 60, 'after start ' + JSON.stringify(r1));
      ok(await page.click('[data-act="researchPoint"][data-line="care"][data-times="1"]'), 'researchPoint 1');
      await page.wait(230);
      const r2 = await page.evaluate('({pts: window.ZooApp.game.full.research.care.points, used: window.ZooApp.game.full.researchDaily.used.care})');
      ok(r2.pts === 1 && r2.used === 1, 'after point1 ' + JSON.stringify(r2));
      ok(await page.click('[data-act="researchPoint"][data-line="care"][data-times="4"]'), 'researchPoint 4');
      await page.wait(230);
      const r3 = await page.evaluate('({pts: window.ZooApp.game.full.research.care.points, used: window.ZooApp.game.full.researchDaily.used.care})');
      ok(r3.pts === 4 && r3.used === 4, 'daily cap 4 failed ' + JSON.stringify(r3));
    });

    await test('保护项目/派对：页面展示 8 项目与准入条件、舞台前置', async () => {
      await gotoMoreAction('[data-act="gotoProjects"]');
      ok((await page.evaluate('window.ZooApp.screen')) === 'projects', 'not projects');
      const n = await page.evaluate('document.querySelectorAll(".project-card").length');
      ok(n === 8, 'project cards=' + n);
      coverage.projects = 8;
      const text = await page.evaluate('document.querySelector("#view").innerText');
      ok(/保护项目/.test(text) && /保育中心/.test(text), 'projects text missing');
      await gotoMoreAction('[data-act="gotoParty"]');
      ok((await page.evaluate('window.ZooApp.screen')) === 'party', 'not party');
      const ptext = await page.evaluate('document.querySelector("#view").innerText');
      ok(/派对舞台|bld_party_stage/.test(ptext), 'party stage text missing');
    });

    await test('经营/更多：无旧切片文案；全量指标；素材与多尺寸图标展示', async () => {
      await nav('manage');
      let body = await page.evaluate('document.querySelector("#view").innerText');
      ok(!/0\/3|仅 1 个事故|VS-0/.test(body), 'manage old slice text');
      await page.evaluate(`document.querySelector('[data-act="setManageTab"][data-tab="incident"]').click()`);
      await page.wait(180);
      body = await page.evaluate('document.querySelector("#view").innerText');
      ok(/47/.test(body), 'manage incident should mention 47');
      ok(await page.evaluate('!!document.querySelector(\'[data-act="gotoWorld"][data-tab="incidents"]\')'), 'manage link to 47 incidents missing');
      await nav('more');
      const moreText = await page.evaluate('document.querySelector("#view").innerText');
      ok(/全量系统入口/.test(moreText) && /146/.test(moreText) && /像素素材/.test(moreText), 'more page content missing');
      const assetImgs = await page.evaluate(`[...document.querySelectorAll('.asset-chip img')].map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 }))`);
      ok(assetImgs.length >= 10 && assetImgs.every(x => x.ok), 'asset strip images not loaded (' + assetImgs.length + ')');
      await nav('market');
      await page.setInput('[data-search="market"]', '');
      await nav('park');
      const body2 = await page.evaluate('document.querySelector("#view").innerText');
      ok(!/0\/3|1\/3|VS-0/.test(body2), 'park old slice text');
    });

    await test('多宽度 320/390/430：所有主要页面无横向溢出，导航/卡片触控≥44px', async () => {
      for (const w of [320, 430]) {
        await page.setViewport(w, 844);
        await page.wait(200);
        const checks = [];
        await nav('park'); checks.push(['park', await page.overflow()]);
        await nav('animals'); checks.push(['animals', await page.overflow()]);
        await nav('market'); checks.push(['market', await page.overflow()]);
        await nav('manage'); checks.push(['manage', await page.overflow()]);
        await nav('more'); checks.push(['more', await page.overflow()]);
        await page.evaluate(`document.querySelector('[data-act="gotoWorld"]').click()`); await page.wait(180); checks.push(['world', await page.overflow()]);
        await gotoMoreAction('[data-act="gotoResearch"]'); checks.push(['research', await page.overflow()]);
        await gotoMoreAction('[data-act="gotoProjects"]'); checks.push(['projects', await page.overflow()]);
        await gotoMoreAction('[data-act="gotoParty"]'); checks.push(['party', await page.overflow()]);
        await nav('park'); await page.evaluate(`document.querySelector('[data-act="gotoBuild"]').click()`); await page.wait(180); checks.push(['build', await page.overflow()]);
        for (const [name, of] of checks) ok(!of.overflow, `${w}px ${name} overflow: ${JSON.stringify(of)}`);
        await nav('market');
        const sizes = await page.evaluate(`(() => { const navBtn = document.querySelector('#bottomnav button').getBoundingClientRect(); const card = document.querySelector('.codex-card')?.getBoundingClientRect() || document.querySelector('.market-card')?.getBoundingClientRect(); return { navH: navBtn.height, navW: navBtn.width, cardH: card ? card.height : 0 }; })()`);
        ok(sizes.navH >= 44 && sizes.navW >= 44, `${w}px nav touch ${JSON.stringify(sizes)}`);
        if (sizes.cardH) ok(sizes.cardH >= 44, `${w}px card touch ${JSON.stringify(sizes)}`);
      }
      await page.setViewport(390, 844);
      await page.wait(150);
    });

    await test('自动保存/刷新读取：全量状态持久化且完整性校验通过', async () => {
      const before = await page.evaluate(`(() => { const g = window.ZooApp.game; const w = window.ZooEngine.buildWrapper(g, new Date().toISOString()); return { ok: window.ZooEngine.validateWrapper(w).ok, stock: g.full.inventory.stock.item_quarantine_kit || 0, rLv: g.full.research.care.level, rActive: g.full.research.care.active, eq: g.full.equipment.owned.equip_camera_trap || 0 }; })()`);
      ok(before.ok && before.stock === 1 && before.rLv === 1 && before.eq === 1, 'state before reload ' + JSON.stringify(before));
      await page.evaluate(`(() => { const el = document.querySelector('[data-act="saveNow"]'); if (el) el.click(); })()`);
      await page.wait(200);
      await page.reload(1000);
      ok(/全量完整版/.test(await page.evaluate('document.title')), 'title after reload');
      const hasAuto = await page.evaluate(`!!document.querySelector('[data-act="loadSlot"][data-slot="auto"]')`);
      ok(hasAuto, 'auto slot not found on start page after reload');
      ok(await page.click('[data-act="loadSlot"][data-slot="auto"]'), 'load auto');
      await page.wait(350);
      const after = await page.evaluate(`(() => { const g = window.ZooApp.game; return { screen: window.ZooApp.screen, paused: g.paused, stock: g.full.inventory.stock.item_quarantine_kit || 0, rLv: g.full.research.care.level, rActive: g.full.research.care.active, eq: g.full.equipment.owned.equip_camera_trap || 0, codexSeen: (g.codexSeen || []).length }; })()`);
      ok(after.screen === 'park' && after.paused === true, 'after reload screen/paused ' + JSON.stringify(after));
      ok(after.stock === 1 && after.rLv === 1 && after.rActive === true && after.eq === 1, 'persisted state mismatch ' + JSON.stringify(after));
    });

    // ================= 场景化 / 头像对话 / 视觉几何 / 音效（T5 新增） =================
    const pandaSpecies = 'ani_giant_panda';
    async function shoot() {
      return await evalFn(function () {
        const g = window.ZooApp.game;
        const el = document.querySelector('#sceneBubbleText');
        return {
          screen: window.ZooApp.screen, mapMode: window.ZooApp.mapMode, paused: g ? g.paused : null,
          cash: g ? g.cash : null, rep: g ? g.rep : null,
          stock: g && g.full && g.full.inventory ? (g.full.inventory.stock.item_bamboo_shoot || 0) : 0,
          dialogKind: window.ZooApp.scene && window.ZooApp.scene.dialog ? window.ZooApp.scene.dialog.kind : null,
          dialogSpecies: window.ZooApp.scene && window.ZooApp.scene.dialog ? window.ZooApp.scene.dialog.speciesId : null,
          full: el ? (el.getAttribute('data-dialog-full') || '') : '',
          shown: el ? Number(el.getAttribute('data-shown-count') || 0) : 0,
          fullLen: el ? (el.getAttribute('data-dialog-full') || '').length : 0,
          typing: el ? el.getAttribute('data-typing') : null,
          text: el ? el.textContent : '',
          talkSeq: window.ZooApp.scene ? window.ZooApp.scene.talkSeq : null
        };
      });
    }
    async function layoutAudit() {
      return await evalFn(function () {
        const R = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
        };
        const de = document.documentElement, b = document.body, ph = document.getElementById('phone');
        const stage = document.querySelector('#sceneStage');
        const dock = document.querySelector('#sceneDock');
        const nav = document.getElementById('bottomnav');
        const bubble = document.querySelector('#sceneBubble');
        const chips = document.querySelector('.scene-chips');
        const toast = document.getElementById('toast');
        const buttons = [...document.querySelectorAll('#sceneStage button, #sceneDock button, .scene-seg button, #bottomnav button')].filter((el) => {
          const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
        });
        const small = buttons.map((el) => {
          const r = el.getBoundingClientRect();
          return { label: (el.getAttribute('data-act') || el.getAttribute('data-scene-action') || el.className || '').toString(), w: Math.round(r.width), h: Math.round(r.height) };
        }).filter((x) => x.w < 43.5 || x.h < 43.5);
        const chipRects = [...document.querySelectorAll('.scene-chips .dock-chip')].map((el) => el.getBoundingClientRect());
        const chipTops = chipRects.map((r) => Math.round(r.top));
        const navBtns = [...document.querySelectorAll('#bottomnav button')];
        const navHits = navBtns.map((el) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !!(hit && hit.closest('#bottomnav'));
        });
        const dcs = dock ? getComputedStyle(dock) : null;
        const ncs = nav ? getComputedStyle(nav) : null;
        const stageImgs = stage ? [...stage.querySelectorAll('img')].map((i) => ({ ok: i.complete && i.naturalWidth > 0 })) : [];
        const habitats = document.querySelector('[data-scene-habitats]');
        const cardEls = [...document.querySelectorAll('[data-scene-habitats] .hab-card')];
        const cards = cardEls.map(R).filter(Boolean);
        const facilitiesBar = document.querySelector('.scene-facilities');
        const facItemEls = [...document.querySelectorAll('.scene-facilities .scene-facility')];
        const facItems = facItemEls.map(R).filter(Boolean);
        const stageRect = R(stage);
        const insideStage = (r) => !!(r && stageRect && r.left >= stageRect.left - 0.5 && r.right <= stageRect.right + 0.5 && r.top >= stageRect.top - 0.5 && r.bottom <= stageRect.bottom + 0.5);
        return {
          innerWidth: window.innerWidth, innerHeight: window.innerHeight,
          docScroll: de.scrollWidth, bodyScroll: b.scrollWidth, phoneScroll: ph ? ph.scrollWidth : 0,
          overflow: Math.max(de.scrollWidth, b.scrollWidth, ph ? ph.scrollWidth : 0) > window.innerWidth + 1,
          stage: stageRect, dock: R(dock), nav: R(nav), bubble: R(bubble), toast: R(toast),
          habitats: R(habitats), cards, habCols: new Set(cards.map((c) => Math.round(c.left))).size, habRows: new Set(cards.map((c) => Math.round(c.top))).size,
          cardsVisible: cards.length > 0 && cards.every((c) => c.width > 0 && c.height > 0),
          cardsInStage: cards.length > 0 && cards.every(insideStage),
          facilitiesBar: R(facilitiesBar), facItems, facEmpty: !!document.querySelector('.scene-facilities .scene-fac-empty'),
          facilitiesVisible: !!(facilitiesBar && facilitiesBar.getBoundingClientRect().width > 0 && facilitiesBar.getBoundingClientRect().height > 0),
          facilitiesInStage: insideStage(R(facilitiesBar)),
          facItemsInStage: facItems.length === 0 || facItems.every(insideStage),
          dockZ: dcs ? dcs.zIndex : null, navZ: ncs ? ncs.zIndex : null,
          chips: chips ? {
            overflowX: getComputedStyle(chips).overflowX, overflowY: getComputedStyle(chips).overflowY,
            scrollWidth: chips.scrollWidth, clientWidth: chips.clientWidth,
            noWrap: chipTops.length === 0 || chipTops.every((t) => Math.abs(t - chipTops[0]) <= 2),
            chipCount: chipRects.length
          } : null,
          small, navHits, navHitAll: navHits.every(Boolean),
          stageImgs, stageImgAllOk: stageImgs.every((x) => x.ok),
          pagePadBottom: document.querySelector('.park-page') ? getComputedStyle(document.querySelector('.park-page')).paddingBottom : null,
          toastShow: !!(toast && /show/.test(toast.className))
        };
      });
    }
    async function bottomClearance() {
      await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
      await page.wait(80);
      return await evalFn(function () {
        const page = document.querySelector('.park-page');
        if (!page) return null;
        const kids = [...page.children].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
        const last = kids[kids.length - 1];
        const lr = last ? last.getBoundingClientRect() : null;
        const dock = document.querySelector('#sceneDock');
        const nav = document.getElementById('bottomnav');
        const dr = dock ? dock.getBoundingClientRect() : null;
        const nr = nav ? nav.getBoundingClientRect() : null;
        return {
          scrollY: window.scrollY,
          maxScroll: document.documentElement.scrollHeight - window.innerHeight,
          lastClass: last ? String(last.className || '') : '',
          lastBottom: lr ? lr.bottom : null, lastTop: lr ? lr.top : null,
          dockTop: dr ? dr.top : null, navTop: nr ? nr.top : null
        };
      });
    }

    await test('场景首页：默认场景模式/引导气泡自动打开/chips/视图切换/引导入口可操作', async () => {
      await page.reload(1000);
      ok(await page.click('[data-act="newGame"]'), 'scene newGame button');
      ok(await page.visible('.modal-backdrop'), 'scene newGame modal');
      ok(await page.click('[data-act="confirmNewGame"]'), 'scene confirmNewGame');
      await page.wait(120);
      const info = await evalFn(function () {
        const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const g = window.ZooApp.game;
        const stage = document.querySelector('#sceneStage');
        const bubble = document.querySelector('#sceneBubble');
        const dock = document.querySelector('#sceneDock');
        const txt = document.querySelector('#sceneBubbleText');
        return {
          screen: window.ZooApp.screen, mapMode: window.ZooApp.mapMode,
          stageVisible: !!(stage && stage.getBoundingClientRect().width > 0 && stage.getBoundingClientRect().height > 0),
          stageRect: stage ? R(stage) : null, bubbleRect: bubble ? R(bubble) : null, dockRect: dock ? R(dock) : null,
          bubbleVisible: !!(bubble && bubble.getBoundingClientRect().width > 0 && bubble.getBoundingClientRect().height > 0),
          guide: !!(bubble && bubble.hasAttribute('data-scene-guide')),
          name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '',
          fullLen: txt ? (txt.getAttribute('data-dialog-full') || '').length : 0,
          shown: txt ? Number(txt.getAttribute('data-shown-count') || 0) : 0,
          typing: txt ? txt.getAttribute('data-typing') : '',
          dockVisible: !!(dock && dock.getBoundingClientRect().width > 0 && dock.getBoundingClientRect().height > 0),
          chips: [...document.querySelectorAll('#sceneDock .dock-chip')].map((el) => el.getAttribute('data-scene-action')),
          placeholders: document.querySelectorAll('#sceneStage .hab-placeholder').length,
          facEmpty: !!document.querySelector('#sceneStage .scene-fac-empty'),
          skyParts: !!document.querySelector('#sceneStage .scene-cloud') && !!document.querySelector('#sceneStage .scene-ground') && !!document.querySelector('#sceneStage .scene-sun'),
          stageBg: stage ? getComputedStyle(stage).backgroundImage : '',
          cash: g.cash,
          navs: [...document.querySelectorAll('#bottomnav button')].map((b) => b.innerText.trim())
        };
      });
      ok(info.screen === 'park' && info.mapMode === 'scene', 'default scene mode: ' + JSON.stringify({ screen: info.screen, mapMode: info.mapMode }));
      ok(info.stageVisible && info.stageRect.height >= 250 && info.stageRect.width >= 250, 'scene stage empty/too small: ' + JSON.stringify(info.stageRect));
      ok(info.skyParts && info.stageBg && info.stageBg !== 'none', 'scene stage visual layers missing');
      ok(info.placeholders >= 1 && info.facEmpty, 'empty scene placeholders/facility hint missing');
      ok(info.bubbleVisible && info.guide && info.name.includes('园长小助手'), 'guide bubble not auto-opened: ' + JSON.stringify({ visible: info.bubbleVisible, guide: info.guide, name: info.name }));
      ok(info.fullLen > 0 && info.shown <= info.fullLen, 'guide dialog text missing');
      ok(info.dockVisible && info.chips.length >= 3, 'scene dock/chips missing: ' + JSON.stringify(info.chips));
      for (const a of ['build', 'market', 'codex']) ok(info.chips.includes(a), 'guide chip missing ' + a + ': ' + info.chips.join(','));
      ok(info.chips.includes('blueprint') || /蓝图/.test(await page.evaluate('document.querySelector("#sceneDock").innerText')), 'blueprint guide chip missing');
      ok(info.bubbleRect.left >= info.stageRect.left - 1 && info.bubbleRect.right <= info.stageRect.right + 1 && info.bubbleRect.top >= info.stageRect.top - 1 && info.bubbleRect.bottom <= info.stageRect.bottom + 1, 'bubble outside stage');
      ok(!overlaps(info.bubbleRect, info.dockRect), 'bubble overlaps dock: ' + JSON.stringify({ bubble: info.bubbleRect, dock: info.dockRect }));
      ok(info.navs.length === 5 && info.navs.join(',').includes('图鉴'), 'nav slots regression: ' + info.navs.join(','));
      // 视图切换：场景/网格/槽位卡保留
      ok(await page.click('[data-act="setMapView"][data-mode="grid"]'), 'switch grid');
      await page.wait(160);
      ok(await page.evaluate(`!!document.querySelector('.map-grid') && !document.querySelector('#sceneStage') && !document.querySelector('#sceneDock')`), 'grid view missing/hides scene incorrectly');
      ok(await page.click('[data-act="setMapView"][data-mode="slots"]'), 'switch slots');
      await page.wait(160);
      ok(await page.evaluate(`!!document.querySelector('.slot-cards') && !document.querySelector('#sceneStage')`), 'slots view missing');
      ok(await page.click('[data-act="setMapView"][data-mode="scene"]'), 'switch scene');
      await page.wait(160);
      ok(await page.visible('#sceneStage') && await page.visible('#sceneDock') && await page.visible('#sceneBubble'), 'scene did not restore');
      // 引导 chips 真实可操作：蓝图弹窗确认（不自动扣费）
      const cashBefore = await page.evaluate('window.ZooApp.game.cash');
      ok(await page.click('[data-scene-action="blueprint"]'), 'guide blueprint chip');
      await page.wait(120);
      const bp = await page.evaluate(`(() => { const m=document.querySelector('#overlay .modal'); return { visible:!!m, text:m?m.innerText:'' }; })()`);
      ok(bp.visible && /295G/.test(bp.text) && /采用|确认/.test(bp.text), 'blueprint confirm modal not opened: ' + bp.text.slice(0, 80));
      ok(await page.click('#overlay [data-act="closeOverlay"]'), 'close blueprint modal');
      await page.wait(100);
      ok(await page.evaluate('window.ZooApp.game.cash') === cashBefore, 'blueprint cancel should not charge');
      // 去建造 / 去市场 / 看图鉴真实跳转
      ok(await page.click('[data-scene-action="build"]'), 'guide build chip');
      await page.wait(150);
      ok(await page.evaluate('window.ZooApp.screen') === 'build' && await page.evaluate(`!document.querySelector('#sceneDock')`), 'build chip did not navigate/hide dock');
      await nav('park');
      ok(await page.evaluate('window.ZooApp.mapMode') === 'scene' && await page.visible('#sceneStage'), 'return to scene from build failed');
      ok(await page.click('[data-scene-action="market"]'), 'guide market chip');
      await page.wait(150);
      ok(await page.evaluate('window.ZooApp.screen') === 'market', 'market chip did not navigate');
      await nav('park');
      ok(await page.click('[data-scene-action="codex"]'), 'guide codex chip');
      await page.wait(150);
      ok(await page.evaluate('window.ZooApp.screen') === 'animals', 'codex chip did not navigate');
      await nav('park');
      ok(await page.visible('#sceneStage') && await page.visible('#sceneDock'), 'scene missing after guide navigation loop');
      // 320×568 短屏空态：舞台/dock/卡片/设施条互不遮挡，触控与单行 chips 达标
      await page.setViewport(320, 568);
      await page.wait(200);
      const emptyShort = await layoutAudit();
      ok(!emptyShort.overflow, '320x568 empty scene horizontal overflow: ' + JSON.stringify({ doc: emptyShort.docScroll, body: emptyShort.bodyScroll, phone: emptyShort.phoneScroll, iw: emptyShort.innerWidth }));
      ok(emptyShort.stage && emptyShort.dock && emptyShort.nav && emptyShort.bubble && emptyShort.habitats && emptyShort.facilitiesBar, '320x568 empty scene key elements missing');
      ok(emptyShort.stage.bottom <= emptyShort.dock.top + 0.5, '320x568 empty stage bottom > dock top: ' + JSON.stringify({ stageBottom: emptyShort.stage.bottom, dockTop: emptyShort.dock.top }));
      ok(emptyShort.dock.bottom <= emptyShort.nav.top + 0.5, '320x568 empty dock bottom > nav top: ' + JSON.stringify({ dockBottom: emptyShort.dock.bottom, navTop: emptyShort.nav.top }));
      ok(emptyShort.bubble.bottom < emptyShort.habitats.top, '320x568 empty bubble overlaps habitats: ' + JSON.stringify({ bubbleBottom: emptyShort.bubble.bottom, habitatsTop: emptyShort.habitats.top }));
      ok(emptyShort.cards.length === 2 && emptyShort.cardsVisible && emptyShort.cardsInStage && emptyShort.habCols === 2, '320x568 empty placeholders not visible/inside stage: ' + JSON.stringify(emptyShort.cards));
      ok(emptyShort.facilitiesVisible && emptyShort.facilitiesInStage && emptyShort.facEmpty && emptyShort.habitats.bottom <= emptyShort.facilitiesBar.top + 1, '320x568 empty facilities bar overlap/missing: ' + JSON.stringify({ habsBottom: emptyShort.habitats.bottom, fac: emptyShort.facilitiesBar }));
      ok(emptyShort.chips && emptyShort.chips.chipCount >= 4 && emptyShort.chips.noWrap && emptyShort.chips.overflowX === 'auto', '320x568 empty chips not single-row: ' + JSON.stringify(emptyShort.chips));
      ok(emptyShort.small.length === 0, '320x568 empty touch targets <44px: ' + JSON.stringify(emptyShort.small));
      ok(emptyShort.navHitAll, '320x568 empty nav not hit-testable');
      await page.setViewport(390, 844);
      await page.wait(160);
    });

    await test('场景引导气泡：逐字显示/点击跳过/关闭后不自动弹/dock 聊聊回应重开', async () => {
      // 先离开再进入，确保重新从 0 开始逐字
      await nav('animals');
      await page.evaluate(`document.querySelector('#bottomnav [data-act="nav"][data-target="park"]').click()`);
      const t0 = await evalFn(function () {
        const el = document.querySelector('#sceneBubbleText');
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return { kind: d && d.kind, typing: el && el.getAttribute('data-typing'), shown: el ? Number(el.getAttribute('data-shown-count') || 0) : -1, fullLen: el ? (el.getAttribute('data-dialog-full') || '').length : -1, text: el ? el.textContent : '' };
      });
      ok(t0.kind === 'assistant', 'expected assistant dialog, got ' + JSON.stringify(t0));
      ok(t0.fullLen > 0, 'empty guide text');
      ok(t0.typing === 'true' && t0.shown === 0, 'typewriter should start from 0: ' + JSON.stringify(t0));
      await page.wait(110);
      const t1 = await evalFn(function () {
        const el = document.querySelector('#sceneBubbleText');
        return { typing: el && el.getAttribute('data-typing'), shown: el ? Number(el.getAttribute('data-shown-count') || 0) : -1, fullLen: el ? (el.getAttribute('data-dialog-full') || '').length : -1, text: el ? el.textContent : '', full: el ? el.getAttribute('data-dialog-full') : '' };
      });
      ok(t1.shown > 0 && t1.text === t1.full.slice(0, t1.shown), 'typewriter not advancing: ' + JSON.stringify(t1));
      ok(t1.typing === 'true' && t1.shown < t1.fullLen, 'typewriter finished too early for skip assertion: ' + JSON.stringify(t1));
      ok(await page.click('#sceneBubbleText'), 'click dialog body to skip');
      await page.wait(40);
      const t2 = await evalFn(function () {
        const el = document.querySelector('#sceneBubbleText');
        return { typing: el && el.getAttribute('data-typing'), shown: el ? Number(el.getAttribute('data-shown-count') || 0) : -1, fullLen: el ? (el.getAttribute('data-dialog-full') || '').length : -1, text: el ? el.textContent : '', full: el ? el.getAttribute('data-dialog-full') : '' };
      });
      ok(t2.typing === 'false' && t2.shown === t2.fullLen && t2.text === t2.full, 'skip did not reveal full text immediately: ' + JSON.stringify(t2));
      // 关闭
      ok(await page.click('[data-act="closeSceneDialog"]'), 'close scene dialog');
      await page.wait(120);
      const closed = await evalFn(function () {
        return {
          bubble: !!document.querySelector('#sceneBubble'),
          dialog: window.ZooApp.scene && window.ZooApp.scene.dialog,
          dismissed: !!(window.ZooApp.scene && window.ZooApp.scene.dismissed),
          primary: document.querySelector('[data-scene-primary]') ? document.querySelector('[data-scene-primary]').innerText.trim() : '',
          dock: !!document.querySelector('#sceneDock')
        };
      });
      ok(!closed.bubble && closed.dialog === null && closed.dismissed && closed.primary === '聊聊' && closed.dock, 'close state wrong: ' + JSON.stringify(closed));
      // 离开再回园区：关闭后不再自动弹
      await nav('animals');
      await nav('park');
      await page.wait(120);
      const noAuto = await evalFn(function () {
        return { bubble: !!document.querySelector('#sceneBubble'), dialog: window.ZooApp.scene && window.ZooApp.scene.dialog, primary: document.querySelector('[data-scene-primary]') ? document.querySelector('[data-scene-primary]').innerText.trim() : '', dock: !!document.querySelector('#sceneDock') };
      });
      ok(!noAuto.bubble && noAuto.dialog === null && noAuto.dock && noAuto.primary === '聊聊', 'closed bubble auto-reopened or primary wrong: ' + JSON.stringify(noAuto));
      // 点 dock 主按钮重开
      ok(await page.click('[data-scene-primary]'), 'click primary to reopen');
      await page.wait(100);
      const reopened = await evalFn(function () {
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return { bubble: !!document.querySelector('#sceneBubble'), kind: d && d.kind, primary: document.querySelector('[data-scene-primary]') ? document.querySelector('[data-scene-primary]').innerText.trim() : '', dismissed: !!(window.ZooApp.scene && window.ZooApp.scene.dismissed) };
      });
      ok(reopened.bubble && reopened.kind === 'assistant' && reopened.primary === '回应' && !reopened.dismissed, 'primary reopen failed: ' + JSON.stringify(reopened));
    });

    await test('真实展馆+大熊猫：真实栖地/精灵、自动对话与真实状态行', async () => {
      const fx = await evalFn(function () {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const placed = {};
        const place = (id, x, y) => {
          const chk = E.canPlace(g, id, x, y, 0);
          if (!chk.ok) return { ok: false, id, x, y, reason: chk.reason };
          const r = E.placeBuilding(g, id, x, y, 0);
          if (!r.ok) return { ok: false, id, x, y, reason: r.reason };
          r.building.status = 'done'; r.building.doneAt = 0; r.building.startedAt = 0;
          return { ok: true, uid: r.building.uid };
        };
        const roads = [[1,2],[1,3],[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[5,3],[5,2]];
        for (const [x, y] of roads) {
          const r = place('bld_stone_path', x, y);
          if (!r.ok) return { ok: false, step: 'road ' + x + ',' + y, reason: r.reason };
        }
        placed.large = place('bld_hab_large', 2, 1);
        if (!placed.large.ok) return { ok: false, step: 'large', reason: placed.large.reason };
        placed.s1 = place('bld_hab_small', 2, 5);
        placed.s2 = place('bld_hab_small', 4, 5);
        placed.s3 = place('bld_hab_small', 6, 5);
        placed.snack = place('bld_snack', 5, 1);
        for (const k of ['s1', 's2', 's3', 'snack']) if (!placed[k].ok) return { ok: false, step: k, reason: placed[k].reason };
        const largeUid = placed.large.uid;
        g.animals.push({ uid: 'a_test_panda', speciesId: 'ani_giant_panda', qty: 1, buildingUid: largeUid, arrivedAt: 0 });
        for (const k of ['s1', 's2', 's3']) {
          g.animals.push({ uid: 'a_test_' + k, speciesId: 'ani_alpaca', qty: 1, buildingUid: placed[k].uid, arrivedAt: 0 });
        }
        g.staff.push({ uid: 's_test_keeper', role: 'wrk_keeper', name: '测试饲养员', hiredAt: 0, wage: 45 });
        return { ok: true, uid: largeUid, snackUid: placed.snack.uid, cash: g.cash, animals: g.animals.length, staff: g.staff.length };
      });
      ok(fx && fx.ok, 'real exhibit fixture failed: ' + JSON.stringify(fx));
      await nav('market');
      await nav('park');
      await waitUntil(async () => await evalFn(function (sp) { const img = document.querySelector('#sceneStage [data-scene-animal][data-species="' + sp + '"] img'); return !!(img && img.complete && img.naturalWidth > 0); }, pandaSpecies), 2500, 'panda sprite image load');
      const st = await evalFn(function (sp) {
        const ex = document.querySelector('#sceneStage [data-scene-exhibit]');
        const animal = document.querySelector('#sceneStage [data-scene-animal][data-species="' + sp + '"]');
        const bubble = document.querySelector('#sceneBubble');
        const avatarImg = bubble ? bubble.querySelector('.scene-avatar img') : null;
        const txt = document.querySelector('#sceneBubbleText');
        const status = document.querySelector('#sceneBubbleStatus');
        const chips = [...document.querySelectorAll('#sceneDock .dock-chip')].map((el) => ({
          action: el.getAttribute('data-scene-action'), item: el.getAttribute('data-item'), role: el.getAttribute('data-role'),
          label: el.innerText.trim(), ariaDisabled: el.getAttribute('aria-disabled'), disabled: el.disabled
        }));
        return {
          exhibit: ex ? { uid: ex.getAttribute('data-uid'), type: ex.getAttribute('data-type'), visible: ex.getBoundingClientRect().width > 0 && ex.getBoundingClientRect().height > 0 } : null,
          animal: animal ? { species: animal.getAttribute('data-species'), uid: animal.getAttribute('data-uid'), selected: animal.classList.contains('selected'), pressed: animal.getAttribute('aria-pressed'), visible: animal.getBoundingClientRect().width > 0 && animal.getBoundingClientRect().height > 0 } : null,
          bubble: !!bubble, guideAttr: !!(bubble && bubble.hasAttribute('data-scene-guide')),
          name: bubble && bubble.querySelector('.bubble-name') ? bubble.querySelector('.bubble-name').textContent : '',
          kind: window.ZooApp.scene && window.ZooApp.scene.dialog ? window.ZooApp.scene.dialog.kind : null,
          species: window.ZooApp.scene && window.ZooApp.scene.dialog ? window.ZooApp.scene.dialog.speciesId : null,
          avatarOk: !!(avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0),
          fullLen: txt ? (txt.getAttribute('data-dialog-full') || '').length : 0,
          status: status ? status.textContent : '',
          chips
        };
      }, pandaSpecies);
      ok(st.exhibit && st.exhibit.uid === fx.uid && st.exhibit.type === 'land' && st.exhibit.visible, 'real exhibit card missing: ' + JSON.stringify(st.exhibit));
      ok(st.animal && st.animal.species === pandaSpecies && st.animal.uid === fx.uid && st.animal.visible && st.animal.selected && st.animal.pressed === 'true', 'panda sprite missing/not selected: ' + JSON.stringify(st.animal));
      ok(st.bubble && !st.guideAttr && st.name === '大熊猫' && st.kind === 'animal' && st.species === pandaSpecies, 'panda dialog missing: ' + JSON.stringify({ name: st.name, kind: st.kind, species: st.species }));
      ok(st.avatarOk, 'panda avatar image not loaded');
      ok(st.fullLen > 0, 'panda dialog empty');
      ok(/福利\s+\d+\/100/.test(st.status) && /在展\s*1\s*只/.test(st.status) && /竹笋库存\s+0\s*份/.test(st.status), 'status line not real welfare/stock: ' + st.status);
      ok(/缺兽医/.test(st.status) && /缺景观/.test(st.status) && !/项需关注/.test(st.status), 'warning line should list specific labels not generic: ' + st.status);
      const acts = st.chips.map((c) => c.action);
      for (const a of ['companion', 'care', 'feed', 'archive', 'photo', 'vet']) ok(acts.includes(a), 'animal chip missing ' + a + ': ' + acts.join(','));
      const feedChip = st.chips.find((c) => c.action === 'feed');
      ok(feedChip && feedChip.item === 'item_bamboo_shoot' && /竹笋\s*5G/.test(feedChip.label), 'feed chip should map bamboo 5G: ' + JSON.stringify(feedChip));
      const careChip = st.chips.find((c) => c.action === 'care');
      ok(careChip && careChip.role === 'wrk_keeper', 'care chip role wrong: ' + JSON.stringify(careChip));
      const vetChip = st.chips.find((c) => c.action === 'vet');
      ok(vetChip && vetChip.role === 'wrk_vet' && /兽医/.test(vetChip.label), 'vet chip missing/role wrong: ' + JSON.stringify(vetChip));
      const photoChip = st.chips.find((c) => c.action === 'photo');
      ok(photoChip && photoChip.ariaDisabled === 'true' && photoChip.disabled === false, 'photo chip should be aria-disabled non-native: ' + JSON.stringify(photoChip));
    });

    await test('陪它一会：台词轮换/开心反应/经营数值零变化/无伪造奖励与内部变量', async () => {
      if (!(await page.visible('#sceneBubble'))) { ok(await page.click('[data-scene-animal][data-species="ani_giant_panda"]'), 'open panda dialog'); await page.wait(100); }
      const before = await shoot();
      const after = await evalFn(function () {
        const el = document.querySelector('[data-scene-action="companion"]');
        if (!el) return null;
        el.click();
        const g = window.ZooApp.game;
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        const b = document.querySelector('#sceneBubble');
        const dock = document.querySelector('#sceneDock');
        const t = document.querySelector('#sceneBubbleText');
        return {
          reaction: window.ZooApp.scene && window.ZooApp.scene.reaction,
          reactCls: !!((b && b.classList.contains('react-happy')) || (dock && dock.classList.contains('react-happy'))),
          full: d ? d.fullText : '',
          talkSeq: window.ZooApp.scene ? window.ZooApp.scene.talkSeq : null,
          cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, rep: g.rep,
          shown: t ? Number(t.getAttribute('data-shown-count') || 0) : 0,
          typing: t ? t.getAttribute('data-typing') : '',
          text: t ? t.textContent : '',
          sceneText: ((document.querySelector('#sceneStage') || {}).innerText || '') + ' ' + ((document.querySelector('#sceneDock') || {}).innerText || '')
        };
      });
      ok(after && after.reaction === 'happy' && after.reactCls, 'happy reaction missing: ' + JSON.stringify(after && { reaction: after.reaction, reactCls: after.reactCls }));
      ok(after.full && after.full !== before.full, 'companion line did not rotate: ' + before.full + ' -> ' + after.full);
      ok(Number.isFinite(before.talkSeq) ? after.talkSeq > before.talkSeq : true, 'talkSeq did not advance: ' + JSON.stringify({ before: before.talkSeq, after: after.talkSeq }));
      ok(after.typing === 'false' && after.shown === after.full.length && after.text === after.full, 'companion line not shown full: ' + JSON.stringify({ typing: after.typing, shown: after.shown, len: after.full.length }));
      ok(after.cash === before.cash && after.stock === before.stock && after.rep === before.rep, 'companion changed economy: ' + JSON.stringify({ before: { cash: before.cash, stock: before.stock, rep: before.rep }, after: { cash: after.cash, stock: after.stock, rep: after.rep } }));
      ok(!/福利\s*\+/.test(after.sceneText), 'fake welfare reward in scene text');
      ok(!/WU|Hi_i|E_sp|\bW\b/.test(after.sceneText), 'internal variable leaked in scene text: ' + after.sceneText.slice(0, 120));
      await page.wait(650);
      const cleaned = await evalFn(function () { return { reaction: window.ZooApp.scene && window.ZooApp.scene.reaction, cls: !!document.querySelector('#sceneBubble.react-happy, #sceneDock.react-happy') }; });
      ok(cleaned.reaction === null && !cleaned.cls, 'reaction not cleaned: ' + JSON.stringify(cleaned));
    });

    await test('补料竹笋：真实扣5G/库存+1/飘字/气泡反馈/自动保存校验', async () => {
      if (!(await page.visible('#sceneBubble'))) { ok(await page.click('[data-scene-animal][data-species="ani_giant_panda"]'), 'open panda dialog'); await page.wait(100); }
      const before = await shoot();
      const res = await evalFn(function () {
        const el = document.querySelector('[data-scene-action="feed"]');
        if (!el) return null;
        const item = el.getAttribute('data-item'), label = el.innerText.trim();
        el.click();
        const g = window.ZooApp.game;
        const t = document.querySelector('#sceneBubbleText');
        const toast = document.getElementById('toast');
        const b = document.querySelector('#sceneBubble');
        const dock = document.querySelector('#sceneDock');
        const w = window.ZooEngine.buildWrapper(g, new Date().toISOString());
        const fl = [...document.querySelectorAll('.scene-float')].map((x) => x.textContent);
        return {
          item, label,
          cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, rep: g.rep,
          full: t ? (t.getAttribute('data-dialog-full') || '') : '',
          fullLen: t ? (t.getAttribute('data-dialog-full') || '').length : 0,
          shown: t ? Number(t.getAttribute('data-shown-count') || 0) : 0,
          typing: t ? t.getAttribute('data-typing') : '',
          text: t ? t.textContent : '',
          status: (document.querySelector('#sceneBubbleStatus') || {}).textContent || '',
          floatsState: window.ZooApp.scene ? window.ZooApp.scene.floats.map((f) => f.text) : [],
          floatsDom: fl,
          toast: toast ? toast.textContent : '', toastShow: !!(toast && /show/.test(toast.className)),
          react: !!((b && b.classList.contains('react-happy')) || (dock && dock.classList.contains('react-happy'))),
          wrapperOk: window.ZooEngine.validateWrapper(w).ok,
          wrapperCash: w.state.cash, wrapperStock: w.state.full.inventory.stock.item_bamboo_shoot || 0,
          localStorageSaved: (() => { try { const raw = localStorage.getItem('zoo_vs0_auto'); if (!raw) return false; const o = JSON.parse(raw); const v = window.ZooEngine.validateWrapper(o); return v.ok && Number(o.state.full.inventory.stock.item_bamboo_shoot || 0) === 1 && Number(o.state.cash) === g.cash; } catch (e) { return false; } })()
        };
      });
      ok(res && res.item === 'item_bamboo_shoot' && /竹笋\s*5G/.test(res.label), 'feed chip mapping wrong: ' + JSON.stringify(res && { item: res.item, label: res.label }));
      ok(res.cash === before.cash - 5 && res.stock === before.stock + 1, 'feed cost/stock wrong: ' + JSON.stringify({ before: { cash: before.cash, stock: before.stock }, after: { cash: res.cash, stock: res.stock } }));
      ok(res.full.includes('竹笋送到啦') && res.full.includes('库存 1 份') && res.full.includes('-5G'), 'bubble receipt text wrong: ' + res.full);
      ok(/竹笋库存\s+1\s*份/.test(res.status), 'paused feed should refresh status stock immediately: ' + res.status);
      ok(!/项需关注/.test(res.status) && (/缺兽医/.test(res.status) || /缺照护/.test(res.status)), 'feed status warning should stay specific: ' + res.status);
      ok(res.typing === 'false' && res.shown === res.fullLen && res.text === res.full, 'feed receipt not shown full');
      ok(res.floatsDom.some((t) => t.includes('+1 竹笋') && t.includes('-5G')) && res.floatsState.some((t) => t.includes('+1 竹笋') && t.includes('-5G')), 'feed float missing: ' + JSON.stringify({ state: res.floatsState, dom: res.floatsDom }));
      ok(res.toastShow && /竹笋送到啦/.test(res.toast), 'feed toast missing: ' + res.toast);
      ok(res.react, 'feed happy reaction missing');
      ok(res.wrapperOk && res.wrapperCash === before.cash - 5 && res.wrapperStock === before.stock + 1, 'wrapper after feed wrong: ' + JSON.stringify({ ok: res.wrapperOk, cash: res.wrapperCash, stock: res.wrapperStock }));
      ok(res.localStorageSaved, 'auto save after feed missing/invalid');
      ok(res.rep === before.rep, 'feed changed rep');
      await page.wait(2400);
      const floatAfter = await evalFn(function () { return { state: window.ZooApp.scene ? window.ZooApp.scene.floats.length : -1, dom: document.querySelectorAll('.scene-float').length, html: (document.querySelector('#sceneFloats') || {}).innerHTML || '' }; });
      ok(floatAfter.state === 0, 'scene float state not cleaned after ttl: ' + JSON.stringify(floatAfter));
      ok(floatAfter.dom === 0, 'scene float DOM not cleaned after ttl: ' + JSON.stringify(floatAfter));
    });

    await test('安排照护：跳转现有员工页且不自动招聘/不扣费，返回场景', async () => {
      if (!(await page.visible('#sceneBubble'))) { ok(await page.click('[data-scene-animal][data-species="ani_giant_panda"]'), 'open panda dialog'); await page.wait(100); }
      const before = await evalFn(function () {
        const g = window.ZooApp.game;
        const chip = document.querySelector('[data-scene-action="care"]');
        return { has: !!chip, role: chip && chip.getAttribute('data-role'), staff: g.staff.length, cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0 };
      });
      ok(before.has && before.role === 'wrk_keeper', 'care chip missing/role wrong: ' + JSON.stringify(before));
      ok(await page.click('[data-scene-action="care"]'), 'click care chip');
      await page.wait(140);
      const st = await evalFn(function () {
        const g = window.ZooApp.game;
        const view = document.querySelector('#view');
        const toast = document.getElementById('toast');
        return { screen: window.ZooApp.screen, staff: g.staff.length, cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, viewText: view ? view.innerText : '', dock: !!document.querySelector('#sceneDock'), stage: !!document.querySelector('#sceneStage'), toast: toast ? toast.textContent : '' };
      });
      ok(st.screen === 'staff' && /员工|伙伴与排班/.test(st.viewText), 'care did not open staff page: ' + JSON.stringify({ screen: st.screen, head: st.viewText.slice(0, 40) }));
      ok(!st.dock && !st.stage, 'scene dock/stage should hide on staff page');
      ok(st.staff === before.staff && st.cash === before.cash && st.stock === before.stock, 'care mutated staff/economy: ' + JSON.stringify({ before, st: { staff: st.staff, cash: st.cash, stock: st.stock } }));
      ok(/已打开员工与排班/.test(st.toast) && /饲养员/.test(st.toast), 'care toast wrong: ' + st.toast);
      ok(await page.click('[data-act="backToPark"]'), 'backToPark from staff');
      await page.wait(180);
      const back = await evalFn(function () {
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return { screen: window.ZooApp.screen, mapMode: window.ZooApp.mapMode, stage: !!document.querySelector('#sceneStage'), dock: !!document.querySelector('#sceneDock'), bubble: !!document.querySelector('#sceneBubble'), kind: d && d.kind, name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '' };
      });
      ok(back.screen === 'park' && back.mapMode === 'scene' && back.stage && back.dock && back.bubble && back.kind === 'animal' && back.name === '大熊猫', 'return to scene from staff failed: ' + JSON.stringify(back));
    });

    await test('查看档案：打开现有 animalDetail 浮层并关闭回场景', async () => {
      if (!(await page.visible('#sceneBubble'))) { ok(await page.click('[data-scene-animal][data-species="ani_giant_panda"]'), 'open panda dialog'); await page.wait(100); }
      const before = await shoot();
      ok(await page.click('[data-scene-action="archive"]'), 'click archive chip');
      await page.wait(120);
      const ov = await evalFn(function () {
        const el = document.querySelector('#overlay .animal-detail');
        const m = document.querySelector('#overlay .modal');
        return { visible: !!(el && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0), detailText: el ? el.innerText : '', modalText: m ? m.innerText : '', screen: window.ZooApp.screen };
      });
      ok(ov.visible && /大熊猫/.test(ov.detailText) && /卡价/.test(ov.detailText) && /福利|栖地|在园/.test(ov.modalText), 'animalDetail overlay missing/wrong: ' + JSON.stringify({ visible: ov.visible, text: ov.detailText.slice(0, 80) }));
      ok(ov.screen === 'park', 'archive changed screen: ' + ov.screen);
      ok(await page.click('#overlay [data-act="closeOverlay"]'), 'close animalDetail');
      await page.wait(140);
      const after = await evalFn(function () {
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        const g = window.ZooApp.game;
        return { overlay: !!document.querySelector('#overlay .modal'), stage: !!document.querySelector('#sceneStage'), dock: !!document.querySelector('#sceneDock'), bubble: !!document.querySelector('#sceneBubble'), kind: d && d.kind, name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '', cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0 };
      });
      ok(!after.overlay && after.stage && after.dock && after.bubble && after.kind === 'animal' && after.name === '大熊猫', 'did not return to scene after archive close: ' + JSON.stringify(after));
      ok(after.cash === before.cash && after.stock === before.stock, 'archive changed economy');
    });

    await test('拍照锁定：aria-disabled 非原生 disabled，点击 toast 含当前未扣费且不扣费/不改状态', async () => {
      if (!(await page.visible('#sceneBubble'))) { ok(await page.click('[data-scene-animal][data-species="ani_giant_panda"]'), 'open panda dialog'); await page.wait(100); }
      const before = await evalFn(function () {
        const g = window.ZooApp.game;
        const chip = document.querySelector('[data-scene-action="photo"]');
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return { has: !!chip, aria: chip && chip.getAttribute('aria-disabled'), disabled: chip ? chip.disabled : null, lockedCls: chip ? chip.classList.contains('locked') : false, title: chip ? ((chip.getAttribute('title') || '') + ' ' + (chip.getAttribute('aria-label') || '')) : '', cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, rep: g.rep, overlay: !!window.ZooApp.overlay, kind: d && d.kind, species: d && d.speciesId, dialog: d };
      });
      ok(before.has && before.aria === 'true' && before.disabled === false && before.lockedCls, 'photo chip lock state wrong: ' + JSON.stringify({ has: before.has, aria: before.aria, disabled: before.disabled, lockedCls: before.lockedCls }));
      ok(/未扣费|拍照册/.test(before.title), 'photo chip reason missing: ' + before.title);
      ok(await page.click('[data-scene-action="photo"]'), 'click photo chip');
      await page.wait(60);
      const after = await evalFn(function () {
        const g = window.ZooApp.game;
        const t = document.getElementById('toast');
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return { toast: t ? t.textContent : '', toastShow: !!(t && /show/.test(t.className)), cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, rep: g.rep, overlay: !!window.ZooApp.overlay, kind: d && d.kind, species: d && d.speciesId, bubble: !!document.querySelector('#sceneBubble'), albums: document.querySelectorAll('.album, .photo-album, [data-photo-album]').length };
      });
      ok(after.toastShow && after.toast.includes('当前未扣费'), 'photo locked toast wrong: ' + after.toast);
      ok(after.cash === before.cash && after.stock === before.stock && after.rep === before.rep, 'photo lock changed economy');
      ok(!after.overlay && after.bubble && after.kind === before.kind && after.species === before.species && after.albums === 0, 'photo lock mutated scene/overlay: ' + JSON.stringify({ overlay: after.overlay, bubble: after.bubble, kind: after.kind, albums: after.albums }));
    });

    await test('关闭气泡后：点击动物与 dock 聊聊/回应均可重开', async () => {
      ok(await page.click('[data-act="closeSceneDialog"]'), 'close dialog');
      await page.wait(100);
      let st = await evalFn(function () {
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return { bubble: !!document.querySelector('#sceneBubble'), dialog: d, primary: document.querySelector('[data-scene-primary]') ? document.querySelector('[data-scene-primary]').innerText.trim() : '', dock: !!document.querySelector('#sceneDock') };
      });
      ok(!st.bubble && st.dialog === null && st.primary === '聊聊' && st.dock, 'closed state wrong: ' + JSON.stringify({ bubble: st.bubble, primary: st.primary, dock: st.dock }));
      ok(await page.click('[data-scene-animal][data-species="ani_giant_panda"]'), 'click animal to reopen');
      await page.wait(120);
      st = await evalFn(function () {
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        const a = document.querySelector('[data-scene-animal][data-species="ani_giant_panda"]');
        return { bubble: !!document.querySelector('#sceneBubble'), kind: d && d.kind, name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '', primary: document.querySelector('[data-scene-primary]') ? document.querySelector('[data-scene-primary]').innerText.trim() : '', selected: !!(a && a.classList.contains('selected') && a.getAttribute('aria-pressed') === 'true') };
      });
      ok(st.bubble && st.kind === 'animal' && st.name === '大熊猫' && st.selected && st.primary === '回应', 'animal reopen failed: ' + JSON.stringify(st));
      ok(await page.click('[data-act="closeSceneDialog"]'), 'close dialog again');
      await page.wait(100);
      ok(await page.click('[data-scene-primary]'), 'click primary to reopen');
      await page.wait(120);
      st = await evalFn(function () {
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return { bubble: !!document.querySelector('#sceneBubble'), kind: d && d.kind, name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '', primary: document.querySelector('[data-scene-primary]') ? document.querySelector('[data-scene-primary]').innerText.trim() : '', dismissed: !!(window.ZooApp.scene && window.ZooApp.scene.dismissed) };
      });
      ok(st.bubble && st.kind === 'animal' && st.name === '大熊猫' && st.primary === '回应' && !st.dismissed, 'primary reopen failed: ' + JSON.stringify(st));
    });

    await test('纯文字模式：场景 img=0 且有 [图位] 回退，操作可用并可恢复图片', async () => {
      await nav('manage');
      ok(await page.click('[data-act="setManageTab"][data-tab="settings"]'), 'manage settings tab');
      await page.wait(100);
      ok(await page.evaluate('window.ZooApp.game.pureText === false'), 'pureText should start false');
      ok(await page.click('[data-act="togglePureText"]'), 'toggle pureText on');
      await page.wait(120);
      ok(await page.evaluate('window.ZooApp.game.pureText === true'), 'pureText not enabled');
      await nav('park');
      await page.wait(120);
      const st = await evalFn(function () {
        const stage = document.querySelector('#sceneStage');
        const txt = stage ? stage.innerText : '';
        return {
          screen: window.ZooApp.screen, mapMode: window.ZooApp.mapMode,
          imgCount: stage ? stage.querySelectorAll('img').length : -1,
          fallbackPanda: /\[图位：大熊猫\]/.test(txt), fallbackScene: /\[图位：动物园场景\]/.test(txt), fallbackBld: /\[图位：大型栖地\]/.test(txt),
          bubble: !!document.querySelector('#sceneBubble'), name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '',
          chips: document.querySelectorAll('#sceneDock .dock-chip').length
        };
      });
      ok(st.screen === 'park' && st.mapMode === 'scene', 'pureText left scene');
      ok(st.imgCount === 0, 'pureText scene should have img=0, got ' + st.imgCount);
      ok(st.fallbackPanda && st.fallbackScene && st.fallbackBld, 'pureText fallback markers missing: ' + JSON.stringify({ panda: st.fallbackPanda, scene: st.fallbackScene, bld: st.fallbackBld }));
      ok(st.bubble && st.name === '大熊猫' && st.chips >= 5, 'pureText dialog/chips missing: ' + JSON.stringify(st));
      const comp = await evalFn(function () {
        const el = document.querySelector('[data-scene-action="companion"]');
        if (!el) return null;
        const prev = document.querySelector('#sceneBubbleText') ? document.querySelector('#sceneBubbleText').getAttribute('data-dialog-full') : '';
        el.click();
        const t = document.querySelector('#sceneBubbleText');
        return { prev, next: t ? (t.getAttribute('data-dialog-full') || '') : '', stageText: (document.querySelector('#sceneStage') || {}).innerText || '', typing: t ? t.getAttribute('data-typing') : '' };
      });
      ok(comp && comp.next && comp.next !== comp.prev && comp.typing === 'false' && /\[图位：大熊猫\]/.test(comp.stageText), 'pureText operations failed: ' + JSON.stringify(comp && { changed: comp.next !== comp.prev, typing: comp.typing }));
      await nav('manage');
      ok(await page.evaluate(`!!document.querySelector('[data-act="togglePureText"]')`), 'settings tab not preserved');
      ok(await page.click('[data-act="togglePureText"]'), 'toggle pureText off');
      await page.wait(120);
      ok(await page.evaluate('window.ZooApp.game.pureText === false'), 'pureText not disabled');
      await nav('park');
      await waitUntil(async () => await evalFn(function () { const imgs = [...document.querySelectorAll('#sceneStage img')]; return imgs.length >= 1 && imgs.every((i) => i.complete && i.naturalWidth > 0); }), 2500, 'scene images restore');
      const restored = await evalFn(function () { const imgs = [...document.querySelectorAll('#sceneStage img')]; return { count: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length }; });
      ok(restored.count >= 1 && restored.loaded === restored.count, 'scene images not restored: ' + JSON.stringify(restored));
    });

    await test('reduced-motion：文字直接完整显示，场景动画为 none，操作可用', async () => {
      if (!(await page.visible('#sceneBubble'))) { ok(await page.click('[data-scene-animal][data-species="ani_giant_panda"]'), 'open panda dialog'); await page.wait(100); }
      const normal = await evalFn(function () {
        const anim = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).animationName : null; };
        return { avatar: anim('.scene-avatar'), animal: anim('.scene-animal'), cloud: anim('.scene-cloud'), dock: anim('#sceneDock') };
      });
      ok(normal.avatar && normal.avatar !== 'none' && normal.animal && normal.animal !== 'none' && normal.cloud && normal.cloud !== 'none', 'normal scene animations missing: ' + JSON.stringify(normal));
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await page.wait(100);
      ok(await page.evaluate(`window.matchMedia('(prefers-reduced-motion: reduce)').matches === true`), 'reduced motion emulation not active');
      await nav('animals');
      await page.evaluate(`document.querySelector('#bottomnav [data-act="nav"][data-target="park"]').click()`);
      const imm = await evalFn(function () {
        const t = document.querySelector('#sceneBubbleText');
        const anim = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).animationName : null; };
        return {
          name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '',
          typing: t ? t.getAttribute('data-typing') : '', shown: t ? Number(t.getAttribute('data-shown-count') || 0) : 0,
          fullLen: t ? (t.getAttribute('data-dialog-full') || '').length : 0, text: t ? t.textContent : '', full: t ? (t.getAttribute('data-dialog-full') || '') : '',
          avatar: anim('.scene-avatar'), animal: anim('.scene-animal'), cloud: anim('.scene-cloud'), dock: anim('#sceneDock'), bubbleAnim: anim('#sceneBubble')
        };
      });
      ok(imm.name === '大熊猫' && imm.fullLen > 0, 'reduced motion panda dialog missing: ' + JSON.stringify({ name: imm.name, fullLen: imm.fullLen }));
      ok(imm.typing === 'false' && imm.shown === imm.fullLen && imm.text === imm.full, 'reduced motion text not shown full immediately: ' + JSON.stringify({ typing: imm.typing, shown: imm.shown, fullLen: imm.fullLen }));
      ok(imm.avatar === 'none' && imm.animal === 'none' && imm.cloud === 'none' && imm.dock === 'none', 'reduced motion animations not none: ' + JSON.stringify(imm));
      const comp = await evalFn(function () {
        const el = document.querySelector('[data-scene-action="companion"]');
        if (!el) return null;
        const prev = document.querySelector('#sceneBubbleText') ? document.querySelector('#sceneBubbleText').getAttribute('data-dialog-full') : '';
        el.click();
        const t = document.querySelector('#sceneBubbleText');
        const anim = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).animationName : null; };
        return { prev, next: t ? (t.getAttribute('data-dialog-full') || '') : '', typing: t ? t.getAttribute('data-typing') : '', shown: t ? Number(t.getAttribute('data-shown-count') || 0) : 0, fullLen: t ? (t.getAttribute('data-dialog-full') || '').length : 0, avatar: anim('.scene-avatar'), animal: anim('.scene-animal'), bubble: !!document.querySelector('#sceneBubble') };
      });
      ok(comp && comp.next && comp.next !== comp.prev && comp.typing === 'false' && comp.shown === comp.fullLen && comp.bubble, 'reduced motion companion failed: ' + JSON.stringify(comp && { changed: comp.next !== comp.prev, typing: comp.typing, shown: comp.shown, fullLen: comp.fullLen }));
      ok(comp.avatar === 'none' && comp.animal === 'none', 'reduced motion reaction animation not none: ' + JSON.stringify({ avatar: comp.avatar, animal: comp.animal }));
      // reduced-motion 下补料飘字：先出现，TTL 后 DOM/状态均清理（不能常驻可见）
      const rmFeed = await evalFn(function () {
        const el = document.querySelector('[data-scene-action="feed"]');
        if (!el) return null;
        el.click();
        const g = window.ZooApp.game;
        const f = document.querySelector('.scene-float');
        const status = document.querySelector('#sceneBubbleStatus');
        return {
          stock: g.full.inventory.stock.item_bamboo_shoot || 0, cash: g.cash,
          floatText: f ? f.textContent : '', floatAnim: f ? getComputedStyle(f).animationName : null,
          floatCount: document.querySelectorAll('.scene-float').length,
          status: status ? status.textContent : '',
          toast: (document.getElementById('toast') || {}).textContent || ''
        };
      });
      ok(rmFeed && rmFeed.floatCount === 1 && rmFeed.floatText.includes('+1 竹笋') && rmFeed.floatAnim === 'none', 'reduced motion float missing/not static: ' + JSON.stringify(rmFeed));
      ok(rmFeed.stock === 2 && /竹笋库存\s+2\s*份/.test(rmFeed.status), 'reduced motion feed state/status wrong: ' + JSON.stringify({ stock: rmFeed.stock, status: rmFeed.status }));
      await page.wait(2350);
      const rmFloatAfter = await evalFn(function () {
        return { state: window.ZooApp.scene ? window.ZooApp.scene.floats.length : -1, dom: document.querySelectorAll('.scene-float').length, html: (document.getElementById('sceneFloats') || {}).innerHTML || '' };
      });
      ok(rmFloatAfter.state === 0 && rmFloatAfter.dom === 0, 'reduced motion float not cleaned after ttl: ' + JSON.stringify(rmFloatAfter));
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
      await page.wait(100);
      const restored = await page.evaluate(`getComputedStyle(document.querySelector('.scene-avatar')).animationName`);
      ok(restored && restored !== 'none', 'normal animation not restored: ' + restored);
    });

    await test('多宽度 320/390/430：场景与旧页无横向溢出、触控≥44、dock 不遮导航/末内容、toast 不遮 dock', async () => {
      for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) {
        await page.setViewport(w, h);
        await page.wait(220);
        await nav('park');
        await page.wait(120);
        const audit = await layoutAudit();
        ok(!audit.overflow, `${w}x${h} scene horizontal overflow: ` + JSON.stringify({ doc: audit.docScroll, body: audit.bodyScroll, phone: audit.phoneScroll, iw: audit.innerWidth }));
        ok(audit.stage && audit.dock && audit.nav && audit.bubble, `${w}x${h} scene key elements missing`);
        ok(audit.stage.left >= -0.5 && audit.stage.right <= audit.innerWidth + 0.5, `${w}x${h} stage outside viewport: ` + JSON.stringify(audit.stage));
        ok(audit.dock.left >= -0.5 && audit.dock.right <= audit.innerWidth + 0.5, `${w}x${h} dock outside viewport: ` + JSON.stringify(audit.dock));
        ok(audit.dock.bottom <= audit.nav.top + 1, `${w}x${h} dock overlaps bottom nav: ` + JSON.stringify({ dockBottom: audit.dock.bottom, navTop: audit.nav.top }));
        ok(audit.stage.bottom <= audit.dock.top + 0.5, `${w}x${h} stage bottom overlaps dock top: ` + JSON.stringify({ stageBottom: audit.stage.bottom, dockTop: audit.dock.top }));
        ok(Number(audit.dockZ) < Number(audit.navZ), `${w}x${h} dock z-index should be below nav: ` + JSON.stringify({ dockZ: audit.dockZ, navZ: audit.navZ }));
        ok(audit.navHitAll, `${w}x${h} nav button not hit-testable (covered): ` + JSON.stringify(audit.navHits));
        ok(!overlaps(audit.bubble, audit.dock), `${w}x${h} bubble overlaps dock: ` + JSON.stringify({ bubble: audit.bubble, dock: audit.dock }));
        ok(audit.small.length === 0, `${w}x${h} touch targets <44px: ` + JSON.stringify(audit.small));
        ok(audit.chips && audit.chips.chipCount >= 4 && audit.chips.noWrap, `${w}x${h} chips missing/wrapped: ` + JSON.stringify(audit.chips));
        ok(audit.chips.overflowX === 'auto' && audit.chips.overflowY === 'hidden', `${w}x${h} chips should be single-row horizontal scroll: ` + JSON.stringify(audit.chips));
        ok(audit.cards.length === 4 && audit.habCols === 2 && audit.habRows === 2 && audit.cardsVisible && audit.cardsInStage, `${w}x${h} 2x2 habitat cards not visible/inside stage: ` + JSON.stringify({ count: audit.cards.length, cols: audit.habCols, rows: audit.habRows, cards: audit.cards }));
        ok(audit.facilitiesVisible && audit.facilitiesInStage && audit.facItems.length >= 1 && audit.facItemsInStage, `${w}x${h} facilities bar not visible/inside stage: ` + JSON.stringify({ bar: audit.facilitiesBar, items: audit.facItems }));
        ok(audit.habitats.bottom <= audit.facilitiesBar.top + 1, `${w}x${h} habitats overlap facilities bar: ` + JSON.stringify({ habsBottom: audit.habitats.bottom, facTop: audit.facilitiesBar.top }));
        if (w === 320) {
          ok(audit.bubble.bottom < audit.habitats.top, `320x568 bubble overlaps habitats: ` + JSON.stringify({ bubbleBottom: audit.bubble.bottom, habitatsTop: audit.habitats.top }));
          ok(audit.dock.height <= 60, `320x568 dock should be single-row compact (<=60px): ` + JSON.stringify(audit.dock));
        }
        // toast 弹出后不遮 dock（等待过渡完成）
        ok(await page.click('[data-scene-action="photo"]'), `${w}x${h} click photo chip for toast`);
        await page.wait(240);
        const toastAudit = await evalFn(function () {
          const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
          const t = document.getElementById('toast');
          return { text: t ? t.textContent : '', show: !!(t && /show/.test(t.className)), toast: t ? R(t) : null, dock: document.querySelector('#sceneDock') ? R(document.querySelector('#sceneDock')) : null, iw: window.innerWidth };
        });
        ok(toastAudit.show && toastAudit.text.includes('当前未扣费'), `${w}x${h} toast not visible`);
        ok(toastAudit.toast.left >= -0.5 && toastAudit.toast.right <= toastAudit.iw + 0.5, `${w}x${h} toast horizontally overflowed`);
        ok(!overlaps(toastAudit.toast, toastAudit.dock), `${w}x${h} toast overlaps dock: ` + JSON.stringify(toastAudit));
        // 滚动到底部：末内容不被 dock/nav 遮挡
        const bottom = await bottomClearance();
        ok(bottom && bottom.lastBottom != null && bottom.dockTop != null, `${w}x${h} bottom clearance measure failed`);
        ok(bottom.lastBottom <= bottom.dockTop + 1, `${w}x${h} last content covered by dock: ` + JSON.stringify(bottom));
        ok(bottom.lastBottom <= bottom.navTop + 1, `${w}x${h} last content covered by nav: ` + JSON.stringify(bottom));
        await page.evaluate('window.scrollTo(0, 0)');
        await page.wait(80);
      }
      // 390 宽下补充旧页面横向溢出检查（320/430 已由既有跨宽度用例覆盖）
      await page.setViewport(390, 844);
      await page.wait(200);
      const oldChecks = [];
      const oldPages = ['animals', 'market', 'manage', 'more'];
      for (const p of oldPages) { await nav(p); oldChecks.push([p, await page.overflow()]); }
      await nav('park');
      await page.evaluate(`document.querySelector('[data-act="gotoBuild"]').click()`);
      await page.wait(180); oldChecks.push(['build', await page.overflow()]);
      await page.click('[data-act="backToPark"]').catch(() => {});
      await page.wait(100);
      if (!(await page.evaluate(`!!document.querySelector('#bottomnav') && window.ZooApp.screen === 'park'`))) await nav('park');
      await nav('more');
      ok(await page.evaluate(`!!document.querySelector('[data-act="gotoWorld"]')`), 'world link on more');
      await page.click('[data-act="gotoWorld"]');
      await page.wait(200); oldChecks.push(['world', await page.overflow()]);
      await nav('park');
      for (const [name, of] of oldChecks) ok(!of.overflow, `390px ${name} overflow: ` + JSON.stringify(of));
      ok(await page.evaluate('window.ZooApp.mapMode') === 'scene' && await page.visible('#sceneStage'), 'scene not restored after old page width checks');
    });

    const runtimeSceneTest = async () => {
      await page.setViewport(390, 844);
      await page.reload(1000);
      ok(await page.click('[data-act="newGame"]'), 'runtime newGame');
      ok(await page.click('[data-act="confirmNewGame"]'), 'runtime confirmNewGame');
      await page.wait(120);
      const init = await evalFn(function () {
        const g = window.ZooApp.game;
        window.__rtStage0 = document.getElementById('sceneStage');
        return { screen: window.ZooApp.screen, mapMode: window.ZooApp.mapMode, placeholders: document.querySelectorAll('#sceneStage .hab-placeholder').length, cash: g.cash, paused: g.paused, totalMin: g.totalMin };
      });
      ok(init.screen === 'park' && init.mapMode === 'scene' && init.placeholders >= 1 && init.paused === true, 'runtime initial empty scene wrong: ' + JSON.stringify(init));
      // 不切页/不 renderAll：先恢复 4×，再注入 doneAt=now+1 的施工中展馆，由 tick + updateSceneLive 驱动重建
      ok(await page.evaluate(`(() => { const b=document.querySelector('#topbar [data-act="setSpeed"][data-speed="4"]'); if(!b) return false; b.click(); return true; })()`), 'start 4x');
      await page.wait(40);
      const buildInfo = await evalFn(function () {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const chk = E.canPlace(g, 'bld_hab_large', 2, 1, 0);
        if (!chk.ok) return { ok: false, reason: 'canPlace: ' + chk.reason };
        const r = E.placeBuilding(g, 'bld_hab_large', 2, 1, 0);
        if (!r.ok) return { ok: false, reason: 'place: ' + r.reason };
        const b = r.building;
        b.status = 'building'; b.startedAt = g.totalMin; b.doneAt = g.totalMin + 1;
        return { ok: true, uid: b.uid, doneAt: b.doneAt, totalMin: g.totalMin };
      });
      ok(buildInfo && buildInfo.ok, 'runtime construction fixture failed: ' + JSON.stringify(buildInfo));
      await waitUntil(async () => await evalFn(function (uid) { const ex = document.querySelector('#sceneStage [data-scene-exhibit]'); return !!(ex && ex.getAttribute('data-uid') === uid && document.querySelectorAll('#sceneStage .hab-placeholder').length === 0); }, buildInfo.uid), 3000, 'runtime exhibit completion rebuild');
      const doneStep = await evalFn(function (uid) {
        const ex = document.querySelector('#sceneStage [data-scene-exhibit]');
        const stage = document.getElementById('sceneStage');
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        const status = document.querySelector('#sceneBubbleStatus');
        return {
          exhibitUid: ex ? ex.getAttribute('data-uid') : '', placeholderCount: document.querySelectorAll('#sceneStage .hab-placeholder').length,
          stageReplaced: window.__rtStage0 !== stage && !!(stage && stage.isConnected),
          kind: d && d.kind, status: status ? status.textContent : '',
          buildingStatus: (window.ZooApp.game.buildings.find((b) => b.uid === uid) || {}).status
        };
      }, buildInfo.uid);
      ok(doneStep.stageReplaced && doneStep.exhibitUid === buildInfo.uid && doneStep.placeholderCount === 0 && doneStep.buildingStatus === 'done', 'placeholder did not become real exhibit via live rebuild: ' + JSON.stringify(doneStep));
      ok(doneStep.kind === 'assistant' && /展区\s*1\s*个/.test(doneStep.status), 'guide status did not sync exhibit count during live rebuild: ' + JSON.stringify(doneStep));
      // 动物到园：真实订单 + 清洁工接收，engine 入馆后出精灵
      const orderInfo = await evalFn(function (uid) {
        const g = window.ZooApp.game;
        g.staff.push({ uid: 's_rt_cleaner', role: 'wrk_cleaner', name: '测试清洁工', hiredAt: g.totalMin, wage: 30 });
        const o = { uid: 'o_rt_panda', speciesId: 'ani_giant_panda', qty: 1, targetUid: uid, animalPrice: 0, transport: 0, total: 0, orderedAt: g.totalMin, arriveAt: g.totalMin + 1, status: 'transit', waitReason: '' };
        g.orders.push(o);
        return { orderUid: o.uid, arriveAt: o.arriveAt };
      }, buildInfo.uid);
      await waitUntil(async () => await evalFn(function () { const a = document.querySelector('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); return !!(a && a.getBoundingClientRect().width > 0); }), 3000, 'runtime animal arrival sprite');
      const arrived = await evalFn(function () {
        const g = window.ZooApp.game;
        const o = g.orders.find((x) => x.uid === 'o_rt_panda');
        return { orderStatus: o && o.status, pandaBatches: g.animals.filter((a) => a.speciesId === 'ani_giant_panda').length, staff: g.staff.length };
      });
      ok(arrived.orderStatus === 'arrived' && arrived.pandaBatches >= 1, 'animal did not arrive into scene: ' + JSON.stringify(arrived));
      // 再放第二座完成展馆（热带温室）+ 第二只大熊猫，供“选中+逐字+飘字”在结构重建时保留且状态行含竹笋库存
      const second = await evalFn(function () {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const place = (id, x, y) => {
          const chk = E.canPlace(g, id, x, y, 0);
          if (!chk.ok) return { ok: false, id, x, y, reason: chk.reason };
          const r = E.placeBuilding(g, id, x, y, 0);
          if (!r.ok) return { ok: false, id, x, y, reason: r.reason };
          if (r.building.status === 'building') { r.building.status = 'done'; r.building.doneAt = 0; r.building.startedAt = 0; }
          return { ok: true, uid: r.building.uid };
        };
        for (const [x, y] of [[1,2],[1,3],[1,4],[2,4],[3,4],[4,4],[5,4],[5,3]]) {
          const r = place('bld_stone_path', x, y);
          if (!r.ok) return { ok: false, step: 'road ' + x + ',' + y, reason: r.reason };
        }
        const s = place('bld_tropical', 4, 5);
        if (!s.ok) return { ok: false, step: 'tropical', reason: s.reason };
        g.animals.push({ uid: 'a_rt_panda2', speciesId: 'ani_giant_panda', qty: 1, buildingUid: s.uid, arrivedAt: 0 });
        return { ok: true, uid: s.uid, cash: g.cash };
      });
      ok(second && second.ok, 'second exhibit fixture failed: ' + JSON.stringify(second));
      await waitUntil(async () => await evalFn(function (uid) { const a = document.querySelector('#sceneStage [data-scene-exhibit][data-uid="' + uid + '"] [data-scene-animal][data-species="ani_giant_panda"]'); return !!a; }, second.uid), 2500, 'runtime second panda sprite after live rebuild');
      // 选中大熊猫→补料出飘字；切到第二只大熊猫开始逐字（不关闭气泡以保留飘字），设 chips scrollLeft 与 scrollY
      const preOpen = await evalFn(function (secondUid) {
        const firstPanda = [...document.querySelectorAll('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]')].find((el) => el.getAttribute('data-uid') !== secondUid);
        if (!firstPanda) return { ok: false, reason: 'first panda sprite missing' };
        firstPanda.click();
        const feed = document.querySelector('[data-scene-action="feed"]');
        if (!feed) return { ok: false, reason: 'feed chip missing' };
        const g = window.ZooApp.game;
        const before = { cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0 };
        feed.click();
        const floatSeen = document.querySelectorAll('.scene-float').length;
        const secondPanda = document.querySelector('#sceneStage [data-scene-exhibit][data-uid="' + secondUid + '"] [data-scene-animal][data-species="ani_giant_panda"]');
        if (!secondPanda) return { ok: false, reason: 'second panda sprite missing' };
        secondPanda.click();
        const t = document.getElementById('sceneBubbleText');
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return {
          ok: true, floatSeen, beforeCash: before.cash, afterCash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0,
          kind: d && d.kind, species: d && d.speciesId, fullLen: t ? (t.getAttribute('data-dialog-full') || '').length : 0
        };
      }, second.uid);
      ok(preOpen && preOpen.ok && preOpen.floatSeen >= 1 && preOpen.afterCash === preOpen.beforeCash - 5 && preOpen.stock === 1, 'runtime feed/switch setup failed: ' + JSON.stringify(preOpen));
      ok(preOpen.kind === 'animal' && preOpen.species === 'ani_giant_panda' && preOpen.fullLen > 0, 'second panda dialog not opened: ' + JSON.stringify(preOpen));
      await page.wait(220);
      const before = await evalFn(function () {
        const stage = document.getElementById('sceneStage');
        const txt = document.getElementById('sceneBubbleText');
        const chips = document.querySelector('.scene-chips');
        window.__rtPreStage = stage;
        window.__rtPreText = txt;
        if (chips) chips.scrollLeft = 60;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo(0, Math.min(80, maxScroll));
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        const status = document.querySelector('#sceneBubbleStatus');
        return {
          full: txt ? (txt.getAttribute('data-dialog-full') || '') : '', fullLen: txt ? (txt.getAttribute('data-dialog-full') || '').length : 0,
          shown: txt ? Number(txt.getAttribute('data-shown-count') || 0) : -1, typing: txt ? txt.getAttribute('data-typing') : '', text: txt ? txt.textContent : '',
          selectedSpecies: (document.querySelector('#sceneStage .scene-animal.selected') || {}).dataset ? document.querySelector('#sceneStage .scene-animal.selected').dataset.species : '',
          selectedKey: window.ZooApp.scene && window.ZooApp.scene.selectedKey,
          floatCount: document.querySelectorAll('.scene-float').length, floatsState: window.ZooApp.scene ? window.ZooApp.scene.floats.length : -1,
          chipsScroll: chips ? chips.scrollLeft : -1, chipsScrollable: !!(chips && chips.scrollWidth > chips.clientWidth),
          scrollY: window.scrollY, maxScroll,
          kind: d && d.kind, species: d && d.speciesId, status: status ? status.textContent : '',
          staff: window.ZooApp.game.staff.length, cash: window.ZooApp.game.cash
        };
      });
      ok(before.shown > 0 && before.shown < before.fullLen && before.typing === 'true', 'typewriter not in progress before live rebuild: ' + JSON.stringify({ shown: before.shown, fullLen: before.fullLen, typing: before.typing }));
      ok(before.selectedSpecies === 'ani_giant_panda' && before.selectedKey === ('ani_giant_panda@' + second.uid), 'second panda not selected before live rebuild: ' + JSON.stringify({ species: before.selectedSpecies, key: before.selectedKey }));
      ok(before.floatCount >= 1 && before.floatsState >= 1, 'feed float missing before live rebuild');
      ok(before.chipsScrollable && before.chipsScroll === 60, 'chips not scrollable/set before live rebuild: ' + JSON.stringify({ scroll: before.chipsScroll, scrollable: before.chipsScrollable }));
      ok(before.scrollY > 0, 'page not scrollable before live rebuild');
      // 游客到园（不改页/不 renderAll）：触发结构签名变化，观察气泡/选中/飘字/chips/scrollY 保持
      const visitorStep = await evalFn(function () {
        const g = window.ZooApp.game;
        g.today.visitors.push({ id: 'v_rt_1', seq: 1, groupId: 'vst_family', groupName: '家庭客', groupIcon: '👨‍👩‍👧', leaveAt: g.totalMin + 120, admittedAt: g.totalMin });
        window.ZooApp.dirty = true;
        window.ZooApp.lastViewRender = 0;
        return { visitors: g.today.visitors.length, totalMin: g.totalMin };
      });
      await waitUntil(async () => await evalFn(function () { return document.querySelectorAll('#sceneStage .scene-visitor').length >= 1; }), 1500, 'runtime visitor dot rebuild');
      const after = await evalFn(function () {
        const stage = document.getElementById('sceneStage');
        const txt = document.getElementById('sceneBubbleText');
        const chips = document.querySelector('.scene-chips');
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        const status = document.querySelector('#sceneBubbleStatus');
        const sel = document.querySelector('#sceneStage .scene-animal.selected');
        const floats = [...document.querySelectorAll('.scene-float')].map((x) => x.textContent);
        return {
          stageReplaced: window.__rtPreStage !== stage && !!(stage && stage.isConnected),
          textReplaced: window.__rtPreText !== txt && !!(txt && txt.isConnected),
          visitorDots: document.querySelectorAll('#sceneStage .scene-visitor').length,
          full: txt ? (txt.getAttribute('data-dialog-full') || '') : '', fullLen: txt ? (txt.getAttribute('data-dialog-full') || '').length : 0,
          shown: txt ? Number(txt.getAttribute('data-shown-count') || 0) : -1, typing: txt ? txt.getAttribute('data-typing') : '', text: txt ? txt.textContent : '',
          selectedSpecies: sel ? sel.getAttribute('data-species') : '', selectedPressed: sel ? sel.getAttribute('aria-pressed') : '', selectedKey: window.ZooApp.scene && window.ZooApp.scene.selectedKey,
          floatCount: document.querySelectorAll('.scene-float').length, floats: floats, floatsState: window.ZooApp.scene ? window.ZooApp.scene.floats.length : -1,
          chipsScroll: chips ? chips.scrollLeft : -1, scrollY: window.scrollY,
          kind: d && d.kind, species: d && d.speciesId, name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '',
          status: status ? status.textContent : '', staff: window.ZooApp.game.staff.length, cash: window.ZooApp.game.cash
        };
      });
      ok(after.stageReplaced && after.textReplaced && after.visitorDots >= 1, 'visitor arrival did not trigger live structure rebuild: ' + JSON.stringify({ stageReplaced: after.stageReplaced, textReplaced: after.textReplaced, visitorDots: after.visitorDots }));
      ok(after.kind === 'animal' && after.species === 'ani_giant_panda' && after.name === '大熊猫' && after.full === before.full, 'animal dialog changed across rebuild: ' + JSON.stringify({ kind: after.kind, species: after.species, name: after.name, sameFull: after.full === before.full }));
      ok(after.selectedSpecies === 'ani_giant_panda' && after.selectedPressed === 'true' && after.selectedKey === before.selectedKey, 'selection lost across rebuild: ' + JSON.stringify({ species: after.selectedSpecies, pressed: after.selectedPressed, key: after.selectedKey }));
      ok(after.shown >= before.shown && after.shown > 0 && after.text === after.full.slice(0, after.shown), 'typewriter reset/inconsistent across rebuild: ' + JSON.stringify({ before: before.shown, after: after.shown, fullLen: after.fullLen, text: after.text.slice(0, 20) }));
      ok(after.floatCount >= 1 && after.floatsState >= 1 && after.floats.some((x) => x.includes('+1 竹笋') && x.includes('-5G')), 'float lost across rebuild: ' + JSON.stringify({ count: after.floatCount, state: after.floatsState, floats: after.floats }));
      ok(after.chipsScroll === before.chipsScroll, 'chips scrollLeft lost across rebuild: ' + JSON.stringify({ before: before.chipsScroll, after: after.chipsScroll }));
      ok(Math.abs(after.scrollY - before.scrollY) <= 1, 'scrollY lost across rebuild: ' + JSON.stringify({ before: before.scrollY, after: after.scrollY }));
      ok(/福利\s+\d+\/100/.test(after.status) && /在展\s*1\s*只/.test(after.status) && /竹笋库存\s+1\s*份/.test(after.status), 'status line not real format after rebuild: ' + after.status);
      ok(/缺照护/.test(after.status) && /缺兽医/.test(after.status) && /缺景观/.test(after.status) && !/项需关注/.test(after.status), 'warning labels missing/generic after rebuild: ' + after.status);
      // 时间切黄昏：data-sky=dusk（同样由 tick 轻量更新触发结构重建）
      await evalFn(function () {
        window.ZooApp.game.totalMin = 17 * 60 + 30;
        window.ZooApp.dirty = true;
        window.ZooApp.lastViewRender = 0;
      });
      await waitUntil(async () => await evalFn(function () { const s = document.getElementById('sceneStage'); return !!(s && s.getAttribute('data-sky') === 'dusk'); }), 1500, 'runtime dusk sky rebuild');
      const dusk = await evalFn(function () {
        const stage = document.getElementById('sceneStage');
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        const status = document.querySelector('#sceneBubbleStatus');
        const sel = document.querySelector('#sceneStage .scene-animal.selected');
        return {
          sky: stage ? stage.getAttribute('data-sky') : '', cls: stage ? stage.className : '',
          kind: d && d.kind, species: d && d.speciesId, name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '',
          selectedSpecies: sel ? sel.getAttribute('data-species') : '', status: status ? status.textContent : '',
          visitors: document.querySelectorAll('#sceneStage .scene-visitor').length
        };
      });
      ok(dusk.sky === 'dusk' && /sky-dusk/.test(dusk.cls), 'dusk sky class missing: ' + JSON.stringify({ sky: dusk.sky, cls: dusk.cls }));
      ok(dusk.kind === 'animal' && dusk.species === 'ani_giant_panda' && dusk.name === '大熊猫' && dusk.selectedSpecies === 'ani_giant_panda', 'scene dialog/selection lost at dusk rebuild: ' + JSON.stringify(dusk));
      ok(/福利\s+\d+\/100/.test(dusk.status) && /竹笋库存\s+1\s*份/.test(dusk.status) && /缺兽医/.test(dusk.status) && !/项需关注/.test(dusk.status), 'status not synced at dusk: ' + dusk.status);
      // 无结构变化阶段：保持 #sceneStage / #sceneBubbleText 同节点（4× 继续跑）
      const stableBefore = await evalFn(function () {
        const stage = document.getElementById('sceneStage');
        const txt = document.getElementById('sceneBubbleText');
        window.__rtStableStage = stage;
        window.__rtStableText = txt;
        return { totalMin: window.ZooApp.game.totalMin, shown: txt ? Number(txt.getAttribute('data-shown-count') || 0) : -1, typing: txt ? txt.getAttribute('data-typing') : '' };
      });
      await page.wait(550);
      const stableAfter = await evalFn(function () {
        const stage = document.getElementById('sceneStage');
        const txt = document.getElementById('sceneBubbleText');
        const g = window.ZooApp.game;
        return {
          sameStage: window.__rtStableStage === stage && !!(stage && stage.isConnected),
          sameText: window.__rtStableText === txt && !!(txt && txt.isConnected),
          totalMin: g.totalMin, shown: txt ? Number(txt.getAttribute('data-shown-count') || 0) : -1,
          text: txt ? txt.textContent : '', full: txt ? (txt.getAttribute('data-dialog-full') || '') : '',
          sky: stage ? stage.getAttribute('data-sky') : '', selected: (document.querySelector('#sceneStage .scene-animal.selected') || {}).dataset ? document.querySelector('#sceneStage .scene-animal.selected').dataset.species : ''
        };
      });
      ok(stableAfter.totalMin > stableBefore.totalMin, 'simulation not running during stable phase');
      ok(stableAfter.sameStage && stableAfter.sameText, 'no-structure-change tick replaced scene nodes: ' + JSON.stringify({ sameStage: stableAfter.sameStage, sameText: stableAfter.sameText }));
      ok(stableAfter.shown >= stableBefore.shown && stableAfter.text === stableAfter.full.slice(0, stableAfter.shown), 'typing reset during stable phase');
      ok(stableAfter.sky === 'dusk' && stableAfter.selected === 'ani_giant_panda', 'stable phase scene state changed unexpectedly');
      // 暂停后验证无兽医 chip：点击跳转员工页，不自动招聘不扣费，原 care chip 仍在
      await page.evaluate(`document.querySelector('#topbar [data-act="setSpeed"][data-speed="0"]').click()`);
      await page.wait(100);
      const chipState = await evalFn(function () {
        const g = window.ZooApp.game;
        const vit = document.querySelector('[data-scene-action="vet"]');
        const care = document.querySelector('[data-scene-action="care"]');
        return { hasVet: !!vit, vetRole: vit && vit.getAttribute('data-role'), vetLabel: vit ? vit.innerText.trim() : '', hasCare: !!care, careRole: care && care.getAttribute('data-role'), careLabel: care ? care.innerText.trim() : '', staff: g.staff.length, cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, paused: g.paused };
      });
      ok(chipState.paused === true, 'not paused before vet chip check');
      ok(chipState.hasVet && chipState.vetRole === 'wrk_vet' && /兽医/.test(chipState.vetLabel), 'vet chip missing/wrong: ' + JSON.stringify(chipState));
      ok(chipState.hasCare && chipState.careRole === 'wrk_keeper', 'care chip missing/role wrong alongside vet chip: ' + JSON.stringify(chipState));
      ok(await page.click('[data-scene-action="vet"]'), 'click vet chip');
      await page.wait(150);
      const vetJump = await evalFn(function () {
        const g = window.ZooApp.game;
        const view = document.querySelector('#view');
        const toast = document.getElementById('toast');
        return { screen: window.ZooApp.screen, staff: g.staff.length, cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, hasStaffText: /员工|伙伴与排班/.test(view ? view.innerText : ''), dock: !!document.querySelector('#sceneDock'), toast: toast ? toast.textContent : '' };
      });
      ok(vetJump.screen === 'staff' && vetJump.hasStaffText && !vetJump.dock, 'vet chip did not open staff page: ' + JSON.stringify(vetJump));
      ok(vetJump.staff === chipState.staff && vetJump.cash === chipState.cash && vetJump.stock === chipState.stock, 'vet chip mutated staff/economy: ' + JSON.stringify({ before: chipState, after: vetJump }));
      ok(/已打开员工与排班/.test(vetJump.toast) && /兽医/.test(vetJump.toast), 'vet jump toast wrong: ' + vetJump.toast);
      await nav('park');
      await page.wait(160);
      const backScene = await evalFn(function () {
        return { screen: window.ZooApp.screen, mapMode: window.ZooApp.mapMode, stage: !!document.querySelector('#sceneStage'), dock: !!document.querySelector('#sceneDock'), hasCare: !!document.querySelector('[data-scene-action="care"][data-role="wrk_keeper"]'), hasVet: !!document.querySelector('[data-scene-action="vet"][data-role="wrk_vet"]') };
      });
      ok(backScene.screen === 'park' && backScene.mapMode === 'scene' && backScene.stage && backScene.dock && backScene.hasCare && backScene.hasVet, 'return to scene after vet jump failed: ' + JSON.stringify(backScene));
      await page.evaluate('window.scrollTo(0, 0)');
    };

    await test('4× 运行 tick：场景节点/逐字/滚动不被整页重绘重置', async () => {
      await page.setViewport(390, 844);
      await page.wait(150);
      if (!(await page.evaluate(`window.ZooApp.screen === 'park'`))) await nav('park');
      await nav('market');
      await page.evaluate(`(() => { document.querySelector('#bottomnav [data-act="nav"][data-target="park"]').click(); document.querySelector('#topbar [data-act="setSpeed"][data-speed="4"]').click(); })()`);
      await page.wait(90);
      const before = await evalFn(function () {
        const stage = document.getElementById('sceneStage');
        const txt = document.getElementById('sceneBubbleText');
        window.__sceneStageRef = stage;
        window.__sceneTextRef = txt;
        window.scrollTo(0, 80);
        const g = window.ZooApp.game;
        return { shown: txt ? Number(txt.getAttribute('data-shown-count') || 0) : -1, fullLen: txt ? (txt.getAttribute('data-dialog-full') || '').length : -1, typing: txt ? txt.getAttribute('data-typing') : '', totalMin: g.totalMin, paused: g.paused, speed: g.speed, scrollY: window.scrollY, maxScroll: document.documentElement.scrollHeight - window.innerHeight };
      });
      ok(before.paused === false && before.speed === 4, 'simulation not running at 4x: ' + JSON.stringify(before));
      ok(before.shown < before.fullLen && before.typing === 'true', 'typing not in progress before tick: ' + JSON.stringify(before));
      await page.wait(850);
      const after = await evalFn(function () {
        const stage = document.getElementById('sceneStage');
        const txt = document.getElementById('sceneBubbleText');
        const g = window.ZooApp.game;
        return {
          sameStage: window.__sceneStageRef === stage && !!(stage && stage.isConnected),
          sameText: window.__sceneTextRef === txt && !!(txt && txt.isConnected),
          shown: txt ? Number(txt.getAttribute('data-shown-count') || 0) : -1,
          fullLen: txt ? (txt.getAttribute('data-dialog-full') || '').length : -1,
          typing: txt ? txt.getAttribute('data-typing') : '',
          text: txt ? txt.textContent : '', full: txt ? (txt.getAttribute('data-dialog-full') || '') : '',
          totalMin: g.totalMin, paused: g.paused, speed: g.speed, scrollY: window.scrollY,
          stageVisible: !!(stage && stage.getBoundingClientRect().width > 0), dockVisible: !!document.querySelector('#sceneDock')
        };
      });
      ok(after.totalMin > before.totalMin, '4x tick did not advance time: ' + JSON.stringify({ before: before.totalMin, after: after.totalMin }));
      ok(after.sameStage && after.sameText, 'tick replaced scene DOM nodes: ' + JSON.stringify({ sameStage: after.sameStage, sameText: after.sameText }));
      ok(after.shown >= before.shown && after.shown > before.shown, 'typing reset/stalled during tick: ' + JSON.stringify({ before: before.shown, after: after.shown }));
      ok(after.text === after.full.slice(0, after.shown), 'typing text inconsistent after tick');
      ok(after.stageVisible && after.dockVisible, 'scene disappeared during tick');
      ok(Math.abs(after.scrollY - before.scrollY) <= 1, 'scroll position reset during tick: ' + JSON.stringify({ before: before.scrollY, after: after.scrollY }));
      // 暂停模拟，避免影响后续持久化用例
      await page.evaluate(`document.querySelector('#topbar [data-act="setSpeed"][data-speed="0"]').click()`);
      await page.wait(100);
      ok(await page.evaluate('window.ZooApp.game.paused === true'), 'failed to pause after tick test');
      await page.evaluate('window.scrollTo(0, 0)');
    });

    await test('刷新读档：场景默认、大熊猫/库存/现金/员工持久化且校验通过、无旧对话残留', async () => {
      await nav('more');
      await page.wait(120);
      ok(await page.click('[data-act="saveNow"]'), 'click saveNow before reload');
      await page.wait(160);
      const before = await evalFn(function () {
        const g = window.ZooApp.game;
        const w = window.ZooEngine.buildWrapper(g, new Date().toISOString());
        return {
          cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, rep: g.rep, staff: g.staff.length,
          animals: g.animals.length, pandaQty: g.animals.filter((a) => a.speciesId === 'ani_giant_panda').reduce((s, a) => s + (a.qty || 0), 0),
          totalMin: g.totalMin, wrapperOk: window.ZooEngine.validateWrapper(w).ok
        };
      });
      ok(before.stock === 2 && before.pandaQty >= 1 && before.staff >= 1 && before.wrapperOk, 'pre-reload state unexpected: ' + JSON.stringify(before));
      await page.reload(1000);
      ok(/全量完整版/.test(await page.evaluate('document.title')), 'title after scene reload');
      ok(await page.evaluate(`!!document.querySelector('[data-act="loadSlot"][data-slot="auto"]')`), 'auto slot missing after scene reload');
      ok(await page.click('[data-act="loadSlot"][data-slot="auto"]'), 'load auto after scene reload');
      await page.wait(300);
      const after = await evalFn(function () {
        const g = window.ZooApp.game;
        const w = window.ZooEngine.buildWrapper(g, new Date().toISOString());
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        const ex = document.querySelector('#sceneStage [data-scene-exhibit]');
        const an = document.querySelector('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]');
        const status = document.querySelector('#sceneBubbleStatus');
        return {
          screen: window.ZooApp.screen, mapMode: window.ZooApp.mapMode, paused: g.paused,
          cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, rep: g.rep, staff: g.staff.length,
          animals: g.animals.length, pandaQty: g.animals.filter((a) => a.speciesId === 'ani_giant_panda').reduce((s, a) => s + (a.qty || 0), 0),
          totalMin: g.totalMin, wrapperOk: window.ZooEngine.validateWrapper(w).ok,
          stage: !!document.querySelector('#sceneStage'), dock: !!document.querySelector('#sceneDock'), bubble: !!document.querySelector('#sceneBubble'),
          bubbleName: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '',
          kind: d && d.kind, species: d && d.speciesId, dismissed: !!(window.ZooApp.scene && window.ZooApp.scene.dismissed),
          exhibitUid: ex ? ex.getAttribute('data-uid') : '', animalPresent: !!an,
          status: status ? status.textContent : ''
        };
      });
      ok(after.screen === 'park' && after.mapMode === 'scene' && after.paused === true && after.stage && after.dock, 'scene state after reload/load wrong: ' + JSON.stringify({ screen: after.screen, mapMode: after.mapMode, paused: after.paused, stage: after.stage, dock: after.dock }));
      ok(after.cash === before.cash && after.stock === before.stock && after.stock === 2 && after.rep === before.rep && after.staff === before.staff && after.pandaQty >= 1 && after.animals === before.animals && after.totalMin === before.totalMin, 'persisted state mismatch after scene reload: ' + JSON.stringify({ before, after }));
      ok(after.wrapperOk, 'wrapper validation failed after reload');
      ok(after.bubble && after.kind === 'animal' && after.species === 'ani_giant_panda' && after.bubbleName === '大熊猫' && !after.dismissed, 'scene dialog not restored as panda: ' + JSON.stringify({ bubble: after.bubble, kind: after.kind, species: after.species, name: after.bubbleName }));
      ok(after.animalPresent && after.exhibitUid && /竹笋库存\s+2\s*份/.test(after.status), 'loaded scene exhibit/animals/status wrong: ' + JSON.stringify({ animalPresent: after.animalPresent, exhibitUid: after.exhibitUid, status: after.status }));
    });

    await test('音效默认静音/开关 aria-pressed 无异常，不污染场景与存档', async () => {
      await nav('more');
      await page.wait(150);
      const before = await evalFn(function () {
        const g = window.ZooApp.game;
        const btn = document.querySelector('[data-act="toggleSound"]');
        return {
          has: !!btn, pressed: btn ? btn.getAttribute('aria-pressed') : null, text: btn ? btn.innerText.trim() : '',
          audioEnabled: !!(window.ZooAudio && window.ZooAudio.isEnabled && window.ZooAudio.isEnabled()),
          stored: localStorage.getItem('zoo_sound'), mutedFlag: !!window.ZooApp.soundMuted,
          cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0
        };
      });
      ok(before.has && before.pressed === 'false' && /已关闭/.test(before.text) && before.audioEnabled === false, 'sound should default off/muted: ' + JSON.stringify(before));
      ok(await page.click('[data-act="toggleSound"]'), 'toggle sound on');
      await page.wait(160);
      const on = await evalFn(function () {
        const btn = document.querySelector('[data-act="toggleSound"]');
        const g = window.ZooApp.game;
        return { pressed: btn ? btn.getAttribute('aria-pressed') : null, text: btn ? btn.innerText.trim() : '', audioEnabled: !!(window.ZooAudio && window.ZooAudio.isEnabled && window.ZooAudio.isEnabled()), stored: localStorage.getItem('zoo_sound'), mutedFlag: !!window.ZooApp.soundMuted, cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, toast: (document.getElementById('toast') || {}).textContent || '' };
      });
      ok(on.pressed === 'true' && /已开启/.test(on.text) && on.audioEnabled === true && on.stored === '1' && on.mutedFlag === false, 'sound toggle on state wrong: ' + JSON.stringify(on));
      ok(/音效已开启/.test(on.toast), 'sound toggle on toast wrong: ' + on.toast);
      ok(await page.click('[data-act="toggleSound"]'), 'toggle sound off');
      await page.wait(160);
      const off = await evalFn(function () {
        const btn = document.querySelector('[data-act="toggleSound"]');
        const g = window.ZooApp.game;
        return { pressed: btn ? btn.getAttribute('aria-pressed') : null, text: btn ? btn.innerText.trim() : '', audioEnabled: !!(window.ZooAudio && window.ZooAudio.isEnabled && window.ZooAudio.isEnabled()), stored: localStorage.getItem('zoo_sound'), mutedFlag: !!window.ZooApp.soundMuted, cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0 };
      });
      ok(off.pressed === 'false' && /已关闭/.test(off.text) && off.audioEnabled === false && off.stored === '0' && off.mutedFlag === true, 'sound toggle off state wrong: ' + JSON.stringify(off));
      ok(off.cash === before.cash && off.stock === before.stock, 'sound toggle changed economy');
      await nav('park');
      await page.wait(160);
      ok(await page.evaluate('window.ZooApp.screen') === 'park' && await page.evaluate('window.ZooApp.mapMode') === 'scene' && await page.visible('#sceneStage') && await page.visible('#sceneDock'), 'scene broken after sound test');
    });

    await test('运行期场景结构刷新：展馆完工/动物到园/游客到园/黄昏，逐字/选中/飘字/chips/scrollY 保持', runtimeSceneTest);

    await test('场景可达文案零内部词/坐标/ID，保留卡价/解锁/福利字段，5 展区计数真实', async () => {
      const bannedRe = /\bWU\b|\bHi_i\b|\bHi\b|\bSA\b|\bM_ad\b|\bticket_price\b|\bentry_cap\b|edu_topic_|RS-|\bani_|\bP1[03]\b|\bT[1-5]\b|[（(]\s*\d+\s*[,，]\s*\d+\s*[)）]|\bS=|minW|S_all|手设|自然容量/;
      const scanCopy = (label, text) => {
        const s = String(text || '');
        const m = s.match(bannedRe);
        ok(!m, label + ' contains internal token "' + (m && m[0]) + '" in: ' + s.slice(Math.max(0, (m && m.index || 0) - 35), (m && m.index || 0) + 55).replace(/\n/g, ' / '));
      };
      await page.setViewport(390, 844);
      await page.reload(1000);
      ok(await page.click('[data-act="newGame"]'), 'copy newGame');
      ok(await page.click('[data-act="confirmNewGame"]'), 'copy confirmNewGame');
      await page.wait(120);
      const fx = await evalFn(function () {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const placed = {};
        const place = (id, x, y) => {
          const chk = E.canPlace(g, id, x, y, 0);
          if (!chk.ok) return { ok: false, id, x, y, reason: chk.reason };
          const r = E.placeBuilding(g, id, x, y, 0);
          if (!r.ok) return { ok: false, id, x, y, reason: r.reason };
          r.building.status = 'done'; r.building.doneAt = 0; r.building.startedAt = 0;
          return { ok: true, uid: r.building.uid };
        };
        for (const [x, y] of [[1,2],[1,3],[1,4],[1,5],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6]]) {
          const r = place('bld_stone_path', x, y);
          if (!r.ok) return { ok: false, step: 'road ' + x + ',' + y, reason: r.reason };
        }
        const specs = [['large','bld_hab_large',2,1],['s1','bld_hab_small',2,4],['s2','bld_hab_small',4,4],['s3','bld_hab_small',6,4],['s4','bld_hab_small',3,7],['snack','bld_snack',7,6]];
        for (const [k, id, x, y] of specs) {
          const r = place(id, x, y);
          if (!r.ok) return { ok: false, step: k, reason: r.reason };
          placed[k] = r.uid;
        }
        return { ok: true, largeUid: placed.large, snackUid: placed.snack, cash: g.cash };
      });
      ok(fx && fx.ok, 'copy fixture failed: ' + JSON.stringify(fx));
      await nav('market');
      await nav('park');
      await page.wait(140);
      const guideState = await evalFn(function () {
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        const status = document.querySelector('#sceneBubbleStatus');
        return {
          kind: d && d.kind, name: document.querySelector('#sceneBubble .bubble-name') ? document.querySelector('#sceneBubble .bubble-name').textContent : '',
          status: status ? status.textContent : '', cards: document.querySelectorAll('#sceneStage [data-scene-exhibit]').length,
          facilities: document.querySelectorAll('#sceneStage .scene-facility').length,
          bubbleText: (document.querySelector('#sceneBubble') || {}).innerText || '', dockText: (document.querySelector('#sceneDock') || {}).innerText || ''
        };
      });
      ok(guideState.kind === 'assistant' && guideState.name.includes('园长小助手'), 'assistant dialog not auto-opened: ' + JSON.stringify({ kind: guideState.kind, name: guideState.name }));
      ok(/展区\s*5\s*个/.test(guideState.status), 'assistant status should report 5 completed exhibits: ' + guideState.status);
      ok(guideState.cards === 4, 'stage should display at most 4 exhibits, got ' + guideState.cards);
      ok(guideState.facilities >= 1, 'facility bar should contain snack facility');
      scanCopy('assistant bubble/dock', guideState.bubbleText + '\n' + guideState.dockText);
      // 展开园区数据与图例
      const legend = await evalFn(function () {
        const d = [...document.querySelectorAll('details.fold-card')].find((x) => /园区数据与图例/.test((x.querySelector('summary') || {}).textContent || ''));
        if (!d) return null;
        if (!d.open) d.querySelector('summary').click();
        return { open: d.open, text: d.innerText };
      });
      ok(legend && legend.open && /图例/.test(legend.text) && /最低福利/.test(legend.text) && /在展物种/.test(legend.text), 'legend not expanded or fields missing: ' + JSON.stringify(legend && { open: legend.open, head: (legend.text || '').slice(0, 80) }));
      scanCopy('园区数据与图例', legend.text);
      // 设施建筑详情：场景设施按钮 → 场景建筑对话 → 查看建筑浮层
      ok(await page.click('#sceneStage .scene-facility'), 'open facility scene dialog');
      await page.wait(100);
      const buildBubble = await evalFn(function () {
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return { kind: d && d.kind, name: (document.querySelector('#sceneBubble .bubble-name') || {}).textContent || '', text: (document.querySelector('#sceneBubble') || {}).innerText || '', dockText: (document.querySelector('#sceneDock') || {}).innerText || '' };
      });
      ok(buildBubble.kind === 'building' && /餐饮店/.test(buildBubble.name), 'facility scene dialog not opened: ' + JSON.stringify({ kind: buildBubble.kind, name: buildBubble.name }));
      scanCopy('facility scene dialog', buildBubble.text + '\n' + buildBubble.dockText);
      ok(await page.click('[data-scene-action="building"]'), 'open facility building modal via chip');
      await page.wait(100);
      const buildModal = await evalFn(function () {
        const m = document.querySelector('#overlay .building-modal');
        return { visible: !!(m && m.getBoundingClientRect().width > 0 && m.getBoundingClientRect().height > 0), text: m ? (m.textContent || '') : '' };
      });
      ok(buildModal.visible && /餐饮店/.test(buildModal.text) && /维护/.test(buildModal.text) && /解锁/.test(buildModal.text), 'facility building detail missing fields: ' + buildModal.text.slice(0, 120));
      scanCopy('设施建筑详情', buildModal.text);
      ok(await page.click('#overlay [data-act="closeOverlay"]'), 'close building modal');
      await page.wait(100);
      // 加入大熊猫 → 场景精灵 → 档案浮层
      await evalFn(function (uid) {
        window.ZooApp.game.animals.push({ uid: 'a_copy_panda', speciesId: 'ani_giant_panda', qty: 1, buildingUid: uid, arrivedAt: 0 });
        window.ZooApp.dirty = true;
        window.ZooApp.lastViewRender = 0;
      }, fx.largeUid);
      await waitUntil(async () => await evalFn(function () { const a = document.querySelector('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); return !!(a && a.getBoundingClientRect().width > 0); }), 2500, 'copy panda sprite');
      ok(await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'), 'open panda scene dialog');
      await page.wait(120);
      const pandaBubble = await evalFn(function () {
        const d = window.ZooApp.scene && window.ZooApp.scene.dialog;
        return { kind: d && d.kind, name: (document.querySelector('#sceneBubble .bubble-name') || {}).textContent || '', text: (document.querySelector('#sceneBubble') || {}).innerText || '', dockText: (document.querySelector('#sceneDock') || {}).innerText || '' };
      });
      ok(pandaBubble.kind === 'animal' && pandaBubble.name === '大熊猫', 'panda scene dialog not opened: ' + JSON.stringify({ kind: pandaBubble.kind, name: pandaBubble.name }));
      scanCopy('大熊猫场景对话', pandaBubble.text + '\n' + pandaBubble.dockText);
      ok(await page.click('[data-scene-action="archive"]'), 'open panda archive from scene');
      await page.wait(120);
      const animalModal = await evalFn(function () {
        const m = document.querySelector('#overlay .animal-detail');
        const modal = document.querySelector('#overlay .modal');
        return { visible: !!(m && m.getBoundingClientRect().width > 0 && m.getBoundingClientRect().height > 0), text: m ? (m.textContent || '') : '', modalText: modal ? (modal.textContent || '') : '' };
      });
      ok(animalModal.visible && /大熊猫/.test(animalModal.modalText) && /卡价/.test(animalModal.text) && /解锁/.test(animalModal.text) && /福利/.test(animalModal.text), 'panda archive missing preserved fields: ' + animalModal.text.slice(0, 120));
      scanCopy('大熊猫动物档案', animalModal.modalText);
      ok(await page.click('#overlay [data-act="closeOverlay"]'), 'close animal detail');
      await page.wait(100);
      ok(await page.evaluate(`!!document.querySelector('#sceneStage') && !!document.querySelector('#sceneDock') && window.ZooApp.screen === 'park'`), 'scene not restored after copy checks');
    });

    // ================= 升级轮 Wave C 新增回归用例 =================
    async function realClick(selector) {
      const pos = await evalFn(function (s) {
        const el = document.querySelector(s);
        if (!el) return { ok: false, missing: true };
        if (el.disabled) return { ok: false, disabled: true };
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        return { ok: !!(hit && (hit === el || el.contains(hit))), x, y, w: r.width, h: r.height };
      }, selector);
      ok(pos && pos.ok, 'realClick target not hittable: ' + selector + ' ' + JSON.stringify(pos));
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y });
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
      await page.wait(180);
    }
    async function pressEscape() {
      await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
      await page.wait(120);
    }
    async function freshStart() {
      await page.setViewport(390, 844);
      await page.evaluate(`(() => { try { if (window.ZooApp) window.ZooApp.game = null; } catch (e) {} localStorage.clear(); })()`);
      await page.reload(1000);
      await page.wait(100);
    }
    async function startFreshGame() {
      ok(await page.click('[data-act="newGame"]'), 'newGame on fresh start');
      ok(await page.click('[data-act="confirmNewGame"]'), 'confirmNewGame');
      await page.wait(150);
      ok((await page.evaluate('window.ZooApp.screen')) === 'park', 'not park after new game');
    }
    async function repaintScene() {
      await page.evaluate(`document.querySelector('#bottomnav [data-act="nav"][data-target="park"]').click()`);
      await page.wait(140);
    }
    const valsOk = (vals, lv) => vals.filter((v) => v.pressed === 'true').length === 1 && vals.some((v) => v.lv === lv && v.pressed === 'true') && vals.every((v) => v.h >= 43.5 && v.w >= 43.5);

    await test('升级·启动封面：像素橱窗/唯一主CTA/无叠字/纯文字回退/三宽无溢出', async () => {
      await freshStart();
      const title = await page.evaluate('document.title');
      ok(/全量完整版/.test(title) && !/VS-0/.test(title), 'cover title=' + title);
      const cover = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const fb = q('.cover-fallback');
        const fbc = fb ? getComputedStyle(fb) : null;
        const specBody = q('.cover-spec-body');
        const cta = q('[data-act="newGame"]');
        const primaries = [...document.querySelectorAll('.start-wrap .btn.primary')].map((x) => x.getAttribute('data-act'));
        const coverRect = R(q('.cover-hero'));
        return {
          bodyText: document.body.innerText, images: [...document.querySelectorAll('.cover img')].map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 })),
          fallbackDisplay: fbc ? fbc.display : '', fallbackVisible: !!(fb && fb.getBoundingClientRect().width > 0 && fb.getBoundingClientRect().height > 0 && fbc.display !== 'none'),
          specOpen: !!q('.cover-spec') && q('.cover-spec').open, specVisible: !!(specBody && specBody.checkVisibility && specBody.checkVisibility()),
          slogan: (q('.cover-slogan') || {}).innerText || '', pills: [...document.querySelectorAll('.cover-pill')].map((x) => x.innerText.trim()),
          primaries, cta: cta ? { text: cta.innerText.trim(), rect: R(cta), visible: cta.getBoundingClientRect().width > 0 && cta.getBoundingClientRect().height > 0 } : null,
          coverRect, innerHeight: window.innerHeight
        };
      });
      ok(!/VS-0/.test(cover.bodyText), 'cover body still has VS-0');
      ok(cover.images.length >= 4 && cover.images.every((x) => x.ok), 'cover imgs not loaded: ' + JSON.stringify(cover.images));
      ok(!cover.fallbackVisible && cover.fallbackDisplay === 'none', 'cover fallback overlay visible: ' + JSON.stringify({ d: cover.fallbackDisplay, v: cover.fallbackVisible }));
      ok(!cover.specOpen && !cover.specVisible, 'spec wall should be folded by default');
      ok(/把一座小小的动物园/.test(cover.slogan) && cover.pills.length === 3, 'cover slogan/pills wrong: ' + JSON.stringify({ sl: cover.slogan, p: cover.pills }));
      ok(cover.primaries.length === 1 && cover.primaries[0] === 'newGame', 'cover primary CTA not unique: ' + JSON.stringify(cover.primaries));
      ok(cover.cta && cover.cta.text.includes('开始新经营') && cover.cta.visible && cover.cta.rect.height >= 43.5, 'cover CTA not visible/44px: ' + JSON.stringify(cover.cta));
      ok(cover.coverRect.bottom <= cover.innerHeight && cover.cta.rect.bottom <= cover.innerHeight, '390 cover CTA not within first screen: ' + JSON.stringify({ coverBottom: cover.coverRect.bottom, ctaBottom: cover.cta.rect.bottom, ih: cover.innerHeight }));
      for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) {
        await page.setViewport(w, h); await page.wait(120);
        const of = await page.overflow();
        ok(!of.overflow, `cover overflow at ${w}x${h}: ` + JSON.stringify(of));
        const cta = await evalFn(function () {
          const el = document.querySelector('[data-act="newGame"]');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { w: r.width, h: r.height, top: r.top, bottom: r.bottom, visible: r.width > 0 && r.height > 0 && Number(getComputedStyle(el).opacity || 1) > 0 };
        });
        ok(cta && cta.visible && cta.h >= 43.5, `cover CTA wrong at ${w}x${h}: ` + JSON.stringify(cta));
      }
      // 纯文字封面：真实保存 pureText 档后回到启动页
      await page.setViewport(390, 844);
      await startFreshGame();
      await nav('manage');
      ok(await page.click('[data-act="setManageTab"][data-tab="settings"]'), 'manage settings tab');
      await page.wait(100);
      ok(await page.click('[data-act="togglePureText"]'), 'toggle pureText on');
      await page.wait(120);
      await nav('more');
      ok(await page.click('[data-act="backToStart"]'), 'backToStart with pureText save');
      await page.wait(200);
      const pure = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const cta = q('[data-act="newGame"]');
        const r = cta ? cta.getBoundingClientRect() : null;
        return {
          screen: window.ZooApp.screen, imgs: document.querySelectorAll('.cover img').length,
          pure: !!q('.cover-pure'), fallback: /\[图位：像素动物园\]/.test((q('.cover-pure') || {}).innerText || ''),
          cta: r ? { w: r.width, h: r.height, visible: r.width > 0 && r.height > 0 } : null,
          overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      });
      ok(pure.screen === 'start' && pure.pure && pure.imgs === 0 && pure.fallback, 'pureText cover fallback wrong: ' + JSON.stringify(pure));
      ok(pure.cta && pure.cta.visible && pure.cta.h >= 43.5 && !pure.overflow, 'pureText cover CTA/overflow wrong: ' + JSON.stringify(pure));
    });

    await test('升级·首屏三步与唯一主行动：蓝图确认/继续原倍速/施工/空馆/在途/缺岗主CTA及旧入口保留', async () => {
      await freshStart();
      await startFreshGame();
      const s1 = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const bar = q('.scene-stagebar');
        const p = q('[data-stage-primary]');
        const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
        const old = {};
        for (const sel of ['[data-act="gotoBuild"]', '[data-act="previewBlueprint"]', '[data-act="gotoMarket"]']) {
          const els = [...document.querySelectorAll(sel)].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && (!e.checkVisibility || e.checkVisibility()); });
          old[sel] = { visible: els.length, defaultVisible: els.filter((e) => !e.closest('details:not([open])')).length, enabled: els.filter((e) => !e.disabled && e.getAttribute('aria-disabled') !== 'true').length };
        }
        const acts = [...document.querySelectorAll('[data-scene-action]')];
        return {
          bar: { visible: bar ? vis(bar) : false, step: bar && bar.getAttribute('data-step'), progress: bar && bar.getAttribute('data-progress'), text: bar ? bar.innerText : '', rect: R(bar) },
          primaryCount: document.querySelectorAll('[data-stage-primary]').length,
          primary: p ? { text: p.innerText.trim(), act: p.getAttribute('data-act'), rect: R(p), visible: vis(p), inViewport: p.getBoundingClientRect().top >= 0 && p.getBoundingClientRect().bottom <= window.innerHeight } : null,
          old, sceneActs: acts.map((x) => x.getAttribute('data-scene-action')), sceneActsVisible: acts.filter(vis).length, sceneActsTotal: acts.length,
          overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      });
      ok(s1.bar.visible && s1.bar.step === '1' && /先铺公共底座/.test(s1.bar.progress || ''), 'default stagebar wrong: ' + JSON.stringify(s1.bar));
      ok(s1.primaryCount === 1 && s1.primary && s1.primary.inViewport && s1.primary.rect.height >= 43.5 && /一键采用 295G 蓝图/.test(s1.primary.text) && s1.primary.act === 'previewBlueprint', 'default stage primary wrong: ' + JSON.stringify(s1.primary));
      ok(s1.old['[data-act="gotoBuild"]'].visible >= 1 && s1.old['[data-act="gotoBuild"]'].defaultVisible >= 1 && s1.old['[data-act="gotoBuild"]'].enabled >= 1, 'gotoBuild not default visible/clickable: ' + JSON.stringify(s1.old));
      ok(s1.old['[data-act="previewBlueprint"]'].enabled >= 1 && s1.old['[data-act="gotoMarket"]'].visible >= 1 && s1.old['[data-act="gotoMarket"]'].defaultVisible >= 1 && s1.old['[data-act="gotoMarket"]'].enabled >= 1, 'old blueprint/market entries not default visible: ' + JSON.stringify(s1.old));
      ok(['primary', 'blueprint', 'build', 'market', 'codex'].every((a) => s1.sceneActs.includes(a)) && s1.sceneActsVisible === s1.sceneActsTotal, 'old scene action chips missing/hidden: ' + JSON.stringify({ acts: s1.sceneActs, v: s1.sceneActsVisible, t: s1.sceneActsTotal }));
      ok(!s1.overflow, 'scene overflow at 390');
      await page.setViewport(320, 568); await page.wait(160);
      const s320 = await evalFn(function () {
        const p = document.querySelector('[data-stage-primary]'); const r = p.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, height: r.height, width: r.width, inViewport: r.top >= 0 && r.bottom <= window.innerHeight, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(s320.inViewport && s320.height >= 43.5 && !s320.overflow, '320 default stage primary not first-screen/44: ' + JSON.stringify(s320));
      // 点击蓝图主 CTA → 原确认弹窗 → 确认扣 295G、暂停态主 CTA 变继续原倍速
      const cash0 = await page.evaluate('window.ZooApp.game.cash');
      await realClick('[data-stage-primary]');
      await page.wait(100);
      const bpModal = await evalFn(function () {
        return { overlay: !!document.querySelector('.modal-backdrop'), title: (document.querySelector('#modalTitle') || {}).innerText || '', confirm: !!document.querySelector('[data-act="confirmBlueprint"]'), cash: window.ZooApp.game.cash, adopted: !!(window.ZooApp.game.ui && window.ZooApp.game.ui.blueprintAdopted) };
      });
      ok(bpModal.overlay && /采用 295G 推荐蓝图/.test(bpModal.title) && bpModal.confirm && bpModal.cash === cash0 && !bpModal.adopted, 'blueprint confirm modal wrong: ' + JSON.stringify(bpModal));
      ok(await page.click('[data-act="confirmBlueprint"]'), 'confirm blueprint');
      await page.wait(180);
      const afterBp = await evalFn(function () {
        const g = window.ZooApp.game, q = (s) => document.querySelector(s);
        const p = q('[data-stage-primary]'); const pr = p ? p.getBoundingClientRect() : null;
        return {
          cash: g.cash, paused: g.paused, adopted: !!(g.ui && g.ui.blueprintAdopted), staff: g.staff.length,
          step: q('.scene-stagebar') && q('.scene-stagebar').getAttribute('data-step'), progress: q('.scene-stagebar') && q('.scene-stagebar').getAttribute('data-progress'), text: q('.scene-stagebar') ? q('.scene-stagebar').innerText : '',
          primaryCount: document.querySelectorAll('[data-stage-primary]').length,
          primary: p ? { text: p.innerText.trim(), act: p.getAttribute('data-act'), h: pr.height, top: pr.top, bottom: pr.bottom, inViewport: pr.top >= 0 && pr.bottom <= window.innerHeight } : null,
          overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      });
      ok(afterBp.cash === cash0 - 295 && afterBp.adopted && afterBp.staff === 0 && afterBp.paused === true, 'blueprint result/economy/staff wrong: ' + JSON.stringify(afterBp));
      ok(afterBp.step === '2' && /建第一座展馆/.test(afterBp.progress || '') && /接收员工/.test(afterBp.text) && /不会自动招/.test(afterBp.text), 'stage2 progress/receive hint wrong: ' + JSON.stringify({ step: afterBp.step, progress: afterBp.progress, text: afterBp.text }));
      ok(afterBp.primaryCount === 1 && afterBp.primary && /继续原倍速/.test(afterBp.primary.text) && afterBp.primary.act === 'resume' && afterBp.primary.inViewport && afterBp.primary.h >= 43.5 && !afterBp.overflow, '320 paused resume primary wrong: ' + JSON.stringify(afterBp.primary));
      await realClick('[data-stage-primary]');
      await page.wait(120);
      ok((await page.evaluate('window.ZooApp.game.paused')) === false, 'resume primary did not resume');
      const runPrimary = await evalFn(function () { const p = document.querySelector('[data-stage-primary]'); return { act: p && p.getAttribute('data-act'), text: p ? p.innerText.trim() : '' }; });
      ok(runPrimary.act === 'gotoBuild' && /去建造/.test(runPrimary.text), 'running stage2 primary should be gotoBuild: ' + JSON.stringify(runPrimary));
      await page.evaluate(`document.querySelector('#topbar [data-act="setSpeed"][data-speed="0"]').click()`); await page.wait(100);
      ok(await page.evaluate('window.ZooApp.game.paused === true'), 'pause before fixture');
      // 施工中状态：真实建造并校验主 CTA/施工卡
      const buildFx = await evalFn(function () {
        const g = window.ZooApp.game, E = window.ZooEngine;
        for (let y = 1; y <= 8; y++) for (let x = 1; x <= 8; x++) {
          const chk = E.canPlace(g, 'bld_hab_small', x, y, 0);
          if (!chk.ok) continue;
          const r = E.placeBuilding(g, 'bld_hab_small', x, y, 0);
          if (r.ok) return { ok: true, uid: r.building.uid, status: r.building.status, x, y };
        }
        return { ok: false };
      });
      ok(buildFx.ok && buildFx.status === 'building', 'place building for construction state failed: ' + JSON.stringify(buildFx));
      await repaintScene();
      const construction = await evalFn(function () {
        const q = (s) => document.querySelector(s); const p = q('[data-stage-primary]'); const r = p ? p.getBoundingClientRect() : null; const card = q('[data-progress-card="build"]'); const cr = card ? card.getBoundingClientRect() : null;
        return { step: q('.scene-stagebar') && q('.scene-stagebar').getAttribute('data-step'), progress: q('.scene-stagebar') && q('.scene-stagebar').getAttribute('data-progress'), hint: q('.scene-stagebar') ? q('.scene-stagebar').innerText : '', primary: p ? { act: p.getAttribute('data-act'), text: p.innerText.trim(), inViewport: r.top >= 0 && r.bottom <= window.innerHeight, h: r.height } : null, card: card ? { visible: cr.width > 0 && cr.height > 0, text: card.innerText, act: card.getAttribute('data-act') } : null, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(construction.step === '2' && /展馆施工中/.test(construction.progress || '') && /接收员工/.test(construction.hint), 'construction stagebar wrong: ' + JSON.stringify({ step: construction.step, progress: construction.progress, hint: construction.hint }));
      ok(construction.primary && /继续原倍速/.test(construction.primary.text) && construction.primary.act === 'resume' && construction.primary.inViewport && construction.primary.h >= 43.5, 'construction primary wrong: ' + JSON.stringify(construction.primary));
      ok(construction.card && construction.card.visible && /施工中/.test(construction.card.text) && /还剩/.test(construction.card.text) && /预计/.test(construction.card.text) && construction.card.act === 'gotoBuild' && !construction.overflow, 'construction progress card wrong: ' + JSON.stringify(construction.card));
      // 完工空馆状态：主 CTA 去市场
      await evalFn(function (uid) { const g = window.ZooApp.game; const b = g.buildings.find((x) => x.uid === uid); b.status = 'done'; b.doneAt = 0; b.startedAt = 0; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; }, buildFx.uid);
      await repaintScene();
      const empty = await evalFn(function () {
        const p = document.querySelector('[data-stage-primary]'); const r = p ? p.getBoundingClientRect() : null; const bar = document.querySelector('.scene-stagebar');
        return { step: bar && bar.getAttribute('data-step'), progress: bar && bar.getAttribute('data-progress'), primary: p ? { act: p.getAttribute('data-act'), text: p.innerText.trim(), inViewport: r.top >= 0 && r.bottom <= window.innerHeight, h: r.height } : null };
      });
      ok(empty.step === '3' && /选住户/.test(empty.progress || '') && empty.primary && /去市场/.test(empty.primary.text) && empty.primary.act === 'gotoMarket' && empty.primary.inViewport && empty.primary.h >= 43.5, 'empty exhibit primary wrong: ' + JSON.stringify(empty));
      // 在途订单状态：招清洁工后真实下单，主 CTA 看订单 + 在途卡
      const orderFx = await evalFn(function (uid) {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const h = E.hireStaff(g, 'wrk_cleaner');
        const o = E.placeOrder(g, 'ani_alpaca', 2, uid);
        return { hire: h.ok, order: o.ok, reason: o.reason || '', cash: g.cash };
      }, buildFx.uid);
      ok(orderFx.hire && orderFx.order, 'order fixture failed: ' + JSON.stringify(orderFx));
      await repaintScene();
      const transit = await evalFn(function () {
        const p = document.querySelector('[data-stage-primary]'); const r = p ? p.getBoundingClientRect() : null; const card = document.querySelector('[data-progress-card="order"]'); const cr = card ? card.getBoundingClientRect() : null; const bar = document.querySelector('.scene-stagebar');
        return { step: bar && bar.getAttribute('data-step'), progress: bar && bar.getAttribute('data-progress'), primary: p ? { act: p.getAttribute('data-act'), text: p.innerText.trim(), inViewport: r.top >= 0 && r.bottom <= window.innerHeight } : null, card: card ? { visible: cr.width > 0 && cr.height > 0, text: card.innerText, act: card.getAttribute('data-act') } : null, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(transit.step === '3' && transit.primary && /看订单/.test(transit.primary.text) && transit.primary.act === 'gotoOrders' && transit.primary.inViewport, 'order transit primary wrong: ' + JSON.stringify(transit.primary));
      ok(transit.card && transit.card.visible && /羊驼/.test(transit.card.text) && /在途/.test(transit.card.text) && /还剩/.test(transit.card.text) && /预计/.test(transit.card.text) && transit.card.act === 'gotoOrders' && !transit.overflow, 'order transit card wrong: ' + JSON.stringify(transit.card));
      // 缺岗状态：有在展动物但缺饲养员/兽医 → 去员工页
      await evalFn(function (uid) { const g = window.ZooApp.game; g.animals.push({ uid: 'a_upg_step', speciesId: 'ani_alpaca', qty: 2, buildingUid: uid, arrivedAt: g.totalMin }); window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; }, buildFx.uid);
      await repaintScene();
      const needStaff = await evalFn(function () { const p = document.querySelector('[data-stage-primary]'); return p ? { act: p.getAttribute('data-act'), text: p.innerText.trim() } : null; });
      ok(needStaff && needStaff.act === 'gotoStaff' && /去员工页/.test(needStaff.text), 'need staff primary wrong: ' + JSON.stringify(needStaff));
      await evalFn(function () { const g = window.ZooApp.game; g.stats.firstVisitorAt = g.totalMin; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await repaintScene();
      const doneState = await evalFn(function () { const bar = document.querySelector('.scene-stagebar'); return { done: bar && bar.classList.contains('done'), text: bar ? bar.innerText : '', primary: document.querySelectorAll('[data-stage-primary]').length }; });
      ok(doneState.done && /开园啦/.test(doneState.text) && doneState.primary === 0, 'first visitor done stage summary wrong: ' + JSON.stringify(doneState));
      await page.setViewport(390, 844);
    });

    await test('升级·声音控制中心与BGM生命周期：默认静音/单实例/分控/持久化/降级', async () => {
      const sidWrap = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__ctxCount=0;(function(){var O=window.AudioContext;if(O){var W=function(){window.__ctxCount++;return new O();};W.prototype=O.prototype;window.AudioContext=W;}})();` });
      let sidNoCtx = null;
      try {
        await freshStart();
        await startFreshGame();
        await nav('more');
        await page.wait(160);
        const def = await evalFn(function () {
          const A = window.ZooAudio, q = (s) => document.querySelector(s);
          const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
          const card = q('#soundCard'), sound = q('[data-act="toggleSound"]'), bgm = q('[data-act="toggleBgm"]'), sfx = q('[data-act="toggleSfx"]');
          const vols = [...document.querySelectorAll('#soundCard .sound-vol-seg button')];
          return {
            ctxCount: window.__ctxCount, state: A.getState(), debug: A.debugState(),
            stored: { s: localStorage.getItem('zoo_sound'), b: localStorage.getItem('zoo_bgm'), f: localStorage.getItem('zoo_sfx'), bv: localStorage.getItem('zoo_bgm_vol'), fv: localStorage.getItem('zoo_sfx_vol') },
            card: card ? { visible: card.getBoundingClientRect().width > 0, top: R(card).top, bottom: R(card).bottom } : null,
            innerHeight: window.innerHeight, overflow: document.documentElement.scrollWidth > window.innerWidth,
            sound: sound ? { text: sound.innerText.trim(), pressed: sound.getAttribute('aria-pressed'), disabled: sound.disabled, rect: R(sound) } : null,
            bgm: bgm ? { text: bgm.innerText.trim(), pressed: bgm.getAttribute('aria-pressed'), disabled: bgm.disabled, desc: bgm.getAttribute('aria-describedby') } : null,
            sfx: sfx ? { text: sfx.innerText.trim(), pressed: sfx.getAttribute('aria-pressed'), disabled: sfx.disabled } : null,
            lockText: (q('#soundLockReason') || {}).innerText || '', lockVisible: !!(q('#soundLockReason') && q('#soundLockReason').checkVisibility && q('#soundLockReason').checkVisibility()),
            vols: vols.map((b) => ({ act: b.getAttribute('data-act'), level: b.getAttribute('data-level'), pressed: b.getAttribute('aria-pressed'), disabled: b.disabled, rect: R(b) }))
          };
        });
        ok(def.ctxCount === 0 && def.state.enabled === false && def.state.ctxState === 'none' && def.state.bgmPlaying === false && def.debug.gestureSeen === false, 'default audio not muted/no-ctx: ' + JSON.stringify({ ctx: def.ctxCount, st: def.state, g: def.debug.gestureSeen }));
        ok(def.state.bgmEnabled === true && def.state.sfxEnabled === true && def.state.bgmVolume === 55 && def.state.sfxVolume === 75, 'default audio prefs wrong: ' + JSON.stringify(def.state));
        ok(def.stored.s == null && def.stored.b == null && def.stored.f == null && def.stored.bv == null && def.stored.fv == null, 'default audio wrote storage: ' + JSON.stringify(def.stored));
        ok(def.card && def.card.visible && def.card.top >= 0 && def.card.bottom <= def.innerHeight && def.sound && def.sound.rect.height >= 43.5 && !def.overflow, 'more sound card not first-screen/44: ' + JSON.stringify({ card: def.card, sound: def.sound, ih: def.innerHeight }));
        ok(def.sound.text.includes('已关闭') && def.sound.pressed === 'false' && def.sound.disabled === false, 'default toggleSound wrong: ' + JSON.stringify(def.sound));
        ok(def.bgm.disabled && def.bgm.pressed === 'true' && def.bgm.desc === 'soundLockReason' && def.sfx.disabled && def.sfx.pressed === 'true', 'default sub toggles should be disabled prefs-on: ' + JSON.stringify({ bgm: def.bgm, sfx: def.sfx }));
        ok(/先开启.*总开关/.test(def.lockText) && def.lockVisible, 'default lock reason missing: ' + JSON.stringify({ t: def.lockText, v: def.lockVisible }));
        ok(def.vols.length === 6 && def.vols.every((b) => b.disabled && b.rect.height >= 43.5 && b.rect.width >= 43.5), 'volume buttons disabled/44 wrong: ' + JSON.stringify(def.vols.map((b) => ({ w: b.rect.width, h: b.rect.height, d: b.disabled }))));
        ok(def.vols.filter((b) => b.pressed === 'true').map((b) => b.act + ':' + b.level).sort().join(',') === 'setBgmVol:mid,setSfxVol:mid', 'default selected volumes not mid: ' + JSON.stringify(def.vols));
        // 记录 play 调用，真实鼠标点击总开关
        await evalFn(function () { window.__playCalls = []; const A = window.ZooAudio; const orig = A.play.bind(A); A.play = function (n) { const r = orig(n); window.__playCalls.push({ n, r }); return r; }; });
        await realClick('[data-act="toggleSound"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.ctxState === 'running' && s.bgmPlaying === true && window.__ctxCount === 1; }), 1500, 'audio start on real click');
        const on = await evalFn(function () {
          const A = window.ZooAudio, q = (s) => document.querySelector(s);
          return { ctxCount: window.__ctxCount, state: A.getState(), debug: A.debugState(), stored: { s: localStorage.getItem('zoo_sound'), b: localStorage.getItem('zoo_bgm'), f: localStorage.getItem('zoo_sfx') }, plays: window.__playCalls.slice(), soundPressed: q('[data-act="toggleSound"]').getAttribute('aria-pressed'), soundText: q('[data-act="toggleSound"]').innerText.trim(), toast: (q('#toast') || {}).textContent || '', bgmDisabled: q('[data-act="toggleBgm"]').disabled, sfxDisabled: q('[data-act="toggleSfx"]').disabled, lockVisible: !!(q('#soundLockReason') && q('#soundLockReason').checkVisibility && q('#soundLockReason').checkVisibility()) };
        });
        ok(on.ctxCount === 1 && on.state.enabled && on.state.ctxState === 'running' && on.state.bgmPlaying && on.debug.gestureSeen, 'audio on state wrong: ' + JSON.stringify({ c: on.ctxCount, s: on.state, g: on.debug.gestureSeen }));
        ok(on.debug.bgmNodes > 0 && on.debug.bgmNodes <= 80 && on.debug.bgmTimer === true, 'BGM scheduler/nodes not started/bounded: ' + JSON.stringify({ n: on.debug.bgmNodes, t: on.debug.bgmTimer }));
        ok(on.stored.s === '1' && on.soundPressed === 'true' && on.soundText.includes('已开启'), 'sound on UI/storage wrong: ' + JSON.stringify({ s: on.stored.s, p: on.soundPressed, t: on.soundText }));
        ok(on.plays.some((p) => p.n === 'tap' && p.r === true) && /音效已开启/.test(on.toast), 'first tap/sound toast missing: ' + JSON.stringify({ pays: on.plays, toast: on.toast }));
        ok(!on.bgmDisabled && !on.sfxDisabled && !on.lockVisible, 'sub controls not unlocked after sound on');
        // BGM off/on 停调度且单实例
        ok(await page.click('[data-act="toggleBgm"]'), 'toggle BGM off'); await page.wait(140);
        const boff = await evalFn(function () { const A = window.ZooAudio, b = document.querySelector('[data-act="toggleBgm"]'); return { s: A.getState(), d: A.debugState(), pressed: b.getAttribute('aria-pressed'), text: b.innerText.trim(), stored: localStorage.getItem('zoo_bgm'), ctx: window.__ctxCount }; });
        ok(boff.s.bgmEnabled === false && boff.s.bgmPlaying === false && boff.d.bgmNodes === 0 && boff.d.bgmTimer === false && boff.stored === '0' && boff.pressed === 'false' && boff.text.includes('已关闭') && boff.ctx === 1, 'BGM off did not stop/cleanup: ' + JSON.stringify(boff));
        ok(await page.click('[data-act="toggleBgm"]'), 'toggle BGM on');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); const d = window.ZooAudio.debugState(); return s.bgmEnabled && s.bgmPlaying && d.bgmTimer && d.bgmNodes > 0; }), 1200, 'BGM restart');
        const bon = await evalFn(function () { const A = window.ZooAudio, b = document.querySelector('[data-act="toggleBgm"]'); return { s: A.getState(), d: A.debugState(), pressed: b.getAttribute('aria-pressed'), stored: localStorage.getItem('zoo_bgm'), ctx: window.__ctxCount }; });
        ok(bon.pressed === 'true' && bon.stored === '1' && bon.d.bgmNodes <= 80 && bon.ctx === 1, 'BGM on state wrong: ' + JSON.stringify({ p: bon.pressed, st: bon.stored, n: bon.d.bgmNodes, c: bon.ctx }));
        // SFX off/on + play 返回 false
        ok(await page.click('[data-act="toggleSfx"]'), 'toggle SFX off'); await page.wait(100);
        const soff = await evalFn(function () { const A = window.ZooAudio, b = document.querySelector('[data-act="toggleSfx"]'); return { s: A.getState(), pressed: b.getAttribute('aria-pressed'), text: b.innerText.trim(), stored: localStorage.getItem('zoo_sfx'), play: A.play('greet') }; });
        ok(soff.s.sfxEnabled === false && soff.pressed === 'false' && soff.text.includes('已关闭') && soff.stored === '0' && soff.play === false, 'SFX off wrong: ' + JSON.stringify(soff));
        ok(await page.click('[data-act="toggleSfx"]'), 'toggle SFX on'); await page.wait(100);
        const son = await evalFn(function () { const A = window.ZooAudio, b = document.querySelector('[data-act="toggleSfx"]'); return { s: A.getState(), pressed: b.getAttribute('aria-pressed'), stored: localStorage.getItem('zoo_sfx') }; });
        ok(son.s.sfxEnabled === true && son.pressed === 'true' && son.stored === '1', 'SFX on wrong: ' + JSON.stringify(son));
        // 音量低/中/高按钮 ≥44 与持久化
        for (const [act, lv, key, expect] of [['setBgmVol', 'low', 'zoo_bgm_vol', '30'], ['setBgmVol', 'high', 'zoo_bgm_vol', '80'], ['setSfxVol', 'low', 'zoo_sfx_vol', '45'], ['setSfxVol', 'high', 'zoo_sfx_vol', '95']]) {
          ok(await page.click(`[data-act="${act}"][data-level="${lv}"]`), `click ${act} ${lv}`);
          await page.wait(80);
          const vr = await evalFn(function (a) {
            const A = window.ZooAudio, b = document.querySelector(`[data-act="${a.act}"][data-level="${a.lv}"]`); const r = b.getBoundingClientRect();
            const vals = [...document.querySelectorAll(`#soundCard .sound-vol-seg button[data-act="${a.act}"]`)].map((x) => ({ lv: x.getAttribute('data-level'), pressed: x.getAttribute('aria-pressed'), h: x.getBoundingClientRect().height, w: x.getBoundingClientRect().width }));
            return { bgm: A.getBgmVolume(), sfx: A.getSfxVolume(), stored: localStorage.getItem(a.key), pressed: b.getAttribute('aria-pressed'), h: r.height, w: r.width, vals };
          }, { act, lv, key });
          ok(vr.pressed === 'true' && vr.stored === expect && vr.h >= 43.5 && vr.w >= 43.5, `volume ${act}/${lv} state/size wrong: ` + JSON.stringify(vr));
          ok(valsOk(vr.vals, lv), `volume aria pressed not exclusive for ${act}/${lv}: ` + JSON.stringify(vr.vals));
          if (act === 'setBgmVol') ok(String(vr.bgm) === expect, 'getBgmVolume mismatch'); else ok(String(vr.sfx) === expect, 'getSfxVolume mismatch');
        }
        ok(await page.click('[data-act="setBgmVol"][data-level="low"]'), 'set final BGM volume low'); await page.wait(80);
        ok((await page.evaluate('window.ZooAudio.getBgmVolume()')) === 30, 'final BGM volume not 30');
        // 切页/pause 的 mood 调用不报错
        await nav('park'); await page.wait(140);
        const moodParkPaused = await evalFn(function () { return window.ZooAudio.getState().moodDuck; });
        ok(Math.abs(moodParkPaused - 0.45) < 0.06, 'park paused moodDuck wrong: ' + moodParkPaused);
        await page.evaluate(`document.querySelector('#topbar [data-act="setSpeed"][data-speed="4"]').click()`); await page.wait(120);
        ok((await page.evaluate('window.ZooApp.game.paused')) === false, 'speed4 failed during sound test');
        const moodParkRun = await evalFn(function () { return window.ZooAudio.getState().moodDuck; });
        ok(Math.abs(moodParkRun - 1) < 0.06, 'park running moodDuck wrong: ' + moodParkRun);
        await nav('more'); await page.wait(120);
        const moodMore = await evalFn(function () { const A = window.ZooAudio; const d = A.getState().moodDuck; const r1 = A.setMood({ screen: 'park', paused: false, overlay: false }); const r2 = A.setSceneMood({ screen: 'more', paused: false, overlay: false }); return { d, r1, r2 }; });
        ok(Math.abs(moodMore.d - 0.55) < 0.06 && Math.abs(moodMore.r1 - 1) < 0.06 && Math.abs(moodMore.r2 - 0.55) < 0.06, 'mood/setSceneMood wrong: ' + JSON.stringify(moodMore));
        // 总开关关闭：释放调度/挂起 + 子控件禁用
        await realClick('[data-act="toggleSound"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.enabled === false && s.ctxState === 'suspended' && s.bgmPlaying === false; }), 1200, 'sound off suspend');
        const off = await evalFn(function () { const A = window.ZooAudio, q = (s) => document.querySelector(s); return { s: A.getState(), d: A.debugState(), stored: { s: localStorage.getItem('zoo_sound'), b: localStorage.getItem('zoo_bgm'), f: localStorage.getItem('zoo_sfx'), bv: localStorage.getItem('zoo_bgm_vol'), fv: localStorage.getItem('zoo_sfx_vol') }, ctx: window.__ctxCount, pressed: q('[data-act="toggleSound"]').getAttribute('aria-pressed'), bgmDisabled: q('[data-act="toggleBgm"]').disabled, lockVisible: !!(q('#soundLockReason') && q('#soundLockReason').checkVisibility && q('#soundLockReason').checkVisibility()) }; });
        ok(off.s.enabled === false && off.s.ctxState === 'suspended' && off.s.bgmPlaying === false && off.d.bgmNodes === 0 && off.d.bgmTimer === false && off.ctx === 1, 'sound off leak/state wrong: ' + JSON.stringify({ c: off.ctx, s: off.s, n: off.d.bgmNodes }));
        ok(off.stored.s === '0' && off.stored.b === '1' && off.stored.f === '1' && off.stored.bv === '30' && off.stored.fv === '95' && off.pressed === 'false' && off.bgmDisabled && off.lockVisible, 'sound off prefs/UI wrong: ' + JSON.stringify(off));
        // 再次开启后刷新：偏好保留、加载不自动建 ctx、首次真实手势后恢复单实例
        await realClick('[data-act="toggleSound"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.enabled && s.ctxState === 'running' && s.bgmPlaying === true; }), 1200, 'sound re-enable');
        ok((await page.evaluate('window.__ctxCount')) === 1, 'context duplicated after multiple toggles');
        await page.reload(1000);
        await page.wait(250);
        const reloaded = await evalFn(function () { const A = window.ZooAudio; return { ctxCount: window.__ctxCount, state: A.getState(), debug: A.debugState(), stored: { s: localStorage.getItem('zoo_sound'), b: localStorage.getItem('zoo_bgm'), f: localStorage.getItem('zoo_sfx'), bv: localStorage.getItem('zoo_bgm_vol'), fv: localStorage.getItem('zoo_sfx_vol') }, title: document.title }; });
        ok(reloaded.ctxCount === 0 && reloaded.state.enabled === true && reloaded.state.ctxState === 'none' && reloaded.state.bgmPlaying === false && reloaded.debug.gestureSeen === false, 'reload auto-created audio ctx: ' + JSON.stringify({ c: reloaded.ctxCount, s: reloaded.state, g: reloaded.debug.gestureSeen }));
        ok(reloaded.state.bgmEnabled && reloaded.state.sfxEnabled && reloaded.state.bgmVolume === 30 && reloaded.state.sfxVolume === 95 && reloaded.stored.s === '1' && reloaded.stored.bv === '30' && reloaded.stored.fv === '95', 'reload prefs not preserved: ' + JSON.stringify({ s: reloaded.state, st: reloaded.stored }));
        await page.wait(450);
        ok((await page.evaluate('window.__ctxCount')) === 0, 'audio ctx created during idle after reload');
        // 首次真实手势（真实点击自动档继续）后恢复上下文/BGM
        await realClick('[data-act="loadSlot"][data-slot="auto"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.ctxState === 'running' && s.bgmPlaying === true && window.__ctxCount === 1; }), 1500, 'gesture after reload start audio');
        ok((await page.evaluate('window.ZooApp.screen')) === 'park', 'loadSlot auto after reload failed');
        await nav('more'); await page.wait(120);
        const prefUi = await evalFn(function () { const q = (s) => document.querySelector(s); const sel = [...document.querySelectorAll('#soundCard .sound-vol-seg button[aria-pressed="true"]')].map((b) => b.getAttribute('data-act') + ':' + b.getAttribute('data-level')).sort().join(','); return { sound: q('[data-act="toggleSound"]').getAttribute('aria-pressed'), bgm: q('[data-act="toggleBgm"]').getAttribute('aria-pressed'), sfx: q('[data-act="toggleSfx"]').getAttribute('aria-pressed'), sel, bgmDisabled: q('[data-act="toggleBgm"]').disabled }; });
        ok(prefUi.sound === 'true' && prefUi.bgm === 'true' && prefUi.sfx === 'true' && prefUi.sel === 'setBgmVol:low,setSfxVol:high' && !prefUi.bgmDisabled, 'reload prefs UI mismatch: ' + JSON.stringify(prefUi));
        // 降级 1：audio.js 缺失（运行期模拟）
        await evalFn(function () { window.__origZooAudio = window.ZooAudio; window.ZooAudio = undefined; document.querySelector('#bottomnav [data-act="nav"][data-target="more"]').click(); });
        await page.wait(180);
        const noModule = await evalFn(function () { const q = (s) => document.querySelector(s); const card = q('#soundCard'), btn = q('[data-act="toggleSound"]'); return { card: !!card, text: card ? card.innerText : '', btnDisabled: !!(btn && btn.disabled), lockText: (q('#soundLockReason') || {}).innerText || '' }; });
        ok(noModule.card && /当前环境不支持声音/.test(noModule.text) && noModule.btnDisabled && /当前环境不支持声音/.test(noModule.lockText), 'audio.js missing degrade UI wrong: ' + JSON.stringify(noModule));
        ok((await page.click('[data-act="toggleSound"]')) === false, 'disabled sound button clickable in degrade');
        await evalFn(function () { window.ZooAudio = window.__origZooAudio; });
        // 降级 2：AudioContext 不可用（加载前注入）
        sidNoCtx = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{Object.defineProperty(window,'AudioContext',{value:undefined,configurable:true});Object.defineProperty(window,'webkitAudioContext',{value:undefined,configurable:true});}catch(e){}` });
        await page.reload(1000);
        await waitUntil(async () => await page.evaluate(`!!document.querySelector('[data-act="loadSlot"][data-slot="auto"]')`), 3000, 'degrade2 auto slot');
        ok(await page.click('[data-act="loadSlot"][data-slot="auto"]'), 'degrade2 load auto');
        await page.wait(200);
        await waitUntil(async () => await page.evaluate(`window.ZooApp.screen === 'park' && !!document.querySelector('#bottomnav [data-act="nav"][data-target="more"]')`), 3000, 'degrade2 park/nav');
        await nav('more');
        const noCtx = await evalFn(function () { const A = window.ZooAudio, q = (s) => document.querySelector(s); const card = q('#soundCard'), btn = q('[data-act="toggleSound"]'); return { supported: A.isSupported(), set: A.setEnabled(true), play: A.play('tap'), state: A.getState(), card: !!card, text: card ? card.innerText : '', btnDisabled: !!(btn && btn.disabled), lockText: (q('#soundLockReason') || {}).innerText || '', lockVisible: !!(q('#soundLockReason') && q('#soundLockReason').checkVisibility && q('#soundLockReason').checkVisibility()) }; });
        ok(noCtx.supported === false && noCtx.set === false && noCtx.play === false && noCtx.state.enabled === false && noCtx.state.ctxState === 'none' && noCtx.card && /当前环境不支持声音/.test(noCtx.text) && noCtx.btnDisabled && /当前环境不支持声音/.test(noCtx.lockText) && noCtx.lockVisible, 'AudioContext unavailable degrade wrong: ' + JSON.stringify(noCtx));
      } finally {
        if (sidNoCtx) { try { await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: sidNoCtx.identifier }); } catch (e) {} }
        try { await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: sidWrap.identifier }); } catch (e) {}
      }
    });

    await test('升级·页面骨架/返回/过渡/弹层焦点与强制确认/快速切换稳定', async () => {
      await freshStart();
      await startFreshGame();
      const fx = await evalFn(function () {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const place = (id, x, y) => { const chk = E.canPlace(g, id, x, y, 0); if (!chk.ok) return { ok: false, id, x, y, reason: chk.reason }; const r = E.placeBuilding(g, id, x, y, 0); if (!r.ok) return { ok: false, id, x, y, reason: r.reason }; return { ok: true, uid: r.building.uid, b: r.building }; };
        for (const [x, y] of [[1, 2], [1, 3], [1, 4], [2, 4], [3, 4]]) { const r = place('bld_stone_path', x, y); if (!r.ok) return { ok: false, step: 'road', reason: r.reason }; }
        let r = place('bld_hab_small', 2, 1); if (!r.ok) return { ok: false, step: 'hab', reason: r.reason };
        r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
        const habUid = r.uid;
        r = place('bld_snack', 2, 3); if (!r.ok) return { ok: false, step: 'snack', reason: r.reason };
        r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
        g.animals.push({ uid: 'a_upg4', speciesId: 'ani_alpaca', qty: 2, buildingUid: habUid, arrivedAt: g.totalMin });
        return { ok: true, habUid, snackUid: r.uid };
      });
      ok(fx && fx.ok, 'header fixture failed: ' + JSON.stringify(fx));
      await repaintScene();
      await waitUntil(async () => await evalFn(function () { const a = document.querySelector('[data-scene-animal][data-species="ani_alpaca"]'); return !!(a && a.getBoundingClientRect().width > 0); }), 2500, 'header alpaca sprite');
      ok(await page.click('[data-scene-animal][data-species="ani_alpaca"]'), 'open alpaca dialog');
      await page.wait(100);
      const beforeCare = await evalFn(function () { const d = window.ZooApp.scene.dialog; return { kind: d && d.kind, species: d && d.speciesId, name: (document.querySelector('#sceneBubble .bubble-name') || {}).innerText || '' }; });
      ok(beforeCare.kind === 'animal' && beforeCare.species === 'ani_alpaca', 'alpaca dialog not open: ' + JSON.stringify(beforeCare));
      // 场景照护 → 员工 → 返回场景并恢复动物对话
      ok(await page.click('[data-scene-action="care"]'), 'scene care chip');
      await page.wait(220);
      const staffFromScene = await evalFn(function () { const b = document.querySelector('#view .page-back'); const r = b ? b.getBoundingClientRect() : null; return { screen: window.ZooApp.screen, back: b ? b.innerText.trim() : '', h: r ? r.height : 0, w: r ? r.width : 0, visible: !!(r && r.width > 0 && r.height > 0) }; });
      ok(staffFromScene.screen === 'staff' && staffFromScene.visible && /场景\/动物/.test(staffFromScene.back) && staffFromScene.h >= 43.5 && staffFromScene.w >= 43.5, 'staff from scene header wrong: ' + JSON.stringify(staffFromScene));
      ok(await page.click('[data-act="backToPark"]'), 'back to park from staff');
      await page.wait(220);
      const backScene = await evalFn(function () { const d = window.ZooApp.scene.dialog; return { screen: window.ZooApp.screen, map: window.ZooApp.mapMode, bubble: !!document.querySelector('#sceneBubble'), kind: d && d.kind, species: d && d.speciesId, name: (document.querySelector('#sceneBubble .bubble-name') || {}).innerText || '' }; });
      ok(backScene.screen === 'park' && backScene.map === 'scene' && backScene.bubble && backScene.kind === 'animal' && backScene.species === 'ani_alpaca' && /羊驼/.test(backScene.name), 'return from staff did not restore scene dialog: ' + JSON.stringify(backScene));
      // 更多 → 员工 → 返回更多；根页无返回 / 子页 44px 返回
      await nav('more');
      const moreNoBack = await page.evaluate(`!document.querySelector('#view .page-back')`);
      ok(moreNoBack, 'more root should not have back');
      ok(await page.click('#view [data-act="gotoStaff"]'), 'more gotoStaff');
      await page.wait(220);
      const staffFromMore = await evalFn(function () { const b = document.querySelector('#view .page-back'); const r = b ? b.getBoundingClientRect() : null; return { screen: window.ZooApp.screen, back: b ? b.innerText.trim() : '', h: r ? r.height : 0, w: r ? r.width : 0 }; });
      ok(staffFromMore.screen === 'staff' && /更多/.test(staffFromMore.back) && staffFromMore.h >= 43.5 && staffFromMore.w >= 43.5, 'staff from more header wrong: ' + JSON.stringify(staffFromMore));
      ok(await page.click('[data-act="pageBack"]'), 'pageBack to more');
      await page.wait(200);
      ok((await page.evaluate('window.ZooApp.screen')) === 'more' && await page.evaluate(`!document.querySelector('#view .page-back')`), 'more return failed');
      for (const t of ['park', 'animals', 'market', 'manage', 'more']) {
        await nav(t);
        ok(await page.evaluate(`!document.querySelector('#view .page-back')`), 'root page has back: ' + t);
      }
      const checkChildHeader = async (label) => {
        const h = await evalFn(function () { const b = document.querySelector('#view .page-back'); if (!b) return null; const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { text: b.innerText.trim(), h: r.height, w: r.width, visible: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' }; });
        ok(h && h.visible && h.h >= 43.5 && h.w >= 43.5, 'child header/back wrong for ' + label + ': ' + JSON.stringify(h));
      };
      await nav('park'); ok(await page.click('[data-act="gotoBuild"]'), 'gotoBuild'); await page.wait(220); await checkChildHeader('build');
      await nav('market'); ok(await page.click('[data-act="gotoOrders"]'), 'gotoOrders'); await page.wait(220); await checkChildHeader('orders');
      for (const [label, sel] of [['staff', '[data-act="gotoStaff"]'], ['business', '[data-act="gotoBusiness"]'], ['world', '[data-act="gotoWorld"]'], ['research', '[data-act="gotoResearch"]'], ['projects', '[data-act="gotoProjects"]'], ['party', '[data-act="gotoParty"]']]) {
        await gotoMoreAction(sel);
        await checkChildHeader(label);
      }
      // 页面进入过渡 <=200ms、同步可点
      const enter = await page.evaluate(`(() => { document.querySelector('#bottomnav [data-act="nav"][data-target="animals"]').click(); const p = document.querySelector('#view .page'); const cs = getComputedStyle(p); return { cards: document.querySelectorAll('.codex-card').length, anim: cs.animationName, durMs: parseFloat(cs.animationDuration) * 1000, opacity: parseFloat(cs.opacity), pe: cs.pointerEvents, cls: p.className }; })()`);
      ok(enter.cards === 146 && enter.anim === 'pageEnter' && enter.durMs > 0 && enter.durMs <= 200 && enter.opacity >= 0.84 && enter.pe !== 'none', 'page-enter transition wrong: ' + JSON.stringify(enter));
      ok(await page.evaluate(`(() => { const c = document.querySelector('.codex-card'); if (!c) return false; c.click(); return !!document.querySelector('#overlay .modal'); })()`), 'click blocked during page transition');
      await pressEscape();
      await page.wait(220);
      // 普通弹层：焦点入 dialog / 背景滚动锁 / Esc 关闭 / 焦点归还
      const nm = await evalFn(function () {
        const c = document.querySelector('.codex-card'); c.focus(); c.click();
        const m = document.querySelector('#overlay .modal'); const a = document.activeElement;
        return { open: !!m, count: document.querySelectorAll('#overlay .modal').length, role: m && m.getAttribute('role'), modal: m && m.getAttribute('aria-modal'), labelledby: m && m.getAttribute('aria-labelledby'), titleId: !!document.getElementById('modalTitle'), focusIn: !!(m && a && m.contains(a)), bodyOverlay: document.body.classList.contains('overlay-open'), overflowY: getComputedStyle(document.body).overflowY };
      });
      ok(nm.open && nm.count === 1 && nm.role === 'dialog' && nm.modal === 'true' && nm.labelledby === 'modalTitle' && nm.titleId && nm.focusIn && nm.bodyOverlay && nm.overflowY === 'hidden', 'normal modal focus/role/scroll-lock wrong: ' + JSON.stringify(nm));
      await pressEscape();
      const afterEsc = await evalFn(function () { const a = document.activeElement; return { overlay: !!document.querySelector('#overlay .modal'), bodyOverlay: document.body.classList.contains('overlay-open'), overflowY: getComputedStyle(document.body).overflowY, activeInView: !!(a && document.querySelector('#view').contains(a)), activeAct: a && a.getAttribute('data-act') }; });
      ok(!afterEsc.overlay && !afterEsc.bodyOverlay && afterEsc.overflowY !== 'hidden' && afterEsc.activeInView && afterEsc.activeAct === 'openAnimalDetail', 'normal modal Esc/focus restore wrong: ' + JSON.stringify(afterEsc));
      // 普通弹层点遮罩可关闭
      await page.evaluate(`document.querySelector('.codex-card').click()`); await page.wait(100);
      ok(await page.visible('#overlay .modal'), 'normal modal reopen failed');
      await page.evaluate(`document.querySelector('.modal-backdrop').click()`); await page.wait(120);
      ok(!(await page.visible('#overlay .modal')), 'normal modal backdrop close failed');
      // 强制不可逆确认：拆除确认 Esc/遮罩不关闭，显式取消可关且不改数值
      await nav('park'); await page.wait(160);
      ok(await page.click('.scene-facility'), 'open snack scene dialog'); await page.wait(100);
      ok(await page.click('[data-scene-action="building"]'), 'open building modal'); await page.wait(140);
      ok(await page.evaluate(`!!document.querySelector('[data-act="openDemolish"]:not([disabled])')`), 'demolish entry missing');
      const cashBeforeDemolish = await page.evaluate('window.ZooApp.game.cash');
      ok(await page.click('[data-act="openDemolish"]'), 'open demolish confirm'); await page.wait(120);
      const forced = await evalFn(function () { const m = document.querySelector('#overlay .modal'); const cancel = document.querySelector('.modal-foot [data-act="closeOverlay"]'); return { open: !!m, title: (document.querySelector('#modalTitle') || {}).innerText || '', headClose: !!document.querySelector('.modal-head [data-act="closeOverlay"]'), cancel: cancel ? cancel.innerText.trim() : '', closable: window.ZooApp._modalClosable }; });
      ok(forced.open && /拆除确认/.test(forced.title) && !forced.headClose && /取消/.test(forced.cancel) && forced.closable === false, 'forced demolish confirm structure wrong: ' + JSON.stringify(forced));
      await pressEscape();
      ok(await page.visible('#overlay .modal'), 'forced modal closed by Escape');
      await page.evaluate(`document.querySelector('.modal-backdrop').click()`); await page.wait(100);
      ok(await page.visible('#overlay .modal'), 'forced modal closed by backdrop');
      ok(await page.click('.modal-foot [data-act="closeOverlay"]'), 'forced modal explicit cancel'); await page.wait(120);
      const forcedAfter = await evalFn(function () { const g = window.ZooApp.game; return { open: !!document.querySelector('#overlay .modal'), snack: g.buildings.some((b) => b.id === 'bld_snack'), cash: g.cash }; });
      ok(!forcedAfter.open && forcedAfter.snack && forcedAfter.cash === cashBeforeDemolish, 'forced cancel changed state: ' + JSON.stringify(forcedAfter));
      // 快速连续导航/开关弹层 6 轮
      for (let i = 0; i < 6; i++) {
        const rr = await evalFn(function () {
          const nav = document.querySelector('#bottomnav [data-act="nav"][data-target="animals"]'); if (!nav) return { error: 'nav' };
          nav.click();
          const card = document.querySelector('.codex-card'); if (!card) return { error: 'card' };
          card.click();
          const opened = document.querySelectorAll('#overlay .modal').length;
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          const closed = document.querySelectorAll('#overlay .modal').length;
          return { opened, closed, backdrops: document.querySelectorAll('.modal-backdrop').length };
        });
        ok(rr.opened === 1 && rr.closed === 0 && rr.backdrops === 0, 'rapid modal round ' + i + ' wrong: ' + JSON.stringify(rr));
        await page.wait(20);
      }
      await page.wait(350);
      const rapid = await evalFn(function () { return { screen: window.ZooApp.screen, pages: document.querySelectorAll('#view .page').length, modal: document.querySelectorAll('#overlay .modal').length, backdrops: document.querySelectorAll('.modal-backdrop').length, overlayOpen: !!window.ZooApp.overlay, bodyOverlay: document.body.classList.contains('overlay-open'), overflow: document.documentElement.scrollWidth > window.innerWidth, anims: document.getAnimations().length }; });
      ok(rapid.screen === 'animals' && rapid.pages === 1 && rapid.modal === 0 && rapid.backdrops === 0 && !rapid.overlayOpen && !rapid.bodyOverlay && !rapid.overflow && rapid.anims <= 2, 'rapid nav/modal residue: ' + JSON.stringify(rapid));
      // reduced-motion：页面/弹层无动画且可操作
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await page.wait(100);
      try {
        const rm = await page.evaluate(`(() => { document.querySelector('#bottomnav [data-act="nav"][data-target="animals"]').click(); const p = document.querySelector('#view .page'); const pcs = p ? getComputedStyle(p) : null; const card = document.querySelector('.codex-card'); if (card) card.click(); const m = document.querySelector('#overlay .modal'); const mb = document.querySelector('.modal-backdrop'); return { pageAnim: pcs ? pcs.animationName : null, modalAnim: m ? getComputedStyle(m).animationName : null, backdropAnim: mb ? getComputedStyle(mb).animationName : null, modal: !!m, cards: document.querySelectorAll('.codex-card').length }; })()`);
        ok(rm.cards === 146 && rm.modal && rm.pageAnim === 'none' && rm.modalAnim === 'none' && rm.backdropAnim === 'none', 'reduced-motion transition not disabled: ' + JSON.stringify(rm));
        await pressEscape();
      } finally {
        await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
        await page.wait(100);
      }
    });

    await test('升级·前10分钟节拍：施工/在途真实卡/里程碑一次性/目标折叠/素材墙/320几何/纯文字与减动效', async () => {
      await freshStart();
      await startFreshGame();
      await page.setViewport(320, 568); await page.wait(180);
      const geo = await evalFn(function () {
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height, width: r.width, left: r.left, right: r.right }; };
        const p = document.querySelector('[data-stage-primary]'); const pr = p ? p.getBoundingClientRect() : null;
        return { stage: R(document.querySelector('#sceneStage')), dock: R(document.querySelector('#sceneDock')), nav: R(document.getElementById('bottomnav')), bar: R(document.querySelector('.scene-stagebar')), primary: pr ? { top: pr.top, bottom: pr.bottom, h: pr.height, w: pr.width } : null, ih: window.innerHeight, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(geo.stage && Math.abs(geo.stage.height - 292) <= 1 && geo.dock && Math.abs(geo.dock.height - 56) <= 1 && geo.stage.bottom <= geo.dock.top + 1 && geo.dock.bottom <= geo.nav.top + 1 && geo.primary && geo.primary.top >= 0 && geo.primary.bottom <= geo.ih && geo.primary.h >= 43.5 && !geo.overflow, '320 geometry regressed: ' + JSON.stringify(geo));
      await page.setViewport(390, 844); await page.wait(120);
      const fx = await evalFn(function () {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const place = (id, x, y) => { const chk = E.canPlace(g, id, x, y, 0); if (!chk.ok) return { ok: false, id, x, y, reason: chk.reason }; const r = E.placeBuilding(g, id, x, y, 0); if (!r.ok) return { ok: false, id, x, y, reason: r.reason }; return { ok: true, uid: r.building.uid, b: r.building }; };
        for (const [x, y] of [[1, 2], [1, 3], [1, 4], [2, 4], [3, 4]]) { const r = place('bld_stone_path', x, y); if (!r.ok) return { ok: false, step: 'road', reason: r.reason }; }
        let r = place('bld_hab_small', 2, 1); if (!r.ok) return { ok: false, step: 'hab', reason: r.reason };
        const habUid = r.uid;
        r = place('bld_snack', 2, 3); if (!r.ok) return { ok: false, step: 'snack', reason: r.reason };
        r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
        return { ok: true, habUid, snackUid: r.uid };
      });
      ok(fx && fx.ok, 'progress fixture failed: ' + JSON.stringify(fx));
      await repaintScene();
      const pc = await evalFn(function () { const c = document.querySelector('[data-progress-card="build"]'); const r = c ? c.getBoundingClientRect() : null; return c ? { visible: r.width > 0 && r.height > 0, text: c.innerText, act: c.getAttribute('data-act') } : null; });
      ok(pc && pc.visible && /小型栖地/.test(pc.text) && /施工中/.test(pc.text) && /还剩/.test(pc.text) && /预计/.test(pc.text) && pc.act === 'gotoBuild', 'construction progress card wrong: ' + JSON.stringify(pc));
      await page.click('[data-progress-card="build"]'); await page.wait(200);
      ok((await page.evaluate('window.ZooApp.screen')) === 'build', 'progress card did not jump to build');
      await page.click('[data-act="backToPark"]'); await page.wait(200);
      ok((await page.evaluate('window.ZooApp.screen')) === 'park' && (await page.evaluate('window.ZooApp.mapMode')) === 'scene', 'back from build progress failed');
      // 完工里程碑：出现→数值不变→按时清理
      const nums0 = await evalFn(function () { const g = window.ZooApp.game; return { cash: g.cash, rep: g.rep, cp: g.cp, stock: g.full.inventory.stock.item_bamboo_shoot || 0 }; });
      await evalFn(function (uid) { const g = window.ZooApp.game; const b = g.buildings.find((x) => x.uid === uid); b.status = 'done'; b.doneAt = 0; b.startedAt = 0; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; }, fx.habUid);
      await waitUntil(async () => await evalFn(function () { const el = document.getElementById('sceneMilestone'); return !!(el && el.classList.contains('show') && /小型栖地完工啦/.test(el.innerText)); }), 2600, 'build milestone show');
      const numsMid = await evalFn(function () { const g = window.ZooApp.game; return { cash: g.cash, rep: g.rep, cp: g.cp, stock: g.full.inventory.stock.item_bamboo_shoot || 0 }; });
      ok(JSON.stringify(numsMid) === JSON.stringify(nums0), 'build milestone changed economy/rules: ' + JSON.stringify({ a: nums0, b: numsMid }));
      await waitUntil(async () => await evalFn(function () { const el = document.getElementById('sceneMilestone'); const sc = window.ZooApp.scene; return (!el || (!el.classList.contains('show') && el.innerText === '')) && !sc.milestoneShowing && sc.milestoneQueue.length === 0; }), 4200, 'build milestone cleanup');
      // 在途真实卡：招清洁工并真实下单 → 卡片可见可跳订单
      const orderFx = await evalFn(function (uid) { const g = window.ZooApp.game, E = window.ZooEngine; const h = E.hireStaff(g, 'wrk_cleaner'); const o = E.placeOrder(g, 'ani_alpaca', 2, uid); return { hire: h.ok, order: o.ok, reason: o.reason || '' }; }, fx.habUid);
      ok(orderFx.hire && orderFx.order, 'order fixture failed: ' + JSON.stringify(orderFx));
      await repaintScene();
      const tc = await evalFn(function () { const c = document.querySelector('[data-progress-card="order"]'); const r = c ? c.getBoundingClientRect() : null; return c ? { visible: r.width > 0 && r.height > 0, text: c.innerText, act: c.getAttribute('data-act') } : null; });
      ok(tc && tc.visible && /羊驼/.test(tc.text) && /在途/.test(tc.text) && /还剩/.test(tc.text) && /预计/.test(tc.text) && tc.act === 'gotoOrders', 'in-transit progress card wrong: ' + JSON.stringify(tc));
      await page.click('[data-progress-card="order"]'); await page.wait(220);
      ok((await page.evaluate('window.ZooApp.screen')) === 'orders', 'progress card did not jump to orders');
      const orderCard = await evalFn(function () { const c = document.querySelector('.order-card'); const r = c ? c.getBoundingClientRect() : null; return { count: document.querySelectorAll('.order-card').length, text: c ? c.innerText : '', visible: !!(r && r.width > 0 && r.height > 0), back: !!document.querySelector('[data-act="backToPark"]') }; });
      ok(orderCard.count >= 1 && orderCard.visible && /羊驼/.test(orderCard.text) && /运输中/.test(orderCard.text) && /剩余/.test(orderCard.text) && orderCard.back, 'orders page reflects in-transit card wrong: ' + JSON.stringify(orderCard));
      await page.click('[data-act="backToPark"]'); await page.wait(220);
      ok((await page.evaluate('window.ZooApp.screen')) === 'park' && (await page.evaluate('window.ZooApp.mapMode')) === 'scene', 'back from orders failed');
      // 到园 + 首客里程碑：均出现、一次性、不改数值、队列清空
      const nums1 = await evalFn(function () { const g = window.ZooApp.game; return { cash: g.cash, rep: g.rep, cp: g.cp, stock: g.full.inventory.stock.item_bamboo_shoot || 0 }; });
      await evalFn(function (uid) { const g = window.ZooApp.game; g.animals.push({ uid: 'a_upg5', speciesId: 'ani_alpaca', qty: 2, buildingUid: uid, arrivedAt: g.totalMin }); g.stats.firstVisitorAt = g.totalMin; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; }, fx.habUid);
      const seenMs = [];
      let lastText = '';
      let finalMs = null;
      const t0 = Date.now();
      while (Date.now() - t0 < 9500) {
        const m = await evalFn(function () { const el = document.getElementById('sceneMilestone'); const sc = window.ZooApp.scene; return { text: el ? el.innerText : '', show: !!(el && el.classList.contains('show')), showing: sc.milestoneShowing, queue: sc.milestoneQueue.slice() }; });
        if (m.show && m.text && m.text !== lastText) { seenMs.push(m.text); lastText = m.text; }
        const sawArrival = seenMs.some((t) => /羊驼到园啦/.test(t));
        const sawFirst = seenMs.some((t) => /第一位游客入园啦/.test(t));
        if (!m.show && !m.text && !m.showing && m.queue.length === 0 && sawArrival && sawFirst) { finalMs = m; break; }
        await page.wait(90);
      }
      ok(seenMs.some((t) => /羊驼到园啦/.test(t)) && seenMs.some((t) => /第一位游客入园啦/.test(t)), 'arrival/first-visitor milestones missing: ' + JSON.stringify(seenMs));
      ok(finalMs && !finalMs.show && finalMs.text === '' && !finalMs.showing && finalMs.queue.length === 0, 'milestones not cleaned: ' + JSON.stringify(finalMs));
      const nums2 = await evalFn(function () { const g = window.ZooApp.game; return { cash: g.cash, rep: g.rep, cp: g.cp, stock: g.full.inventory.stock.item_bamboo_shoot || 0 }; });
      ok(JSON.stringify(nums2) === JSON.stringify(nums1), 'arrival/first-visitor milestones changed economy/rules: ' + JSON.stringify({ a: nums1, b: nums2 }));
      await evalFn(function () { window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await page.wait(650);
      const repeat = await evalFn(function () { const el = document.getElementById('sceneMilestone'); const sc = window.ZooApp.scene; return { show: !!(el && el.classList.contains('show')), text: el ? el.innerText : '', showing: sc.milestoneShowing, queue: sc.milestoneQueue.slice() }; });
      ok(!repeat.show && repeat.text === '' && !repeat.showing && repeat.queue.length === 0, 'milestone repeated/lingered: ' + JSON.stringify(repeat));
      // 目标/观察本合并 details + aria-expanded
      await repaintScene(); await page.wait(100);
      const gf0 = await evalFn(function () { const d = document.querySelector('.goal-fold'); const s = d ? d.querySelector('summary') : null; return d ? { open: d.open, aria: s.getAttribute('aria-expanded'), title: s.innerText, bodyVisible: !!(d.querySelector('.goal-fold-body') && d.querySelector('.goal-fold-body').checkVisibility && d.querySelector('.goal-fold-body').checkVisibility()), separateNext: document.querySelectorAll('#view .next-card').length } : null; });
      ok(gf0 && !gf0.open && gf0.aria === 'false' && /当前目标与下一步/.test(gf0.title) && !gf0.bodyVisible && gf0.separateNext === 0, 'goal fold default wrong: ' + JSON.stringify(gf0));
      ok(await page.click('.goal-fold summary'), 'open goal fold');
      await waitUntil(async () => await evalFn(function () { const d = document.querySelector('.goal-fold'); return !!(d && d.open && d.querySelector('summary').getAttribute('aria-expanded') === 'true'); }), 1000, 'goal fold aria-expanded');
      const gf1 = await evalFn(function () { const d = document.querySelector('.goal-fold'); return { open: d.open, aria: d.querySelector('summary').getAttribute('aria-expanded'), body: d.querySelector('.goal-fold-body').innerText }; });
      ok(gf1.open && gf1.aria === 'true' && /本周观察本/.test(gf1.body) && /下一步建议/.test(gf1.body), 'goal fold expanded wrong: ' + JSON.stringify({ open: gf1.open, aria: gf1.aria, head: gf1.body.slice(0, 60) }));
      // 更多页素材墙折叠但素材入口/图片仍可用
      await nav('more');
      const mf0 = await evalFn(function () { const d = document.querySelector('.more-asset-fold'); const s = d ? d.querySelector('summary') : null; const strip = d ? d.querySelector('.asset-strip') : null; return d ? { open: d.open, summary: s.innerText, contentVisible: !!(strip && strip.checkVisibility && strip.checkVisibility()), imgs: d.querySelectorAll('img').length } : null; });
      ok(mf0 && !mf0.open && /美术\/开发说明/.test(mf0.summary) && /146/.test(mf0.summary) && !mf0.contentVisible && mf0.imgs >= 10, 'more asset fold default wrong: ' + JSON.stringify(mf0));
      ok(await page.click('.more-asset-fold summary'), 'open more asset fold');
      await waitUntil(async () => await evalFn(function () { const d = document.querySelector('.more-asset-fold'); if (!d || !d.open) return false; const imgs = [...d.querySelectorAll('img')]; return imgs.length >= 10 && imgs.every((i) => i.complete && i.naturalWidth > 0); }), 3000, 'more asset images');
      const mf1 = await evalFn(function () { const d = document.querySelector('.more-asset-fold'); const imgs = [...d.querySelectorAll('img')]; return { open: d.open, imgs: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, overflow: document.documentElement.scrollWidth > window.innerWidth }; });
      ok(mf1.open && mf1.imgs >= 10 && mf1.loaded === mf1.imgs && !mf1.overflow, 'more asset fold open/images wrong: ' + JSON.stringify(mf1));
      // 纯文字与 reduced-motion 继续通过
      await nav('manage');
      ok(await page.click('[data-act="setManageTab"][data-tab="settings"]'), 'manage settings'); await page.wait(100);
      ok(await page.click('[data-act="togglePureText"]'), 'pureText on'); await page.wait(120);
      await nav('park'); await page.wait(100);
      const pt = await evalFn(function () { const stage = document.querySelector('#sceneStage'); const txt = stage ? stage.innerText : ''; return { imgs: stage ? stage.querySelectorAll('img').length : -1, fallbackScene: /\[图位：动物园场景\]/.test(txt), fallbackAnimal: /\[图位：羊驼\]/.test(txt), bubble: !!document.querySelector('#sceneBubble') }; });
      ok(pt.imgs === 0 && pt.fallbackScene && pt.fallbackAnimal && pt.bubble, 'pureText scene regression: ' + JSON.stringify(pt));
      await nav('manage');
      ok(await page.click('[data-act="togglePureText"]'), 'pureText off'); await page.wait(120);
      await nav('park'); await page.wait(140);
      ok((await page.evaluate('window.ZooApp.game.pureText')) === false, 'pureText not restored');
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await page.wait(120);
      try {
        await repaintScene(); await page.wait(100);
        const rm = await evalFn(function () { const anim = (s) => { const el = document.querySelector(s); return el ? getComputedStyle(el).animationName : null; }; const t = document.querySelector('#sceneBubbleText'); const full = t ? (t.getAttribute('data-dialog-full') || '') : ''; return { bubble: !!document.querySelector('#sceneBubble'), avatar: anim('.scene-avatar'), animal: anim('.scene-animal'), typing: t ? t.getAttribute('data-typing') : null, shown: t ? Number(t.getAttribute('data-shown-count') || 0) : -1, text: t ? t.textContent : '', full }; });
        ok(rm.bubble && rm.avatar === 'none' && rm.animal === 'none' && rm.typing === 'false' && rm.shown === rm.full.length && rm.text === rm.full, 'reduced-motion scene regression: ' + JSON.stringify(rm));
      } finally {
        await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
        await page.wait(100);
      }
    });

    await test('升级·4×+BGM+新动画稳定性：场景节点/逐字/滚动保持、动画有界、管理页tick不重建/不抢焦点', async () => {
      const sidWrap = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__ctxCount=0;(function(){var O=window.AudioContext;if(O){var W=function(){window.__ctxCount++;return new O();};W.prototype=O.prototype;window.AudioContext=W;}})();` });
      try {
        await freshStart();
        await startFreshGame();
        await nav('more');
        await realClick('[data-act="toggleSound"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.ctxState === 'running' && s.bgmPlaying === true && window.__ctxCount === 1; }), 1500, 'stability audio start');
        await nav('park'); await page.wait(120);
        const fx = await evalFn(function () {
          const g = window.ZooApp.game, E = window.ZooEngine;
          const place = (id, x, y) => { const chk = E.canPlace(g, id, x, y, 0); if (!chk.ok) return { ok: false, id, x, y, reason: chk.reason }; const r = E.placeBuilding(g, id, x, y, 0); if (!r.ok) return { ok: false, id, x, y, reason: r.reason }; return { ok: true, uid: r.building.uid, b: r.building }; };
          for (const [x, y] of [[1, 2], [1, 3], [1, 4], [2, 4], [3, 4]]) { const r = place('bld_stone_path', x, y); if (!r.ok) return { ok: false, step: 'road', reason: r.reason }; }
          const r = place('bld_hab_small', 2, 1); if (!r.ok) return { ok: false, step: 'hab', reason: r.reason };
          r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
          g.animals.push({ uid: 'a_upg6', speciesId: 'ani_alpaca', qty: 2, buildingUid: r.uid, arrivedAt: g.totalMin });
          return { ok: true, habUid: r.uid };
        });
        ok(fx && fx.ok, 'stability fixture failed: ' + JSON.stringify(fx));
        await repaintScene();
        await waitUntil(async () => await evalFn(function () { const a = document.querySelector('[data-scene-animal][data-species="ani_alpaca"]'); return !!(a && a.getBoundingClientRect().width > 0); }), 2500, 'stability alpaca sprite');
        ok(await page.click('[data-scene-animal][data-species="ani_alpaca"]'), 'open alpaca for stability');
        await page.wait(90);
        let ds0 = await evalFn(function () { const t = document.querySelector('#sceneBubbleText'); return { kind: window.ZooApp.scene.dialog && window.ZooApp.scene.dialog.kind, shown: t ? Number(t.getAttribute('data-shown-count') || 0) : -1, full: t ? (t.getAttribute('data-dialog-full') || '').length : -1, typing: t ? t.getAttribute('data-typing') : '' }; });
        if (!(ds0.kind === 'animal' && ds0.typing === 'true' && ds0.shown < ds0.full)) {
          await page.click('[data-act="closeSceneDialog"]'); await page.wait(60);
          await page.click('[data-scene-primary]'); await page.wait(80);
          ds0 = await evalFn(function () { const t = document.querySelector('#sceneBubbleText'); return { kind: window.ZooApp.scene.dialog && window.ZooApp.scene.dialog.kind, shown: t ? Number(t.getAttribute('data-shown-count') || 0) : -1, full: t ? (t.getAttribute('data-dialog-full') || '').length : -1, typing: t ? t.getAttribute('data-typing') : '' }; });
        }
        ok(ds0.kind === 'animal' && ds0.typing === 'true' && ds0.shown < ds0.full, 'typewriter not in progress before 4x: ' + JSON.stringify(ds0));
        await page.evaluate(`document.querySelector('#topbar [data-act="setSpeed"][data-speed="4"]').click()`);
        await waitUntil(async () => await evalFn(function () { const g = window.ZooApp.game; return g.paused === false && g.speed === 4; }), 1000, '4x stability start');
        await page.wait(70);
        const before = await evalFn(function () {
          const stage = document.getElementById('sceneStage'), txt = document.getElementById('sceneBubbleText');
          window.__upgSt = stage; window.__upgTx = txt;
          window.scrollTo(0, 80);
          const chips = document.querySelector('.scene-chips'); let cs = null;
          if (chips) { const max = Math.max(0, chips.scrollWidth - chips.clientWidth); cs = Math.min(30, max); chips.scrollLeft = cs; }
          const g = window.ZooApp.game, A = window.ZooAudio, anims = document.getAnimations();
          return { shown: Number(txt.getAttribute('data-shown-count')), full: (txt.getAttribute('data-dialog-full') || '').length, typing: txt.getAttribute('data-typing'), total: g.totalMin, paused: g.paused, speed: g.speed, scrollY: window.scrollY, chipsScroll: chips ? chips.scrollLeft : null, animCount: anims.length, animNames: [...new Set(anims.map((a) => a.animationName))], ctxCount: window.__ctxCount, state: A.getState(), dbg: A.debugState() };
        });
        ok(before.paused === false && before.speed === 4 && before.typing === 'true' && before.chipsScroll != null, 'stability pre-state wrong: ' + JSON.stringify({ p: before.paused, s: before.speed, t: before.typing, c: before.chipsScroll }));
        ok(before.animCount >= 1 && before.animCount <= 14, 'scene animation object count unbounded before: ' + JSON.stringify({ n: before.animCount, names: before.animNames }));
        ok(before.ctxCount === 1 && before.state.ctxState === 'running' && before.state.bgmPlaying === true && before.dbg.bgmTimer === true && before.dbg.bgmNodes > 0 && before.dbg.bgmNodes <= 80, 'audio before stability wrong: ' + JSON.stringify({ c: before.ctxCount, s: before.state, n: before.dbg.bgmNodes, t: before.dbg.bgmTimer }));
        await page.wait(2100);
        const after = await evalFn(function () {
          const stage = document.getElementById('sceneStage'), txt = document.getElementById('sceneBubbleText'); const chips = document.querySelector('.scene-chips');
          const g = window.ZooApp.game, A = window.ZooAudio, anims = document.getAnimations();
          return { sameStage: window.__upgSt === stage && !!(stage && stage.isConnected), sameTxt: window.__upgTx === txt && !!(txt && txt.isConnected), shown: Number(txt.getAttribute('data-shown-count')), full: (txt.getAttribute('data-dialog-full') || '').length, typing: txt.getAttribute('data-typing'), text: txt.textContent, fullText: txt.getAttribute('data-dialog-full') || '', total: g.totalMin, paused: g.paused, speed: g.speed, scrollY: window.scrollY, chipsScroll: chips ? chips.scrollLeft : null, animCount: anims.length, animNames: [...new Set(anims.map((a) => a.animationName))], ctxCount: window.__ctxCount, state: A.getState(), dbg: A.debugState() };
        });
        ok(after.sameStage && after.sameTxt, '4x+audio+BGM tick replaced scene nodes: ' + JSON.stringify({ st: after.sameStage, tx: after.sameTxt }));
        ok(after.paused === false && after.speed === 4 && after.total > before.total + 3, '4x+audio tick did not advance: ' + JSON.stringify({ b: before.total, a: after.total, p: after.paused }));
        ok(after.shown >= before.shown && after.shown > before.shown && after.text === after.fullText.slice(0, after.shown) && after.typing === (after.shown < after.full ? 'true' : 'false'), 'typing reset/inconsistent during 4x+audio: ' + JSON.stringify({ b: before.shown, a: after.shown, f: after.full, ty: after.typing }));
        ok(Math.abs(after.scrollY - before.scrollY) <= 1 && after.chipsScroll != null && Math.abs(after.chipsScroll - before.chipsScroll) <= 1, 'scroll/chips reset during 4x+audio: ' + JSON.stringify({ sb: before.scrollY, sa: after.scrollY, cb: before.chipsScroll, ca: after.chipsScroll }));
        ok(after.animCount >= 1 && after.animCount <= 14 && after.animCount <= before.animCount + 3, 'animation object count grew unbounded: ' + JSON.stringify({ b: before.animCount, a: after.animCount, names: after.animNames }));
        ok(after.ctxCount === 1 && after.state.ctxState === 'running' && after.state.bgmPlaying === true && after.dbg.bgmTimer === true && after.dbg.bgmNodes > 0 && after.dbg.bgmNodes <= 80 && after.dbg.voices <= 24, 'audio unstable/grew during 4x: ' + JSON.stringify({ c: after.ctxCount, s: after.state, n: after.dbg.bgmNodes, v: after.dbg.voices }));
        // 管理页 tick：不替换 .page 节点、焦点/滚动不被抢
        await nav('manage'); await page.wait(220);
        const mb = await evalFn(function () {
          const p = document.querySelector('#view .page'); window.__upgPage = p;
          const b = document.querySelector('#view [data-act="openReceipt"]'); if (!b) return { error: 'no openReceipt' };
          b.focus(); window.__upgFocus = document.activeElement; window.scrollTo(0, 40);
          return { total: window.ZooApp.game.totalMin, scrollY: window.scrollY, screen: window.ZooApp.screen, focusAct: document.activeElement && document.activeElement.getAttribute('data-act'), pageCls: p ? p.className : '', anims: document.getAnimations().length };
        });
        ok(!mb.error && mb.screen === 'manage' && mb.focusAct === 'openReceipt', 'manage pre-state wrong: ' + JSON.stringify(mb));
        await page.wait(1700);
        const ma = await evalFn(function () {
          const p = document.querySelector('#view .page'), a = document.activeElement; const g = window.ZooApp.game;
          return { samePage: window.__upgPage === p && !!(p && p.isConnected), sameFocus: window.__upgFocus === a, activeInPage: !!(p && a && p.contains(a)), focusAct: a && a.getAttribute('data-act'), scrollY: window.scrollY, total: g.totalMin, anims: document.getAnimations().length, enterAnims: document.getAnimations().filter((x) => x.animationName === 'pageEnter').length };
        });
        ok(ma.samePage && ma.sameFocus && ma.activeInPage && ma.focusAct === 'openReceipt', 'manage tick replaced page/stole focus: ' + JSON.stringify({ pg: ma.samePage, f: ma.sameFocus, in: ma.activeInPage, act: ma.focusAct }));
        ok(Math.abs(ma.scrollY - mb.scrollY) <= 1 && ma.total > mb.total && ma.enterAnims === 0 && ma.anims <= 2, 'manage tick scroll/anim/animation-replay wrong: ' + JSON.stringify({ sb: mb.scrollY, sa: ma.scrollY, tb: mb.total, ta: ma.total, ea: ma.enterAnims, an: ma.anims }));
        await page.click('#topbar [data-act="setSpeed"][data-speed="0"]'); await page.wait(120);
        ok((await page.evaluate('window.ZooApp.game.paused')) === true, 'pause at stability end failed');
        await nav('more'); await page.wait(140);
        await realClick('[data-act="toggleSound"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.enabled === false && s.bgmPlaying === false && s.ctxState === 'suspended'; }), 1200, 'stop sound after stability');
        const endAudio = await evalFn(function () { const A = window.ZooAudio; return { ctx: window.__ctxCount, state: A.getState(), dbg: A.debugState() }; });
        ok(endAudio.ctx === 1 && endAudio.state.enabled === false && endAudio.state.bgmPlaying === false && endAudio.dbg.bgmNodes === 0 && endAudio.dbg.bgmTimer === false, 'audio leak after stability: ' + JSON.stringify(endAudio));
      } finally {
        try { await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: sidWrap.identifier }); } catch (e) {}
      }
    });

    await test('最终回归·非场景页零内部词/坐标：390/320 页面与弹层全扫描、目标折叠真实数值', async () => {
      const BANNED_RE = /\bP[0-3]\b|\bD(?:7|30)\b|\bR[45]\b|LT2\.4|\bWU\b|\bW_min\b|\bM_ad\b|\bSA\b|\bcare\b|\bCP\b|\bA3\b|\b(?:bld|ani|item|task)_[a-z0-9_]+|\bo_[a-z0-9_]+|[（(]\s*\d+\s*[,，]\s*\d+\s*[)）]|P1\s*(?:兜底价|免检疫)|§|snake_case|\b[a-z][a-z0-9]*_[a-z0-9_]+\b/;
      const A3_EXTRA_RE = /审计点|Rep\s*\+\s*1|\x60|\bW_min\b|\bcare\b/;
      const scanCopy = (label, raw) => {
        const s = String(raw || '');
        const m = s.match(BANNED_RE);
        ok(!m, label + ' 命中禁用内部词/坐标 "' + (m && m[0]) + '": ' + s.slice(Math.max(0, (m && m.index || 0) - 40), (m && m.index || 0) + 60).replace(/\n/g, ' / '));
      };
      const scanA3 = async (label) => {
        const text = await collectCopy();
        scanCopy(label, text);
        const m = text.match(A3_EXTRA_RE);
        ok(!m, label + ' 命中A3内部词/反引号 "' + (m && m[0]) + '": ' + text.slice(Math.max(0, (m && m.index || 0) - 40), (m && m.index || 0) + 60).replace(/\n/g, ' / '));
      };
      const collectCopy = async () => evalFn(function () {
        const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity || 1) > 0 && (!el.checkVisibility || el.checkVisibility()); };
        const roots = ['#topbar', '#view', '#bottomnav', '#overlay'].map((s) => document.querySelector(s)).filter(vis);
        const toast = document.getElementById('toast');
        if (toast && /show/.test(toast.className)) roots.push(toast);
        const stack = document.getElementById('toastStack');
        if (stack && stack.children.length) roots.push(stack);
        const attrs = [];
        for (const root of roots) {
          for (const el of root.querySelectorAll('[placeholder],[title],[aria-label]')) {
            if (!vis(el)) continue;
            for (const k of ['placeholder', 'title', 'aria-label']) { const v = el.getAttribute(k); if (v) attrs.push(k + ':' + v); }
          }
        }
        return roots.map((r) => r.innerText || '').join('\n') + '\n' + attrs.join('\n');
      });
      const scanCurrent = async (label) => { const text = await collectCopy(); scanCopy(label, text); };
      const navFast = async (target) => { await page.evaluate(`document.querySelector('#bottomnav [data-act="nav"][data-target="${target}"]').click()`); await page.wait(180); };
      const clickAct = async (sel, waitMs = 150) => { const r = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el || el.disabled) return false; el.click(); return true; })()`); await page.wait(waitMs); return r; };
      await freshStart();
      await startFreshGame();
      // 目标折叠卡显示真实现金/保育点，不得写死 0 现金 · 0 保育点
      await evalFn(function () { const g = window.ZooApp.game; g.stats.firstVisitorAt = g.totalMin; g.cp = 7; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await repaintScene(); await page.wait(80);
      ok(await page.click('.goal-fold summary'), 'open goal fold');
      await page.wait(140);
      const gf = await evalFn(function () { const d = document.querySelector('.goal-fold'); const b = d ? d.querySelector('.goal-fold-body') : null; const g = window.ZooApp.game; return { open: !!d && d.open, body: b ? b.innerText : '', cash: g.cash, cp: g.cp }; });
      ok(gf.open && /现金\s*6,000G/.test(gf.body) && /保育点\s*7/.test(gf.body) && !/0 现金|0 保育点/.test(gf.body), 'goal fold real values wrong: ' + JSON.stringify({ open: gf.open, head: gf.body.slice(0, 160), cash: gf.cash, cp: gf.cp }));
      await scanCurrent('390:目标折叠卡');
      // 夹具：大型栖地 + 餐饮店 + 派对舞台 + 花坛 + 清洁工 + 在园羊驼 + 真实在途订单（足够容量供两宽度各下一单）
      const fx = await evalFn(function () {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const place = (id, x, y) => { const c = E.canPlace(g, id, x, y, 0); if (!c.ok) return { ok: false, id, x, y, reason: c.reason }; const r = E.placeBuilding(g, id, x, y, 0); if (!r.ok) return { ok: false, id, x, y, reason: r.reason }; return { ok: true, uid: r.building.uid, b: r.building }; };
        for (const [x, y] of [[1, 2], [1, 3], [1, 4], [1, 5], [1, 6]]) { const r = place('bld_stone_path', x, y); if (!r.ok) return { ok: false, step: 'road', reason: r.reason }; }
        let r = place('bld_hab_large', 2, 1); if (!r.ok) return { ok: false, step: 'hab', reason: r.reason };
        r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
        const habUid = r.uid;
        r = place('bld_snack', 2, 4); if (!r.ok) return { ok: false, step: 'snack', reason: r.reason };
        r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
        const snackUid = r.uid;
        r = place('bld_party_stage', 2, 5); if (!r.ok) return { ok: false, step: 'stage', reason: r.reason };
        r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
        const stageUid = r.uid;
        r = place('bld_flowerbed', 2, 6); if (!r.ok) return { ok: false, step: 'flowerbed', reason: r.reason };
        r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
        const flowerUid = r.uid;
        const h = E.hireStaff(g, 'wrk_cleaner'); if (!h.ok) return { ok: false, step: 'staff', reason: h.reason };
        const o = E.placeOrder(g, 'ani_alpaca', 1, habUid); if (!o.ok) return { ok: false, step: 'order', reason: o.reason };
        g.animals.push({ uid: 'a_copy', speciesId: 'ani_alpaca', qty: 2, buildingUid: habUid, arrivedAt: g.totalMin });
        return { ok: true, habUid, snackUid, stageUid, flowerUid };
      });
      ok(fx && fx.ok, 'copy fixture failed: ' + JSON.stringify(fx));
      const traverseCopy = async (tag, w, h) => {
        await page.setViewport(w, h); await page.wait(150);
        // 每宽度重置派对/本地宣传状态，确保两处成功 Toast 均通过真实点击验证
        await evalFn(function () { const f = window.ZooApp.game.full; if (f && f.party) { f.party.localAdUntil = 0; f.party.lastDay = -1; f.party.activeToday = false; } });
        await navFast('park'); await waitUntil(async () => await evalFn(function () { return !!document.querySelector('.goal-fold'); }), 2000, tag + ' goal fold');
        if (!(await evalFn(function () { const d = document.querySelector('.goal-fold'); return !!(d && d.open); }))) { await page.click('.goal-fold summary'); await page.wait(120); }
        await scanCurrent(tag + ':目标折叠卡');
        const gNow = await evalFn(function () { const d = document.querySelector('.goal-fold'); const g = window.ZooApp.game; return { body: d ? d.innerText : '', cash: g.cash, cp: g.cp }; });
        ok(gNow.body.includes('现金 ' + Number(gNow.cash).toLocaleString('zh-CN') + 'G') && gNow.body.includes('保育点 ' + gNow.cp), tag + ' goal fold not real cash/cp: ' + JSON.stringify({ cash: gNow.cash, cp: gNow.cp, head: gNow.body.slice(0, 120) }));
        // 图鉴 + 动物档案
        await navFast('animals'); await scanCurrent(tag + ':图鉴');
        ok(await clickAct('.codex-card'), tag + ' open codex card'); await page.wait(80);
        await scanCurrent(tag + ':动物档案'); await pressEscape(); await page.wait(100);
        // 建造 + 搜索
        await navFast('park');
        ok(await clickAct('[data-act="gotoBuild"]'), tag + ' gotoBuild');
        await page.setInput('[data-search="build"]', '栖地'); await page.wait(100);
        await scanCurrent(tag + ':建造搜索');
        await page.setInput('[data-search="build"]', ''); await page.wait(80);
        // 市场 + 订单
        await navFast('market');
        await page.setInput('[data-search="market"]', ''); await page.wait(80);
        await scanCurrent(tag + ':市场');
        ok(await clickAct('#view [data-act="gotoOrders"]'), tag + ' gotoOrders');
        await scanCurrent(tag + ':订单');
        // 经营设置
        await navFast('manage');
        ok(await clickAct('[data-act="setManageTab"][data-tab="settings"]'), tag + ' manage settings');
        await scanCurrent(tag + ':经营设置');
        // 更多 + 派对与营销（真实点击本地宣传/举办派对 Toast）+ 员工 + 商业 + 资料库全标签 + 帮助 + 更多指标
        await navFast('more'); await scanCurrent(tag + ':更多');
        ok(await clickAct('#view [data-act="gotoParty"]'), tag + ' gotoParty');
        await scanCurrent(tag + ':派对与营销');
        ok(await clickAct('[data-act="toggleLocalAd"]'), tag + ' toggleLocalAd');
        const localToast = await evalFn(function () { return { toast: (document.getElementById('toast') || {}).innerText || '', stack: [...document.querySelectorAll('#toastStack .toast-stack-item')].map((x) => x.innerText) }; });
        ok(/本地定向宣传已开启/.test(localToast.toast) && /宣传加成/.test(localToast.toast), tag + ' localAd toast wrong: ' + JSON.stringify(localToast));
        await scanCurrent(tag + ':本地宣传Toast');
        ok(await clickAct('[data-act="startParty"]'), tag + ' startParty');
        const partyToast = await evalFn(function () { return { toast: (document.getElementById('toast') || {}).innerText || '', stack: [...document.querySelectorAll('#toastStack .toast-stack-item')].map((x) => x.innerText) }; });
        ok(/派对已举办/.test(partyToast.toast) && /宣传加成/.test(partyToast.toast) && /满意度/.test(partyToast.toast), tag + ' startParty toast wrong: ' + JSON.stringify(partyToast));
        await scanCurrent(tag + ':派对Toast');
        await navFast('more');
        ok(await clickAct('#view [data-act="gotoStaff"]'), tag + ' gotoStaff');
        await scanCurrent(tag + ':员工');
        await navFast('more');
        ok(await clickAct('#view [data-act="gotoBusiness"]'), tag + ' gotoBusiness');
        await scanCurrent(tag + ':商业');
        await navFast('more');
        ok(await clickAct('#view [data-act="gotoWorld"]'), tag + ' gotoWorld');
        const wtabs = await page.evaluate(`[...document.querySelectorAll('[data-act="setWorldTab"]')].map((b) => b.getAttribute('data-tab'))`);
        ok(wtabs.length === 10, tag + ' world tabs=' + wtabs.length);
        for (const tab of wtabs) { await page.evaluate(`document.querySelector('[data-act="setWorldTab"][data-tab="${tab}"]').click()`); await page.wait(90); await scanCurrent(tag + ':资料库:' + tab); }
        await navFast('more');
        ok(await clickAct('#view [data-act="help"]'), tag + ' help');
        await scanCurrent(tag + ':帮助'); await pressEscape(); await page.wait(100);
        ok(await clickAct('#topbar [data-act="moreMetrics"]'), tag + ' moreMetrics');
        await scanCurrent(tag + ':更多指标'); await pressEscape(); await page.wait(100);
        // 下单确认 + 下单成功 Toast
        await navFast('market');
        await page.setInput('[data-search="market"]', '羊驼'); await page.wait(100);
        ok(await page.click('[data-act="setOrderQty"][data-species="ani_alpaca"][data-qty="1"]'), tag + ' order qty 1'); await page.wait(100);
        const confirmEnabled = await page.evaluate(`(() => { const b = document.querySelector('[data-act="openOrderConfirm"][data-species="ani_alpaca"]'); return !!(b && !b.disabled); })()`);
        ok(confirmEnabled, tag + ' order confirm disabled');
        ok(await page.click('[data-act="openOrderConfirm"][data-species="ani_alpaca"]'), tag + ' open order confirm'); await page.wait(100);
        await scanCurrent(tag + ':下单确认');
        ok(await page.click('[data-act="confirmOrder"]'), tag + ' confirm order'); await page.wait(220);
        const toastInfo = await evalFn(function () { return { screen: window.ZooApp.screen, toast: (document.getElementById('toast') || {}).innerText || '' }; });
        ok(toastInfo.screen === 'orders' && /已下单/.test(toastInfo.toast), tag + ' order confirm result/toast wrong: ' + JSON.stringify(toastInfo));
        await scanCurrent(tag + ':下单成功Toast+订单');
        // 园区槽位卡（展馆/设施/景观三类）+ A3 对象档案全路径（展开数值/奖励/更多操作/定位 Toast）
        await navFast('park');
        ok(await clickAct('[data-act="setMapView"][data-mode="slots"]'), tag + ' switch slots');
        await scanCurrent(tag + ':园区槽位卡（展馆/设施/景观）');
        const slots = await evalFn(function () { const box = document.querySelector('.slot-cards'); const cards = [...document.querySelectorAll('.slot-card')]; return { cards: cards.length, text: box ? box.innerText : '', hasCoord: /[（(]\s*\d+\s*[,，]\s*\d+\s*[)）]/.test(box ? box.innerText : '') }; });
        ok(slots.cards >= 3 && !slots.hasCoord && /大型栖地/.test(slots.text) && /餐饮店/.test(slots.text) && /花坛/.test(slots.text), tag + ' slot cards missing/coord: ' + JSON.stringify({ cards: slots.cards, hasCoord: slots.hasCoord, head: slots.text.slice(0, 160) }));
        ok(await clickAct('.slot-card [data-act="openA3"]'), tag + ' open A3 from slot'); await page.wait(80);
        ok(await evalFn(function () { return window.ZooApp.screen === 'a3' && !!document.querySelector('.a3-page'); }), tag + ' A3 screen not opened');
        await scanA3(tag + ':A3对象档案');
        ok(await clickAct('[data-act="a3Expand"]'), tag + ' A3 expand'); await page.wait(60);
        await scanA3(tag + ':A3完整数值');
        ok(await clickAct('[data-act="a3Reward"]'), tag + ' A3 reward'); await page.wait(60);
        await scanA3(tag + ':A3奖励');
        ok(await clickAct('[data-act="a3OpenSheet"][data-sheet="actions"]'), tag + ' A3 actions sheet'); await page.wait(60);
        await scanA3(tag + ':A3更多操作');
        await pressEscape(); await page.wait(100);
        ok(await clickAct('[data-act="a3Quick"][data-which="go-care"]'), tag + ' A3 go-care'); await page.wait(100);
        const a3Toast = await evalFn(function () { return { screen: window.ZooApp.screen, toast: (document.getElementById('toast') || {}).innerText || '' }; });
        ok(a3Toast.screen === 'park' && /回到园区/.test(a3Toast.toast), tag + ' A3 go-care toast wrong: ' + JSON.stringify(a3Toast));
        await scanCurrent(tag + ':A3定位Toast');
        if (await page.evaluate(`!!document.querySelector('[data-act="setMapView"][data-mode="scene"]')`)) { await clickAct('[data-act="setMapView"][data-mode="scene"]', 120); }
      };
      await traverseCopy('390', 390, 844);
      await traverseCopy('320', 320, 568);
      await page.setViewport(390, 844);
    });

    await test('最终回归·UX/P1与PM/美术收口：aria/强制弹层/44px/焦点环/Toast堆叠/320首屏与几何/标题可读', async () => {
      const parseRgb = (s) => { const m = String(s || '').match(/rgba?\(\s*(\d+)\s*[,\s]+\s*(\d+)\s*[,\s]+\s*(\d+)(?:\s*[,\/]+\s*([\d.]+))?\s*\)/); return m ? [+m[1], +m[2], +m[3], m[4] != null ? +m[4] : 1] : null; };
      const lumRgb = (rgb) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
      const contrastRgb = (a, b) => { const la = lumRgb(a), lb = lumRgb(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
      const blendRgb = (fg, bg) => { const a = fg[3]; return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1]; };
      const rectOverlap = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
      const rectOfExpr = (s) => evalFn(function (sel) { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; }, s);
      const navFast = async (target) => { await page.evaluate(`document.querySelector('#bottomnav [data-act="nav"][data-target="${target}"]').click()`); await page.wait(180); };
      const checkTopbar44 = async (tag) => {
        const bad = await evalFn(function () { const els = [...document.querySelectorAll('#topbar button')].filter((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; }); return { count: els.length, bad: els.map((el) => { const r = el.getBoundingClientRect(); return { act: el.getAttribute('data-act'), label: el.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 43.5 || x.h < 43.5) }; });
        ok(bad.count >= 8 && bad.bad.length === 0, tag + ' topbar buttons <44: ' + JSON.stringify(bad.bad));
      };
      await freshStart();
      // 新开一局确认：alertdialog / 无顶✖ / 初始焦点取消 / Esc 与遮罩不关
      ok(await page.click('[data-act="newGame"]'), 'open newGame confirm'); await page.wait(120);
      const parseRgbNg = (s) => { const m = String(s || '').match(/rgba?\(\s*(\d+)\s*[,\s]+\s*(\d+)\s*[,\s]+\s*(\d+)(?:\s*[,\/]+\s*([\d.]+))?\s*\)/); return m ? [+m[1], +m[2], +m[3], m[4] != null ? +m[4] : 1] : null; };
      const lumNg = (rgb) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
      const ng = await evalFn(function () {
        const m = document.querySelector('#overlay .modal'); const a = document.activeElement; const cancel = document.querySelector('.modal-foot [data-act="closeOverlay"]'); const confirm = document.querySelector('.modal-foot [data-act="confirmNewGame"]');
        return { open: !!m, role: m && m.getAttribute('role'), modal: m && m.getAttribute('aria-modal'), labelledby: m && m.getAttribute('aria-labelledby'), describedby: m && m.getAttribute('aria-describedby'), descEl: !!document.getElementById('modalDesc'), headClose: !!document.querySelector('.modal-head [data-act="closeOverlay"]'), focusIsCancel: !!(cancel && a === cancel), cancelText: cancel ? cancel.innerText.trim() : '', confirmCls: confirm ? confirm.className : '', confirmBg: confirm ? getComputedStyle(confirm).backgroundColor : '', confirmColor: confirm ? getComputedStyle(confirm).color : '', closable: window.ZooApp._modalClosable };
      });
      const ngBg = parseRgbNg(ng.confirmBg), ngFg = parseRgbNg(ng.confirmColor);
      const ngContrast = ngBg && ngFg ? (Math.max(lumNg(ngBg), lumNg(ngFg)) + 0.05) / (Math.min(lumNg(ngBg), lumNg(ngFg)) + 0.05) : 0;
      ok(ng.open && ng.role === 'alertdialog' && ng.modal === 'true' && ng.labelledby === 'modalTitle' && ng.describedby === 'modalDesc' && ng.descEl && !ng.headClose && ng.focusIsCancel && /取消/.test(ng.cancelText) && /danger-solid/.test(ng.confirmCls) && ngBg && ngBg[0] > 120 && ngBg[1] < 80 && ngContrast >= 4.5 && ng.closable === false, 'newGame confirm semantics/focus/danger style wrong: ' + JSON.stringify(ng) + ' contrast=' + ngContrast);
      await pressEscape();
      ok(await page.visible('#overlay .modal'), 'newGame confirm closed by Escape');
      await page.evaluate(`document.querySelector('.modal-backdrop').click()`); await page.wait(100);
      ok(await page.visible('#overlay .modal'), 'newGame confirm closed by backdrop');
      await page.click('.modal-foot [data-act="closeOverlay"]'); await page.wait(120);
      const ngCancel = await evalFn(function () { const a = document.activeElement; return { open: !!document.querySelector('#overlay .modal'), screen: window.ZooApp.screen, game: !!window.ZooApp.game, activeTag: a ? a.tagName : '', activeAct: a ? a.getAttribute('data-act') : '' }; });
      ok(!ngCancel.open && ngCancel.screen === 'start' && !ngCancel.game && ngCancel.activeTag !== 'BODY', 'newGame cancel state/focus wrong: ' + JSON.stringify(ngCancel));
      // 320×568 启动页新档主 CTA 首屏可见
      await page.setViewport(320, 568); await page.wait(160);
      const start320 = await evalFn(function () { const b = document.querySelector('[data-act="newGame"]'); const r = b.getBoundingClientRect(); const primaries = [...document.querySelectorAll('.start-wrap .btn.primary')].map((x) => x.getAttribute('data-act')); return { top: r.top, bottom: r.bottom, h: r.height, w: r.width, ih: window.innerHeight, primaries, overflow: document.documentElement.scrollWidth > window.innerWidth }; });
      ok(start320.primaries.length === 1 && start320.primaries[0] === 'newGame' && start320.bottom <= 568 && start320.h >= 43.5 && start320.w > 0 && !start320.overflow, '320 start newGame CTA not first-screen: ' + JSON.stringify(start320));
      // 320 开场：确认新档 → 开场 toast 不遮阶段条/主 CTA/舞台/dock/nav，几何不回归
      ok(await page.click('[data-act="newGame"]'), '320 newGame'); await page.wait(80);
      const ng320 = await evalFn(function () { const c = document.querySelector('.modal-foot [data-act="confirmNewGame"]'); if (!c) return null; const r = c.getBoundingClientRect(); const cs = getComputedStyle(c); return { w: r.width, h: r.height, top: r.top, bottom: r.bottom, cls: c.className, bg: cs.backgroundColor }; });
      const ng320Bg = ng320 ? parseRgbNg(ng320.bg) : null;
      ok(ng320 && ng320.w > 0 && ng320.h >= 43.5 && ng320.top >= 0 && ng320.bottom <= 568 && /danger-solid/.test(ng320.cls) && ng320Bg && ng320Bg[0] > 120 && ng320Bg[1] < 80, '320 newGame confirm hidden/not danger red: ' + JSON.stringify(ng320));
      ok(await page.click('[data-act="confirmNewGame"]'), '320 confirmNewGame'); await page.wait(140);
      const open320 = await evalFn(function () {
        const R = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const t = document.getElementById('toast'); const tr = t ? R('#toast') : null;
        const out = { show: !!(t && /show/.test(t.className)), text: t ? t.innerText : '', toast: tr, stage: R('#sceneStage'), dock: R('#sceneDock'), nav: R('#bottomnav'), bar: R('.scene-stagebar'), primary: R('[data-stage-primary]'), ih: window.innerHeight, overflow: document.documentElement.scrollWidth > window.innerWidth,
          topbarPe: [...document.querySelectorAll('.speed-seg .spd')].map((el) => getComputedStyle(el).pointerEvents).concat([getComputedStyle(document.querySelector('.warn-btn')).pointerEvents, getComputedStyle(document.querySelector('.clock-wrap')).pointerEvents, getComputedStyle(document.querySelector('.metrics')).pointerEvents]) };
        const ov = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
        out.overlaps = { bar: ov(tr, out.bar), primary: ov(tr, out.primary), stage: ov(tr, out.stage), dock: ov(tr, out.dock), nav: ov(tr, out.nav) };
        return out;
      });
      ok(open320.show && /新档已开始/.test(open320.text) && open320.toast && Object.values(open320.overlaps).every((v) => !v), '320 opening toast overlaps: ' + JSON.stringify(open320));
      ok(Math.abs(open320.stage.height - 292) <= 1 && Math.abs(open320.dock.height - 56) <= 1 && open320.stage.bottom <= open320.dock.top + 1 && open320.dock.bottom <= open320.nav.top + 1 && !open320.overflow, '320 scene geometry regressed: ' + JSON.stringify({ stage: open320.stage, dock: open320.dock, nav: open320.nav, of: open320.overflow }));
      ok(open320.topbarPe.length === 7 && open320.topbarPe.slice(0, 6).every((v) => v === 'auto') && open320.topbarPe[6] === 'none', '320 opening toast topbar pointer-events wrong: ' + JSON.stringify(open320.topbarPe));
      await checkTopbar44('320 opening');
      // 390 步2：阶段条 ≤80、舞台底 ≤ dock 顶
      await page.setViewport(390, 844); await page.wait(140);
      ok(await page.click('[data-stage-primary]'), 'step1 primary at 390'); await page.wait(100);
      ok(await page.click('[data-act="confirmBlueprint"]'), 'confirm blueprint'); await page.wait(160);
      const step2 = await evalFn(function () {
        const R = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
        const bar = document.querySelector('.scene-stagebar'); const p = document.querySelector('[data-stage-primary]'); const pr = p ? p.getBoundingClientRect() : null;
        return { step: bar && bar.getAttribute('data-step'), barH: bar ? bar.getBoundingClientRect().height : 999, text: bar ? bar.innerText : '', stage: R('#sceneStage'), dock: R('#sceneDock'), primary: pr ? { h: pr.height, top: pr.top, bottom: pr.bottom, act: p.getAttribute('data-act'), text: p.innerText.trim() } : null, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(step2.step === '2' && step2.barH <= 80 && /接收员工/.test(step2.text) && step2.stage.bottom <= step2.dock.top + 1 && step2.primary && step2.primary.h >= 43.5 && step2.primary.top >= 0 && step2.primary.bottom <= 844 && /继续原倍速/.test(step2.primary.text) && !step2.overflow, '390 step2 layout wrong: ' + JSON.stringify(step2));
      // 新夹具：餐饮店 + 小栖地 + 羊驼（用于 320 toast/标题/强制弹层/焦点等）
      await freshStart(); await startFreshGame();
      const fx = await evalFn(function () {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const place = (id, x, y) => { const c = E.canPlace(g, id, x, y, 0); if (!c.ok) return { ok: false, id, x, y, reason: c.reason }; const r = E.placeBuilding(g, id, x, y, 0); if (!r.ok) return { ok: false, id, x, y, reason: r.reason }; return { ok: true, uid: r.building.uid, b: r.building }; };
        for (const [x, y] of [[1, 2], [1, 3], [1, 4], [2, 4], [3, 4]]) { const r = place('bld_stone_path', x, y); if (!r.ok) return { ok: false, step: 'road', reason: r.reason }; }
        let r = place('bld_hab_small', 2, 1); if (!r.ok) return { ok: false, step: 'hab', reason: r.reason };
        r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
        const habUid = r.uid;
        r = place('bld_snack', 2, 3); if (!r.ok) return { ok: false, step: 'snack', reason: r.reason };
        r.b.status = 'done'; r.b.doneAt = 0; r.b.startedAt = 0;
        g.animals.push({ uid: 'a_final', speciesId: 'ani_alpaca', qty: 2, buildingUid: habUid, arrivedAt: g.totalMin });
        return { ok: true, habUid, snackUid: r.uid };
      });
      ok(fx && fx.ok, 'ux fixture failed: ' + JSON.stringify(fx));
      await repaintScene();
      await waitUntil(async () => await evalFn(function () { const a = document.querySelector('[data-scene-animal][data-species="ani_alpaca"]'); return !!(a && a.getBoundingClientRect().width > 0); }), 2500, 'ux alpaca sprite');
      ok(await page.click('[data-scene-animal][data-species="ani_alpaca"]'), 'open ux alpaca dialog'); await page.wait(120);
      const step3 = await evalFn(function () { const R = (s) => { const el = document.querySelector(s); const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }; return { barH: document.querySelector('.scene-stagebar').getBoundingClientRect().height, stage: R('#sceneStage'), dock: R('#sceneDock'), overflow: document.documentElement.scrollWidth > window.innerWidth }; });
      ok(step3.barH <= 80 && step3.stage.bottom <= step3.dock.top + 1 && !step3.overflow, '390 step3 layout wrong: ' + JSON.stringify(step3));
      // 320 photo toast 安全区 + 满态栖地卡标题可读 + 顶栏 44
      await page.setViewport(320, 568); await page.wait(160);
      ok(await page.evaluate(`(() => { const b = document.querySelector('[data-scene-action="photo"]'); if (!b) return false; b.click(); return true; })()`), '320 click photo lock'); await page.wait(130);
      const photo320 = await evalFn(function () {
        const R = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const t = document.getElementById('toast'); const tr = t ? R('#toast') : null;
        const out = { show: !!(t && /show/.test(t.className)), text: t ? t.innerText : '', toast: tr, stage: R('#sceneStage'), dock: R('#sceneDock'), nav: R('#bottomnav'), bar: R('.scene-stagebar'), primary: R('[data-stage-primary]'), bubble: R('#sceneBubble'), ih: window.innerHeight, overflow: document.documentElement.scrollWidth > window.innerWidth };
        const ov = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
        out.overlaps = { bar: ov(tr, out.bar), primary: ov(tr, out.primary), stage: ov(tr, out.stage), dock: ov(tr, out.dock), nav: ov(tr, out.nav), bubble: ov(tr, out.bubble) };
        return out;
      });
      ok(photo320.show && /拍照册.*当前未扣费/.test(photo320.text) && photo320.toast && Object.values(photo320.overlaps).every((v) => !v), '320 photo toast overlaps missing: ' + JSON.stringify(photo320));
      ok(Math.abs(photo320.stage.height - 292) <= 1 && Math.abs(photo320.dock.height - 56) <= 1 && photo320.stage.bottom <= photo320.dock.top + 1 && photo320.dock.bottom <= photo320.nav.top + 1 && !photo320.overflow, '320 fixture geometry regressed: ' + JSON.stringify({ st: photo320.stage, dk: photo320.dock, nv: photo320.nav }));
      await checkTopbar44('320 scene');
      const hab = await evalFn(function () {
        const h = document.querySelector('[data-scene-exhibit]'); const top = h ? h.querySelector('.hab-top') : null; const title = h ? h.querySelector('.hab-title') : null; const ani = h ? h.querySelector('.scene-animal') : null; const card = h ? h.querySelector('.hab-card') : null;
        if (!h || !top || !title) return null;
        const tr = title.getBoundingClientRect(); const cr = h.getBoundingClientRect(); const cs = getComputedStyle(top); const ccs = getComputedStyle(h);
        return { title: title.innerText.trim(), titleW: tr.width, titleH: tr.height, insideCard: tr.left >= cr.left - 1 && tr.right <= cr.right + 1 && tr.top >= cr.top - 1 && tr.bottom <= cr.bottom + 1, topZ: cs.zIndex, aniZ: ani ? getComputedStyle(ani).zIndex : 'auto', topBg: cs.backgroundColor, cardBg: ccs.backgroundColor, titleColor: getComputedStyle(title).color, topW: top.getBoundingClientRect().width, topH: top.getBoundingClientRect().height };
      });
      const topBgRgba = hab ? parseRgb(hab.topBg) : null; const cardBgRgba = hab ? parseRgb(hab.cardBg) : null; const titleRgba = hab ? parseRgb(hab.titleColor) : null;
      const blended = topBgRgba && cardBgRgba ? blendRgb(topBgRgba, cardBgRgba) : null;
      const habContrast = blended && titleRgba ? contrastRgb(titleRgba, blended) : 0;
      ok(hab && /小型栖地/.test(hab.title) && hab.titleW > 0 && hab.titleH > 0 && hab.insideCard && topBgRgba && topBgRgba[3] >= 0.9 && Number(hab.topZ) >= 6 && (hab.aniZ === 'auto' || Number(hab.aniZ) < Number(hab.topZ)) && habContrast >= 4.5, '320 full habitat title readability wrong: ' + JSON.stringify({ hab, alpha: topBgRgba && topBgRgba[3], contrast: habContrast }));
      // 回到 390 检查底栏 aria-current / 返回 aria-label / 强制弹层 / 44px / 焦点环 / toast 堆叠
      await page.setViewport(390, 844); await page.wait(140);
      for (const target of ['park', 'animals', 'market', 'manage', 'more']) {
        await navFast(target);
        const cur = await evalFn(function () { const els = [...document.querySelectorAll('#bottomnav [aria-current="page"]')]; return { count: els.length, target: els[0] ? els[0].getAttribute('data-target') : '' }; });
        ok(cur.count === 1 && cur.target === target, 'bottom nav aria-current wrong for ' + target + ': ' + JSON.stringify(cur));
      }
      const checkBack = async (label, expectAria) => {
        const b = await evalFn(function () { const el = document.querySelector('#view .page-back'); return el ? { aria: el.getAttribute('aria-label'), text: el.innerText.trim() } : null; });
        ok(b && b.aria === expectAria, label + ' back aria-label wrong: ' + JSON.stringify(b));
      };
      await navFast('park'); ok(await page.evaluate(`(() => { const el = document.querySelector('#view [data-act="gotoBuild"]'); if (!el) return false; el.click(); return true; })()`), 'gotoBuild'); await page.wait(160);
      await checkBack('build', '返回园区');
      const childNav = await evalFn(function () { const els = [...document.querySelectorAll('#bottomnav [aria-current="page"]')]; return els[0] ? els[0].getAttribute('data-target') : ''; });
      ok(childNav === 'park', 'build nav parent wrong: ' + childNav);
      await navFast('market'); ok(await page.evaluate(`(() => { const el = document.querySelector('#view [data-act="gotoOrders"]'); if (!el) return false; el.click(); return true; })()`), 'gotoOrders'); await page.wait(160);
      await checkBack('orders', '返回市场');
      await navFast('more'); ok(await page.evaluate(`(() => { const el = document.querySelector('#view [data-act="gotoStaff"]'); if (!el) return false; el.click(); return true; })()`), 'gotoStaff'); await page.wait(160);
      await checkBack('staff from more', '返回更多');
      await navFast('more'); ok(await page.evaluate(`(() => { const el = document.querySelector('#view [data-act="gotoBusiness"]'); if (!el) return false; el.click(); return true; })()`), 'gotoBusiness'); await page.wait(160);
      await checkBack('business from more', '返回更多');
      // 场景照护进员工：返回 aria-label / 底栏归属 / 返回恢复对话
      await navFast('park'); await page.wait(140);
      const dlgNow = await evalFn(function () { const d = window.ZooApp.scene.dialog; return { kind: d && d.kind, species: d && d.speciesId, bubble: !!document.querySelector('#sceneBubble') }; });
      if (!(dlgNow.bubble && dlgNow.kind === 'animal')) { await page.click('[data-scene-animal][data-species="ani_alpaca"]'); await page.wait(120); }
      ok(await page.click('[data-scene-action="care"]'), 'care from scene'); await page.wait(180);
      await checkBack('staff from scene', '返回场景');
      const staffNav = await evalFn(function () { const els = [...document.querySelectorAll('#bottomnav [aria-current="page"]')]; return els[0] ? els[0].getAttribute('data-target') : ''; });
      ok(staffNav === 'more', 'staff nav parent wrong: ' + staffNav);
      ok(await page.click('[data-act="backToPark"]'), 'back to park from staff'); await page.wait(180);
      const backDlg = await evalFn(function () { const d = window.ZooApp.scene.dialog; return { screen: window.ZooApp.screen, map: window.ZooApp.mapMode, bubble: !!document.querySelector('#sceneBubble'), kind: d && d.kind, species: d && d.speciesId }; });
      ok(backDlg.screen === 'park' && backDlg.map === 'scene' && backDlg.bubble && backDlg.kind === 'animal' && backDlg.species === 'ani_alpaca', 'care back did not restore dialog: ' + JSON.stringify(backDlg));
      // 拆除确认：alertdialog/describedby/初始焦点取消/实心红确认/Esc 不关/取消焦点不落 BODY
      ok(await page.click('.scene-facility'), 'open snack dialog'); await page.wait(100);
      ok(await page.click('[data-scene-action="building"]'), 'open building modal'); await page.wait(140);
      const cashBefore = await page.evaluate('window.ZooApp.game.cash');
      ok(await page.click('[data-act="openDemolish"]'), 'open demolish confirm'); await page.wait(130);
      const dm = await evalFn(function () {
        const m = document.querySelector('#overlay .modal'); const a = document.activeElement; const cancel = document.querySelector('.modal-foot [data-act="closeOverlay"]'); const confirm = document.querySelector('.modal-foot [data-act="confirmDemolish"]');
        return { open: !!m, role: m && m.getAttribute('role'), modal: m && m.getAttribute('aria-modal'), labelledby: m && m.getAttribute('aria-labelledby'), describedby: m && m.getAttribute('aria-describedby'), descEl: !!document.getElementById('modalDesc'), headClose: !!document.querySelector('.modal-head [data-act="closeOverlay"]'), focusIsCancel: !!(cancel && a === cancel), cancelText: cancel ? cancel.innerText.trim() : '', confirmClass: confirm ? confirm.className : '', confirmBg: confirm ? getComputedStyle(confirm).backgroundColor : '', confirmColor: confirm ? getComputedStyle(confirm).color : '', closable: window.ZooApp._modalClosable };
      });
      const dmBg = parseRgb(dm.confirmBg), dmFg = parseRgb(dm.confirmColor), dmContrast = dmBg && dmFg ? contrastRgb(dmFg, dmBg) : 0;
      ok(dm.open && dm.role === 'alertdialog' && dm.modal === 'true' && dm.labelledby === 'modalTitle' && dm.describedby === 'modalDesc' && dm.descEl && !dm.headClose && dm.focusIsCancel && /取消/.test(dm.cancelText) && /danger-solid/.test(dm.confirmClass) && dmBg && dmBg[0] > 120 && dmBg[1] < 80 && dmContrast >= 4.5 && dm.closable === false, 'demolish confirm semantics/style wrong: ' + JSON.stringify(dm) + ' contrast=' + dmContrast);
      await pressEscape();
      ok(await page.visible('#overlay .modal'), 'demolish closed by Escape');
      await page.evaluate(`document.querySelector('.modal-backdrop').click()`); await page.wait(100);
      ok(await page.visible('#overlay .modal'), 'demolish closed by backdrop');
      await page.click('.modal-foot [data-act="closeOverlay"]'); await page.wait(140);
      const dmAfter = await evalFn(function () { const a = document.activeElement; const g = window.ZooApp.game; return { open: !!document.querySelector('#overlay .modal'), activeTag: a ? a.tagName : '', activeAct: a ? a.getAttribute('data-act') : '', activeInView: !!(a && document.querySelector('#view').contains(a)), snack: g.buildings.some((b) => b.id === 'bld_snack'), cash: g.cash }; });
      ok(!dmAfter.open && dmAfter.activeTag !== 'BODY' && dmAfter.activeInView && dmAfter.snack && dmAfter.cash === cashBefore, 'demolish cancel state/focus wrong: ' + JSON.stringify(dmAfter));
      // .choice-btn ≥44×44（图鉴/市场/经营设置）
      for (const [label, setup] of [['animals', async () => { await navFast('animals'); }], ['market', async () => { await navFast('market'); await page.setInput('[data-search="market"]', ''); await page.wait(100); }], ['settings', async () => { await navFast('manage'); await page.click('[data-act="setManageTab"][data-tab="settings"]'); await page.wait(120); }]]) {
        await setup();
        const bad = await evalFn(function () { const els = [...document.querySelectorAll('#view .choice-btn')].filter((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; }); return { count: els.length, bad: els.map((el) => { const r = el.getBoundingClientRect(); return { text: el.innerText.trim(), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 43.5 || x.h < 43.5) }; });
        ok(bad.count > 0 && bad.bad.length === 0, label + ' choice-btn <44: ' + JSON.stringify(bad.bad));
      }
      // 深色主按钮 focus-visible 纸白外环
      await navFast('park'); await page.wait(100);
      await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 });
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 });
      await page.wait(80);
      const focusInfo = await evalFn(function () { const p = document.querySelector('[data-stage-primary]'); if (!p) return null; p.focus(); const cs = getComputedStyle(p); return { focusVisible: p.matches(':focus-visible'), outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset, boxShadow: cs.boxShadow, bg: cs.backgroundColor, color: cs.color }; });
      const outRgb = focusInfo ? parseRgb(focusInfo.outlineColor) : null; const btnRgb = focusInfo ? parseRgb(focusInfo.bg) : null;
      const focusContrast = outRgb && btnRgb ? contrastRgb(outRgb, btnRgb) : 0;
      ok(focusInfo && focusInfo.focusVisible && focusInfo.outlineStyle === 'solid' && parseFloat(focusInfo.outlineWidth) >= 2 && outRgb && outRgb[0] >= 245 && outRgb[1] >= 245 && outRgb[2] >= 235 && focusContrast >= 4.5 && /rgb\(33,\s*56,\s*47\)/.test(focusInfo.boxShadow), 'dark primary focus-visible ring wrong: ' + JSON.stringify(focusInfo) + ' contrast=' + focusContrast);
      // Toast 堆叠：两条相隔 650ms，最新在 #toast，前一条完整保留在 #toastStack
      await navFast('manage'); ok(await page.click('[data-act="setManageTab"][data-tab="settings"]'), 'manage settings'); await page.wait(100);
      ok(await page.click('[data-act="setAutoPauseMode"][data-mode="major"]'), 'toast first'); await page.wait(650);
      const firstToast = await evalFn(function () { return { text: (document.getElementById('toast') || {}).innerText || '', stack: [...document.querySelectorAll('#toastStack .toast-stack-item')].map((x) => x.innerText) }; });
      ok(/自动暂停频率：仅重大/.test(firstToast.text), 'first toast missing: ' + JSON.stringify(firstToast));
      ok(await page.click('[data-act="setAutoPauseMode"][data-mode="standard"]'), 'toast second'); await page.wait(130);
      const secondToast = await evalFn(function () { const t = document.getElementById('toast'); const stack = document.getElementById('toastStack'); const items = stack ? [...stack.querySelectorAll('.toast-stack-item')].map((x) => x.innerText) : []; return { latest: t ? t.innerText : '', show: !!(t && /show/.test(t.className)), items, stackH: stack ? stack.getBoundingClientRect().height : 0 }; });
      ok(/自动暂停频率：标准/.test(secondToast.latest) && secondToast.show && secondToast.items.includes(firstToast.text) && secondToast.items.some((x) => x.length === firstToast.text.length && x === firstToast.text) && secondToast.stackH > 0, 'toast stack lost/truncated previous message: ' + JSON.stringify({ first: firstToast.text, second: secondToast }));
      await page.setViewport(390, 844);
    });

    // ================= Round 2 体验深化新增 11 项（插在旧错误项之前） =================
    async function r2PlaceFullFixture(opts) {
      opts = opts || {};
      return await evalFn(function (o) {
        const g = window.ZooApp.game, E = window.ZooEngine;
        const place = (id, x, y) => {
          const chk = E.canPlace(g, id, x, y, 0);
          if (!chk.ok) return { ok: false, id, x, y, reason: chk.reason };
          const r = E.placeBuilding(g, id, x, y, 0);
          if (!r.ok) return { ok: false, id, x, y, reason: r.reason };
          r.building.status = 'done'; r.building.doneAt = 0; r.building.startedAt = 0;
          return { ok: true, uid: r.building.uid };
        };
        for (const [x, y] of [[1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [5, 3], [5, 2]]) {
          const r = place('bld_stone_path', x, y);
          if (!r.ok) return { ok: false, step: 'road ' + x + ',' + y, reason: r.reason };
        }
        const large = place('bld_hab_large', 2, 1);
        if (!large.ok) return { ok: false, step: 'large', reason: large.reason };
        const small = place('bld_hab_small', 2, 5);
        if (!small.ok) return { ok: false, step: 'small', reason: small.reason };
        const snack = place('bld_snack', 5, 1);
        if (!snack.ok) return { ok: false, step: 'snack', reason: snack.reason };
        const flower = place('bld_flowerbed', 6, 2);
        if (!flower.ok) return { ok: false, step: 'flowerbed', reason: flower.reason };
        g.animals.push({ uid: 'a_r2_panda', speciesId: 'ani_giant_panda', qty: 1, buildingUid: large.uid, arrivedAt: 0 });
        g.animals.push({ uid: 'a_r2_alpaca', speciesId: 'ani_alpaca', qty: 2, buildingUid: small.uid, arrivedAt: 0 });
        if (o.keeper) g.staff.push({ uid: 's_r2_keeper', role: 'wrk_keeper', name: '测试饲养员', hiredAt: 0, wage: 45 });
        g.today = g.today || {};
        if (o.visitors) {
          g.today.visitors = Array.from({ length: o.visitors }).map((_, i) => ({ id: 'v_r2_' + i, leaveAt: g.totalMin + 999, enteredAt: g.totalMin }));
        }
        if (o.upgradeLarge) {
          const r = window.ZooFull.upgradeBuilding(g, large.uid);
          if (!r.ok) return { ok: false, step: 'upgradeLarge', reason: r.reason };
        }
        window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0;
        return { ok: true, largeUid: large.uid, smallUid: small.uid, snackUid: snack.uid, flowerUid: flower.uid, cash: g.cash, buildings: g.buildings.length };
      }, opts);
    }

    await test('R2·320 声音卡压缩首屏与旧声音契约：折叠/锁定原因/说明折叠/音量44/390·430整卡/无横向溢出', async () => {
      await freshStart();
      await startFreshGame();
      await page.setViewport(320, 568); await page.wait(140);
      await nav('more'); await page.wait(120);
      const d320 = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const vis = (el) => !!(el && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0 && el.checkVisibility && el.checkVisibility());
        const A = window.ZooAudio;
        const card = q('#soundCard');
        const sound = q('[data-act="toggleSound"]'), bgm = q('[data-act="toggleBgm"]'), sfx = q('[data-act="toggleSfx"]'), amb = q('[data-act="toggleAmbient"]');
        const fold = q('[data-act="toggleSoundFold"]');
        const notes = q('.sound-notes-fold');
        return {
          card: R(card), nav: R(q('#bottomnav')), overflow: document.documentElement.scrollWidth > window.innerWidth,
          sound: { text: sound.innerText.trim(), pressed: sound.getAttribute('aria-pressed'), disabled: sound.disabled, vis: vis(sound), r: R(sound) },
          bgm: { text: bgm.innerText.trim(), pressed: bgm.getAttribute('aria-pressed'), disabled: bgm.disabled, desc: bgm.getAttribute('aria-describedby'), vis: vis(bgm), r: R(bgm) },
          sfx: { text: sfx.innerText.trim(), pressed: sfx.getAttribute('aria-pressed'), disabled: sfx.disabled, desc: sfx.getAttribute('aria-describedby'), vis: vis(sfx) },
          amb: { text: amb ? amb.innerText.trim() : '', disabled: amb ? amb.disabled : null, vis: vis(amb) },
          lock: { text: (q('#soundLockReason') || {}).innerText || '', vis: vis(q('#soundLockReason')), r: R(q('#soundLockReason')) },
          fold: { text: fold ? fold.innerText.trim() : '', exp: fold ? fold.getAttribute('aria-expanded') : null, vis: vis(fold), r: R(fold) },
          notes: { exists: !!notes, open: notes ? notes.open : null, summaryVis: vis(notes && notes.querySelector('summary')), summaryH: notes && notes.querySelector('summary') ? notes.querySelector('summary').getBoundingClientRect().height : 0 },
          state: A.getState(), debug: A.debugState(),
          stored: { s: localStorage.getItem('zoo_sound'), b: localStorage.getItem('zoo_bgm'), f: localStorage.getItem('zoo_sfx'), bv: localStorage.getItem('zoo_bgm_vol'), fv: localStorage.getItem('zoo_sfx_vol'), hint: localStorage.getItem('zoo_sound_hint_v1'), muted: localStorage.getItem('zoo_sound_muted'), amb: localStorage.getItem('zoo_ambient') },
          text: card ? card.innerText : ''
        };
      });
      ok(d320.card && d320.card.top >= 100 && d320.card.top <= 200 && d320.card.bottom <= d320.nav.top + 0.5 && !d320.overflow, '320 sound card not first-screen/overflow: ' + JSON.stringify({ card: d320.card, nav: d320.nav, of: d320.overflow }));
      ok(d320.sound.vis && d320.sound.r.height >= 43.5 && d320.sound.r.width >= 43.5 && d320.sound.text.includes('关闭') && d320.sound.pressed === 'false' && !d320.sound.disabled, '320 sound toggle collapsed wrong: ' + JSON.stringify(d320.sound));
      ok(d320.bgm.vis && d320.bgm.r.height >= 43.5 && d320.bgm.r.width >= 43.5 && d320.bgm.disabled && d320.bgm.pressed === 'true' && d320.bgm.desc === 'soundLockReason' && !/已开启/.test(d320.bgm.text), '320 bgm toggle default wrong: ' + JSON.stringify(d320.bgm));
      ok(!d320.sfx.vis && d320.sfx.disabled && d320.sfx.desc === 'soundLockReason', '320 sfx should be folded/locked by default: ' + JSON.stringify(d320.sfx));
      ok(d320.lock.vis && d320.lock.r.bottom <= 505 && /先开启.*总开关/.test(d320.lock.text), '320 lock reason wrong: ' + JSON.stringify(d320.lock));
      ok(d320.fold.vis && d320.fold.r.height >= 43.5 && d320.fold.exp === 'false' && /更多声音设置/.test(d320.fold.text), '320 fold toggle wrong: ' + JSON.stringify(d320.fold));
      ok(d320.notes.exists && d320.notes.open === false && d320.notes.summaryVis && d320.notes.summaryH >= 43.5, '320 notes details default wrong: ' + JSON.stringify(d320.notes));
      ok(d320.state.enabled === false && d320.state.ctxState === 'none' && d320.state.bgmPlaying === false && d320.debug.gestureSeen === false, '320 default audio not silent: ' + JSON.stringify({ s: d320.state, g: d320.debug.gestureSeen }));
      ok(d320.stored.s == null && d320.stored.b == null && d320.stored.f == null && d320.stored.bv == null && d320.stored.fv == null && d320.stored.hint == null && d320.stored.muted == null && d320.stored.amb == null, 'default wrote sound storage: ' + JSON.stringify(d320.stored));
      const banned = /\bP[0-3]\b|\bD(?:7|30)\b|\bR[45]\b|LT2\.4|\bWU\b|\bW_min\b|\bM_ad\b|\bSA\b|\bcare\b|\bCP\b|\bA3\b|\b(?:bld|ani|item|task)_[a-z0-9_]+|\bo_[a-z0-9_]+|§|snake_case/;
      const bm = d320.text.match(banned);
      ok(!bm, 'sound card banned copy: ' + (bm && bm[0]));
      ok(await evalFn(function () { const s = document.querySelector('[data-act="toggleSound"]'); s.scrollIntoView({ block: 'center' }); return true; }), 'scroll sound top');
      await realClick('[data-act="toggleSoundFold"]');
      const exp = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { width: r.width, height: r.height, top: r.top, bottom: r.bottom }; };
        const vis = (el) => !!(el && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0 && el.checkVisibility && el.checkVisibility());
        const fold = q('[data-act="toggleSoundFold"]');
        const vols = [...document.querySelectorAll('#soundCard .sound-vol-seg button')];
        return {
          exp: fold && fold.getAttribute('aria-expanded'), overflow: document.documentElement.scrollWidth > window.innerWidth,
          sfx: { vis: vis(q('[data-act="toggleSfx"]')), h: (R(q('[data-act="toggleSfx"]')) || {}).height, r: R(q('[data-act="toggleSfx"]')) },
          amb: { vis: vis(q('[data-act="toggleAmbient"]')), h: (R(q('[data-act="toggleAmbient"]')) || {}).height, r: R(q('[data-act="toggleAmbient"]')) },
          vols: vols.map((b) => ({ act: b.getAttribute('data-act'), level: b.getAttribute('data-level'), disabled: b.disabled, pressed: b.getAttribute('aria-pressed'), w: R(b).width, h: R(b).height, vis: vis(b) }))
        };
      });
      ok(exp.exp === 'true' && exp.sfx.vis && exp.sfx.h >= 43.5 && exp.amb.vis && exp.amb.h >= 43.5 && exp.sfx.r.width >= 43.5 && exp.amb.r.width >= 43.5 && !exp.overflow, '320 expanded sfx/ambient wrong: ' + JSON.stringify(exp));
      ok(exp.vols.length === 6 && exp.vols.every((b) => b.w >= 43.5 && b.h >= 43.5 && b.disabled && b.vis), '320 volume buttons folded/locked/size wrong: ' + JSON.stringify(exp.vols));
      ok(exp.vols.filter((b) => b.pressed === 'true').map((b) => b.act + ':' + b.level).sort().join(',') === 'setBgmVol:mid,setSfxVol:mid', '320 default volume selection wrong: ' + JSON.stringify(exp.vols));
      // 说明折叠展开
      await realClick('.sound-notes-fold summary'); await page.wait(120);
      const notesOpen = await evalFn(function () {
        const d = document.querySelector('.sound-notes-fold');
        const ps = [...document.querySelectorAll('.sound-notes-body p')];
        return { open: d ? d.open : null, texts: ps.map((p) => p.innerText), vis: ps.every((p) => p.getBoundingClientRect().height > 0 && p.checkVisibility && p.checkVisibility()) };
      });
      ok(notesOpen.open === true && notesOpen.vis && notesOpen.texts.length === 3 && /总开关/.test(notesOpen.texts[0]) && /背景音乐/.test(notesOpen.texts[1]) && /操作音效/.test(notesOpen.texts[2]), 'sound notes fold content wrong: ' + JSON.stringify(notesOpen));
      // 真实点击总开关：解锁 6 音量 + 旧存储键 + 默认关闭可恢复
      await evalFn(function () { document.querySelector('#soundCard').scrollIntoView({ block: 'start' }); return true; });
      await page.wait(100);
      await realClick('[data-act="toggleSound"]');
      await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.enabled === true && s.ctxState === 'running'; }), 1500, 'R2 sound on');
      const on = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const vols = [...document.querySelectorAll('#soundCard .sound-vol-seg button')];
        return {
          state: window.ZooAudio.getState(), debug: window.ZooAudio.debugState(),
          stored: { s: localStorage.getItem('zoo_sound'), hint: localStorage.getItem('zoo_sound_hint_v1'), muted: localStorage.getItem('zoo_sound_muted') },
          sound: { text: q('[data-act="toggleSound"]').innerText.trim(), pressed: q('[data-act="toggleSound"]').getAttribute('aria-pressed') },
          vols: vols.map((b) => ({ act: b.getAttribute('data-act'), level: b.getAttribute('data-level'), disabled: b.disabled, pressed: b.getAttribute('aria-pressed'), w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height })),
          lockVis: !!(q('#soundLockReason') && q('#soundLockReason').checkVisibility && q('#soundLockReason').checkVisibility()),
          amb: { disabled: q('[data-act="toggleAmbient"]').disabled, pressed: q('[data-act="toggleAmbient"]').getAttribute('aria-pressed'), text: q('[data-act="toggleAmbient"]').innerText.trim() }
        };
      });
      ok(on.state.enabled && on.state.bgmPlaying && on.debug.gestureSeen && on.state.ctxState === 'running', 'R2 sound on state wrong: ' + JSON.stringify({ s: on.state, g: on.debug.gestureSeen }));
      ok(on.stored.s === '1' && on.stored.hint === '1' && on.stored.muted === '0' && on.sound.pressed === 'true' && on.sound.text.includes('已开启'), 'R2 sound on storage/UI wrong: ' + JSON.stringify(on.sound) + ' ' + JSON.stringify(on.stored));
      ok(on.vols.length === 6 && on.vols.every((b) => !b.disabled && b.w >= 43.5 && b.h >= 43.5) && !on.lockVis, 'R2 volumes not unlocked after sound on: ' + JSON.stringify(on.vols) + ' lock=' + on.lockVis);
      ok(on.amb.disabled === false && on.amb.pressed === 'false' && /已关闭|待开启/.test(on.amb.text), 'R2 ambient default after sound on wrong: ' + JSON.stringify(on.amb));
      await realClick('[data-act="toggleSound"]');
      await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.enabled === false && s.bgmPlaying === false; }), 1200, 'R2 sound off');
      const off = await evalFn(function () { return { stored: localStorage.getItem('zoo_sound'), state: window.ZooAudio.getState(), lockVis: !!(document.querySelector('#soundLockReason') && document.querySelector('#soundLockReason').checkVisibility && document.querySelector('#soundLockReason').checkVisibility()) }; });
      ok(off.state.enabled === false && off.state.bgmPlaying === false && off.stored === '0' && off.lockVis, 'R2 sound off wrong: ' + JSON.stringify({ s: off.state.enabled, st: off.stored, lv: off.lockVis }));
      // 390/430 整卡可见
      await freshStart();
      await startFreshGame();
      for (const [w, h] of [[390, 844], [430, 932]]) {
        await page.setViewport(w, h); await page.wait(140);
        await nav('more'); await page.wait(120);
        const full = await evalFn(function () {
          const q = (s) => document.querySelector(s);
          const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
          const vis = (el) => !!(el && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0 && el.checkVisibility && el.checkVisibility());
          const card = q('#soundCard');
          const btns = ['toggleSound', 'toggleBgm', 'toggleSfx', 'toggleAmbient'].map((a) => { const b = q('#soundCard [data-act="' + a + '"]'); return { act: a, vis: vis(b), h: b ? b.getBoundingClientRect().height : 0, w: b ? b.getBoundingClientRect().width : 0 }; });
          const vols = [...document.querySelectorAll('#soundCard .sound-vol-seg button')].map((b) => ({ vis: vis(b), h: b.getBoundingClientRect().height, w: b.getBoundingClientRect().width }));
          return { card: R(card), btns, vols, lock: vis(q('#soundLockReason')), ih: window.innerHeight, overflow: document.documentElement.scrollWidth > window.innerWidth, state: window.ZooAudio.getState() };
        });
        ok(full.card && full.card.bottom <= full.ih && !full.overflow, w + ' sound card overflow: ' + JSON.stringify({ card: full.card, ih: full.ih }));
        ok(full.btns.length === 4 && full.btns.every((b) => b.vis && b.h >= 43.5 && b.w >= 43.5) && full.vols.length === 6 && full.vols.every((b) => b.vis && b.h >= 43.5 && b.w >= 43.5) && full.lock, w + ' sound card controls not visible/44: ' + JSON.stringify({ b: full.btns, v: full.vols, lock: full.lock }));
        ok(full.state.enabled === false && full.state.ctxState === 'none' && full.state.bgmPlaying === false, w + ' sound auto-created before gesture: ' + JSON.stringify({ e: full.state.enabled, c: full.state.ctxState }));
      }
    });

    await test('R2·320 #sceneViewEntry 44px与切换视图弹层：三选项/旧setMapView保留/390·430原分段/Esc·遮罩·焦点归还', async () => {
      await freshStart();
      await startFreshGame();
      await page.setViewport(320, 568); await page.wait(140);
      const fx = await r2PlaceFullFixture({});
      ok(fx && fx.ok, 'view fixture failed: ' + JSON.stringify(fx));
      await repaintScene(); await page.wait(200);
      await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(180);
      const before = await evalFn(function () {
        const g = window.ZooApp.game;
        return { cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, paused: g.paused, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      const e = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const entry = q('#sceneViewEntry');
        const stage = R(q('#sceneStage'));
        const er = R(entry);
        const blockers = { bubble: R(q('#sceneBubble')), habitats: R(q('.scene-habitats')), facilities: R(q('.scene-facilities')), dock: R(q('#sceneDock')), nav: R(q('#bottomnav')) };
        const ov = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
        const cx = er.left + er.width / 2, cy = er.top + er.height / 2;
        const hit = document.elementFromPoint(cx, cy);
        return {
          exists: !!entry, act: entry && entry.getAttribute('data-act'), hasPopup: entry && entry.getAttribute('aria-haspopup'),
          label: entry && entry.getAttribute('aria-label'), title: entry && entry.getAttribute('title'), expand: entry && entry.getAttribute('aria-expanded'),
          rect: er, stage, topOff: er.top - stage.top, rightOff: stage.right - er.right, z: entry ? getComputedStyle(entry).zIndex : '',
          vis: !!(entry && entry.checkVisibility && entry.checkVisibility()), hitSelf: !!(hit && (hit === entry || entry.contains(hit))),
          overlaps: { bubble: ov(er, blockers.bubble), habitats: ov(er, blockers.habitats), facilities: ov(er, blockers.facilities), dock: ov(er, blockers.dock), nav: ov(er, blockers.nav) },
          geometry: { stage: R(q('#sceneStage')), dock: R(q('#sceneDock')), nav: R(q('#bottomnav')), bubble: blockers.bubble, habitats: blockers.habitats },
          overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      });
      ok(e.exists && e.act === 'openViewSwitch' && e.hasPopup === 'dialog' && e.title === '切换视图' && e.label === '切换视图（当前：场景）' && e.expand === 'false', 'R2 320 entry attrs wrong: ' + JSON.stringify(e));
      ok(e.vis && Math.abs(e.rect.width - 44) <= 1 && Math.abs(e.rect.height - 44) <= 1 && e.topOff >= 4 && e.topOff <= 8 && e.rightOff >= 4 && e.rightOff <= 8 && Number(e.z) >= 10 && e.hitSelf, 'R2 320 entry geometry/hit wrong: ' + JSON.stringify(e));
      ok(!e.overlaps.bubble && !e.overlaps.habitats && !e.overlaps.facilities && !e.overlaps.dock && !e.overlaps.nav && !e.overflow, 'R2 320 entry overlaps: ' + JSON.stringify(e.overlaps));
      ok(Math.abs(e.geometry.stage.height - 292) <= 1 && Math.abs(e.geometry.dock.height - 56) <= 1 && e.geometry.stage.bottom <= e.geometry.dock.top + 1 && e.geometry.dock.bottom <= e.geometry.nav.top + 1 && e.geometry.bubble.bottom < e.geometry.habitats.top, 'R2 320 scene geometry wrong: ' + JSON.stringify(e.geometry));
      await realClick('#sceneViewEntry');
      const modal = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { width: r.width, height: r.height, top: r.top, bottom: r.bottom }; };
        const m = q('#overlay .modal');
        const close = q('.modal-head [data-act="closeOverlay"]');
        return {
          open: !!m, role: m && m.getAttribute('role'), modal: m && m.getAttribute('aria-modal'), labelledby: m && m.getAttribute('aria-labelledby'), title: (q('#modalTitle') || {}).innerText || '',
          close: { aria: close && close.getAttribute('aria-label'), r: R(close) },
          opts: [...document.querySelectorAll('#overlay [data-act="setMapView"]')].map((b) => ({ mode: b.getAttribute('data-mode'), text: b.innerText.trim(), pressed: b.getAttribute('aria-pressed'), r: R(b), vis: !!(b.checkVisibility && b.checkVisibility()) })),
          active: document.activeElement ? document.activeElement.className : '', expand: q('#sceneViewEntry') && q('#sceneViewEntry').getAttribute('aria-expanded')
        };
      });
      ok(modal.open && modal.role === 'dialog' && modal.modal === 'true' && modal.labelledby === 'modalTitle' && modal.title === '切换视图', 'R2 view modal semantics/title wrong: ' + JSON.stringify(modal));
      ok(modal.close.aria === '关闭' && modal.close.r.width >= 43.5 && modal.close.r.height >= 43.5 && modal.expand === 'true', 'R2 view modal close/expanded wrong: ' + JSON.stringify(modal.close));
      ok(modal.opts.length === 3 && modal.opts.every((o) => o.vis && o.r.height >= 43.5) && modal.opts.map((o) => o.mode).join(',') === 'scene,grid,slots' && modal.opts[0].pressed === 'true' && /场景/.test(modal.opts[0].text) && /网格/.test(modal.opts[1].text) && /槽位卡/.test(modal.opts[2].text), 'R2 view options wrong: ' + JSON.stringify(modal.opts));
      await pressEscape();
      const esc = await evalFn(function () { const a = document.activeElement; const m = document.querySelector('#overlay .modal'); return { overlay: !!m, activeId: a && a.id, activeEntry: a === document.querySelector('#sceneViewEntry'), expand: document.querySelector('#sceneViewEntry') && document.querySelector('#sceneViewEntry').getAttribute('aria-expanded') }; });
      ok(!esc.overlay && esc.activeEntry && esc.expand === 'false', 'R2 view Esc/focus return wrong: ' + JSON.stringify(esc));
      await realClick('#sceneViewEntry'); await page.wait(100);
      await page.evaluate("document.querySelector('.modal-backdrop').click()"); await page.wait(140);
      const backdrop = await evalFn(function () { const a = document.activeElement; return { overlay: !!document.querySelector('#overlay .modal'), activeEntry: a === document.querySelector('#sceneViewEntry'), expand: document.querySelector('#sceneViewEntry') && document.querySelector('#sceneViewEntry').getAttribute('aria-expanded') }; });
      ok(!backdrop.overlay && backdrop.activeEntry && backdrop.expand === 'false', 'R2 view backdrop/focus return wrong: ' + JSON.stringify(backdrop));
      await realClick('#sceneViewEntry'); await page.wait(100);
      await realClick('#overlay [data-act="setMapView"][data-mode="grid"]'); await page.wait(160);
      const grid = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const seg = q('.park-head .scene-seg');
        return { map: window.ZooApp.mapMode, overlay: !!q('#overlay .modal'), grid: !!q('.map-grid'), stage: !!q('#sceneStage'), segVis: !!(seg && seg.checkVisibility && seg.checkVisibility()), segRect: seg ? { top: seg.getBoundingClientRect().top, bottom: seg.getBoundingClientRect().bottom } : null, scrollY: window.scrollY, ih: window.innerHeight, segBtns: [...document.querySelectorAll('.park-head [data-act="setMapView"]')].map((b) => ({ mode: b.getAttribute('data-mode'), vis: !!(b.checkVisibility && b.checkVisibility()), h: b.getBoundingClientRect().height, pressed: b.getAttribute('aria-pressed') })) };
      });
      ok(grid.map === 'grid' && !grid.overlay && grid.grid && !grid.stage && grid.segVis && grid.segRect && grid.segRect.top >= 0 && grid.segRect.bottom <= grid.ih && grid.scrollY === 0 && grid.segBtns.length === 3 && grid.segBtns.every((b) => b.vis && b.h >= 43.5) && grid.segBtns.some((b) => b.mode === 'grid' && b.pressed === 'true'), 'R2 320 grid switch/top viewbar wrong: ' + JSON.stringify(grid));
      await realClick('.park-head [data-act="setMapView"][data-mode="slots"]'); await page.wait(160);
      const slots = await evalFn(function () { return { map: window.ZooApp.mapMode, slots: document.querySelectorAll('.slot-card').length, overlay: !!document.querySelector('#overlay .modal') }; });
      ok(slots.map === 'slots' && slots.slots >= 1 && !slots.overlay, 'R2 320 slots switch wrong: ' + JSON.stringify(slots));
      await realClick('.park-head [data-act="setMapView"][data-mode="scene"]'); await page.wait(180);
      const sceneBack = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const g = window.ZooApp.game;
        return { map: window.ZooApp.mapMode, stage: !!q('#sceneStage'), dock: !!q('#sceneDock'), entryVis: !!(q('#sceneViewEntry') && q('#sceneViewEntry').checkVisibility && q('#sceneViewEntry').checkVisibility()), label: q('#sceneViewEntry') && q('#sceneViewEntry').getAttribute('aria-label'), bubble: !!q('#sceneBubble'), cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, paused: g.paused, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(sceneBack.map === 'scene' && sceneBack.stage && sceneBack.dock && sceneBack.entryVis && sceneBack.label === '切换视图（当前：场景）' && sceneBack.bubble && sceneBack.cash === before.cash && sceneBack.stock === before.stock && sceneBack.paused === before.paused && !sceneBack.overflow, 'R2 return scene/state wrong: ' + JSON.stringify({ back: sceneBack, before }));
      // 旧隐藏分段直接 click 仍可切槽位卡（兼容旧测试）
      await evalFn(function () { document.querySelector('.park-head [data-act="setMapView"][data-mode="slots"]').click(); }); await page.wait(150);
      const legacy = await evalFn(function () { return { map: window.ZooApp.mapMode, slots: document.querySelectorAll('.slot-card').length }; });
      ok(legacy.map === 'slots' && legacy.slots >= 1, 'R2 legacy setMapView click broken: ' + JSON.stringify(legacy));
      await realClick('.park-head [data-act="setMapView"][data-mode="scene"]'); await page.wait(160);
      ok((await page.evaluate('window.ZooApp.mapMode')) === 'scene' && await page.visible('#sceneStage'), 'R2 return scene via seg failed');
      for (const [w, h] of [[390, 844], [430, 932]]) {
        await page.setViewport(w, h); await page.wait(140);
        await nav('park'); await page.wait(140);
        const seg0 = await evalFn(function () {
          const q = (s) => document.querySelector(s);
          const seg = q('.park-head .scene-seg');
          const entry = q('#sceneViewEntry');
          return { segVis: !!(seg && seg.checkVisibility && seg.checkVisibility()), entryVis: !!(entry && entry.checkVisibility && entry.checkVisibility()), entryDisplay: entry ? getComputedStyle(entry).display : '', btns: [...seg.querySelectorAll('[data-act="setMapView"]')].map((b) => ({ mode: b.getAttribute('data-mode'), h: b.getBoundingClientRect().height, vis: !!(b.checkVisibility && b.checkVisibility()), pressed: b.getAttribute('aria-pressed') })), overflow: document.documentElement.scrollWidth > window.innerWidth };
        });
        ok(seg0.segVis && !seg0.entryVis && seg0.entryDisplay === 'none' && seg0.btns.length === 3 && seg0.btns.every((b) => b.vis && b.h >= 43.5) && seg0.btns[0].pressed === 'true' && !seg0.overflow, w + ' seg/entry desktop state wrong: ' + JSON.stringify(seg0));
        await realClick('.park-head [data-act="setMapView"][data-mode="grid"]'); await page.wait(130);
        ok((await page.evaluate('window.ZooApp.mapMode')) === 'grid' && await page.visible('.map-grid'), w + ' grid real click failed');
        await realClick('.park-head [data-act="setMapView"][data-mode="slots"]'); await page.wait(130);
        ok((await page.evaluate('window.ZooApp.mapMode')) === 'slots' && (await page.evaluate("document.querySelectorAll('.slot-card').length")) >= 1, w + ' slots real click failed');
        await realClick('.park-head [data-act="setMapView"][data-mode="scene"]'); await page.wait(150);
        ok((await page.evaluate('window.ZooApp.mapMode')) === 'scene' && await page.visible('#sceneStage'), w + ' scene real click failed');
      }
    });

    await test('R2·帮助弹层 6 段 16 列表项：顺序/字号/短块/关键词/滚动到底/焦点/零内部词/320·390', async () => {
      await freshStart();
      await startFreshGame();
      await nav('more');
      ok(await page.click('#view [data-act="help"]'), 'open help'); await page.wait(150);
      const h = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const sections = [...document.querySelectorAll('#overlay .help-section')].map((s) => ({ key: s.getAttribute('data-help-section'), h3: (s.querySelector('h3') || {}).innerText || '', lis: [...s.querySelectorAll('li')].map((li) => li.innerText) }));
        const modal = q('#overlay .modal');
        const close = q('#overlay .modal-foot [data-act="closeOverlay"]');
        const body = q('#overlay .modal-body');
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        return {
          sections, liCount: document.querySelectorAll('#overlay .help-list li').length, directP: document.querySelectorAll('#overlay .help-box > p').length,
          title: (q('#modalTitle') || {}).innerText || '', modal: R(modal), close: { text: close ? close.innerText.trim() : '', r: R(close) },
          body: body ? { sh: body.scrollHeight, ch: body.clientHeight, r: R(body) } : null,
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          styles: sections.map((s) => { const sec = q('#overlay .help-section[data-help-section="' + s.key + '"]'); const h3 = sec && sec.querySelector('h3'); const li = sec && sec.querySelector('li'); return { h3: h3 ? { fs: parseFloat(getComputedStyle(h3).fontSize), fw: Number(getComputedStyle(h3).fontWeight) } : null, li: li ? { fs: parseFloat(getComputedStyle(li).fontSize), lh: parseFloat(getComputedStyle(li).lineHeight), fs2: parseFloat(getComputedStyle(li).fontSize) } : null }; }),
          glass: (() => { const box = q('#overlay .help-box'); if (!box) return null; const cs = getComputedStyle(box); return { display: cs.display, gap: cs.gap }; })(),
          text: (q('#overlay .modal') || {}).innerText || ''
        };
      });
      const exH3 = ['玩法', '核心规则', '模拟器口径', '系统入口', '简化说明', '存档'];
      const exCounts = [3, 3, 1, 4, 4, 1];
      ok(h.sections.length === 6 && h.sections.map((s) => s.h3).join('|') === exH3.join('|'), 'help sections/h3 order wrong: ' + JSON.stringify(h.sections.map((s) => [s.key, s.h3])));
      ok(h.sections.map((s) => s.lis.length).join(',') === exCounts.join(',') && h.liCount === 16 && h.directP === 0, 'help li counts/directP wrong: ' + JSON.stringify({ counts: h.sections.map((s) => s.lis.length), total: h.liCount, p: h.directP }));
      ok(/帮助/.test(h.title) && h.close.text === '知道了' && h.close.r.width >= 43.5 && h.close.r.height >= 43.5 && !h.overflow, 'help title/close/overflow wrong: ' + JSON.stringify({ title: h.title, close: h.close, of: h.overflow }));
      ok(h.styles.every((s) => s.h3 && s.h3.fs >= 13.5 && s.h3.fw >= 700 && s.li && s.li.fs >= 12.5 && s.li.lh / s.li.fs >= 1.5), 'help typography wrong: ' + JSON.stringify(h.styles));
      const all = h.text;
      for (const kw of ['全量完整版', '146', '47', '295', '4×', '福利', '口碑', '研究', '5 线', '8 项', '12 项', '保育点', '不可兑现金', '存档', '自动槽', '手动槽', '导出', '导入', '繁育 / 谱系 / 遗传', '野外摄影', '员工培训', '研究记录']) ok(all.includes(kw), 'help missing keyword: ' + kw);
      ok(!/审计点|Rep\s*\+|\x60|\bW_min\b|\bcare\b|\b(?:bld|ani|item|task)_[a-z0-9_]+|\bo_[a-z0-9_]+/.test(all), 'help contains banned internal copy');
      const maxLen = Math.max(...h.sections.flatMap((s) => s.lis).map((x) => x.length));
      ok(maxLen <= 120, 'help li too long: ' + maxLen);
      ok(/第 1 天 08:00 初始暂停/.test(h.sections[0].lis[0]) && /4×/.test(h.sections[0].lis[0]) && /295 蓝图/.test(h.sections[0].lis[0]) && /不提供贷款 \/ 重整 \/ 账号联网/.test(h.sections[4].lis[h.sections[4].lis.length - 1]), 'help key lines missing: ' + JSON.stringify({ first: h.sections[0].lis[0], last: h.sections[4].lis.slice(-1) }));
      // 关闭后焦点回帮助按钮
      await realClick('#overlay .modal-foot [data-act="closeOverlay"]'); await page.wait(150);
      const focus = await evalFn(function () { const a = document.activeElement; return { open: !!document.querySelector('#overlay .modal'), bodyOverlay: document.body.classList.contains('overlay-open'), activeAct: a && a.getAttribute && a.getAttribute('data-act'), isHelp: a === document.querySelector('#view [data-act="help"]') }; });
      ok(!focus.open && !focus.bodyOverlay && focus.activeAct === 'help' && focus.isHelp, 'help close/focus return wrong: ' + JSON.stringify(focus));
      // 320 视口完整、可滚动、首条/末条可见
      await page.setViewport(320, 568); await page.wait(140);
      await page.click('#view [data-act="help"]'); await page.wait(150);
      const h320 = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const m = q('#overlay .modal'), b = q('#overlay .modal-body'), c = q('#overlay .modal-foot [data-act="closeOverlay"]');
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const first = q('#overlay .help-list li');
        return { modal: R(m), body: { sh: b.scrollHeight, ch: b.clientHeight, r: R(b) }, close: R(c), first: { text: first.innerText, r: R(first) }, ih: window.innerHeight, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(h320.modal && h320.modal.left >= -0.5 && h320.modal.right <= 320.5 && h320.modal.top >= -0.5 && h320.modal.bottom <= 568.5 && !h320.overflow, 'help 320 modal outside viewport/overflow: ' + JSON.stringify({ m: h320.modal, of: h320.overflow }));
      ok(h320.body.sh > h320.body.ch && h320.first.r.height > 0 && h320.close.width >= 43.5 && h320.close.height >= 43.5, 'help 320 scroll/close/first invisible: ' + JSON.stringify(h320));
      await evalFn(function () { const b = document.querySelector('#overlay .modal-body'); b.scrollTop = b.scrollHeight; return true; }); await page.wait(120);
      const bottom = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const b = q('#overlay .modal-body'); const br = b.getBoundingClientRect();
        const li = [...document.querySelectorAll('#overlay .help-list li')].pop(); const lr = li.getBoundingClientRect();
        const text = (q('#overlay .modal') || {}).innerText || '';
        return { lastText: li.innerText, visible: lr.top >= br.top - 1 && lr.bottom <= br.bottom + 1, text, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(bottom.visible && /存档/.test(bottom.text) && /不提供贷款 \/ 重整 \/ 账号联网/.test(bottom.text) && !bottom.overflow, 'help 320 bottom not visible: ' + JSON.stringify({ vis: bottom.visible, last: bottom.lastText.slice(0, 40), of: bottom.overflow }));
      const bm2 = bottom.text.match(/审计点|Rep\s*\+|\x60|\bW_min\b|\bcare\b/);
      ok(!bm2, 'help 320 banned copy: ' + (bm2 && bm2[0]));
      await realClick('#overlay .modal-foot [data-act="closeOverlay"]'); await page.wait(120);
      await page.setViewport(390, 844); await page.wait(100);
    });

    await test('R2·320 气泡状态行与阶段条可读不截断：10px/可换行/全部警示标签/阶段条≤62.5/四态/几何', async () => {
      await freshStart();
      await startFreshGame();
      await page.setViewport(320, 568); await page.wait(140);
      const s1 = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const bar = q('.scene-stagebar'), prog = q('.stagebar-progress'), hint = q('.stagebar-hint'), p = q('[data-stage-primary]');
        const cs = (el) => getComputedStyle(el);
        const status = q('#sceneBubbleStatus');
        return {
          bar: bar ? { step: bar.getAttribute('data-step'), progress: bar.getAttribute('data-progress'), aria: bar.getAttribute('aria-label'), text: bar.innerText, r: R(bar) } : null,
          prog: prog ? { fs: parseFloat(cs(prog).fontSize), lh: parseFloat(cs(prog).lineHeight), to: cs(prog).textOverflow, ov: cs(prog).overflow, ws: cs(prog).whiteSpace, sw: prog.scrollWidth, cw: prog.clientWidth } : null,
          hint: hint ? { fs: parseFloat(cs(hint).fontSize), lh: parseFloat(cs(hint).lineHeight), to: cs(hint).textOverflow, ov: cs(hint).overflow, sw: hint.scrollWidth, cw: hint.clientWidth, text: hint.innerText } : null,
          primary: p ? { text: p.innerText.trim(), act: p.getAttribute('data-act'), h: p.getBoundingClientRect().height, inView: p.getBoundingClientRect().top >= 0 && p.getBoundingClientRect().bottom <= window.innerHeight } : null,
          stage: R(q('#sceneStage')), dock: R(q('#sceneDock')), nav: R(q('#bottomnav')),
          statusText: status ? status.textContent : '', overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      });
      ok(s1.bar && s1.bar.step === '1' && s1.bar.r.height <= 62.5 && !s1.overflow, 'R2 320 stage1 bar height/step wrong: ' + JSON.stringify(s1.bar));
      ok(s1.prog && s1.prog.fs >= 9.5 && s1.prog.lh / s1.prog.fs <= 1.4 && s1.prog.to !== 'ellipsis' && s1.prog.ov === 'visible' && s1.prog.ws === 'nowrap' && s1.prog.sw <= s1.prog.cw + 1, 'R2 320 stage1 progress style wrong: ' + JSON.stringify(s1.prog));
      ok(s1.hint && s1.hint.fs >= 9.5 && s1.hint.to !== 'ellipsis' && s1.hint.ov === 'visible' && s1.hint.sw <= s1.hint.cw + 1, 'R2 320 stage1 hint style wrong: ' + JSON.stringify(s1.hint));
      ok(s1.primary && s1.primary.h >= 43.5 && s1.primary.inView && s1.primary.act === 'previewBlueprint' && /295/.test(s1.primary.text), 'R2 320 stage1 primary wrong: ' + JSON.stringify(s1.primary));
      ok(Math.abs(s1.stage.height - 292) <= 1 && Math.abs(s1.dock.height - 56) <= 1 && s1.stage.bottom <= s1.dock.top + 1 && s1.dock.bottom <= s1.nav.top + 1, 'R2 320 stage1 geometry wrong: ' + JSON.stringify({ st: s1.stage, dk: s1.dock, nv: s1.nav }));
      ok(/现金\s+[\d,]+G/.test(s1.statusText) && /在园\s*\d+\s*人/.test(s1.statusText) && /展区\s*\d+\s*个/.test(s1.statusText) && /动物\s*\d+\s*批/.test(s1.statusText), 'R2 empty guide status format wrong: ' + s1.statusText);
      const cash0 = await page.evaluate('window.ZooApp.game.cash');
      await realClick('[data-stage-primary]'); await page.wait(100);
      const bpModal = await evalFn(function () { return { overlay: !!document.querySelector('.modal-backdrop'), title: (document.querySelector('#modalTitle') || {}).innerText || '', confirm: !!document.querySelector('[data-act="confirmBlueprint"]'), cash: window.ZooApp.game.cash, adopted: !!(window.ZooApp.game.ui && window.ZooApp.game.ui.blueprintAdopted) }; });
      ok(bpModal.overlay && /采用 295G/.test(bpModal.title) && bpModal.confirm && bpModal.cash === cash0 && !bpModal.adopted, 'R2 blueprint confirm modal wrong: ' + JSON.stringify(bpModal));
      ok(await page.click('[data-act="confirmBlueprint"]'), 'R2 confirm blueprint'); await page.wait(180);
      const s2 = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const bar = q('.scene-stagebar'), prog = q('.stagebar-progress'), hint = q('.stagebar-hint');
        const p = q('[data-stage-primary]'), staff = q('.stagebar-staff');
        const cs = (el) => getComputedStyle(el);
        const g = window.ZooApp.game;
        return {
          cash: g.cash, adopted: !!(g.ui && g.ui.blueprintAdopted), staff: g.staff.length, paused: g.paused,
          step: bar && bar.getAttribute('data-step'), progress: bar && bar.getAttribute('data-progress'), aria: bar && bar.getAttribute('aria-label'), text: bar ? bar.innerText : '', barH: bar ? bar.getBoundingClientRect().height : 0,
          prog: prog ? { fs: parseFloat(cs(prog).fontSize), lh: parseFloat(cs(prog).lineHeight), to: cs(prog).textOverflow, ov: cs(prog).overflow, sw: prog.scrollWidth, cw: prog.clientWidth } : null,
          hint: hint ? { fs: parseFloat(cs(hint).fontSize), to: cs(hint).textOverflow, ov: cs(hint).overflow, sw: hint.scrollWidth, cw: hint.clientWidth } : null,
          primary: p ? { text: p.innerText.trim(), act: p.getAttribute('data-act'), h: p.getBoundingClientRect().height } : null,
          staffBtn: staff ? { text: staff.innerText.trim(), h: staff.getBoundingClientRect().height } : null, overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      });
      ok(s2.adopted && s2.cash === cash0 - 295 && s2.staff === 0 && s2.paused === true && s2.step === '2' && s2.barH <= 62.5 && !s2.overflow, 'R2 blueprint/stage2 wrong: ' + JSON.stringify({ c: s2.cash, a: s2.adopted, st: s2.step, h: s2.barH }));
      ok(/建第一座展馆|接收员工/.test(s2.progress || '') && /接收员工/.test(s2.text) && /不会自动招/.test(s2.text) && /接收员工/.test(s2.aria || '') && /不会自动招/.test(s2.aria || ''), 'R2 stage2 full copy missing: ' + JSON.stringify({ p: s2.progress, t: s2.text.slice(0, 80), a: (s2.aria || '').slice(0, 100) }));
      ok(s2.prog && s2.prog.fs >= 9.5 && s2.prog.lh / s2.prog.fs <= 1.4 && s2.prog.to !== 'ellipsis' && s2.prog.ov === 'visible' && s2.prog.sw <= s2.prog.cw + 1, 'R2 stage2 progress style wrong: ' + JSON.stringify(s2.prog));
      ok(s2.hint && s2.hint.fs >= 9.5 && s2.hint.to !== 'ellipsis' && s2.hint.ov === 'visible' && s2.hint.sw <= s2.hint.cw + 1, 'R2 stage2 hint style wrong: ' + JSON.stringify(s2.hint));
      ok(s2.primary && s2.primary.h >= 43.5 && /继续原倍速/.test(s2.primary.text) && s2.staffBtn && s2.staffBtn.h >= 43.5 && /去员工页/.test(s2.staffBtn.text), 'R2 stage2 ctas wrong: ' + JSON.stringify({ p: s2.primary, s: s2.staffBtn }));
      // 第二阶段：真实动物状态行 + 补料 + 阶段3 + done
      await freshStart(); await startFreshGame();
      await page.setViewport(320, 568); await page.wait(140);
      const fx = await r2PlaceFullFixture({});
      ok(fx && fx.ok, 'R2 status fixture failed: ' + JSON.stringify(fx));
      await repaintScene(); await page.wait(200);
      await waitUntil(async () => await evalFn(function () { const a = document.querySelector('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); return !!(a && a.getBoundingClientRect().width > 0); }), 2500, 'R2 panda sprite');
      await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160);
      const st = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const s = q('#sceneBubbleStatus'); const cs = s ? getComputedStyle(s) : null;
        const bubble = R(q('#sceneBubble')), habs = R(q('.scene-habitats'));
        const bar = q('.scene-stagebar'), prog = q('.stagebar-progress'), hint = q('.stagebar-hint'), p = q('[data-stage-primary]');
        const bc = (el) => getComputedStyle(el);
        return {
          live: s && s.getAttribute('data-live'), text: s ? s.textContent : '',
          statusStyle: cs ? { fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), to: cs.textOverflow, ov: cs.overflow, mh: cs.maxHeight, ws: cs.whiteSpace, clamp: cs.webkitLineClamp, sw: s.scrollWidth, cw: s.clientWidth, sh: s.scrollHeight, ch: s.clientHeight } : null,
          bubble, habs, bubbleGap: bubble && habs ? habs.top - bubble.bottom : -1,
          close: R(q('[data-act="closeSceneDialog"]')),
          bar: bar ? { step: bar.getAttribute('data-step'), progress: bar.getAttribute('data-progress'), h: bar.getBoundingClientRect().height } : null,
          prog: prog ? { fs: parseFloat(bc(prog).fontSize), to: bc(prog).textOverflow, ov: bc(prog).overflow, sw: prog.scrollWidth, cw: prog.clientWidth } : null,
          hint: hint ? { fs: parseFloat(bc(hint).fontSize), to: bc(hint).textOverflow, ov: bc(hint).overflow } : null,
          primary: p ? { text: p.innerText.trim(), act: p.getAttribute('data-act'), h: p.getBoundingClientRect().height } : null,
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          cash: window.ZooApp.game.cash, stock: window.ZooApp.game.full.inventory.stock.item_bamboo_shoot || 0
        };
      });
      ok(st.live === 'bubbleStatus' && /福利\s+\d+\/100/.test(st.text) && /在展\s*1\s*只/.test(st.text) && /竹笋库存\s+0\s*份/.test(st.text), 'R2 status content wrong: ' + st.text);
      ok(/缺照护/.test(st.text) && /缺兽医/.test(st.text) && /缺景观/.test(st.text) && !/项需关注/.test(st.text), 'R2 status warning labels wrong: ' + st.text);
      ok(st.statusStyle && st.statusStyle.fs >= 10 && st.statusStyle.lh / st.statusStyle.fs >= 1.3 && st.statusStyle.to !== 'ellipsis' && st.statusStyle.ov !== 'hidden' && st.statusStyle.mh === 'none' && /pre-line/.test(st.statusStyle.ws) && /^(none|unset)$/.test(String(st.statusStyle.clamp)) && st.statusStyle.sw <= st.statusStyle.cw + 1 && st.statusStyle.sh <= st.statusStyle.ch + 2, 'R2 status style wrong: ' + JSON.stringify(st.statusStyle));
      ok(st.bubble && st.habs && st.bubble.bottom <= st.habs.top - 4 && st.bubbleGap >= 4 && st.close && st.close.width >= 43.5 && st.close.height >= 43.5 && !st.overflow, 'R2 status geometry wrong: ' + JSON.stringify({ b: st.bubble, h: st.habs, gap: st.bubbleGap, close: st.close }));
      ok(st.bar && st.bar.step === '3' && st.bar.h <= 62.5 && st.prog && st.prog.fs >= 9.5 && st.prog.to !== 'ellipsis' && st.prog.ov === 'visible' && st.prog.sw <= st.prog.cw + 1 && st.hint && st.hint.fs >= 9.5 && st.primary && st.primary.h >= 43.5 && st.overflow === false, 'R2 stage3 bar wrong: ' + JSON.stringify({ b: st.bar, p: st.prog, h: st.hint, p2: st.primary }));
      const beforeFeed = { cash: st.cash, stock: st.stock };
      await realClick('[data-scene-action="feed"]'); await page.wait(220);
      const fed = await evalFn(function () { const g = window.ZooApp.game; const s = document.querySelector('#sceneBubbleStatus'); const t = document.querySelector('#sceneBubbleText'); return { cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0, status: s ? s.textContent : '', bubble: t ? t.textContent : '' }; });
      ok(fed.cash === beforeFeed.cash - 5 && fed.stock === beforeFeed.stock + 1 && /竹笋库存\s+1\s*份/.test(fed.status) && /送到啦|竹笋/.test(fed.bubble), 'R2 feed status/economy wrong: ' + JSON.stringify({ fed, beforeFeed }));
      await evalFn(function () { const g = window.ZooApp.game; g.stats.firstVisitorAt = g.totalMin; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await waitUntil(async () => await evalFn(function () { const b = document.querySelector('.scene-stagebar'); return !!(b && b.classList.contains('done')); }), 1800, 'R2 stage done');
      const done = await evalFn(function () { const b = document.querySelector('.scene-stagebar'); return { done: !!(b && b.classList.contains('done')), text: b ? b.innerText : '', h: b ? b.getBoundingClientRect().height : 0, primary: document.querySelectorAll('[data-stage-primary]').length, overflow: document.documentElement.scrollWidth > window.innerWidth }; });
      ok(done.done && /开园啦/.test(done.text) && done.h <= 62.5 && done.primary === 0 && !done.overflow, 'R2 stage done wrong: ' + JSON.stringify(done));
      // 390 回归
      await page.setViewport(390, 844); await page.wait(160); await nav('park'); await page.wait(160);
      const g390 = await evalFn(function () { const q = (s) => document.querySelector(s); const R = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height }; }; const s = q('#sceneBubbleStatus'); return { stage: R(q('#sceneStage')), dock: R(q('#sceneDock')), status: s ? { text: s.textContent, sw: s.scrollWidth, cw: s.clientWidth } : null, barH: q('.scene-stagebar') ? q('.scene-stagebar').getBoundingClientRect().height : null, overflow: document.documentElement.scrollWidth > window.innerWidth }; });
      ok(g390.stage.bottom <= g390.dock.top + 1 && g390.barH <= 80 && !g390.overflow && g390.status && g390.status.sw <= g390.status.cw + 1 && /竹笋库存/.test(g390.status.text), 'R2 390 regression wrong: ' + JSON.stringify(g390));
    });

    await test('R2·纯文字 [图位] 去重不叠字与核心操作：img=0/同容器同名≤1/≤12/无裁切/三宽不重叠/Lv角标', async () => {
      await freshStart(); await startFreshGame();
      const fx = await r2PlaceFullFixture({});
      ok(fx && fx.ok, 'R2 pure fixture failed: ' + JSON.stringify(fx));
      await evalFn(function (uid) { window.ZooFull.upgradeBuilding(window.ZooApp.game, uid); window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; }, fx.largeUid);
      await repaintScene(); await page.wait(200);
      await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160);
      await evalFn(function () { window.ZooApp.game.pureText = true; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await repaintScene(); await page.wait(220);
      if (!(await page.evaluate("!!document.querySelector('#sceneBubble')"))) {
        await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160);
      }
      for (const [w, h] of [[390, 844], [320, 568], [430, 932]]) {
        await page.setViewport(w, h); await page.wait(150);
        if (!(await page.evaluate("!!document.querySelector('#sceneBubble')"))) {
          await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160);
        }
        const pt = await evalFn(function () {
          const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
          const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
          const stage = q('#sceneStage');
          const fbs = qa('#sceneStage .img-fallback, #sceneStage .scene-pure-note').filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility && e.checkVisibility(); });
          const fbInfo = fbs.map((e) => { const r = R(e); const cs = getComputedStyle(e); return { cls: e.className, text: e.innerText, r, fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), sw: e.scrollWidth, cw: e.clientWidth, sh: e.scrollHeight, ch: e.clientHeight }; });
          const overlaps = [];
          for (let i = 0; i < fbs.length; i++) for (let j = i + 1; j < fbs.length; j++) {
            const a = R(fbs[i]), b = R(fbs[j]);
            if (a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) overlaps.push([i, j, fbs[i].innerText, fbs[j].innerText]);
          }
          const tokens = (root) => [...String(root.innerText || '').matchAll(/\[图位：([^\]]+)\]/g)].map((m) => m[1]);
          const dups = [];
          for (const sel of ['.hab-card', '.scene-animal', '.scene-bubble', '.scene-facility', '#sceneDock']) {
            for (const c of qa('#sceneStage ' + sel)) {
              const ts = tokens(c);
              const seen = {};
              for (const t of ts) { if (seen[t]) dups.push({ sel, token: t }); seen[t] = true; }
            }
          }
          const badges = qa('.scene-lv-badge').filter((b) => b.getBoundingClientRect().width > 0).map((b) => ({ text: b.textContent, r: R(b), vis: !!(b.checkVisibility && b.checkVisibility()) }));
          const title = qa('.hab-title').find((t) => /大型栖地|小型栖地/.test(t.innerText || ''));
          const badgeOverTitle = badges.some((b) => { if (!title) return false; const t = R(title); return b.r.left < t.right - 0.5 && b.r.right > t.left + 0.5 && b.r.top < t.bottom - 0.5 && b.r.bottom > t.top + 0.5; });
          const contentEls = [...fbs, ...qa('#sceneStage .scene-animal'), ...qa('#sceneStage .hab-title')];
          const badgeOverContent = [];
          for (const b of badges) for (const el of contentEls) {
            if (!el) continue;
            const t = R(el);
            if (b.r.left < t.right - 0.5 && b.r.right > t.left + 0.5 && b.r.top < t.bottom - 0.5 && b.r.bottom > t.top + 0.5) badgeOverContent.push({ badge: b.text, el: el.className || el.tagName, txt: (el.innerText || '').slice(0, 20) });
          }
          const photo = q('[data-scene-action="photo"]');
          const comp = q('[data-scene-action="companion"]');
          return {
            imgCount: qa('#sceneStage img').length,
            text: stage ? stage.innerText : '',
            fbInfo, overlaps, dups, badges, badgeOverTitle, badgeOverContent,
            decoNew: { lantern: !!q('#sceneStage .deco-lantern'), flower: qa('#sceneStage .deco-flowerbed').length, ariaNew: qa('#sceneStage .deco-lantern, #sceneStage .deco-flowerbed').every((d) => d.getAttribute('aria-hidden') === 'true' && !d.innerText.trim()), decoOld: qa('#sceneStage .deco-tree').length + qa('#sceneStage .deco-bush').length + qa('#sceneStage .deco-sign').length + qa('#sceneStage .deco-bench').length },
            lamps: { count: qa('#sceneStage .scene-lamp').length, imgs: qa('#sceneStage .scene-lamps img').length, aria: (q('#sceneStage .scene-lamps') || {}).getAttribute ? q('#sceneStage .scene-lamps').getAttribute('aria-hidden') : null },
            photo: photo ? { aria: photo.getAttribute('aria-disabled'), disabled: photo.disabled } : null,
            hasComp: !!comp, overflow: document.documentElement.scrollWidth > window.innerWidth
          };
        });
        ok(pt.imgCount === 0, w + ' pureText img not zero: ' + pt.imgCount);
        ok(/\[图位：动物园场景\]/.test(pt.text) && /\[图位：大熊猫\]/.test(pt.text) && /\[图位：大型栖地\]/.test(pt.text) && pt.fbInfo.length <= 12 && pt.fbInfo.length > 0, w + ' pure fallbacks missing/too many: ' + JSON.stringify({ n: pt.fbInfo.length, txt: pt.text.slice(0, 120) }));
        ok(pt.fbInfo.every((f) => f.fs >= 10 && f.lh / f.fs >= 1.25 && f.sw <= f.cw + 1 && f.sh <= f.ch + 1 && f.r.left >= -0.5 && f.r.right <= w + 0.5), w + ' pure fallback clipped/style: ' + JSON.stringify(pt.fbInfo));
        ok(pt.overlaps.length === 0 && pt.dups.length === 0, w + ' pure fallback overlap/duplicate: ' + JSON.stringify({ ov: pt.overlaps, dup: pt.dups }));
        ok(pt.decoNew.lantern && pt.decoNew.flower === 2 && pt.decoNew.ariaNew && pt.decoNew.decoOld >= 6, w + ' pure new deco noise/old missing: ' + JSON.stringify(pt.decoNew));
        ok(pt.lamps.count === 4 && pt.lamps.imgs === 0 && pt.lamps.aria === 'true', w + ' pure lamps wrong: ' + JSON.stringify(pt.lamps));
        ok(pt.badges.some((b) => b.vis && b.text === 'Lv2') && !pt.badgeOverTitle && pt.badgeOverContent.length === 0, w + ' pure Lv badge missing/overlap: ' + JSON.stringify({ badges: pt.badges, over: pt.badgeOverTitle, content: pt.badgeOverContent }));
        ok(pt.photo && pt.photo.aria === 'true' && pt.photo.disabled === false && pt.hasComp && !pt.overflow, w + ' pure core action/overflow wrong: ' + JSON.stringify({ p: pt.photo, c: pt.hasComp, of: pt.overflow }));
      }
      // 操作可用：回应/补料不报错；拍照锁定不扣费
      await page.setViewport(390, 844); await page.wait(140);
      const op = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const g = window.ZooApp.game;
        const before = { cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0 };
        const t = q('#sceneBubbleText'); const prev = t ? (t.getAttribute('data-dialog-full') || '') : '';
        const comp = q('[data-scene-action="companion"]');
        if (comp) comp.click();
        const next = t ? (q('#sceneBubbleText').getAttribute('data-dialog-full') || '') : '';
        const photo = q('[data-scene-action="photo"]');
        if (photo) photo.click();
        return { changed: next && next !== prev, nextLen: next.length, before, after: { cash: g.cash, stock: g.full.inventory.stock.item_bamboo_shoot || 0 }, photoToast: (q('#toast') || {}).textContent || '' };
      });
      ok(op.changed && op.before.cash === op.after.cash && op.before.stock === op.after.stock && /未扣费/.test(op.photoToast), 'R2 pure op/photo lock wrong: ' + JSON.stringify(op));
      // 关闭纯文字恢复图片
      await evalFn(function () { window.ZooApp.game.pureText = false; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await repaintScene(); await page.wait(150);
      await waitUntil(async () => await evalFn(function () { const imgs = [...document.querySelectorAll('#sceneStage img')]; return imgs.length >= 1 && imgs.every((i) => i.complete && i.naturalWidth > 0); }), 2500, 'R2 pure restore imgs');
      const restored = await evalFn(function () { const imgs = [...document.querySelectorAll('#sceneStage img')]; return { count: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, overflow: document.documentElement.scrollWidth > window.innerWidth }; });
      ok(restored.loaded === restored.count && restored.count >= 1 && !restored.overflow, 'R2 pure restore images wrong: ' + JSON.stringify(restored));
    });

    await test('R2·速度热区三档≥44零重叠命中与场景/非场景Toast零相交与堆叠前条完整：390·320·430', async () => {
      await freshStart(); await startFreshGame();
      const fx = await r2PlaceFullFixture({});
      ok(fx && fx.ok, 'R2 speed/toast fixture failed: ' + JSON.stringify(fx));
      await repaintScene(); await page.wait(180);
      await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160);
      // 共享页面内审计函数：所有可见可交互元素 + 场景主 HUD 块零相交
      const auditExpr = `(function(target, includeHud){
        const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0.5 && r.height > 0.5 && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity || 1) > 0 && (!el.checkVisibility || el.checkVisibility()); };
        const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const ov = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
        const tr = target ? R(target) : null;
        if (!tr) return { missing: true };
        const interBad = [];
        const inter = [...document.querySelectorAll('button,a,summary,input,select,textarea,[role="button"]')].filter((el) => !el.closest('#toast,#toastStack') && vis(el));
        for (const el of inter) { const r = R(el); if (ov(tr, r)) interBad.push({ tag: el.tagName, act: el.getAttribute('data-act'), cls: String(el.className || '').slice(0, 32), txt: (el.getAttribute('aria-label') || el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 24), r }); }
        let hudBad = [];
        if (includeHud) {
          const sels = { parkHead: '.park-head', entry: '#sceneViewEntry', bar: '.scene-stagebar', primary: '[data-stage-primary]', bubble: '#sceneBubble', stage: '#sceneStage', dock: '#sceneDock', nav: '#bottomnav' };
          for (const [k, sel] of Object.entries(sels)) { const el = document.querySelector(sel); if (el && vis(el) && ov(tr, R(el))) hudBad.push(k); }
        }
        return { r: tr, interBad: interBad.slice(0, 8), interCount: inter.length, hudBad, overflow: document.documentElement.scrollWidth > window.innerWidth, iw: window.innerWidth, ih: window.innerHeight };
      })`;
      const clickNoScroll = async (selector) => {
        const pos = await evalFn(function (s) {
          const el = document.querySelector(s);
          if (!el) return { ok: false, missing: true };
          if (el.disabled) return { ok: false, disabled: true };
          const r = el.getBoundingClientRect();
          const x = r.left + r.width / 2, y = r.top + r.height / 2;
          const hit = document.elementFromPoint(x, y);
          return { ok: !!(hit && (hit === el || el.contains(hit))), x, y, w: r.width, h: r.height, y0: window.scrollY };
        }, selector);
        ok(pos && pos.ok, 'clickNoScroll target not hittable: ' + selector + ' ' + JSON.stringify(pos));
        if (!pos || !pos.ok) return;
        await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y });
        await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
        await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
        await page.wait(140);
      };
      const widths = [[390, 844], [320, 568], [430, 932]];
      for (const [w, h] of widths) {
        await page.setViewport(w, h); await page.wait(150);
        await nav('park'); await page.wait(160);
        if (!(await page.evaluate("!!document.querySelector('#sceneBubble')"))) {
          await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(150);
        }
        await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'), st = document.getElementById('toastStack'); return !(t && /show/.test(t.className)) && (!st || st.children.length === 0) && !document.body.classList.contains('toast-on'); }), 5000, 'R2 speed pre-toast clear ' + w);
        const sp = await evalFn(function () {
          const qa = (s) => [...document.querySelectorAll(s)], q = (s) => document.querySelector(s);
          const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
          const raw = qa('.speed-seg .spd');
          const list = raw.map((b) => ({ spd: b.getAttribute('data-speed'), r: R(b), on: b.classList.contains('on'), pressed: b.getAttribute('aria-pressed'), aria: b.getAttribute('aria-label') })).sort((a, b) => a.r.left - b.r.left);
          const hitBad = [];
          for (const b of raw) {
            const r = b.getBoundingClientRect();
            for (const dx of [r.width / 2, 6, r.width - 6]) {
              const x = r.left + dx, y = r.top + r.height / 2;
              const hit = document.elementFromPoint(x, y);
              if (!(hit && (hit === b || b.contains(hit)))) hitBad.push({ spd: b.getAttribute('data-speed'), dx, hit: hit && hit.className });
            }
          }
          const top = q('#topbar');
          const btns = qa('#topbar button').filter((b) => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; }).map((b) => { const r = b.getBoundingClientRect(); return { act: b.getAttribute('data-act'), w: r.width, h: r.height }; });
          const tr = R(top);
          return {
            list, hitBad, count: raw.length,
            top: { h: tr.height, w: tr.width, text: top.innerText, buttons: btns.length, bad: btns.filter((b) => b.w < 43.5 || b.h < 43.5) },
            clock: (q('.clock-text') || {}).innerText || '',
            stage: R(q('#sceneStage')), dock: R(q('#sceneDock')), nav: R(q('#bottomnav')), barH: q('.scene-stagebar') ? q('.scene-stagebar').getBoundingClientRect().height : 0,
            overflow: document.documentElement.scrollWidth > window.innerWidth
          };
        });
        ok(sp.count === 4 && sp.list.length === 4 && sp.list.every((b) => b.r.width >= 43.5 && b.r.height >= 43.5) && sp.list.every((b) => Math.abs(b.r.width - b.r.height) <= 1.5), w + ' speed buttons size wrong: ' + JSON.stringify(sp.list));
        let ovCount = 0;
        for (let i = 0; i < sp.list.length; i++) for (let j = i + 1; j < sp.list.length; j++) {
          const a = sp.list[i].r, b = sp.list[j].r;
          if (a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) ovCount++;
        }
        ok(ovCount === 0 && sp.list.slice(0, -1).every((b, i) => b.r.right <= sp.list[i + 1].r.left + 0.5) && sp.hitBad.length === 0, w + ' speed buttons overlap/hit wrong: ' + JSON.stringify({ ov: ovCount, hit: sp.hitBad, l: sp.list }));
        ok(sp.list.every((b) => b.pressed === 'true' || b.pressed === 'false') && sp.list.filter((b) => b.pressed === 'true').length === 1 && sp.list.filter((b) => b.pressed === 'true')[0].on === true, w + ' speed aria-pressed/on sync wrong: ' + JSON.stringify(sp.list));
        ok(sp.top.buttons >= 8 && sp.top.bad.length === 0 && Math.abs(sp.top.h - 95) <= 1 && /Day/.test(sp.top.text) && /口碑/.test(sp.top.text) && !sp.overflow, w + ' topbar wrong: ' + JSON.stringify(sp.top));
        if (w === 320) ok(/Day\s*\d+/.test(sp.clock) && /\d{2}:\d{2}/.test(sp.clock), '320 clock text wrong: ' + sp.clock);
        if (w === 320) ok(Math.abs(sp.stage.height - 292) <= 1 && Math.abs(sp.dock.height - 56) <= 1 && sp.stage.bottom <= sp.dock.top + 1 && sp.dock.bottom <= sp.nav.top + 1, '320 geometry wrong: ' + JSON.stringify({ st: sp.stage, dk: sp.dock, nv: sp.nav }));
        else ok(sp.barH <= 80 && sp.stage.bottom <= sp.dock.top + 1, w + ' geometry wrong: ' + JSON.stringify({ barH: sp.barH, st: sp.stage, dk: sp.dock }));
        await realClick('[data-act="setSpeed"][data-speed="4"]'); await page.wait(80);
        const s4 = await evalFn(function () { const g = window.ZooApp.game; const b = document.querySelector('.speed-seg .spd[data-speed="4"]'); const p = document.querySelector('.speed-seg .spd[data-speed="0"]'); return { speed: g.speed, paused: g.paused, on4: b.classList.contains('on'), on0: p.classList.contains('on'), p4: b.getAttribute('aria-pressed'), p0: p.getAttribute('aria-pressed'), onCount: [...document.querySelectorAll('.speed-seg .spd.on')].length, pressedCount: [...document.querySelectorAll('.speed-seg .spd[aria-pressed="true"]')].length }; });
        ok(s4.speed === 4 && s4.paused === false && s4.on4 && !s4.on0 && s4.p4 === 'true' && s4.p0 === 'false' && s4.onCount === 1 && s4.pressedCount === 1, w + ' real click 4x wrong: ' + JSON.stringify(s4));
        await realClick('[data-act="setSpeed"][data-speed="0"]'); await page.wait(80);
        const s0 = await evalFn(function () { const g = window.ZooApp.game; const b = document.querySelector('.speed-seg .spd[data-speed="0"]'); return { paused: g.paused, on0: b.classList.contains('on'), p0: b.getAttribute('aria-pressed'), onCount: [...document.querySelectorAll('.speed-seg .spd.on')].length, pressedCount: [...document.querySelectorAll('.speed-seg .spd[aria-pressed="true"]')].length }; });
        ok(s0.paused === true && s0.on0 && s0.p0 === 'true' && s0.onCount === 1 && s0.pressedCount === 1, w + ' real click pause wrong: ' + JSON.stringify(s0));
        let sceneBase = null;
        if (w === 320) {
          await evalFn(function () { window.scrollTo(0, 154); }); await page.wait(140);
          sceneBase = await evalFn(function () {
            const q = (s) => document.querySelector(s);
            const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
            return { y: window.scrollY, sh: document.documentElement.scrollHeight, stage: R(q('#sceneStage')), dock: R(q('#sceneDock')) };
          });
          ok(sceneBase.y === 154 && sceneBase.sh > 154 + 568, '320 scene cannot reach scrollY=154: ' + JSON.stringify(sceneBase));
        }
        // 场景主 Toast：PM 零相交（所有可见可交互 + parkHead/entry/stagebar/primary/bubble/stage/dock/nav）
        await realClick('[data-scene-action="photo"]');
        await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'); return !!(t && /show/.test(t.className) && /当前未扣费/.test(t.innerText)); }), 1200, 'R2 photo toast ' + w);
        await page.wait(120);
        const photoToast = await evalFn(function (auditSrc) {
          const q = (s) => document.querySelector(s);
          const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
          const t = q('#toast');
          const audit = eval(auditSrc)(t, true);
          const cs = getComputedStyle(t);
          const r = t.getBoundingClientRect();
          const occ = [...document.querySelectorAll('.toast-occluded')];
          const topbarPe = [...document.querySelectorAll('.speed-seg .spd')].map((el) => getComputedStyle(el).pointerEvents).concat([getComputedStyle(q('.warn-btn')).pointerEvents, getComputedStyle(q('.clock-wrap')).pointerEvents]);
          return { topbarPe, text: t.innerText, r: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }, fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), pe: cs.pointerEvents, role: t.getAttribute('role'), live: t.getAttribute('aria-live'), sw: t.scrollWidth, cw: t.clientWidth, sh: t.scrollHeight, ch: t.clientHeight, audit,
            sc: { y: window.scrollY, sh: document.documentElement.scrollHeight, stage: R(q('#sceneStage')), dock: R(q('#sceneDock')), occCount: occ.length, occAllZero: occ.every((el) => parseFloat(getComputedStyle(el).opacity) === 0), body: document.body.className,
              topbar: { spd: [...document.querySelectorAll('.speed-seg .spd')].map((el) => parseFloat(getComputedStyle(el).opacity)), warn: parseFloat(getComputedStyle(q('.warn-btn')).opacity), clock: parseFloat(getComputedStyle(q('.clock-wrap')).opacity), metrics: parseFloat(getComputedStyle(q('.metrics')).opacity) } } };
        }, auditExpr);
        ok(photoToast.r && photoToast.r.width > 0 && photoToast.r.height > 0 && photoToast.r.left >= -0.5 && photoToast.r.top >= -0.5 && photoToast.r.right <= photoToast.audit.iw + 0.5 && photoToast.r.bottom <= photoToast.audit.ih + 0.5 && !photoToast.audit.overflow, w + ' scene toast outside viewport: ' + JSON.stringify({ r: photoToast.r, a: photoToast.audit }));
        ok(photoToast.fs >= 11.99 && photoToast.lh / photoToast.fs >= 1.29 && photoToast.pe === 'none' && photoToast.role === 'status' && photoToast.live === 'polite' && photoToast.sw <= photoToast.cw + 1 && photoToast.sh <= photoToast.ch + 1, w + ' scene toast style wrong: ' + JSON.stringify({ fs: photoToast.fs, lh: photoToast.lh, sw: photoToast.sw, cw: photoToast.cw, sh: photoToast.sh, ch: photoToast.ch, pe: photoToast.pe }));
        ok(photoToast.audit.interBad.length === 0 && photoToast.audit.hudBad.length === 0, w + ' scene toast intersects interactive/HUD: ' + JSON.stringify({ inter: photoToast.audit.interBad, hud: photoToast.audit.hudBad, r: photoToast.r }));
        ok(photoToast.topbarPe.length >= 5 && photoToast.topbarPe.every((v) => v === 'none'), w + ' scene toast hidden topbar still accepts pointer: ' + JSON.stringify(photoToast.topbarPe));
        if (w === 320) {
          ok(/toast-on/.test(photoToast.sc.body) && photoToast.sc.y === 154 && photoToast.sc.sh === sceneBase.sh && Math.abs(photoToast.sc.stage.top - sceneBase.stage.top) <= 1 && Math.abs(photoToast.sc.dock.top - sceneBase.dock.top) <= 1, '320 scene toast moved page/scroll: ' + JSON.stringify({ base: sceneBase, sc: photoToast.sc }));
          ok(photoToast.sc.topbar.spd.length === 4 && photoToast.sc.topbar.spd.every((v) => v === 0) && photoToast.sc.topbar.warn === 0 && photoToast.sc.topbar.clock === 0 && photoToast.sc.topbar.metrics === 0 && photoToast.sc.occCount >= 1 && photoToast.sc.occAllZero, '320 scene toast topbar/occlusion not yielding: ' + JSON.stringify(photoToast.sc));
        }
        const photoText = photoToast.text;
        await page.wait(650);
        await realClick('[data-scene-action="feed"]');
        await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'); return !!(t && /show/.test(t.className) && /送到啦/.test(t.innerText)); }), 1500, 'R2 feed toast ' + w);
        await page.wait(120);
        const stackInfo = await evalFn(function (auditSrc) {
          const q = (s) => document.querySelector(s);
          const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
          const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0.5 && r.height > 0.5 && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity || 1) > 0 && (!el.checkVisibility || el.checkVisibility()); };
          const norm = (x) => String(x || '').replace(/\s+/g, ' ').trim();
          const main = q('#toast'); const st = q('#toastStack');
          const items = st ? [...st.children].map((x) => norm(x.innerText)) : [];
          const prevEl = st ? [...st.children].find((x) => vis(x) && norm(x.innerText).includes('拍照册为后续完整规则')) : null;
          let prev = null;
          if (prevEl) { const r = R(prevEl), cs = getComputedStyle(prevEl); prev = { text: norm(prevEl.innerText), r, sw: prevEl.scrollWidth, cw: prevEl.clientWidth, sh: prevEl.scrollHeight, ch: prevEl.clientHeight, vis: vis(prevEl), fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight) }; }
          const sr = st && vis(st) ? R(st) : null;
          const auditMain = main ? eval(auditSrc)(main, true) : null;
          const auditStack = st ? eval(auditSrc)(st, true) : null;
          const auditPrev = prevEl ? eval(auditSrc)(prevEl, true) : null;
          const mcs = main ? getComputedStyle(main) : null;
          const occ = [...document.querySelectorAll('.toast-occluded')];
          window.__r2SceneOcc = occ.slice();
          return { mainText: main ? norm(main.innerText) : '', mainFs: mcs ? parseFloat(mcs.fontSize) : 0, mainLh: mcs ? parseFloat(mcs.lineHeight) : 0, items, prev, sr, children: st ? st.children.length : 0, auditMain, auditStack, auditPrev, ih: window.innerHeight, iw: window.innerWidth, overflow: document.documentElement.scrollWidth > window.innerWidth,
            sc: { y: window.scrollY, sh: document.documentElement.scrollHeight, stage: R(q('#sceneStage')), dock: R(q('#sceneDock')), occCount: occ.length, occAllZero: occ.every((el) => parseFloat(getComputedStyle(el).opacity) === 0), body: document.body.className,
              topbar: { spd: [...document.querySelectorAll('.speed-seg .spd')].map((el) => parseFloat(getComputedStyle(el).opacity)), warn: parseFloat(getComputedStyle(q('.warn-btn')).opacity), clock: parseFloat(getComputedStyle(q('.clock-wrap')).opacity), metrics: parseFloat(getComputedStyle(q('.metrics')).opacity) } } };
        }, auditExpr);
        ok(/送到啦/.test(stackInfo.mainText) && stackInfo.items.some((x) => x.includes('拍照册为后续完整规则')) && stackInfo.children <= 4, w + ' scene toast stack lost previous: ' + JSON.stringify({ prev: photoText, items: stackInfo.items }));
        ok(stackInfo.mainFs >= 11.99 && stackInfo.mainLh / stackInfo.mainFs >= 1.29 && stackInfo.prev && stackInfo.prev.fs >= 11.99 && stackInfo.prev.lh / stackInfo.prev.fs >= 1.29, w + ' scene stack font/size wrong: ' + JSON.stringify({ mainFs: stackInfo.mainFs, mainLh: stackInfo.mainLh, prev: stackInfo.prev }));
        ok(stackInfo.prev && stackInfo.prev.vis && stackInfo.prev.text === photoText.replace(/\s+/g, ' ').trim() && stackInfo.prev.r.left >= -0.5 && stackInfo.prev.r.top >= -0.5 && stackInfo.prev.r.right <= stackInfo.iw + 0.5 && stackInfo.prev.r.bottom <= stackInfo.ih + 0.5 && stackInfo.sr && stackInfo.prev.r.top >= stackInfo.sr.top - 0.5 && stackInfo.prev.r.bottom <= stackInfo.sr.bottom + 0.5 && stackInfo.prev.r.left >= stackInfo.sr.left - 0.5 && stackInfo.prev.r.right <= stackInfo.sr.right + 0.5 && stackInfo.prev.sw <= stackInfo.prev.cw + 1 && stackInfo.prev.sh <= stackInfo.prev.ch + 1, w + ' scene stack previous clipped/incomplete: ' + JSON.stringify({ prev: stackInfo.prev, sr: stackInfo.sr, ih: stackInfo.ih, iw: stackInfo.iw }));
        ok(stackInfo.auditMain.interBad.length === 0 && stackInfo.auditMain.hudBad.length === 0 && stackInfo.auditStack.interBad.length === 0 && stackInfo.auditStack.hudBad.length === 0 && stackInfo.auditPrev.interBad.length === 0 && stackInfo.auditPrev.hudBad.length === 0 && !stackInfo.overflow, w + ' scene stack/main intersects interactive/HUD: ' + JSON.stringify({ mainI: stackInfo.auditMain.interBad, mainH: stackInfo.auditMain.hudBad, stI: stackInfo.auditStack.interBad, stH: stackInfo.auditStack.hudBad, prevI: stackInfo.auditPrev.interBad, prevH: stackInfo.auditPrev.hudBad }));
        if (w === 320) {
          ok(stackInfo.sc.y === 154 && stackInfo.sc.sh === sceneBase.sh && Math.abs(stackInfo.sc.stage.top - sceneBase.stage.top) <= 1 && Math.abs(stackInfo.sc.dock.top - sceneBase.dock.top) <= 1, '320 scene stack moved page/scroll: ' + JSON.stringify({ base: sceneBase, sc: stackInfo.sc }));
          ok(stackInfo.sc.occCount >= 1 && stackInfo.sc.occAllZero && stackInfo.sc.topbar.spd.every((v) => v === 0) && stackInfo.sc.topbar.warn === 0 && stackInfo.sc.topbar.clock === 0 && stackInfo.sc.topbar.metrics === 0, '320 scene stack occlusion/topbar wrong: ' + JSON.stringify(stackInfo.sc));
          await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'), st = document.getElementById('toastStack'); return !(t && /show/.test(t.className)) && (!st || st.children.length === 0) && !document.body.classList.contains('toast-on'); }), 5000, 'R2 320 scene toast auto hide');
          const restored = await evalFn(function () {
            const q = (s) => document.querySelector(s);
            const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
            const occ = Array.isArray(window.__r2SceneOcc) ? window.__r2SceneOcc : [];
            return { body: document.body.className, y: window.scrollY, sh: document.documentElement.scrollHeight, stage: R(q('#sceneStage')), dock: R(q('#sceneDock')), occLeft: document.querySelectorAll('.toast-occluded').length,
              occRest: occ.map((el) => { const cs = getComputedStyle(el); return { tag: el.tagName, act: el.getAttribute('data-act'), cls: String(el.className || '').slice(0, 28), connected: el.isConnected, hasCls: el.classList.contains('toast-occluded'), op: parseFloat(cs.opacity), pe: cs.pointerEvents }; }),
              topbar: { spd: [...document.querySelectorAll('.speed-seg .spd')].map((el) => parseFloat(getComputedStyle(el).opacity)), warn: parseFloat(getComputedStyle(q('.warn-btn')).opacity), clock: parseFloat(getComputedStyle(q('.clock-wrap')).opacity), metricsOp: parseFloat(getComputedStyle(q('.metrics')).opacity), metricsR: R(q('.metrics')) } };
          });
          ok(restored.y === 154 && restored.sh === sceneBase.sh && Math.abs(restored.stage.top - sceneBase.stage.top) <= 1 && Math.abs(restored.dock.top - sceneBase.dock.top) <= 1, '320 scene page moved after toast hide: ' + JSON.stringify({ base: sceneBase, r: restored }));
          ok(!/toast-on/.test(restored.body) && restored.occLeft === 0 && restored.occRest.length >= 1 && restored.occRest.every((o) => o.connected && !o.hasCls && o.op >= 0.99 && o.pe !== 'none'), '320 scene occlusion not restored: ' + JSON.stringify({ body: restored.body, left: restored.occLeft, occ: restored.occRest }));
          ok(restored.topbar.spd.length === 4 && restored.topbar.spd.every((v) => v >= 0.99) && restored.topbar.warn >= 0.99 && restored.topbar.clock >= 0.99 && restored.topbar.metricsOp >= 0.99 && restored.topbar.metricsR.width > 0, '320 scene topbar not restored: ' + JSON.stringify(restored.topbar));
          // 被遮挡元素恢复后真实可点：点 #sceneViewEntry 打开切换视图，Esc 关闭
          await clickNoScroll('#sceneViewEntry');
          await waitUntil(async () => await evalFn(function () { return !!document.querySelector('#overlay .modal'); }), 1000, 'R2 320 view entry restored click');
          const entryModal = await evalFn(function () { const o = document.querySelector('#overlay .modal'); return { vis: !!(o && o.getBoundingClientRect().width > 0), text: o ? o.innerText : '', y: window.scrollY }; });
          ok(entryModal.vis && /切换视图/.test(entryModal.text), '320 scene restored entry not clickable: ' + JSON.stringify(entryModal));
          await pressEscape();
          await waitUntil(async () => await evalFn(function () { return !document.querySelector('#overlay .modal'); }), 1000, 'R2 320 view entry modal close');
          // 回到顶部后顶栏按钮恢复真实可点
          await evalFn(function () { window.scrollTo(0, 0); }); await page.wait(120);
          await clickNoScroll('[data-act="setSpeed"][data-speed="1"]');
          const c1 = await evalFn(function () { const g = window.ZooApp.game; return { paused: g.paused, speed: g.speed, y: window.scrollY }; });
          ok(!c1.paused && c1.speed === 1 && c1.y === 0, '320 scene topbar speed click after toast restore failed: ' + JSON.stringify(c1));
          await clickNoScroll('[data-act="setSpeed"][data-speed="0"]');
          const c0 = await evalFn(function () { const g = window.ZooApp.game; return { paused: g.paused, y: window.scrollY }; });
          ok(c0.paused && c0.y === 0, '320 scene topbar pause after restore failed: ' + JSON.stringify(c0));
        }
        if (w === 430) {
          await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'), st = document.getElementById('toastStack'); return !(t && /show/.test(t.className)) && (!st || st.children.length === 0) && !document.body.classList.contains('toast-on'); }), 5000, 'R2 scene toast auto hide');
          const restore430 = await evalFn(function () {
            const q = (s) => document.querySelector(s);
            return { body: document.body.className, occLeft: document.querySelectorAll('.toast-occluded').length, spd: [...document.querySelectorAll('.speed-seg .spd')].map((el) => parseFloat(getComputedStyle(el).opacity)), warn: parseFloat(getComputedStyle(q('.warn-btn')).opacity), clock: parseFloat(getComputedStyle(q('.clock-wrap')).opacity), metricsOp: parseFloat(getComputedStyle(q('.metrics')).opacity) };
          });
          ok(!/toast-on/.test(restore430.body) && restore430.occLeft === 0 && restore430.spd.length === 4 && restore430.spd.every((v) => v >= 0.99) && restore430.warn >= 0.99 && restore430.clock >= 0.99 && restore430.metricsOp >= 0.99, '430 topbar/occlusion not restored: ' + JSON.stringify(restore430));
          await clickNoScroll('[data-act="setSpeed"][data-speed="1"]');
          const u1 = await evalFn(function () { const g = window.ZooApp.game; return { paused: g.paused, speed: g.speed }; });
          ok(!u1.paused && u1.speed === 1, '430 topbar speed click after toast restore failed: ' + JSON.stringify(u1));
          await clickNoScroll('[data-act="setSpeed"][data-speed="0"]');
          const u0 = await evalFn(function () { const g = window.ZooApp.game; return { paused: g.paused }; });
          ok(u0.paused, '430 topbar pause after restore failed: ' + JSON.stringify(u0));
        }
      }
      // 非场景（更多页）Toast 零相交 + 堆叠前条完整：320/390
      for (const [w, h] of [[390, 844], [320, 568]]) {
        await page.setViewport(w, h); await page.wait(150);
        await nav('more'); await page.wait(150);
        const a1 = await realClick('[data-act="toggleSound"]');
        await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'); return !!(t && /show/.test(t.className) && /音效已/.test(t.innerText)); }), 1400, 'R2 more toast1 ' + w);
        const firstText = await evalFn(function () { return document.querySelector('#toast').innerText.replace(/\s+/g, ' ').trim(); });
        const m1 = await evalFn(function (auditSrc) {
          const t = document.querySelector('#toast'); const r = t.getBoundingClientRect(); const cs = getComputedStyle(t);
          return { text: t.innerText, r: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }, fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), pe: cs.pointerEvents, role: t.getAttribute('role'), live: t.getAttribute('aria-live'), sw: t.scrollWidth, cw: t.clientWidth, sh: t.scrollHeight, ch: t.clientHeight, audit: eval(auditSrc)(t, false) };
        }, auditExpr);
        ok(m1.r.left >= -0.5 && m1.r.top >= -0.5 && m1.r.right <= m1.audit.iw + 0.5 && m1.r.bottom <= m1.audit.ih + 0.5 && m1.fs >= 11.99 && m1.lh / m1.fs >= 1.29 && m1.pe === 'none' && m1.role === 'status' && m1.live === 'polite' && m1.sw <= m1.cw + 1 && m1.sh <= m1.ch + 1 && m1.audit.interBad.length === 0 && m1.audit.interCount >= 4 && !m1.audit.overflow, w + ' more toast not zero-intersect/style: ' + JSON.stringify(m1));
        await page.wait(650);
        await realClick('[data-act="toggleSound"]');
        await waitUntil(async () => await evalFn(function (prev) { const t = document.getElementById('toast'); return !!(t && /show/.test(t.className) && t.innerText.replace(/\s+/g, ' ').trim() !== prev); }, firstText), 1800, 'R2 more toast2 ' + w);
        const m2 = await evalFn(function (arg) {
          const prevText = arg.prevText, auditSrc = arg.auditSrc;
          const q = (s) => document.querySelector(s);
          const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
          const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0.5 && r.height > 0.5 && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity || 1) > 0 && (!el.checkVisibility || el.checkVisibility()); };
          const norm = (x) => String(x || '').replace(/\s+/g, ' ').trim();
          const main = q('#toast'), st = q('#toastStack');
          const prevEl = st ? [...st.children].find((x) => vis(x) && norm(x.innerText) === prevText) : null;
          const sr = st && vis(st) ? R(st) : null;
          const mcs = getComputedStyle(main);
          let prev = null;
          if (prevEl) { const r = R(prevEl); const pcs = getComputedStyle(prevEl); prev = { text: norm(prevEl.innerText), r, sw: prevEl.scrollWidth, cw: prevEl.clientWidth, sh: prevEl.scrollHeight, ch: prevEl.clientHeight, fs: parseFloat(pcs.fontSize), lh: parseFloat(pcs.lineHeight) }; }
          return { mainText: norm(main.innerText), mainFs: parseFloat(mcs.fontSize), mainLh: parseFloat(mcs.lineHeight), prev, sr, auditMain: eval(auditSrc)(main, false), auditStack: st ? eval(auditSrc)(st, false) : null, auditPrev: prevEl ? eval(auditSrc)(prevEl, false) : null, ih: innerHeight, iw: innerWidth, overflow: document.documentElement.scrollWidth > window.innerWidth };
        }, { prevText: firstText, auditSrc: auditExpr });
        ok(/音效已/.test(m2.mainText) && m2.prev && m2.prev.text === firstText && m2.prev.r.left >= -0.5 && m2.prev.r.top >= -0.5 && m2.prev.r.right <= m2.iw + 0.5 && m2.prev.r.bottom <= m2.ih + 0.5 && m2.sr && m2.prev.r.top >= m2.sr.top - 0.5 && m2.prev.r.bottom <= m2.sr.bottom + 0.5 && m2.prev.sw <= m2.prev.cw + 1 && m2.prev.sh <= m2.prev.ch + 1, w + ' more stack previous clipped: ' + JSON.stringify({ prev: m2.prev, sr: m2.sr, ih: m2.ih }));
        ok(m2.mainFs >= 11.99 && m2.mainLh / m2.mainFs >= 1.29 && m2.prev.fs >= 11.99 && m2.prev.lh / m2.prev.fs >= 1.29, w + ' more toast/stack font wrong: ' + JSON.stringify({ mainFs: m2.mainFs, mainLh: m2.mainLh, prev: m2.prev }));
        ok(m2.auditMain.interBad.length === 0 && m2.auditStack && m2.auditStack.interBad.length === 0 && m2.auditPrev.interBad.length === 0 && !m2.overflow, w + ' more toast/stack intersects interactive: ' + JSON.stringify({ main: m2.auditMain.interBad, stack: m2.auditStack && m2.auditStack.interBad, prev: m2.auditPrev.interBad }));
      }
      // 320 更多页长+长（2 行主 + 2 行前条）与前条完整；toast 显示/隐藏不改变 scrollY（1629）且不移动页面
      await freshStart(); await startFreshGame();
      await page.setViewport(320, 568); await page.wait(120);
      await nav('more'); await page.wait(150);
      await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'), st = document.getElementById('toastStack'); return !(t && /show/.test(t.className)) && (!st || st.children.length === 0) && !document.body.classList.contains('toast-on'); }), 4500, 'R2 320 more baseline toast clear');
      await evalFn(function () { window.scrollTo(0, 1629); }); await page.wait(150);
      const moreBase = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const page = q('#view .page') || q('#view > *');
        const sent = q('[data-act="setAutoPauseMode"][data-mode="major"]');
        return { y: window.scrollY, sh: document.documentElement.scrollHeight, pageTop: page ? R(page).top : null, pageH: page ? R(page).height : null, sentTop: sent ? R(sent).top : null, soundOn: !!(window.ZooAudio && window.ZooAudio.getState && window.ZooAudio.getState().enabled) };
      });
      ok(moreBase.y === 1629 && moreBase.sh > 1629 + 568 && moreBase.pageTop !== null && moreBase.sentTop !== null && !moreBase.soundOn, '320 more baseline/scroll wrong: ' + JSON.stringify(moreBase));
      // 触发延迟音频提示（2 行长主 toast + 1 行短前条），不滚动触发
      const geomExpr = `(function(){
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const page = q('#view .page') || q('#view > *');
        const sent = q('[data-act="setAutoPauseMode"][data-mode="major"]');
        return { y: window.scrollY, sh: document.documentElement.scrollHeight, pageTop: page ? R(page).top : null, pageH: page ? R(page).height : null, sentTop: sent ? R(sent).top : null };
      })()`;
      await evalFn(function () { const b = document.querySelector('[data-act="toggleSound"]'); if (b) b.click(); });
      await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'); return !!(t && /show/.test(t.className) && /音效已开启/.test(t.innerText)); }), 1600, 'R2 320 more toggle toast');
      await page.wait(200);
      const hintBase = await page.evaluate(geomExpr);
      ok(hintBase.y === 1629 && hintBase.pageTop !== null && hintBase.sentTop !== null, '320 more post-toggle baseline wrong: ' + JSON.stringify(hintBase));
      await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'); return !!(t && /show/.test(t.className) && /背景音乐和操作音效/.test(t.innerText)); }), 2400, 'R2 320 more audio hint long');
      await page.wait(150);
      const hintSnap = await evalFn(function (geomSrc) {
        const main = document.querySelector('#toast'); const mt = main.getBoundingClientRect(); const cs = getComputedStyle(main);
        const lh = parseFloat(cs.lineHeight), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
        return Object.assign(eval(geomSrc), { text: main.innerText.replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), lh, lines: Math.round((mt.height - pad) / lh) });
      }, geomExpr);
      ok(hintSnap.y === 1629 && hintSnap.sh === hintBase.sh && Math.abs(hintSnap.pageTop - hintBase.pageTop) <= 1 && Math.abs(hintSnap.pageH - hintBase.pageH) <= 1 && Math.abs(hintSnap.sentTop - hintBase.sentTop) <= 1 && hintSnap.fs >= 11.99 && hintSnap.lh / hintSnap.fs >= 1.29 && hintSnap.lines >= 2, '320 more long hint moved page/style wrong: ' + JSON.stringify({ base: hintBase, hint: hintSnap }));
      const hintText = hintSnap.text;
      await page.wait(500);
      // 导出存档 toast（2 行长）覆盖主位，音频提示（2 行长）立即转入 stack 前条
      await evalFn(function () { const b = document.querySelector('[data-act="exportSave"]'); if (b) b.click(); });
      await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'); return !!(t && /show/.test(t.className) && /已导出存档文件/.test(t.innerText)); }), 1800, 'R2 320 more export long');
      await page.wait(220);
      const long2 = await evalFn(function (arg) {
        const auditSrc = arg.auditSrc, base = arg.base;
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const norm = (x) => String(x || '').replace(/\s+/g, ' ').trim();
        const lineInfo = (el) => { const raw = el.getBoundingClientRect(); const r = R(el); const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight); const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom); return { r, fs: parseFloat(cs.fontSize), lh, lines: Math.round((raw.height - pad) / lh), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight }; };
        const main = q('#toast'), st = q('#toastStack'), prev = st ? st.firstElementChild : null;
        const page = q('#view .page') || q('#view > *');
        const sent = q('[data-act="setAutoPauseMode"][data-mode="major"]');
        const occ = [...document.querySelectorAll('.toast-occluded')];
        window.__r2MoreOcc = occ.slice();
        const mi = lineInfo(main), pi = prev ? lineInfo(prev) : null;
        const sr = st ? R(st) : null;
        const tb = q('#topbar');
        return {
          y: window.scrollY, sh: document.documentElement.scrollHeight, pageTop: page ? R(page).top : null, pageH: page ? R(page).height : null, sentTop: sent ? R(sent).top : null,
          body: document.body.className, tbH: tb ? R(tb).height : 0,
          mainText: norm(main.innerText), main: mi, prevText: prev ? norm(prev.innerText) : '', prev: pi, prevIsFirst: !!(prev && prev === st.firstElementChild), childCount: st ? st.children.length : 0, sr, mainToStackGap: sr ? sr.top - mi.r.bottom : null,
          stackClipped: st && sr ? [...st.children].filter((el) => { const r = el.getBoundingClientRect(); return r.top < sr.top - 0.5 || r.bottom > sr.bottom + 0.5; }).length : 0,
          occCount: occ.length, occAllZero: occ.length > 0 && occ.every((el) => parseFloat(getComputedStyle(el).opacity) === 0),
          topbar: { spd: [...document.querySelectorAll('.speed-seg .spd')].map((el) => parseFloat(getComputedStyle(el).opacity)), warn: parseFloat(getComputedStyle(q('.warn-btn')).opacity), clock: parseFloat(getComputedStyle(q('.clock-wrap')).opacity), metrics: parseFloat(getComputedStyle(q('.metrics')).opacity) },
          auditMain: eval(auditSrc)(main, false), auditStack: st ? eval(auditSrc)(st, false) : null, auditPrev: prev ? eval(auditSrc)(prev, false) : null, ih: innerHeight, iw: innerWidth, overflow: document.documentElement.scrollWidth > innerWidth,
          expectedHint: arg.hintText
        };
      }, { auditSrc: auditExpr, base: moreBase, hintText });
      ok(long2.y === 1629 && long2.sh === hintBase.sh && Math.abs(long2.pageTop - hintBase.pageTop) <= 1 && Math.abs(long2.pageH - hintBase.pageH) <= 1 && Math.abs(long2.sentTop - hintBase.sentTop) <= 1, '320 more long2 moved page/scroll: ' + JSON.stringify({ base: hintBase, y: long2.y, sh: long2.sh, pageTop: long2.pageTop, pageH: long2.pageH, sentTop: long2.sentTop }));
      ok(/已导出存档文件/.test(long2.mainText) && long2.prevIsFirst && long2.childCount <= 4 && long2.prevText.includes('背景音乐和操作音效') && long2.sr && long2.prev && long2.prev.r.left >= long2.sr.left - 0.5 && long2.prev.r.right <= long2.sr.right + 0.5 && long2.prev.r.top >= long2.sr.top - 0.5 && long2.prev.r.bottom <= long2.sr.bottom + 0.5 && long2.prev.sw <= long2.prev.cw + 1 && long2.prev.sh <= long2.prev.ch + 1, '320 more long2 prev missing/clipped: ' + JSON.stringify({ main: long2.mainText, prev: long2.prevText, prevR: long2.prev && long2.prev.r, sr: long2.sr, childCount: long2.childCount }));
      ok(long2.main.fs >= 11.99 && long2.main.lh / long2.main.fs >= 1.29 && long2.main.lines >= 2 && long2.prev.fs >= 11.99 && long2.prev.lh / long2.prev.fs >= 1.29 && long2.prev.lines >= 2, '320 more long2 font/lines wrong: ' + JSON.stringify({ main: long2.main, prev: long2.prev }));
      ok(long2.stackClipped === 0, '320 more stack has clipped items: ' + JSON.stringify({ clipped: long2.stackClipped, childCount: long2.childCount }));
      ok(long2.main.r.left >= -0.5 && long2.main.r.top >= -0.5 && long2.main.r.right <= long2.iw + 0.5 && long2.main.r.bottom <= long2.ih + 0.5 && long2.prev.r.top >= -0.5 && long2.prev.r.bottom <= long2.ih + 0.5 && long2.mainToStackGap >= 0.5 && long2.sr.bottom <= long2.tbH + 0.5, '320 more long2 layout beyond topbar/viewport: ' + JSON.stringify({ mainR: long2.main.r, prevR: long2.prev.r, sr: long2.sr, gap: long2.mainToStackGap, tbH: long2.tbH, ih: long2.ih }));
      ok(long2.auditMain.interBad.length === 0 && long2.auditStack.interBad.length === 0 && long2.auditPrev.interBad.length === 0 && long2.auditMain.interCount >= 4 && !long2.overflow && long2.occCount >= 1 && long2.occAllZero && long2.topbar.spd.length === 4 && long2.topbar.spd.every((v) => v === 0) && long2.topbar.warn === 0 && long2.topbar.clock === 0 && long2.topbar.metrics === 0, '320 more long2 intersects/occlusion wrong: ' + JSON.stringify({ main: long2.auditMain, stack: long2.auditStack, prev: long2.auditPrev, occ: long2.occCount, top: long2.topbar }));
      await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'), st = document.getElementById('toastStack'); return !(t && /show/.test(t.className)) && (!st || st.children.length === 0) && !document.body.classList.contains('toast-on'); }), 5200, 'R2 320 more long2 auto hide');
      const moreRestored = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const page = q('#view .page') || q('#view > *');
        const sent = q('[data-act="setAutoPauseMode"][data-mode="major"]');
        const occ = Array.isArray(window.__r2MoreOcc) ? window.__r2MoreOcc : [];
        const m = q('.metrics');
        return { body: document.body.className, y: window.scrollY, sh: document.documentElement.scrollHeight, pageTop: page ? R(page).top : null, pageH: page ? R(page).height : null, sentTop: sent ? R(sent).top : null,
          occLeft: document.querySelectorAll('.toast-occluded').length,
          occRest: occ.map((el) => { const cs = getComputedStyle(el); return { tag: el.tagName, act: el.getAttribute('data-act'), connected: el.isConnected, hasCls: el.classList.contains('toast-occluded'), op: parseFloat(cs.opacity), pe: cs.pointerEvents }; }),
          topbar: { spd: [...document.querySelectorAll('.speed-seg .spd')].map((el) => parseFloat(getComputedStyle(el).opacity)), warn: parseFloat(getComputedStyle(q('.warn-btn')).opacity), clock: parseFloat(getComputedStyle(q('.clock-wrap')).opacity), metricsOp: m ? parseFloat(getComputedStyle(m).opacity) : 0, metricsR: m ? R(m) : null } };
      });
      ok(moreRestored.y === 1629 && moreRestored.sh === hintBase.sh && Math.abs(moreRestored.pageTop - hintBase.pageTop) <= 1 && Math.abs(moreRestored.pageH - hintBase.pageH) <= 1 && Math.abs(moreRestored.sentTop - hintBase.sentTop) <= 1, '320 more page moved after toast hide: ' + JSON.stringify({ base: hintBase, r: moreRestored }));
      ok(!/toast-on/.test(moreRestored.body) && moreRestored.occLeft === 0 && moreRestored.occRest.length >= 1 && moreRestored.occRest.every((o) => o.connected && !o.hasCls && o.op >= 0.99 && o.pe !== 'none'), '320 more occlusion not restored: ' + JSON.stringify({ body: moreRestored.body, left: moreRestored.occLeft, occ: moreRestored.occRest }));
      ok(moreRestored.topbar.spd.length === 4 && moreRestored.topbar.spd.every((v) => v >= 0.99) && moreRestored.topbar.warn >= 0.99 && moreRestored.topbar.clock >= 0.99 && moreRestored.topbar.metricsOp >= 0.99 && moreRestored.topbar.metricsR.width > 0, '320 more topbar not restored: ' + JSON.stringify(moreRestored.topbar));
      // 被遮挡按钮恢复后真实可点（当前 scrollY=1629 可见），且点击不改 scrollY/页面
      await clickNoScroll('[data-act="setAutoPauseMode"][data-mode="major"]');
      const afterMode = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const page = q('#view .page') || q('#view > *');
        const sent = q('[data-act="setAutoPauseMode"][data-mode="standard"]') || q('[data-act="setAutoPauseMode"][data-mode="major"]');
        return { mode: window.ZooApp.game.autoPauseMode, toast: (q('#toast') || {}).innerText || '', y: window.scrollY, sh: document.documentElement.scrollHeight, pageTop: page ? R(page).top : null, pageH: page ? R(page).height : null, sentTop: sent ? R(sent).top : null };
      });
      ok(afterMode.mode === 'major' && /自动暂停频率/.test(afterMode.toast) && afterMode.y === 1629 && afterMode.sh === hintBase.sh && Math.abs(afterMode.pageTop - hintBase.pageTop) <= 1 && Math.abs(afterMode.pageH - hintBase.pageH) <= 1 && Math.abs(afterMode.sentTop - hintBase.sentTop) <= 1, '320 more restored button click/move wrong: ' + JSON.stringify(afterMode));
      // 重渲染遮挡回归：scrollY=1629 点击 togglePureText（showToast→renderAll），
      // 新渲染出的 setAutoPauseMode 按钮若与 toast 相交必须 opacity=0/.toast-occluded，不计可见遮挡；toast 消失后恢复可点
      await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'), st = document.getElementById('toastStack'); return !(t && /show/.test(t.className)) && (!st || st.children.length === 0) && !document.body.classList.contains('toast-on'); }), 4500, 'R2 320 pureText baseline toast clear');
      await clickNoScroll('[data-act="togglePureText"]');
      await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'); return !!(t && /show/.test(t.className) && /纯文字模式：所有图位显示/.test(t.innerText)); }), 1600, 'R2 320 pureText toast');
      await page.wait(220);
      const pureRerender = await evalFn(function (auditSrc) {
        const q = (s) => document.querySelector(s);
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const ov = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
        const main = q('#toast'), st = q('#toastStack');
        const tr = R(main), sr = st && st.children.length ? R(st) : null;
        const mcs = getComputedStyle(main);
        const btns = [...document.querySelectorAll('#view [data-act="setAutoPauseMode"]')].map((b) => {
          const r = R(b), cs = getComputedStyle(b);
          const visible = r.width > 0.5 && r.height > 0.5 && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity || 1) > 0 && (!b.checkVisibility || b.checkVisibility());
          return { mode: b.getAttribute('data-mode'), r, op: parseFloat(cs.opacity), hasCls: b.classList.contains('toast-occluded'), pe: cs.pointerEvents, visible, overlapToast: ov(r, tr), overlapStack: ov(r, sr) };
        });
        return {
          y: window.scrollY, body: document.body.className, pureText: !!(window.ZooApp.game && window.ZooApp.game.pureText),
          main: { text: main.innerText.replace(/\s+/g, ' ').trim(), r: tr, fs: parseFloat(mcs.fontSize), lh: parseFloat(mcs.lineHeight), lines: Math.round((tr.height - parseFloat(mcs.paddingTop) - parseFloat(mcs.paddingBottom)) / parseFloat(mcs.lineHeight)) },
          btns, occCount: document.querySelectorAll('.toast-occluded').length,
          auditMain: eval(auditSrc)(main, false), auditStack: st && st.children.length ? eval(auditSrc)(st, false) : null,
          ih: innerHeight, iw: innerWidth, overflow: document.documentElement.scrollWidth > innerWidth
        };
      }, auditExpr);
      ok(pureRerender.pureText && /纯文字模式：所有图位显示/.test(pureRerender.main.text) && /toast-on/.test(pureRerender.body) && pureRerender.main.fs >= 11.99 && pureRerender.main.lh / pureRerender.main.fs >= 1.29 && pureRerender.main.r.left >= -0.5 && pureRerender.main.r.right <= pureRerender.iw + 0.5 && pureRerender.main.r.top >= -0.5 && pureRerender.main.r.bottom <= pureRerender.ih + 0.5, '320 pureText rerender toast/style wrong: ' + JSON.stringify({ pureText: pureRerender.pureText, main: pureRerender.main, body: pureRerender.body }));
      const badPureBtns = pureRerender.btns.filter((b) => (b.overlapToast || b.overlapStack) && !(b.hasCls && b.op === 0 && !b.visible));
      ok(pureRerender.y === 1629 && pureRerender.btns.length === 2 && badPureBtns.length === 0 && pureRerender.auditMain.interBad.length === 0 && (!pureRerender.auditStack || pureRerender.auditStack.interBad.length === 0) && !pureRerender.overflow, '320 pureText rerender occlusion lost/visible overlap: ' + JSON.stringify({ y: pureRerender.y, btns: pureRerender.btns, occ: pureRerender.occCount, mainI: pureRerender.auditMain.interBad, stackI: pureRerender.auditStack && pureRerender.auditStack.interBad }));
      await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'), st = document.getElementById('toastStack'); return !(t && /show/.test(t.className)) && (!st || st.children.length === 0) && !document.body.classList.contains('toast-on'); }), 5200, 'R2 320 pureText toast auto hide');
      const pureRestored = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const btns = [...document.querySelectorAll('#view [data-act="setAutoPauseMode"]')].map((b) => { const cs = getComputedStyle(b); return { mode: b.getAttribute('data-mode'), connected: b.isConnected, op: parseFloat(cs.opacity), hasCls: b.classList.contains('toast-occluded'), pe: cs.pointerEvents, r: R(b) }; });
        return { body: document.body.className, y: window.scrollY, occLeft: document.querySelectorAll('.toast-occluded').length, btns, pureText: !!(window.ZooApp.game && window.ZooApp.game.pureText), sh: document.documentElement.scrollHeight };
      });
      ok(!/toast-on/.test(pureRestored.body) && pureRestored.y === 1629 && pureRestored.pureText && pureRestored.occLeft === 0 && pureRestored.btns.length === 2 && pureRestored.btns.every((b) => b.connected && !b.hasCls && b.op >= 0.99 && b.pe !== 'none' && b.r.width > 0 && b.r.height > 0), '320 pureText occlusion restore after hide wrong: ' + JSON.stringify(pureRestored));
      await clickNoScroll('[data-act="setAutoPauseMode"][data-mode="standard"]');
      const pureClick = await evalFn(function () { const g = window.ZooApp.game; const t = document.getElementById('toast'); return { mode: g.autoPauseMode, toast: (t || {}).innerText || '', y: window.scrollY, pureText: g.pureText }; });
      ok(pureClick.mode === 'standard' && /自动暂停频率/.test(pureClick.toast) && pureClick.y === 1629, '320 pureText restored button not clickable: ' + JSON.stringify(pureClick));
      await page.setViewport(390, 844); await page.wait(120);
    });

    await test('R2·场景四时段灯光/暖灯/动态/reduced-motion：data-sky边界/夜景层/≥3类动态/跨界保持/320 night', async () => {
      await freshStart(); await startFreshGame();
      const fx = await r2PlaceFullFixture({ visitors: 2 });
      ok(fx && fx.ok, 'R2 sky fixture failed: ' + JSON.stringify(fx));
      await repaintScene(); await page.wait(220);
      await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160);
      await evalFn(function () {
        const g = window.ZooApp.game; g.paused = true; g.speed = 1;
        const t = document.getElementById('sceneBubbleText');
        window.scrollTo(0, Math.min(40, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)));
        window.__r2s7 = { stage: document.getElementById('sceneStage'), text: t, shown: t ? Number(t.getAttribute('data-shown-count') || 0) : -1, scroll: window.scrollY, selected: (document.querySelector('#sceneStage .scene-animal.selected') || {}).dataset ? document.querySelector('#sceneStage .scene-animal.selected').dataset.species : '' };
      });
      await page.wait(120);
      const setSky = async (m, exp) => {
        await evalFn(function (o) { window.ZooApp.game.totalMin = o.m; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; }, { m });
        await waitUntil(async () => await evalFn(function (e) { const s = document.getElementById('sceneStage'); return !!(s && s.getAttribute('data-sky') === e); }, exp), 1800, 'R2 sky ' + exp + '@' + m);
        return await evalFn(function () {
          const q = (s) => document.querySelector(s);
          const st = q('#sceneStage'); const t = q('#sceneBubbleText'); const cs = getComputedStyle(st);
          const lamp = q('#sceneStage .scene-lamp'); const sun = q('#sceneStage .scene-sun');
          const shown = t ? Number(t.getAttribute('data-shown-count') || 0) : -1;
          const full = t ? (t.getAttribute('data-dialog-full') || '') : '';
          const sel = q('#sceneStage .scene-animal.selected');
          return {
            sky: st.getAttribute('data-sky'), cls: st.className, bg: cs.backgroundImage,
            sameStage: window.__r2s7.stage === st && st.isConnected, sameText: window.__r2s7.text === t && !!(t && t.isConnected),
            selected: sel ? sel.getAttribute('data-species') : '', shown, fullLen: full.length, textOk: !!t && t.textContent === full.slice(0, shown),
            scrollOk: Math.abs(window.scrollY - window.__r2s7.scroll) <= 1, overflow: document.documentElement.scrollWidth > window.innerWidth,
            lamp: lamp ? { op: parseFloat(getComputedStyle(lamp).opacity), ani: getComputedStyle(lamp).animationName, dur: getComputedStyle(lamp).animationDuration } : null,
            sun: sun ? { filter: getComputedStyle(sun).filter, shadow: getComputedStyle(sun).boxShadow } : null
          };
        });
      };
      const samples = {};
      let lastShown = -1;
      for (const [m, exp] of [[299, 'night'], [300, 'dawn'], [479, 'dawn'], [480, 'day'], [540, 'day'], [720, 'day'], [1019, 'day'], [1020, 'dusk'], [1050, 'dusk'], [1199, 'dusk'], [1200, 'night'], [1320, 'night']]) {
        const o = await setSky(m, exp);
        if (!samples[exp]) samples[exp] = o;
        ok(o.sky === exp && o.cls.includes('sky-' + exp) && !/sky-(dawn|day|dusk|night)/.test(o.cls.replace('sky-' + exp, '')), 'R2 sky class mismatch ' + m + ': ' + JSON.stringify({ sky: o.sky, cls: o.cls }));
        ok(o.sameStage && o.sameText && o.selected === 'ani_giant_panda' && o.shown >= lastShown && o.textOk && o.scrollOk && !o.overflow, 'R2 sky transition lost scene/dialog: ' + JSON.stringify({ m, exp, sameStage: o.sameStage, sameText: o.sameText, sel: o.selected, shown: o.shown, lastShown, ok: o.textOk, scroll: o.scrollOk }));
        lastShown = o.shown;
      }
      ok(Object.keys(samples).length === 4 && new Set(Object.values(samples).map((x) => x.bg)).size === 4, 'R2 four sky backgrounds not distinct: ' + JSON.stringify(Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, v.bg]))));
      const rgbOf = (s) => { const m = String(s || '').match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/); return m ? [+m[1], +m[2], +m[3]] : null; };
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
      const dayRgb = rgbOf(samples.day.bg), nightRgb = rgbOf(samples.night.bg);
      ok(dayRgb && nightRgb && lum(nightRgb) < lum(dayRgb) * 0.5 && samples.night.sun.filter !== samples.day.sun.filter && samples.night.sun.filter !== 'none', 'R2 night sky/sun not dark/crescent-like: ' + JSON.stringify({ day: dayRgb, night: nightRgb, df: samples.day.sun.filter, nf: samples.night.sun.filter }));
      // 暖灯与夜景层
      const dawnL = await setSky(360, 'dawn'); ok(dawnL.lamp && dawnL.lamp.op <= 0.02 && dawnL.lamp.ani === 'none', 'R2 dawn lamp should be off: ' + JSON.stringify(dawnL.lamp));
      const dayL = await setSky(720, 'day'); ok(dayL.lamp && dayL.lamp.op <= 0.02 && dayL.lamp.ani === 'none', 'R2 day lamp should be off: ' + JSON.stringify(dayL.lamp));
      const duskL = await setSky(1080, 'dusk'); ok(duskL.lamp && Math.abs(duskL.lamp.op - 0.45) <= 0.05 && duskL.lamp.ani === 'none', 'R2 dusk lamp should be 0.45/static: ' + JSON.stringify(duskL.lamp));
      const nightL = await setSky(1320, 'night');
      ok(nightL.lamp && nightL.lamp.op >= 0.5 && nightL.lamp.ani === 'lampPulse' && parseFloat(nightL.lamp.dur) >= 4 && parseFloat(nightL.lamp.dur) <= 6, 'R2 night lamp pulse/opacity wrong: ' + JSON.stringify(nightL.lamp));
      const lamps = await evalFn(function () {
        const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
        const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
        const layer = q('#sceneStage .scene-lamps');
        return {
          count: qa('#sceneStage .scene-lamp').length, aria: layer && layer.getAttribute('aria-hidden'), pe: layer ? getComputedStyle(layer).pointerEvents : '', z: layer ? Number(getComputedStyle(layer).zIndex) : 99,
          imgs: qa('#sceneStage .scene-lamps img').length, text: layer ? layer.innerText.trim() : '', stage: R(q('#sceneStage')), r: R(layer),
          cardZ: Number(getComputedStyle(q('.hab-card')).zIndex) || 0, habsZ: Number(getComputedStyle(q('.scene-habitats')).zIndex) || 0, bubbleZ: Number(getComputedStyle(q('#sceneBubble')).zIndex) || 0, facZ: Number(getComputedStyle(q('.scene-facilities')).zIndex) || 0,
          sceneImgs: qa('#sceneStage .scene-lamps img, #sceneStage .scene-sun img').length,
          cloud: (() => { const c = q('.scene-cloud'); const cs = c && getComputedStyle(c); return c ? { name: cs.animationName, dur: parseFloat(cs.animationDuration), pe: cs.pointerEvents } : null; })(),
          vis: (() => { const v = q('.scene-visitor'); const cs = v && getComputedStyle(v); return v ? { name: cs.animationName, dur: parseFloat(cs.animationDuration) } : null; })(),
          ani: (() => { const a = q('.scene-animal'); const cs = a && getComputedStyle(a); return a ? { name: cs.animationName, dur: parseFloat(cs.animationDuration) } : null; })(),
          ava: (() => { const a = q('.scene-avatar'); const cs = a && getComputedStyle(a); return a ? { name: cs.animationName, dur: parseFloat(cs.animationDuration) } : null; })(),
          decoPe: qa('#sceneStage .scene-deco').every((d) => getComputedStyle(d).pointerEvents === 'none'),
          animated: qa('#sceneStage .scene-cloud, #sceneStage .scene-visitor, #sceneStage .scene-animal, #sceneStage .scene-avatar').filter((e) => { const n = getComputedStyle(e).animationName; return n && n !== 'none'; }).length
        };
      });
      ok(lamps.count === 4 && lamps.aria === 'true' && lamps.pe === 'none' && lamps.habsZ > 0 && lamps.z < lamps.habsZ && lamps.z < lamps.bubbleZ && lamps.z < lamps.facZ && lamps.imgs === 0 && lamps.sceneImgs === 0 && !lamps.text, 'R2 lamp layer attrs/order wrong: ' + JSON.stringify(lamps));
      ok(lamps.cloud && lamps.cloud.name !== 'none' && lamps.cloud.dur >= 60 && lamps.cloud.pe === 'none' && lamps.vis && lamps.vis.name !== 'none' && lamps.vis.dur >= 16 && lamps.ani && lamps.ani.name !== 'none' && lamps.ani.dur >= 4 && lamps.ani.dur <= 6.5 && lamps.ava && lamps.ava.name !== 'none' && lamps.animated >= 4 && lamps.decoPe, 'R2 normal animations wrong: ' + JSON.stringify(lamps));
      // 320 夜景几何
      await page.setViewport(320, 568); await page.wait(160);
      const n320 = await evalFn(function () {
        const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        return {
          sky: q('#sceneStage') ? q('#sceneStage').getAttribute('data-sky') : '', cls: q('#sceneStage') ? q('#sceneStage').className : '',
          lamps: qa('.scene-lamp').map((l) => ({ op: parseFloat(getComputedStyle(l).opacity), vis: !!(l.checkVisibility && l.checkVisibility()), r: R(l) })),
          bubble: R(q('#sceneBubble')), habs: R(q('.scene-habitats')), stage: R(q('#sceneStage')), dock: R(q('#sceneDock')), nav: R(q('#bottomnav')),
          overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      });
      ok(n320.sky === 'night' && /sky-night/.test(n320.cls) && n320.lamps.length === 4 && n320.lamps.every((l) => l.vis && l.op >= 0.5) && Math.abs(n320.stage.height - 292) <= 1 && Math.abs(n320.dock.height - 56) <= 1 && n320.stage.bottom <= n320.dock.top + 1 && n320.dock.bottom <= n320.nav.top + 1 && n320.bubble.bottom <= n320.habs.top - 4 && !n320.overflow, 'R2 320 night geometry/lamp wrong: ' + JSON.stringify(n320));
      // 升级一级让 Lv2 角标参与 reduced-motion 检查
      await evalFn(function (uid) { window.ZooFull.upgradeBuilding(window.ZooApp.game, uid); window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; }, fx.largeUid);
      await waitUntil(async () => await evalFn(function (uid) { const el = document.querySelector('.hab-card[data-uid="' + uid + '"]'); return !!(el && el.getAttribute('data-level') === '2' && el.querySelector('.scene-lv-badge')); }, fx.largeUid), 1800, 'R2 lv2 for reduced');
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await page.wait(200);
      const rm = await evalFn(function () {
        const qa = (s) => [...document.querySelectorAll(s)], q = (s) => document.querySelector(s);
        const sels = ['.scene-cloud', '.scene-visitor', '.scene-animal', '.scene-avatar', '.dock-avatar', '.scene-bubble', '.scene-dock', '.scene-float', '.scene-heart', '.scene-milestone', '.scene-lamp', '.scene-lv-badge', '.scene-facility', '.scene-stage *'];
        const badAnim = [], badTr = [];
        for (const sel of sels) {
          for (const el of qa(sel)) {
            const cs = getComputedStyle(el);
            if (cs.animationName !== 'none') badAnim.push({ sel, cls: el.className, ani: cs.animationName });
            const td = cs.transitionDuration.split(',').map((v) => parseFloat(v) || 0);
            if (td.some((v) => v > 0.01)) badTr.push({ sel, cls: el.className, tr: cs.transitionDuration });
          }
        }
        const lamp = q('.scene-lamp'); const badge = q('.scene-lv-badge');
        return { badAnim: badAnim.slice(0, 4), badTr: badTr.slice(0, 4), lampOp: lamp ? parseFloat(getComputedStyle(lamp).opacity) : 0, lampAni: lamp ? getComputedStyle(lamp).animationName : '', badge: badge ? { text: badge.textContent, vis: !!(badge.checkVisibility && badge.checkVisibility()), ani: getComputedStyle(badge).animationName } : null, facAni: q('.scene-facility') ? getComputedStyle(q('.scene-facility')).animationName : 'none', overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(rm.badAnim.length === 0 && rm.badTr.length === 0 && rm.lampOp >= 0.5 && rm.lampAni === 'none' && rm.badge && rm.badge.text === 'Lv2' && rm.badge.vis && rm.badge.ani === 'none' && rm.facAni === 'none' && !rm.overflow, 'R2 reduced-motion CSS wrong: ' + JSON.stringify(rm));
      // reduced 下重开动物对话：立即完整、无逐字
      await realClick('[data-act="closeSceneDialog"]'); await page.wait(100);
      await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(150);
      const rmType = await evalFn(function () {
        const t = document.querySelector('#sceneBubbleText');
        const full = t ? (t.getAttribute('data-dialog-full') || '') : '';
        const prev = full;
        const comp = document.querySelector('[data-scene-action="companion"]');
        if (comp) comp.click();
        const t2 = document.querySelector('#sceneBubbleText');
        const next = t2 ? (t2.getAttribute('data-dialog-full') || '') : '';
        return { typing: t ? t.getAttribute('data-typing') : '', text: t ? t.textContent : '', full, shown: t ? Number(t.getAttribute('data-shown-count') || 0) : -1, changed: next && next !== prev, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(rmType.typing === 'false' && rmType.text === rmType.full && rmType.shown === rmType.full.length && rmType.changed && !rmType.overflow, 'R2 reduced typing/ops wrong: ' + JSON.stringify({ typing: rmType.typing, eq: rmType.text === rmType.full, shown: rmType.shown, len: rmType.full.length, changed: rmType.changed }));
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
      await page.wait(180);
      const restored = await evalFn(function () { const q = (s) => document.querySelector(s); const c = q('.scene-cloud'), l = q('.scene-lamp'); return { cloud: c ? getComputedStyle(c).animationName : '', lamp: l ? getComputedStyle(l).animationName : '', lampOp: l ? parseFloat(getComputedStyle(l).opacity) : 0 }; });
      ok(restored.cloud !== 'none' && restored.lamp === 'lampPulse' && restored.lampOp > 0.3, 'R2 reduced-motion restore failed: ' + JSON.stringify(restored));
      await page.setViewport(390, 844); await page.wait(120);
    });

    await test('R2·音乐家 v1.2 环境音与四时段/派对BGM变体：默认静音/首开tap:true/单实例/节点有界/刷新恢复', async () => {
      const sidWrap = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__ctxCount=0;(function(){var O=window.AudioContext;if(O){var W=function(){window.__ctxCount++;return new O();};W.prototype=O.prototype;window.AudioContext=W;}})();` });
      try {
        await freshStart(); await startFreshGame();
        await nav('more'); await page.wait(140);
        const def = await evalFn(function () {
          const A = window.ZooAudio, q = (s) => document.querySelector(s);
          const vis = (el) => !!(el && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0 && el.checkVisibility && el.checkVisibility());
          const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { width: r.width, height: r.height }; };
          const apis = ['isSupported', 'isEnabled', 'setEnabled', 'toggle', 'play', 'isAmbientOn', 'setAmbient', 'isBgmEnabled', 'setBgmEnabled', 'isSfxEnabled', 'setSfxEnabled', 'setBgmVolume', 'getBgmVolume', 'setSfxVolume', 'getSfxVolume', 'setMood', 'setSceneMood', 'getState', 'debugState', 'setTimePhase', 'getTimePhase', 'setParty', 'setCrowded', 'setAmbientEnabled', 'isAmbientEnabled', 'setAmbientVolume', 'getAmbientVolume'];
          const ab = q('[data-act="toggleAmbient"]');
          return {
            version: A.version, apiMissing: apis.filter((k) => typeof A[k] !== 'function'),
            ctx: window.__ctxCount, state: A.getState(), debug: A.debugState(),
            stored: { s: localStorage.getItem('zoo_sound'), b: localStorage.getItem('zoo_bgm'), f: localStorage.getItem('zoo_sfx'), bv: localStorage.getItem('zoo_bgm_vol'), fv: localStorage.getItem('zoo_sfx_vol'), hint: localStorage.getItem('zoo_sound_hint_v1'), muted: localStorage.getItem('zoo_sound_muted'), amb: localStorage.getItem('zoo_ambient'), layer: localStorage.getItem('zoo_ambient_layer'), vol: localStorage.getItem('zoo_ambient_vol') },
            ambientBtn: ab ? { vis: vis(ab), disabled: ab.disabled, pressed: ab.getAttribute('aria-pressed'), text: ab.innerText.trim(), r: R(ab) } : null,
            overflow: document.documentElement.scrollWidth > window.innerWidth
          };
        });
        ok(/^1\.2\./.test(def.version) && def.apiMissing.length === 0, 'R2 ZooAudio version/API missing: ' + JSON.stringify({ v: def.version, m: def.apiMissing }));
        ok(def.ctx === 0 && def.state.enabled === false && def.state.ctxState === 'none' && def.state.bgmPlaying === false && def.state.ambientOn === false && def.state.envOn === false && def.debug.gestureSeen === false, 'R2 audio not default silent: ' + JSON.stringify({ c: def.ctx, s: def.state, g: def.debug.gestureSeen }));
        ok(Object.values(def.stored).every((v) => v == null), 'R2 default audio wrote storage: ' + JSON.stringify(def.stored));
        ok(def.ambientBtn && def.ambientBtn.vis && def.ambientBtn.disabled && def.ambientBtn.pressed === 'false' && /待开启/.test(def.ambientBtn.text) && def.ambientBtn.r.width >= 43.5 && def.ambientBtn.r.height >= 43.5 && !def.overflow, 'R2 ambient default UI wrong: ' + JSON.stringify(def.ambientBtn));
        await page.wait(320);
        ok((await page.evaluate('window.__ctxCount')) === 0 && (await page.evaluate('window.ZooAudio.getState().ctxState')) === 'none', 'R2 idle created AudioContext');
        // 真实点击总开关：首次 tap:true / 单实例
        await evalFn(function () { const A = window.ZooAudio; window.__playCalls = []; if (!A.__r2origPlay) { A.__r2origPlay = A.play.bind(A); A.play = function (n) { const r = A.__r2origPlay(n); window.__playCalls.push({ n, r }); return r; }; } });
        await realClick('[data-act="toggleSound"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.ctxState === 'running' && s.bgmPlaying === true && window.__ctxCount === 1; }), 1600, 'R2 audio unlock');
        const on = await evalFn(function () {
          const A = window.ZooAudio, q = (s) => document.querySelector(s);
          return {
            ctx: window.__ctxCount, state: A.getState(), debug: A.debugState(), plays: window.__playCalls.slice(), toast: (q('#toast') || {}).textContent || '',
            sound: { pressed: q('[data-act="toggleSound"]').getAttribute('aria-pressed'), text: q('[data-act="toggleSound"]').innerText.trim() },
            ambientBtn: { disabled: q('[data-act="toggleAmbient"]').disabled, pressed: q('[data-act="toggleAmbient"]').getAttribute('aria-pressed'), text: q('[data-act="toggleAmbient"]').innerText.trim(), vis: !!(q('[data-act="toggleAmbient"]').checkVisibility && q('[data-act="toggleAmbient"]').checkVisibility()) },
            stored: { s: localStorage.getItem('zoo_sound'), hint: localStorage.getItem('zoo_sound_hint_v1'), muted: localStorage.getItem('zoo_sound_muted'), amb: localStorage.getItem('zoo_ambient'), layer: localStorage.getItem('zoo_ambient_layer') }
          };
        });
        ok(on.ctx === 1 && on.state.enabled && on.state.bgmPlaying && on.debug.gestureSeen && on.debug.bgmTimer === true && on.debug.bgmNodes > 0 && on.debug.bgmNodes <= 64 && on.debug.voices <= 24, 'R2 sound on single ctx/bounds wrong: ' + JSON.stringify({ c: on.ctx, e: on.state.enabled, timer: on.debug.bgmTimer, n: on.debug.bgmNodes, v: on.debug.voices }));
        ok(on.plays.some((p) => p.n === 'tap' && p.r === true) && /音效已开启/.test(on.toast) && on.sound.pressed === 'true' && /已开启/.test(on.sound.text), 'R2 first open tap/toast wrong: ' + JSON.stringify({ plays: on.plays, toast: on.toast, sound: on.sound }));
        ok(on.stored.s === '1' && on.stored.hint === '1' && on.stored.muted === '0' && on.stored.layer === '0', 'R2 sound pref storage wrong: ' + JSON.stringify(on.stored));
        ok(on.ambientBtn.vis && !on.ambientBtn.disabled && on.ambientBtn.pressed === 'false' && /已关闭|待开启/.test(on.ambientBtn.text), 'R2 ambient not unlocked after sound on: ' + JSON.stringify(on.ambientBtn));
        ok(typeof on.state.bgmVariant === 'string' && on.state.bgmVariant.length > 0 && on.state.bgmProfile && typeof on.state.bgmProfile.variantGain === 'number' && on.state.bgmProfile.variantGain > 0, 'R2 bgm variant hook missing: ' + JSON.stringify({ v: on.state.bgmVariant, p: on.state.bgmProfile }));
        // 真实点击环境音：单一事实源 + 节点出现
        await realClick('[data-act="toggleAmbient"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.ambientOn === true && s.envOn === true && s.ambientNodes > 0; }), 1600, 'R2 ambient on');
        const ambOn = await evalFn(function () {
          const A = window.ZooAudio, q = (s) => document.querySelector(s);
          return { state: A.getState(), debug: A.debugState(), ctx: window.__ctxCount, stored: { amb: localStorage.getItem('zoo_ambient'), layer: localStorage.getItem('zoo_ambient_layer') }, btn: { pressed: q('[data-act="toggleAmbient"]').getAttribute('aria-pressed'), text: q('[data-act="toggleAmbient"]').innerText.trim(), disabled: q('[data-act="toggleAmbient"]').disabled } };
        });
        ok(ambOn.state.ambientOn && ambOn.state.ambientEnabled && ambOn.state.envOn && ambOn.state.ambientNodes > 0 && ambOn.state.ambientNodes <= 64 && ambOn.state.envNodes === ambOn.state.ambientNodes && ambOn.debug.ambientLayerTimer === true && ambOn.ctx === 1, 'R2 ambient on state/nodes wrong: ' + JSON.stringify({ a: ambOn.state.ambientOn, n: ambOn.state.ambientNodes, env: ambOn.state.envNodes, timer: ambOn.debug.ambientLayerTimer, c: ambOn.ctx }));
        ok(ambOn.state.ambientVariant && ambOn.state.ambientProfile && typeof ambOn.state.ambientProfile.variant === 'string' && ambOn.stored.amb === '1' && ambOn.stored.layer === '1' && ambOn.btn.pressed === 'true' && /已开启/.test(ambOn.btn.text), 'R2 ambient UI/storage/profile wrong: ' + JSON.stringify({ av: ambOn.state.ambientVariant, st: ambOn.stored, b: ambOn.btn }));
        // 四时段两轮切换（8 次）：变体配置可客观区分 + 单实例有界
        const phases = [[360, 'dawn'], [720, 'day'], [1080, 'dusk'], [1320, 'night']];
        const profiles = {}, ambientProfiles = {}, variants = {};
        for (let round = 0; round < 2; round++) {
          for (const [m, phase] of phases) {
            await evalFn(function (o) { window.ZooApp.game.totalMin = o.m; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; }, { m });
            await nav('park');
            await waitUntil(async () => await evalFn(function (p) { const A = window.ZooAudio, s = A.getState(); return s.timePhase === p && s.bgmVariant === p && s.ambientVariant === p && s.ambientOn === true && s.ambientNodes > 0; }, phase), 1800, 'R2 audio phase ' + phase);
            const p = await evalFn(function () { const A = window.ZooAudio, s = A.getState(), d = A.debugState(); return { ctx: window.__ctxCount, s, d }; });
            ok(p.ctx === 1 && p.s.ambientNodes > 0 && p.s.ambientNodes <= 64 && p.d.bgmNodes > 0 && p.d.bgmNodes <= 64 && p.d.voices <= 24 && p.d.bgmTimer === true && p.d.ambientLayerTimer === true && p.s.party === false, 'R2 phase ' + phase + ' bounds/single instance wrong: ' + JSON.stringify({ c: p.ctx, bgm: p.d.bgmNodes, amb: p.s.ambientNodes, v: p.d.voices, timer: p.d.bgmTimer }));
            variants[phase] = { bgm: p.s.bgmVariant, ambient: p.s.ambientVariant, period: p.s.bgmPeriod };
            profiles[phase] = JSON.stringify(p.s.bgmProfile || p.s.variantConfig || {});
            ambientProfiles[phase] = JSON.stringify(p.s.ambientProfile || {});
          }
        }
        ok(profiles.dawn && profiles.day && profiles.dusk && profiles.night && new Set(Object.values(profiles)).size === 4 && new Set(Object.values(ambientProfiles)).size === 4, 'R2 phase BGM/ambient config not distinguishable: ' + JSON.stringify({ p: Object.keys(profiles), ap: Object.keys(ambientProfiles) }));
        ok(variants.dawn.bgm === 'dawn' && variants.day.bgm === 'day' && variants.dusk.bgm === 'dusk' && variants.night.bgm === 'night' && variants.dawn.ambient === 'dawn' && variants.night.ambient === 'night' && variants.day.period === 'day', 'R2 phase variant names wrong: ' + JSON.stringify(variants));
        // 派对 BGM 变体：真实道路 + 舞台 + 派对页真实点击 startParty
        const pfx = await evalFn(function () {
          const g = window.ZooApp.game, E = window.ZooEngine;
          const place = (id, x, y) => { const c = E.canPlace(g, id, x, y, 0); if (!c.ok) return { ok: false, reason: c.reason }; const r = E.placeBuilding(g, id, x, y, 0); if (!r.ok) return { ok: false, reason: r.reason }; r.building.status = 'done'; r.building.doneAt = 0; r.building.startedAt = 0; return { ok: true, uid: r.building.uid }; };
          for (const [x, y] of [[1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [5, 3], [5, 2]]) { const r = place('bld_stone_path', x, y); if (!r.ok) return { ok: false, step: 'road ' + x + ',' + y, reason: r.reason }; }
          let stage = null;
          for (let y = 0; y < 8 && !stage; y++) for (let x = 0; x < 8 && !stage; x++) { const c = E.canPlace(g, 'bld_party_stage', x, y, 0); if (c.ok) { const r = E.placeBuilding(g, 'bld_party_stage', x, y, 0); if (r.ok) { r.building.status = 'done'; r.building.doneAt = 0; r.building.startedAt = 0; stage = r.building.uid; } } }
          if (!stage) return { ok: false, step: 'stage', reason: 'no spot' };
          g.totalMin = 720; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0;
          return { ok: true, uid: stage };
        });
        ok(pfx && pfx.ok, 'R2 party fixture failed: ' + JSON.stringify(pfx));
        await nav('park'); await waitUntil(async () => await evalFn(function () { return window.ZooAudio.getState().bgmVariant === 'day'; }), 1500, 'R2 back to day');
        await nav('more'); await page.wait(100);
        await page.click('#view [data-act="gotoParty"]'); await page.wait(200);
        const partyView = await evalFn(function () { const q = (s) => document.querySelector(s); return { screen: window.ZooApp.screen, title: (q('#view h1') || {}).innerText || '', btn: q('[data-act="startParty"]') ? { text: q('[data-act="startParty"]').innerText.trim(), disabled: q('[data-act="startParty"]').disabled, vis: !!(q('[data-act="startParty"]').checkVisibility && q('[data-act="startParty"]').checkVisibility()) } : null }; });
        ok(partyView.screen === 'party' && /派对/.test(partyView.title) && partyView.btn && partyView.btn.vis && !partyView.btn.disabled && /举办今日派对/.test(partyView.btn.text), 'R2 party view/CTA wrong: ' + JSON.stringify(partyView));
        await realClick('[data-act="startParty"]'); await page.wait(220);
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.bgmVariant === 'party' && s.party === true; }), 1600, 'R2 party variant');
        const party = await evalFn(function () {
          const A = window.ZooAudio, q = (s) => document.querySelector(s);
          const g = window.ZooApp.game;
          return { active: !!(g.full && g.full.party && g.full.party.activeToday), toast: (q('#toast') || {}).textContent || '', btn: q('[data-act="startParty"]') ? { text: q('[data-act="startParty"]').innerText.trim(), disabled: q('[data-act="startParty"]').disabled } : null, state: A.getState(), debug: A.debugState(), ctx: window.__ctxCount };
        });
        ok(party.active && /今日派对已举办/.test(party.toast) && party.btn && party.btn.disabled && /今日已举办/.test(party.btn.text), 'R2 party start UI/toast wrong: ' + JSON.stringify({ active: party.active, toast: party.toast, btn: party.btn }));
        ok(party.state.party === true && party.state.bgmVariant === 'party' && party.state.bgmProfile && party.state.bgmProfile.padFilter === 1150 && party.state.bgmProfile.shaker === 'lively' && party.state.bgmProfile.variantGain === 1.05 && /party$/.test(party.state.ambientVariant) && party.state.ambientProfile && party.state.ambientProfile.party === true, 'R2 party variant config wrong: ' + JSON.stringify({ s: party.state.bgmVariant, p: party.state.bgmProfile, a: party.state.ambientVariant }));
        ok(party.ctx === 1 && party.debug.bgmTimer === true && party.debug.bgmNodes > 0 && party.debug.bgmNodes <= 64 && party.debug.voices <= 24, 'R2 party audio bounds wrong: ' + JSON.stringify({ c: party.ctx, timer: party.debug.bgmTimer, n: party.debug.bgmNodes, v: party.debug.voices }));
        await evalFn(function () { const g = window.ZooApp.game; g.full.party.activeToday = false; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
        await nav('park');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.bgmVariant === 'day' && s.party === false; }), 1600, 'R2 party end restore');
        const pEnd = await evalFn(function () { const A = window.ZooAudio, s = A.getState(), d = A.debugState(); return { v: s.bgmVariant, party: s.party, ctx: window.__ctxCount, timer: d.bgmTimer, n: d.bgmNodes }; });
        ok(pEnd.v === 'day' && !pEnd.party && pEnd.ctx === 1 && pEnd.timer && pEnd.n <= 64, 'R2 party end restore wrong: ' + JSON.stringify(pEnd));
        // 环境音关闭 + 节点清空
        await nav('more'); await page.wait(100);
        await realClick('[data-act="toggleAmbient"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.ambientOn === false && s.envOn === false && s.ambientNodes === 0; }), 1200, 'R2 ambient off');
        const ambOff = await evalFn(function () { const A = window.ZooAudio, q = (s) => document.querySelector(s); return { s: A.getState(), d: A.debugState(), stored: { amb: localStorage.getItem('zoo_ambient'), layer: localStorage.getItem('zoo_ambient_layer') }, btn: { pressed: q('[data-act="toggleAmbient"]').getAttribute('aria-pressed'), text: q('[data-act="toggleAmbient"]').innerText.trim() }, ctx: window.__ctxCount }; });
        ok(ambOff.s.ambientOn === false && ambOff.s.ambientEnabled === false && ambOff.s.ambientNodes === 0 && ambOff.d.ambientLayerTimer === false && ambOff.stored.amb === '0' && ambOff.stored.layer === '0' && ambOff.btn.pressed === 'false' && /已关闭|待开启/.test(ambOff.btn.text) && ambOff.ctx === 1, 'R2 ambient off cleanup wrong: ' + JSON.stringify({ s: ambOff.s.ambientOn, n: ambOff.s.ambientNodes, timer: ambOff.d.ambientLayerTimer, st: ambOff.stored, btn: ambOff.btn, c: ambOff.ctx }));
        // 持久化：开环境音 + 音量后刷新：偏好保留、加载不建 ctx、首次真实手势恢复单实例/环境音
        await realClick('[data-act="toggleAmbient"]'); await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.ambientOn && s.ambientNodes > 0; }), 1400, 'R2 ambient re-on');
        await realClick('[data-act="setBgmVol"][data-level="low"]'); await realClick('[data-act="setSfxVol"][data-level="high"]'); await page.wait(100);
        const prefs = await evalFn(function () { const A = window.ZooAudio, s = A.getState(); return { bgmVol: s.bgmVolume, sfxVol: s.sfxVolume, stored: { s: localStorage.getItem('zoo_sound'), amb: localStorage.getItem('zoo_ambient'), layer: localStorage.getItem('zoo_ambient_layer'), bv: localStorage.getItem('zoo_bgm_vol'), fv: localStorage.getItem('zoo_sfx_vol') } }; });
        ok(prefs.bgmVol === 30 && prefs.sfxVol === 95 && prefs.stored.s === '1' && prefs.stored.amb === '1' && prefs.stored.layer === '1' && prefs.stored.bv === '30' && prefs.stored.fv === '95', 'R2 pre-reload prefs wrong: ' + JSON.stringify(prefs));
        await page.reload(1000); await page.wait(120);
        const reloaded = await evalFn(function () { const A = window.ZooAudio, s = A.getState(), d = A.debugState(); return { ctx: window.__ctxCount, s, d, stored: { s: localStorage.getItem('zoo_sound'), amb: localStorage.getItem('zoo_ambient'), layer: localStorage.getItem('zoo_ambient_layer'), bv: localStorage.getItem('zoo_bgm_vol'), fv: localStorage.getItem('zoo_sfx_vol') }, loadAuto: !!document.querySelector('[data-act="loadSlot"][data-slot="auto"]') }; });
        ok(reloaded.ctx === 0 && reloaded.s.enabled === true && reloaded.s.ctxState === 'none' && reloaded.s.bgmPlaying === false && reloaded.d.gestureSeen === false && reloaded.ctx !== undefined && reloaded.ctx === 0, 'R2 reload auto-created ctx: ' + JSON.stringify({ c: reloaded.ctx, e: reloaded.s.enabled, cs: reloaded.s.ctxState, b: reloaded.s.bgmPlaying, g: reloaded.d.gestureSeen }));
        ok(reloaded.s.bgmVolume === 30 && reloaded.s.sfxVolume === 95 && reloaded.stored.s === '1' && reloaded.stored.amb === '1' && reloaded.stored.layer === '1' && reloaded.stored.bv === '30' && reloaded.stored.fv === '95' && reloaded.loadAuto, 'R2 reload prefs wrong: ' + JSON.stringify(reloaded.stored));
        await page.wait(450);
        ok((await page.evaluate('window.__ctxCount')) === 0, 'R2 idle after reload created ctx');
        await realClick('[data-act="loadSlot"][data-slot="auto"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.ctxState === 'running' && s.bgmPlaying === true && s.ambientOn === true && s.ambientNodes > 0 && window.__ctxCount === 1; }), 2000, 'R2 reload gesture restore');
        const restored = await evalFn(function () { const A = window.ZooAudio, s = A.getState(), d = A.debugState(); return { ctx: window.__ctxCount, state: s, debug: d, screen: window.ZooApp.screen }; });
        ok(restored.ctx === 1 && restored.screen === 'park' && restored.state.enabled && restored.state.ctxState === 'running' && restored.state.bgmPlaying && restored.state.ambientOn && restored.state.ambientNodes > 0 && restored.state.ambientNodes <= 64 && restored.debug.bgmTimer && restored.debug.bgmNodes <= 64 && restored.debug.voices <= 24, 'R2 reload gesture restore wrong: ' + JSON.stringify({ c: restored.ctx, sc: restored.screen, e: restored.state.enabled, a: restored.state.ambientOn, n: restored.state.ambientNodes, timers: restored.debug.bgmTimer }));
        // 降级：运行期缺失 ZooAudio 安全退回，不报错
        await evalFn(function () { window.__r2origZooAudio = window.ZooAudio; window.ZooAudio = undefined; document.querySelector('#bottomnav [data-act="nav"][data-target="more"]').click(); }); await page.wait(180);
        const degraded = await evalFn(function () { const q = (s) => document.querySelector(s); const c = q('#soundCard'), b = q('[data-act="toggleSound"]'); return { card: !!c, text: c ? c.innerText : '', disabled: !!(b && b.disabled), lock: (q('#soundLockReason') || {}).innerText || '' }; });
        ok(degraded.card && /当前环境不支持声音/.test(degraded.text) && degraded.disabled && /当前环境不支持声音/.test(degraded.lock), 'R2 audio degrade wrong: ' + JSON.stringify(degraded));
        await evalFn(function () { window.ZooAudio = window.__r2origZooAudio; });
      } finally {
        try { if (sidWrap) await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: sidWrap.identifier }); } catch (e) {}
      }
    });

    await test('R2·Lv2/Lv3 外观反馈：场景卡/设施 data-level+Lv角标/边框线索、网格·槽位·详情一致、刷新保持/数值不变', async () => {
      await freshStart(); await startFreshGame();
      const fx = await r2PlaceFullFixture({});
      ok(fx && fx.ok, 'R2 lv fixture failed: ' + JSON.stringify(fx));
      await repaintScene(); await page.wait(220);
      await waitUntil(async () => await evalFn(function () { const a = document.querySelector('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); return !!(a && a.getBoundingClientRect().width > 0); }), 2500, 'R2 lv panda sprite');
      const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
      const lv1 = await evalFn(function (o) {
        const q = (s) => document.querySelector(s);
        const R2 = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const hab = q('.hab-card[data-uid="' + o.largeUid + '"]'), fac = q('.scene-facility[data-uid="' + o.snackUid + '"]');
        const cs = (el) => getComputedStyle(el);
        return {
          hab: hab ? { lv: hab.getAttribute('data-level'), cls: hab.className, border: cs(hab).borderColor, shadow: cs(hab).boxShadow, beforeH: getComputedStyle(hab, '::before').height, badge: !!hab.querySelector('.scene-lv-badge'), r: R2(hab) } : null,
          fac: fac ? { lv: fac.getAttribute('data-level'), cls: fac.className, border: cs(fac).borderColor, shadow: cs(fac).boxShadow, imgShadow: fac.querySelector('.img-box') ? getComputedStyle(fac.querySelector('.img-box')).boxShadow : '', badge: !!fac.querySelector('.scene-lv-badge'), r: R2(fac), aria: fac.getAttribute('aria-label') } : null
        };
      }, { largeUid: fx.largeUid, snackUid: fx.snackUid });
      ok(lv1.hab && lv1.hab.lv === '1' && /lv-1/.test(lv1.hab.cls) && !lv1.hab.badge && lv1.fac && lv1.fac.lv === '1' && !lv1.fac.badge, 'R2 lv1 baseline wrong: ' + JSON.stringify(lv1));
      // 打开动物气泡，记录对话/节点/滚动
      await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(150);
      const ctx0 = await evalFn(function () {
        const g = window.ZooApp.game;
        const stage = document.getElementById('sceneStage'), t = document.getElementById('sceneBubbleText');
        window.scrollTo(0, Math.min(30, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)));
        window.__r2lv = { stage, text: t, shown: t ? Number(t.getAttribute('data-shown-count') || 0) : -1, scroll: window.scrollY, selected: (document.querySelector('#sceneStage .scene-animal.selected') || {}).dataset ? document.querySelector('#sceneStage .scene-animal.selected').dataset.species : '' };
        return { cash: g.cash, stageSame: !!stage, textSame: !!t, selected: window.__r2lv.selected, shown: window.__r2lv.shown, scroll: window.__r2lv.scroll };
      });
      ok(ctx0.selected === 'ani_giant_panda' && ctx0.textSame, 'R2 lv dialog not open: ' + JSON.stringify(ctx0));
      const catDef = (id) => (cat.buildings || []).find((b) => b.id === id);
      const largeDef = catDef('bld_hab_large'), snackDef = catDef('bld_snack');
      const up1 = await evalFn(function (uid) { const g = window.ZooApp.game, E = window.ZooEngine, F = window.ZooFull; const b = g.buildings.find((x) => x.uid === uid); const c0 = g.cash; const lv0 = E.levelOf(b); const r = F.upgradeBuilding(g, uid); window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; return { ok: r.ok, cost: r.cost, cashDelta: c0 - g.cash, lv0, lv: E.levelOf(b), cap: E.capOf(b), view: E.viewOf(b), maint: E.maintOf(b) }; }, fx.largeUid);
      ok(up1.ok && up1.lv0 === 1 && up1.lv === 2 && up1.cashDelta === largeDef.upgradeCosts[0] && up1.cost === largeDef.upgradeCosts[0] && up1.cap === largeDef.capByLevel[1] && up1.view === largeDef.viewByLevel[1] && up1.maint === largeDef.maintList[1], 'R2 large upgrade Lv2 economy/engine wrong: ' + JSON.stringify({ up1, costs: largeDef.upgradeCosts, cap: largeDef.capByLevel, view: largeDef.viewByLevel, maint: largeDef.maintList }));
      await waitUntil(async () => await evalFn(function (uid) { const el = document.querySelector('.hab-card[data-uid="' + uid + '"]'); return !!(el && el.getAttribute('data-level') === '2'); }, fx.largeUid), 1800, 'R2 lv2 card');
      const lv2 = await evalFn(function (o) {
        const q = (s) => document.querySelector(s);
        const R2 = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const hab = q('.hab-card[data-uid="' + o.uid + '"]'); const cs = getComputedStyle(hab);
        const badge = hab ? hab.querySelector('.scene-lv-badge') : null; const title = hab ? hab.querySelector('.hab-title') : null;
        const t = document.getElementById('sceneBubbleText'); const full = t ? (t.getAttribute('data-dialog-full') || '') : '';
        const shown = t ? Number(t.getAttribute('data-shown-count') || 0) : -1;
        const sel = q('#sceneStage .scene-animal.selected');
        const overlap = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
        const br = badge ? R2(badge) : null, tr = title ? R2(title) : null, hr = R2(hab);
        const contentRects = [...hab.querySelectorAll('.hab-title, .hab-bld-img, .scene-animal, .hab-animals, .hab-welf, .hab-top')].map((el) => ({ el: el.className || el.tagName, r: R2(el) }));
                const badgeOverContent = [];
                if (br) for (const c of contentRects) { const t = c.r; if (br.left < t.right - 0.5 && br.right > t.left + 0.5 && br.top < t.bottom - 0.5 && br.bottom > t.top + 0.5) badgeOverContent.push({ badge: badge.textContent, el: c.el }); }
        return {
          lv: hab ? hab.getAttribute('data-level') : '', cls: hab ? hab.className : '', border: cs.borderColor, shadow: cs.boxShadow, beforeH: getComputedStyle(hab, '::before').height, beforeBg: getComputedStyle(hab, '::before').backgroundImage,
          badge: badge ? { text: badge.textContent, vis: !!(badge.checkVisibility && badge.checkVisibility()), r: br, color: getComputedStyle(badge).color, bg: getComputedStyle(badge).backgroundColor, pe: getComputedStyle(badge).pointerEvents } : null,
          badgeFs: badge ? parseFloat(getComputedStyle(badge).fontSize) : 0, badgeH: br ? br.height : 0,
          badgeOverTitle: overlap(br, tr), badgeOverContent, badgeNearCard: !!(br && hr && br.left >= hr.left - 1 && br.right <= hr.right + 1 && br.top >= hr.top - 24 && br.top <= hr.top + 2 && br.bottom <= hr.bottom + 1),
          r: hr, sameStage: window.__r2lv.stage === document.getElementById('sceneStage'), sameText: window.__r2lv.text === t, selected: sel ? sel.getAttribute('data-species') : '', shown, textOk: !!t && t.textContent === full.slice(0, shown), shownOk: shown >= window.__r2lv.shown, scrollOk: Math.abs(window.scrollY - window.__r2lv.scroll) <= 1, overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      }, { uid: fx.largeUid });
      ok(lv2.lv === '2' && /lv-2/.test(lv2.cls) && lv2.badge && lv2.badge.vis && lv2.badge.text === 'Lv2' && lv2.badge.pe === 'none' && lv2.badgeNearCard && !lv2.badgeOverTitle && lv2.badgeOverContent.length === 0 && lv2.badgeFs >= 9 && lv2.badgeH >= 10.5 && lv2.badgeH <= 12 && lv2.r.width > 0 && lv2.r.height > 0, 'R2 Lv2 card/badge wrong: ' + JSON.stringify(lv2));
      const parseRgb2 = (s) => { const m = String(s || '').match(/rgba?\(\s*(\d+)\s*[,\s]+\s*(\d+)\s*[,\s]+\s*(\d+)/); return m ? [+m[1], +m[2], +m[3]] : null; };
      const lum2 = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
      const c2 = parseRgb2(lv2.badge.color), b2 = parseRgb2(lv2.badge.bg);
      const contrast2 = c2 && b2 ? (Math.max(lum2(c2), lum2(b2)) + 0.05) / (Math.min(lum2(c2), lum2(b2)) + 0.05) : 0;
      ok(contrast2 >= 4.5 && parseFloat(lv2.beforeH) > parseFloat(lv1.hab.beforeH) && lv2.r.width <= lv1.hab.r.width + 1.5 && lv2.r.height <= lv1.hab.r.height + 1.5, 'R2 Lv2 contrast/layout/cue wrong: ' + JSON.stringify({ contrast2, before: [lv1.hab.beforeH, lv2.beforeH], r1: lv1.hab.r, r2: lv2.r }));
      ok(lv2.sameStage && lv2.sameText && lv2.selected === 'ani_giant_panda' && lv2.textOk && lv2.shownOk && lv2.scrollOk && !lv2.overflow, 'R2 Lv2 lost scene/dialog: ' + JSON.stringify({ sameStage: lv2.sameStage, sameText: lv2.sameText, sel: lv2.selected, shown: lv2.shown, ok: lv2.textOk, scroll: lv2.scrollOk }));
      const up2 = await evalFn(function (uid) { const g = window.ZooApp.game, E = window.ZooEngine, F = window.ZooFull; const b = g.buildings.find((x) => x.uid === uid); const c0 = g.cash; const r = F.upgradeBuilding(g, uid); window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; return { ok: r.ok, cost: r.cost, cashDelta: c0 - g.cash, lv: E.levelOf(b), cap: E.capOf(b), view: E.viewOf(b), maint: E.maintOf(b) }; }, fx.largeUid);
      ok(up2.ok && up2.lv === 3 && up2.cashDelta === largeDef.upgradeCosts[1] && up2.cost === largeDef.upgradeCosts[1] && up2.cap === largeDef.capByLevel[2] && up2.view === largeDef.viewByLevel[2] && up2.maint === largeDef.maintList[2], 'R2 large upgrade Lv3 economy/engine wrong: ' + JSON.stringify({ up2, costs: largeDef.upgradeCosts }));
      await waitUntil(async () => await evalFn(function (uid) { const el = document.querySelector('.hab-card[data-uid="' + uid + '"]'); return !!(el && el.getAttribute('data-level') === '3'); }, fx.largeUid), 1800, 'R2 lv3 card');
      const lv3 = await evalFn(function (o) {
        const q = (s) => document.querySelector(s);
        const R2 = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const hab = q('.hab-card[data-uid="' + o.uid + '"]'); const cs = getComputedStyle(hab);
        const badge = hab ? hab.querySelector('.scene-lv-badge') : null; const title = hab ? hab.querySelector('.hab-title') : null;
        const t = document.getElementById('sceneBubbleText'); const full = t ? (t.getAttribute('data-dialog-full') || '') : '';
        const shown = t ? Number(t.getAttribute('data-shown-count') || 0) : -1;
        const sel = q('#sceneStage .scene-animal.selected');
        const overlap = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
        const br = badge ? R2(badge) : null, tr = title ? R2(title) : null, hr = R2(hab);
        const contentRects = [...hab.querySelectorAll('.hab-title, .hab-bld-img, .scene-animal, .hab-animals, .hab-welf, .hab-top')].map((el) => ({ el: el.className || el.tagName, r: R2(el) }));
                const badgeOverContent = [];
                if (br) for (const c of contentRects) { const t = c.r; if (br.left < t.right - 0.5 && br.right > t.left + 0.5 && br.top < t.bottom - 0.5 && br.bottom > t.top + 0.5) badgeOverContent.push({ badge: badge.textContent, el: c.el }); }
        return {
          lv: hab ? hab.getAttribute('data-level') : '', cls: hab ? hab.className : '', border: cs.borderColor, shadow: cs.boxShadow, beforeH: getComputedStyle(hab, '::before').height, beforeBg: getComputedStyle(hab, '::before').backgroundImage, beforeShadow: getComputedStyle(hab, '::before').boxShadow,
          dotBg: hab && hab.querySelector('.hab-bld-img') ? getComputedStyle(hab.querySelector('.hab-bld-img'), '::after').backgroundImage : '', dotDisp: hab && hab.querySelector('.hab-bld-img') ? getComputedStyle(hab.querySelector('.hab-bld-img'), '::after').display : '',
          badge: badge ? { text: badge.textContent, vis: !!(badge.checkVisibility && badge.checkVisibility()), r: br, color: getComputedStyle(badge).color, bg: getComputedStyle(badge).backgroundColor, pe: getComputedStyle(badge).pointerEvents } : null,
          badgeOverTitle: overlap(br, tr), badgeOverContent, badgeNearCard: !!(br && hr && br.left >= hr.left - 1 && br.right <= hr.right + 1 && br.top >= hr.top - 24 && br.top <= hr.top + 2 && br.bottom <= hr.bottom + 1),
          r: hr, sameStage: window.__r2lv.stage === document.getElementById('sceneStage'), sameText: window.__r2lv.text === t, selected: sel ? sel.getAttribute('data-species') : '', shown, textOk: !!t && t.textContent === full.slice(0, shown), shownOk: shown >= window.__r2lv.shown, scrollOk: Math.abs(window.scrollY - window.__r2lv.scroll) <= 1, overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      }, { uid: fx.largeUid });
      ok(lv3.lv === '3' && /lv-3/.test(lv3.cls) && lv3.badge && lv3.badge.vis && lv3.badge.text === 'Lv3' && lv3.badge.pe === 'none' && lv3.badgeNearCard && !lv3.badgeOverTitle && lv3.badgeOverContent.length === 0 && lv3.beforeH === '4px' && /radial-gradient/.test(lv3.beforeBg) && lv3.dotDisp === 'block' && /radial-gradient/.test(lv3.dotBg), 'R2 Lv3 card cues wrong: ' + JSON.stringify(lv3));
      const c3 = parseRgb2(lv3.badge.color), b3 = parseRgb2(lv3.badge.bg);
      const contrast3 = c3 && b3 ? (Math.max(lum2(c3), lum2(b3)) + 0.05) / (Math.min(lum2(c3), lum2(b3)) + 0.05) : 0;
      ok(contrast3 >= 4.5 && lv3.beforeBg !== lv2.beforeBg && lv3.dotBg !== '' && lv3.r.width <= lv1.hab.r.width + 1.5 && lv3.r.height <= lv1.hab.r.height + 1.5, 'R2 Lv3 contrast/diff/layout wrong: ' + JSON.stringify({ contrast3, before: [lv2.beforeBg, lv3.beforeBg], dot: lv3.dotBg, r1: lv1.hab.r, r3: lv3.r }));
      ok(lv3.sameStage && lv3.sameText && lv3.selected === 'ani_giant_panda' && lv3.textOk && lv3.shownOk && lv3.scrollOk && !lv3.overflow, 'R2 Lv3 lost scene/dialog: ' + JSON.stringify({ sameStage: lv3.sameStage, sameText: lv3.sameText, sel: lv3.selected, shown: lv3.shown, ok: lv3.textOk, scroll: lv3.scrollOk }));
      // 设施 Lv2/Lv3
      const f1 = await evalFn(function (uid) { const g = window.ZooApp.game, E = window.ZooEngine, F = window.ZooFull; const b = g.buildings.find((x) => x.uid === uid); const c0 = g.cash; const r = F.upgradeBuilding(g, uid); window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; return { ok: r.ok, cost: r.cost, cashDelta: c0 - g.cash, lv: E.levelOf(b) }; }, fx.snackUid);
      ok(f1.ok && f1.lv === 2 && f1.cashDelta === snackDef.upgradeCosts[0], 'R2 facility Lv2 upgrade wrong: ' + JSON.stringify(f1));
      await waitUntil(async () => await evalFn(function (uid) { const el = document.querySelector('.scene-facility[data-uid="' + uid + '"]'); return !!(el && el.getAttribute('data-level') === '2' && el.querySelector('.scene-lv-badge')); }, fx.snackUid), 1800, 'R2 facility lv2');
      const fac2 = await evalFn(function (uid) {
        const q = (s) => document.querySelector(s);
        const R2 = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const el = q('.scene-facility[data-uid="' + uid + '"]'); const cs = getComputedStyle(el); const badge = el.querySelector('.scene-lv-badge'); const br = R2(badge), fr = R2(el);
        return { lv: el.getAttribute('data-level'), cls: el.className, aria: el.getAttribute('aria-label'), badge: badge ? badge.textContent : '', badgeVis: !!(badge && badge.checkVisibility && badge.checkVisibility()), badgeIn: br.left >= fr.left - 1 && br.right <= fr.right + 1 && br.top >= fr.top - 1 && br.bottom <= fr.bottom + 1, pe: badge ? getComputedStyle(badge).pointerEvents : '', shadow: cs.boxShadow, border: cs.borderColor, imgShadow: el.querySelector('.img-box') ? getComputedStyle(el.querySelector('.img-box')).boxShadow : '', before: getComputedStyle(el, '::before').content, beforeBg: getComputedStyle(el, '::before').backgroundImage, r: fr };
      }, fx.snackUid);
      ok(fac2.lv === '2' && /lv-2/.test(fac2.cls) && /餐饮店/.test(fac2.aria) && fac2.badge === 'Lv2' && fac2.badgeVis && fac2.badgeIn && fac2.pe === 'none' && Math.abs(fac2.r.width - 44) <= 1 && Math.abs(fac2.r.height - 44) <= 1 && fac2.imgShadow !== lv1.fac.imgShadow, 'R2 facility Lv2 wrong: ' + JSON.stringify({ fac2, base: lv1.fac }));
      const f2 = await evalFn(function (uid) { const g = window.ZooApp.game, E = window.ZooEngine, F = window.ZooFull; const b = g.buildings.find((x) => x.uid === uid); const c0 = g.cash; const r = F.upgradeBuilding(g, uid); window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; return { ok: r.ok, cost: r.cost, cashDelta: c0 - g.cash, lv: E.levelOf(b) }; }, fx.snackUid);
      ok(f2.ok && f2.lv === 3 && f2.cashDelta === snackDef.upgradeCosts[1], 'R2 facility Lv3 upgrade wrong: ' + JSON.stringify(f2));
      await waitUntil(async () => await evalFn(function (uid) { const el = document.querySelector('.scene-facility[data-uid="' + uid + '"]'); return !!(el && el.getAttribute('data-level') === '3' && el.querySelector('.scene-lv-badge') && /Lv3/.test(el.querySelector('.scene-lv-badge').textContent)); }, fx.snackUid), 1800, 'R2 facility lv3');
      const fac3 = await evalFn(function (uid) {
        const q = (s) => document.querySelector(s);
        const R2 = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const el = q('.scene-facility[data-uid="' + uid + '"]'); const cs = getComputedStyle(el); const badge = el.querySelector('.scene-lv-badge'); const br = R2(badge), fr = R2(el);
        return { lv: el.getAttribute('data-level'), cls: el.className, aria: el.getAttribute('aria-label'), badge: badge ? badge.textContent : '', badgeVis: !!(badge && badge.checkVisibility && badge.checkVisibility()), badgeIn: br.left >= fr.left - 1 && br.right <= fr.right + 1 && br.top >= fr.top - 1 && br.bottom <= fr.bottom + 1, pe: badge ? getComputedStyle(badge).pointerEvents : '', shadow: cs.boxShadow, border: cs.borderColor, imgShadow: el.querySelector('.img-box') ? getComputedStyle(el.querySelector('.img-box')).boxShadow : '', before: getComputedStyle(el, '::before').content, beforeBg: getComputedStyle(el, '::before').backgroundImage, beforeZ: getComputedStyle(el, '::before').zIndex, r: fr };
      }, fx.snackUid);
      ok(fac3.lv === '3' && /lv-3/.test(fac3.cls) && /餐饮店/.test(fac3.aria) && fac3.badge === 'Lv3' && fac3.badgeVis && fac3.badgeIn && fac3.pe === 'none' && fac3.before !== 'none' && /radial-gradient/.test(fac3.beforeBg) && fac3.shadow !== fac2.shadow && Math.abs(fac3.r.width - 44) <= 1 && Math.abs(fac3.r.height - 44) <= 1, 'R2 facility Lv3 wrong: ' + JSON.stringify({ fac3, lv2: fac2 }));
      // 网格/槽位/详情一致
      await realClick('.park-head [data-act="setMapView"][data-mode="grid"]'); await page.wait(160);
      const grid = await evalFn(function (o) {
        const qa = (s) => [...document.querySelectorAll(s)];
        return { map: window.ZooApp.mapMode, lv3: qa('.cell[data-level="3"]').length, cells: qa('.cell').length, lv3Texts: qa('.cell .cell-lv').map((x) => x.textContent), lv1Badge: qa('.cell[data-level="1"] .cell-lv').length, hasLarge: !!document.querySelector('.cell[data-level="3"]') };
      }, {});
      ok(grid.map === 'grid' && grid.cells === 64 && grid.lv3 >= 2 && grid.lv3Texts.filter((x) => x === 'Lv3').length >= 2 && grid.lv1Badge === 0, 'R2 grid level cues wrong: ' + JSON.stringify(grid));
      await realClick('.park-head [data-act="setMapView"][data-mode="slots"]'); await page.wait(160);
      const slots = await evalFn(function (o) {
        const qa = (s) => [...document.querySelectorAll(s)], q = (s) => document.querySelector(s);
        const cards = qa('.slot-card');
        return { map: window.ZooApp.mapMode, cards: cards.length, lv3: qa('.slot-card[data-level="3"]').length, badges: qa('.slot-card .slot-lv-badge').map((x) => x.textContent), cardTexts: cards.map((c) => c.innerText), hasLarge3: cards.some((c) => c.getAttribute('data-uid') === o.largeUid && c.getAttribute('data-level') === '3' && /Lv3/.test(c.innerText)), hasSnack3: cards.some((c) => c.getAttribute('data-uid') === o.snackUid && c.getAttribute('data-level') === '3' && /Lv3/.test(c.innerText)), lv1NoBadge: cards.filter((c) => c.getAttribute('data-uid') === o.smallUid).every((c) => !c.querySelector('.slot-lv-badge')) };
      }, { largeUid: fx.largeUid, snackUid: fx.snackUid, smallUid: fx.smallUid });
      ok(slots.map === 'slots' && slots.cards >= 3 && slots.lv3 >= 2 && slots.badges.filter((x) => x === 'Lv3').length >= 2 && slots.hasLarge3 && slots.hasSnack3 && slots.lv1NoBadge, 'R2 slots level cues wrong: ' + JSON.stringify(slots));
      await page.click('.slot-card[data-uid="' + fx.largeUid + '"]'); await page.wait(160);
      const detail = await evalFn(function () {
        const q = (s) => document.querySelector(s);
        const m = q('#overlay .building-modal');
        return { open: !!m, lv: m ? m.getAttribute('data-level') : '', text: m ? m.innerText : '', overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(detail.open && detail.lv === '3' && /Lv3/.test(detail.text) && /维护/.test(detail.text) && /升级费/.test(detail.text) && /容纳/.test(detail.text) && !detail.overflow, 'R2 detail Lv3 mismatch: ' + JSON.stringify(detail));
      await page.click('#overlay [data-act="closeOverlay"]'); await page.wait(140);
      await realClick('.park-head [data-act="setMapView"][data-mode="scene"]'); await page.wait(180);
      const back = await evalFn(function (o) { const el = document.querySelector('.hab-card[data-uid="' + o.uid + '"]'); return { map: window.ZooApp.mapMode, lv: el && el.getAttribute('data-level'), badge: el && el.querySelector('.scene-lv-badge') ? el.querySelector('.scene-lv-badge').textContent : '', bubble: !!document.querySelector('#sceneBubble') }; }, { uid: fx.largeUid });
      ok(back.map === 'scene' && back.lv === '3' && back.badge === 'Lv3' && back.bubble, 'R2 return scene level state wrong: ' + JSON.stringify(back));
      // 纯文字与减动效：角标可读、静态线索保留
      await evalFn(function () { window.ZooApp.game.pureText = true; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await repaintScene(); await page.wait(220);
      const pure = await evalFn(function () {
        const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
        const badge = [...qa('.scene-lv-badge')].find((b) => b.textContent === 'Lv3' && b.getBoundingClientRect().width > 0);
        const title = [...qa('.scene-stage .pure-title-fb')].find((t) => /大型栖地/.test(t.innerText || ''));
        const R2 = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const ov = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
        return { badge: badge ? { text: badge.textContent, vis: !!(badge.checkVisibility && badge.checkVisibility()), r: R2(badge) } : null, overTitle: badge && title ? ov(R2(badge), R2(title)) : false, img: qa('#sceneStage img').length, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(pure.badge && pure.badge.vis && pure.badge.text === 'Lv3' && !pure.overTitle && pure.img === 0 && !pure.overflow, 'R2 pure Lv3 badge wrong: ' + JSON.stringify(pure));
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await page.wait(180);
      const rm = await evalFn(function () {
        const qa = (s) => [...document.querySelectorAll(s)];
        const badges = qa('.scene-lv-badge'); const facs = qa('.scene-facility');
        const el = facs.find((f) => f.getAttribute('data-level') === '3');
        return { badgeAni: badges.map((b) => getComputedStyle(b).animationName), badgeVis: badges.some((b) => b.checkVisibility && b.checkVisibility() && b.textContent === 'Lv3'), facAni: facs.map((f) => getComputedStyle(f).animationName), border: el ? getComputedStyle(el).borderColor : '', beforeAni: el ? getComputedStyle(el, '::before').animationName : '' };
      });
      ok(rm.badgeVis && rm.badgeAni.every((x) => x === 'none') && rm.facAni.every((x) => x === 'none') && rm.beforeAni === 'none' && rm.border && rm.border !== 'rgba(0, 0, 0, 0)', 'R2 reduced Lv cues wrong: ' + JSON.stringify(rm));
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
      await evalFn(function () { window.ZooApp.game.pureText = false; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await repaintScene(); await page.wait(200);
      await page.setViewport(320, 568); await page.wait(150); await nav('park'); await page.wait(150);
      const g320 = await evalFn(function () { const q = (s) => document.querySelector(s); const R2 = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width, height: r.height }; }; return { overflow: document.documentElement.scrollWidth > window.innerWidth, bubble: q('#sceneBubble') ? R2(q('#sceneBubble')) : null, habs: R2(q('.scene-habitats')) }; });
      ok(!g320.overflow && (!g320.bubble || g320.bubble.bottom < g320.habs.top), 'R2 320 lv layout overflow/overlap: ' + JSON.stringify(g320));
      await page.setViewport(390, 844); await page.wait(120);
    });

    await test('R2·新 deco_lantern/deco_flowerbed 与 manifest 223·390/asset-map 6/三宽可见≥50%/夜景联动/不遮层', async () => {
      const fsx = fs;
      const manifest = JSON.parse(fsx.readFileSync(path.join(root, 'assets/pixel/manifest.json'), 'utf8'));
      const am = JSON.parse(fsx.readFileSync(path.join(root, 'assets/pixel/asset-map.json'), 'utf8'));
      const cnt = manifest.counts || {};
      ok(cnt.total_root_assets === 223 && cnt.total_png_files === 390 && cnt.animals === 146 && cnt.buildings === 47 && cnt.patterns === 10 && cnt.badges === 4 && cnt.by_category_root && cnt.by_category_root.decoration === 6, 'R2 manifest counts wrong: ' + JSON.stringify(cnt));
      const decos = (manifest.assets || []).filter((a) => a.category === 'decoration');
      ok(decos.length === 6, 'R2 manifest decoration entries wrong: ' + decos.length);
      const names = decos.map((d) => d.file);
      for (const f of ['deco_tree.png', 'deco_bush.png', 'deco_sign.png', 'deco_bench.png', 'deco_lantern.png', 'deco_flowerbed.png']) ok(names.includes(f), 'manifest decoration missing: ' + f);
      const newDecos = decos.filter((d) => d.file === 'deco_lantern.png' || d.file === 'deco_flowerbed.png');
      ok(newDecos.length === 2 && newDecos.every((d) => d.width >= 24 && d.width <= 64 && d.height >= 24 && d.height <= 64), 'R2 new deco size invalid: ' + JSON.stringify(newDecos));
      const amDecos = am.decorations || {};
      const amNames = Object.keys(amDecos);
      ok(amNames.length === 6 && ['deco_tree', 'deco_bush', 'deco_sign', 'deco_bench', 'deco_lantern', 'deco_flowerbed'].every((k) => amNames.includes(k)), 'R2 asset-map decorations wrong: ' + JSON.stringify(amNames));
      for (const k of ['deco_lantern', 'deco_flowerbed']) {
        const rel = amDecos[k];
        ok(rel === 'assets/pixel/' + k + '.png', 'R2 asset-map path mismatch: ' + k + ' => ' + rel);
        const abs = path.join(root, 'assets/pixel', k + '.png');
        ok(fsx.existsSync(abs), 'R2 deco file missing: ' + abs);
        const buf = fsx.readFileSync(abs);
        ok(buf.length > 200 && buf.length < 128 * 1024 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47, 'R2 deco png invalid: ' + k + ' bytes=' + buf.length);
      }
      // 空态 deco 可见 + 三个宽度满态可见面积/遮挡
      await freshStart(); await startFreshGame();
      const checkDecos = async (w, h, tag) => {
        const info = await evalFn(function () {
          const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
          const R2 = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
          const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && (!el.checkVisibility || el.checkVisibility()); };
          const stage = R2(q('#sceneStage'));
          const blockers = ['.scene-bubble', '.scene-habitats', '.scene-facilities', '.scene-dock', '.scene-stagebar', '.scene-view-entry', '[data-stage-primary]', '#bottomnav'].map((s) => { const el = q(s); return vis(el) ? R2(el) : null; }).filter(Boolean);
          const cards = qa('.hab-card').map(R2).filter(Boolean);
          const cardTop = cards.length ? Math.min(...cards.map((c) => c.top)) : null;
          const flowerRects = qa('#sceneStage .deco-flowerbed').map(R2).filter(Boolean);
          const flowerGap = (cardTop != null && flowerRects.length) ? Math.min(...flowerRects.map((f) => +(cardTop - f.bottom).toFixed(2))) : null;
          const dt2El = q('#sceneStage .deco-tree.dt-2'); const dt2R = dt2El && vis(dt2El) ? R2(dt2El) : null;
          const ov = (a, b) => !!(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
          const lamps = qa('#sceneStage .scene-lamp').map((l) => { const r = R2(l); return { cls: l.className, overCards: cards.filter((c) => ov(r, c)).length, overTree: dt2R ? ov(r, dt2R) : false, bottomRel: +(r.bottom - stage.top).toFixed(1) }; });
          const arr = ['.deco-lantern', '.deco-flowerbed.dfb-1', '.deco-flowerbed.dfb-2'].map((sel) => {
            const el = q('#sceneStage ' + sel); if (!el) return { sel, missing: true };
            const r = R2(el), cs = getComputedStyle(el);
            const ix = Math.max(0, Math.min(r.right, stage.right) - Math.max(r.left, stage.left)), iy = Math.max(0, Math.min(r.bottom, stage.bottom) - Math.max(r.top, stage.top));
            let blocked = [];
            for (const b of blockers) { const bx = Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)), by = Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)); if (bx > 0.5 && by > 0.5) blocked.push({ bx: +bx.toFixed(1), by: +by.toFixed(1) }); }
            return { sel, vis: vis(el), r, ratio: r.width && r.height ? +((ix * iy) / (r.width * r.height)).toFixed(2) : 0, blocked, bg: cs.backgroundImage, pe: cs.pointerEvents, aria: el.getAttribute('aria-hidden'), text: (el.innerText || '').trim(), imgs: el.querySelectorAll('img').length };
          });
          return { stage, arr, cardTop, flowerGap, lamps, count: qa('#sceneStage .deco-lantern').length, flowerCount: qa('#sceneStage .deco-flowerbed').length, overflow: document.documentElement.scrollWidth > window.innerWidth };
        });
        ok(info.count === 1 && info.flowerCount === 2 && !info.overflow, tag + ' new deco node count/overflow wrong: ' + JSON.stringify({ c: info.count, f: info.flowerCount, of: info.overflow }));
        for (const d of info.arr) {
          ok(!d.missing && d.vis && d.ratio >= 0.5 && d.blocked.length === 0 && d.pe === 'none' && d.aria === 'true' && d.text === '' && d.imgs === 0 && (/deco_lantern\.png/.test(d.bg) || /deco_flowerbed\.png/.test(d.bg)), tag + ' deco visibility/block wrong ' + d.sel + ': ' + JSON.stringify(d));
        }
        return info;
      };
      await page.setViewport(390, 844); await page.wait(150); await checkDecos(390, 844, '390 empty');
      const fx = await r2PlaceFullFixture({});
      ok(fx && fx.ok, 'R2 deco fixture failed: ' + JSON.stringify(fx));
      await repaintScene(); await page.wait(220);
      await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160);
      for (const [w, h] of [[390, 844], [320, 568], [430, 932]]) {
        await page.setViewport(w, h); await page.wait(150);
        if (!(await page.evaluate("!!document.querySelector('#sceneBubble')"))) { await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160); }
        const geo = await checkDecos(w, h, w + ' full');
        if (w === 320) ok(geo.lamps.length === 4 && geo.lamps.every((l) => l.overCards === 0 && l.bottomRel <= 132.5), w + ' lamps overlap cards / exceed top-card safe line: ' + JSON.stringify(geo.lamps));
        else ok(geo.lamps.length === 4 && geo.lamps.every((l) => l.overCards === 0 && !l.overTree) && geo.flowerGap != null && geo.flowerGap >= 2, w + ' lamps/flowerbed art geometry wrong: ' + JSON.stringify({ lamps: geo.lamps, gap: geo.flowerGap, cardTop: geo.cardTop }));
        const pageRes = await evalFn(async function () {
          const urls = [new URL('../assets/pixel/deco_lantern.png', location.href).href, new URL('../assets/pixel/deco_flowerbed.png', location.href).href];
          const out = [];
          for (const u of urls) {
            const r = await fetch(u); const b = await r.blob();
            const img = new Image(); const loaded = await new Promise((res) => { img.onload = () => res({ w: img.naturalWidth, h: img.naturalHeight }); img.onerror = () => res(null); img.src = u; });
            out.push({ url: u, status: r.status, ok: r.ok, bytes: b.size, img: loaded });
          }
          return out;
        });
        ok(pageRes.length === 2 && pageRes.every((x) => x.ok && x.status === 200 && x.bytes > 200 && x.img && x.img.w >= 24 && x.img.w <= 64 && x.img.h >= 24 && x.img.h <= 64), w + ' deco fetch/img load failed: ' + JSON.stringify(pageRes));
      }
      // 夜景联动与 reduced-motion 静态
      await page.setViewport(390, 844); await page.wait(150);
      await evalFn(function () { window.ZooApp.game.totalMin = 480; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; }); await page.wait(300);
      const dayDeco = await evalFn(function () { const l = document.querySelector('.deco-lantern'); const cs = getComputedStyle(l); const af = getComputedStyle(l, '::after'); return { filter: cs.filter, afterContent: af.content, afterAni: af.animationName, afterOp: af.opacity }; });
      await evalFn(function () { window.ZooApp.game.totalMin = 1320; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await waitUntil(async () => await evalFn(function () { const s = document.getElementById('sceneStage'); return !!(s && s.getAttribute('data-sky') === 'night'); }), 1800, 'R2 deco night');
      const nightDeco = await evalFn(function () { const q = (s) => document.querySelector(s); const l = q('.deco-lantern'), f = q('.deco-flowerbed'); const cs = getComputedStyle(l); const af = getComputedStyle(l, '::after'); return { filter: cs.filter, afterContent: af.content, afterAni: af.animationName, afterOp: af.opacity, flowerFilter: f ? getComputedStyle(f).filter : '', lamps: [...document.querySelectorAll('.scene-lamp')].map((x) => parseFloat(getComputedStyle(x).opacity)) }; });
      ok(nightDeco.filter !== dayDeco.filter && /drop-shadow/.test(nightDeco.filter) && nightDeco.afterContent !== 'none' && nightDeco.afterAni === 'lanternGlow' && nightDeco.lamps.length === 4 && nightDeco.lamps.every((o) => o >= 0.5) && nightDeco.flowerFilter !== 'none', 'R2 deco night linkage wrong: ' + JSON.stringify({ day: dayDeco, night: nightDeco }));
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await page.wait(180);
      const rmDeco = await evalFn(function () { const l = document.querySelector('.deco-lantern'); const af = getComputedStyle(l, '::after'); return { afterAni: af.animationName, afterOp: parseFloat(af.opacity), decoAni: getComputedStyle(l).animationName, lamps: [...document.querySelectorAll('.scene-lamp')].map((x) => ({ op: parseFloat(getComputedStyle(x).opacity), ani: getComputedStyle(x).animationName })) }; });
      ok(rmDeco.afterAni === 'none' && rmDeco.decoAni === 'none' && rmDeco.afterOp >= 0.5 && rmDeco.lamps.every((l) => l.ani === 'none' && l.op >= 0.5), 'R2 deco reduced-motion static wrong: ' + JSON.stringify(rmDeco));
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }); await page.wait(120);
      // 纯文字：新 deco aria-hidden 无图位噪音
      await evalFn(function () { window.ZooApp.game.pureText = true; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await repaintScene(); await page.wait(220);
      if (!(await page.evaluate("!!document.querySelector('#sceneBubble')"))) { await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160); }
      const pureDeco = await evalFn(function () {
        const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
        const stageText = (q('#sceneStage') || {}).innerText || '';
        const newNodes = qa('#sceneStage .deco-lantern, #sceneStage .deco-flowerbed');
        return { count: newNodes.length, allAria: newNodes.every((d) => d.getAttribute('aria-hidden') === 'true' && !(d.innerText || '').trim()), oldCount: qa('#sceneStage .deco-tree').length + qa('#sceneStage .deco-bush').length + qa('#sceneStage .deco-sign').length + qa('#sceneStage .deco-bench').length, hasLampFallback: /\[图位：[^\]]*(灯笼|花坛|灯|草坪)/.test(stageText), img: qa('#sceneStage img').length, overflow: document.documentElement.scrollWidth > window.innerWidth };
      });
      ok(pureDeco.count === 3 && pureDeco.allAria && pureDeco.oldCount >= 6 && !pureDeco.hasLampFallback && pureDeco.img === 0 && !pureDeco.overflow, 'R2 pure deco noise wrong: ' + JSON.stringify(pureDeco));
      await evalFn(function () { window.ZooApp.game.pureText = false; window.ZooApp.dirty = true; window.ZooApp.lastViewRender = 0; });
      await repaintScene(); await page.wait(160);
      await page.setViewport(390, 844); await page.wait(120);
    });

    await test('R2·4×+切页稳定性与三宽全页面资源校验：节点/逐字/滚动保持、单实例有界、0溢出/0 404/0破图', async () => {
      const sidWrap = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__ctxCount=0;(function(){var O=window.AudioContext;if(O){var W=function(){window.__ctxCount++;return new O();};W.prototype=O.prototype;window.AudioContext=W;}})();` });
      try {
        await freshStart();
        await page.wait(100);
        // 封面三宽无横溢/封面资源可见
        for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) {
          await page.setViewport(w, h); await page.wait(140);
          const cov = await evalFn(function () {
            const imgs = [...document.querySelectorAll('.cover img')];
            return { screen: window.ZooApp.screen, count: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, overflow: document.documentElement.scrollWidth > window.innerWidth };
          });
          ok(cov.screen === 'start' && cov.count >= 4 && cov.loaded >= 4 && !cov.overflow, w + ' cover broken/overflow: ' + JSON.stringify(cov));
        }
        await page.setViewport(390, 844); await page.wait(120);
        await startFreshGame();
        await nav('more'); await page.wait(100);
        await realClick('[data-act="toggleSound"]');
        await waitUntil(async () => await evalFn(function () { const s = window.ZooAudio.getState(); return s.ctxState === 'running' && s.bgmPlaying === true && window.__ctxCount === 1; }), 1800, 'R2 stability audio on');
        await nav('park');
        const fx = await r2PlaceFullFixture({ visitors: 2 });
        ok(fx && fx.ok, 'R2 stability fixture failed: ' + JSON.stringify(fx));
        await repaintScene(); await page.wait(220);
        await page.click('#sceneStage [data-scene-animal][data-species="ani_giant_panda"]'); await page.wait(160);
        await waitUntil(async () => await evalFn(function () { const t = document.getElementById('toast'), st = document.getElementById('toastStack'); return !(t && /show/.test(t.className)) && (!st || st.children.length === 0) && !document.body.classList.contains('toast-on'); }), 5000, 'R2 stability pre-toast clear');
        await realClick('[data-act="setSpeed"][data-speed="4"]'); await page.wait(80);
        const before = await evalFn(function () {
          const g = window.ZooApp.game;
          const stage = document.getElementById('sceneStage');
          const t = document.getElementById('sceneBubbleText');
          const chips = document.querySelector('.scene-chips');
          if (chips) chips.scrollLeft = Math.min(40, Math.max(0, chips.scrollWidth - chips.clientWidth));
          window.scrollTo(0, Math.min(30, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)));
          const full = t ? (t.getAttribute('data-dialog-full') || '') : '';
          const shown = t ? Number(t.getAttribute('data-shown-count') || 0) : -1;
          const anims = document.getAnimations ? document.getAnimations().filter((a) => a.playState === 'running').length : 0;
          window.__r2stab = { stage, text: t, full };
          return {
            totalMin: g.totalMin, paused: g.paused, speed: g.speed, stageConnected: !!(stage && stage.isConnected), textConnected: !!(t && t.isConnected),
            shown, typing: t ? t.getAttribute('data-typing') : '', fullLen: full.length, textOk: !!t && t.textContent === full.slice(0, shown),
            selected: (document.querySelector('#sceneStage .scene-animal.selected') || {}).dataset ? document.querySelector('#sceneStage .scene-animal.selected').dataset.species : '',
            scrollY: window.scrollY, chipsScroll: chips ? chips.scrollLeft : 0, anims, ctx: window.__ctxCount
          };
        });
        ok(before.totalMin !== undefined && before.speed === 4 && before.paused === false && before.selected === 'ani_giant_panda' && before.textConnected && before.textOk, 'R2 stability before state wrong: ' + JSON.stringify(before));
        await page.wait(950);
        const after = await evalFn(function () {
          const g = window.ZooApp.game;
          const stage = document.getElementById('sceneStage');
          const t = document.getElementById('sceneBubbleText');
          const chips = document.querySelector('.scene-chips');
          const full = t ? (t.getAttribute('data-dialog-full') || '') : '';
          const shown = t ? Number(t.getAttribute('data-shown-count') || 0) : -1;
          const anims = document.getAnimations ? document.getAnimations().filter((a) => a.playState === 'running').length : 0;
          const A = window.ZooAudio, s = A.getState(), d = A.debugState();
          return {
            totalMin: g.totalMin, sameStage: window.__r2stab.stage === stage && !!(stage && stage.isConnected), sameText: window.__r2stab.text === t && !!(t && t.isConnected),
            shown, textOk: !!t && t.textContent === full.slice(0, shown), fullLen: full.length,
            selected: (document.querySelector('#sceneStage .scene-animal.selected') || {}).dataset ? document.querySelector('#sceneStage .scene-animal.selected').dataset.species : '',
            scrollY: window.scrollY, chipsScroll: chips ? chips.scrollLeft : 0, anims, ctx: window.__ctxCount, state: s, debug: d,
            overflow: document.documentElement.scrollWidth > window.innerWidth
          };
        });
        ok(after.totalMin > before.totalMin, 'R2 stability simulation did not advance');
        ok(after.sameStage && after.sameText, 'R2 stability 4x replaced scene nodes: ' + JSON.stringify({ sameStage: after.sameStage, sameText: after.sameText }));
        ok(after.shown >= before.shown && after.textOk && after.selected === 'ani_giant_panda' && Math.abs(after.scrollY - before.scrollY) <= 1 && Math.abs(after.chipsScroll - before.chipsScroll) <= 1 && !after.overflow, 'R2 stability typing/selection/scroll lost: ' + JSON.stringify({ shown: [before.shown, after.shown], ok: after.textOk, sel: after.selected, scroll: [before.scrollY, after.scrollY], chips: [before.chipsScroll, after.chipsScroll] }));
        ok(after.anims <= before.anims + 6 && after.ctx === 1 && after.state.bgmPlaying && after.debug.bgmTimer === true && after.debug.bgmNodes > 0 && after.debug.bgmNodes <= 64 && after.debug.voices <= 24 && after.debug.ambientNodes <= 64, 'R2 stability animation/audio bounds wrong: ' + JSON.stringify({ anims: [before.anims, after.anims], c: after.ctx, b: after.state.bgmPlaying, timer: after.debug.bgmTimer, n: after.debug.bgmNodes, am: after.debug.ambientNodes, v: after.debug.voices }));
        // 快速切页 + 弹层开合 + 派对页往返：不泄漏第二 ctx/timer，返回场景保持
        await nav('more'); await page.wait(80);
        await page.click('#view [data-act="help"]'); await page.wait(140);
        ok(await page.visible('#overlay .modal'), 'R2 stability help not open');
        await pressEscape();
        ok(!(await page.visible('#overlay .modal')), 'R2 stability help not closed');
        await nav('manage'); await page.wait(80);
        ok(await page.click('[data-act="setManageTab"][data-tab="settings"]'), 'R2 stability manage settings'); await page.wait(100);
        await nav('more'); await page.wait(80);
        await page.click('#view [data-act="gotoParty"]'); await page.wait(160);
        ok((await page.evaluate('window.ZooApp.screen')) === 'party', 'R2 stability party screen missing');
        await nav('park'); await page.wait(160);
        const back = await evalFn(function () {
          const A = window.ZooAudio, s = A.getState(), d = A.debugState();
          const b = document.querySelector('#sceneBubble');
          return { screen: window.ZooApp.screen, stage: !!document.querySelector('#sceneStage'), bubble: !!b, dialog: window.ZooApp.scene && window.ZooApp.scene.dialog ? window.ZooApp.scene.dialog.speciesId : '', ctx: window.__ctxCount, state: s, debug: d, overflow: document.documentElement.scrollWidth > window.innerWidth };
        });
        ok(back.screen === 'park' && back.stage && back.bubble && back.dialog === 'ani_giant_panda' && back.ctx === 1 && back.state.bgmPlaying && back.debug.bgmTimer && back.debug.bgmNodes <= 64 && !back.overflow, 'R2 stability page switch state/audio leak: ' + JSON.stringify({ sc: back.screen, b: back.bubble, dlg: back.dialog, c: back.ctx, timer: back.debug.bgmTimer, n: back.debug.bgmNodes, of: back.overflow }));
        // 三宽主要页面：无横溢/0破图/0 4xx外链
        const checkPage = async (tag) => {
          const info = await page.evaluate(`(() => {
            const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
            const imgs = [...document.querySelectorAll('img')].filter(vis);
            const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src'));
            const res = performance.getEntriesByType('resource').filter((r) => /^https?:/.test(r.name));
            const bad = res.filter((r) => r.responseStatus >= 400).map((r) => ({ u: r.name, s: r.responseStatus }));
            const ext = res.filter((r) => !r.name.startsWith(location.origin)).map((r) => r.name);
            return { overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > window.innerWidth + 1, imgCount: imgs.length, broken, bad, ext };
          })()`);
          ok(!info.overflow, tag + ' horizontal overflow');
          ok(info.broken.length === 0, tag + ' broken images: ' + JSON.stringify(info.broken.slice(0, 3)));
          ok(info.bad.length === 0 && info.ext.length === 0, tag + ' bad/external resources: ' + JSON.stringify({ bad: info.bad.slice(0, 3), ext: info.ext.slice(0, 3) }));
        };
        for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) {
          await page.setViewport(w, h); await page.wait(140);
          const tag = w + 'x' + h;
          await nav('park'); await page.wait(120); await checkPage(tag + ' park');
          await nav('animals'); await page.wait(120); await checkPage(tag + ' animals');
          await nav('market'); await page.wait(120); await checkPage(tag + ' market');
          await nav('manage'); await page.wait(120); await checkPage(tag + ' manage');
          await nav('more'); await page.wait(120); await checkPage(tag + ' more');
          await page.click('#view [data-act="gotoWorld"]'); await page.wait(160); await checkPage(tag + ' world');
          await nav('more'); await page.wait(100);
          await page.click('#view [data-act="gotoResearch"]'); await page.wait(150); await checkPage(tag + ' research');
          await nav('more'); await page.wait(100);
          await page.click('#view [data-act="gotoProjects"]'); await page.wait(150); await checkPage(tag + ' projects');
          await nav('more'); await page.wait(100);
          await page.click('#view [data-act="gotoParty"]'); await page.wait(150); await checkPage(tag + ' party');
          await nav('park'); await page.wait(120);
          ok(await page.evaluate("(() => { const b = document.querySelector('#view [data-act=\"gotoBuild\"]') || document.querySelector('#sceneStage [data-act=\"gotoBuild\"]'); if (!b) return false; b.click(); return true; })()"), tag + ' open build');
          await page.wait(160); await checkPage(tag + ' build');
          await nav('more'); await page.wait(100);
          await page.click('#view [data-act="help"]'); await page.wait(140); await checkPage(tag + ' help');
          await page.click('#overlay .modal-foot [data-act="closeOverlay"]'); await page.wait(120);
        }
        const resAll = await evalFn(function () {
          const res = performance.getEntriesByType('resource').filter((r) => /^https?:/.test(r.name));
          return { total: res.length, bad: res.filter((r) => r.responseStatus >= 400).map((r) => ({ u: r.name, s: r.responseStatus })), ext: res.filter((r) => !r.name.startsWith(location.origin)).map((r) => r.name), ctx: window.__ctxCount, audioOk: window.ZooAudio.getState().bgmPlaying && window.ZooAudio.debugState().bgmTimer && window.ZooAudio.debugState().bgmNodes <= 64, overflow: document.documentElement.scrollWidth > window.innerWidth };
        });
        ok(resAll.total > 30 && resAll.bad.length === 0 && resAll.ext.length === 0 && resAll.ctx === 1 && resAll.audioOk && !resAll.overflow, 'R2 three-width resource/audio sweep failed: ' + JSON.stringify({ total: resAll.total, bad: resAll.bad.slice(0, 4), ext: resAll.ext.slice(0, 4), c: resAll.ctx, a: resAll.audioOk, of: resAll.overflow }));
        await page.setViewport(390, 844); await page.wait(120);
      } finally {
        try { if (sidWrap) await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: sidWrap.identifier }); } catch (e) {}
      }
    });

    await test('UI 无 console error / 未捕获异常 / 资源错误', async () => {
      const errs = [...page.errors, ...page.consoleErrors, ...page.logErrors];
      ok(errs.length === 0, 'errors: ' + errs.slice(0, 5).join(' | '));
    });
  } finally {
    await env.cleanup();
  }
  if (counts) {
    coverage.weeklyGoals = counts.wgs;
    coverage.researchLines = counts.research;
    coverage.projects = counts.projects;
  }
  return { total: passed + failed, passed, failed, details, coverage, counts };
}

if (process.argv[1] && /ui-smoke\.mjs$/.test(process.argv[1])) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');
  const r = await runUiSmoke(root);
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.failed ? 1 : 0);
}

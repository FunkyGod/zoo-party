// 完整版一键测试：engine（既有 242 断言）+ full-data（全量数据/逻辑）+ ui-smoke（headless Chrome CDP）
// 生成结构化报告 reports/full-game-test-results.json（供 tools/audit-full-game.mjs 校验）
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runFullDataTests } from './full-data-tests.mjs';
import { runUiSmoke } from './ui-smoke.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..', '..');
const t0 = Date.now();

function runEngine() {
  const started = Date.now();
  const r = spawnSync(process.execPath, ['test-engine.js'], { cwd: path.join(root, 'prototype'), encoding: 'utf8', timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || '');
  const m = out.match(/通过\s*(\d+)\s*\/\s*失败\s*(\d+)/);
  const passed = m ? Number(m[1]) : 0;
  const failed = m ? Number(m[2]) : (r.status === 0 ? 0 : 1);
  const detailLines = out.split(/\r?\n/).filter(l => /失败|FAIL|Error|错误/.test(l)).slice(0, 20);
  return {
    name: 'engine', total: passed + failed, passed, failed: failed + (r.status !== 0 && failed === 0 ? 1 : 0),
    exitCode: r.status, durationMs: Date.now() - started,
    note: 'prototype/test-engine.js（核心循环 242 条断言）',
    details: detailLines.length ? detailLines.map(x => ({ name: x.trim(), ok: false })) : [{ name: 'core-loop-assertions', ok: true }]
  };
}

async function main() {
  const engine = runEngine();
  const t1 = Date.now();
  let fullData, uiSmoke;
  try { fullData = await runFullDataTests(root); }
  catch (e) { fullData = { total: 1, passed: 0, failed: 1, details: [{ name: 'full-data-runner', ok: false, error: e.message }] }; }
  fullData = { name: 'full-data', total: fullData.total, passed: fullData.passed, failed: fullData.failed, durationMs: Date.now() - t1, note: '全量目录/字段/资产映射/引擎兼容/研究/项目/事故/商品/体验/派对/存档', details: fullData.details };
  const t2 = Date.now();
  try {
    uiSmoke = await runUiSmoke(root);
    // CDP/端口并发撞车典型表现：从首项“启动页 title=”起大面积空白页失败；串行重试一次
    const blankLike = uiSmoke && uiSmoke.failed > 0 &&
      (uiSmoke.details || []).some(d => !d.ok && /启动页标题/.test(d.name || '') && /^title=$/.test(String(d.error || ''))) &&
      uiSmoke.failed >= Math.max(8, Math.ceil((uiSmoke.total || 0) * 0.5));
    if (blankLike) {
      try { uiSmoke = await runUiSmoke(root); } catch (e2) { uiSmoke = { total: 1, passed: 0, failed: 1, details: [{ name: 'ui-smoke-runner-retry', ok: false, error: e2.message }], coverage: {} }; }
    }
  }
  catch (e) {
    try { uiSmoke = await runUiSmoke(root); }
    catch (e2) { uiSmoke = { total: 1, passed: 0, failed: 1, details: [{ name: 'ui-smoke-runner', ok: false, error: e2.message || e.message }], coverage: {} }; }
  }
  uiSmoke = { name: 'ui-smoke', total: uiSmoke.total, passed: uiSmoke.passed, failed: uiSmoke.failed, durationMs: Date.now() - t2, note: '390×844 主流程 + 320/430 溢出与触控 + 全部对象查看/筛选/操作 + 存档刷新', details: uiSmoke.details, coverage: uiSmoke.coverage || {} };

  const suites = [engine, fullData, uiSmoke];
  const total = suites.reduce((s, x) => s + x.total, 0);
  const passed = suites.reduce((s, x) => s + x.passed, 0);
  const failed = suites.reduce((s, x) => s + x.failed, 0);
  const cov = uiSmoke.coverage || {};
  const coverage = {
    animals: cov.animals || 0,
    buildings: cov.buildings || 0,
    staff: cov.staff || 0,
    guests: cov.guests || 0,
    incidents: cov.incidents || 0,
    equipment: cov.equipment || 0,
    rsvModules: cov.rsvModules || 0,
    cpCertifications: cov.cpCertifications || 0,
    inventory: cov.inventory || 0,
    goods: cov.goods || 0,
    experiences: cov.experiences || 0,
    donations: cov.donations || 0,
    researchLines: cov.researchLines || 0,
    projects: cov.projects || 0,
    weeklyGoals: cov.weeklyGoals || 0
  };
  const report = {
    format: 'zoo-party-full-test-report',
    version: 1,
    generatedAt: new Date().toISOString(),
    command: 'node tests/full/run-all.mjs',
    project: '动物园派对 · 全量完整版 (LT2.4)',
    total, passed, failed,
    durationMs: Date.now() - t0,
    suites,
    coverage,
    coverageNotes: {
      animals: '图鉴页 146 卡片渲染/搜索/筛选/详情；市场页 146 卡片/搜索/栖地筛选；全量图片映射存在',
      buildings: '建造页 7 分类合计 47 卡片 + 搜索 + 未解锁拦截 + 全量图片映射存在',
      incidents: '资料库 47 条逐条打开详情 + 演示触发/默认处理全部 47 起不残留',
      staff: '资料库 11 岗位全部卡片 + 详情招聘操作', guests: '资料库 6 客群全部卡片 + 详情',
      equipment: '资料库 13 设备全部卡片 + 购买操作', inventory: '资料库 21 库存全部卡片 + 购买/使用逻辑测试',
      goods: '资料库 11 商品全部卡片 + 采购/上架/日结销售', experiences: '资料库 11 体验全部卡片 + 开启/日结结算',
      donations: '资料库 9 捐赠全部卡片 + 定向设置', researchLines: '研究页 5 线全部卡片 + 立项/投入/每日4点/完成',
      projects: '保护项目页 8 项目全部卡片 + 准备/移交/检疫/3期监测/完成奖励与中止',
      weeklyGoals: '12 个 WG 目标初始化/展示；WG-07/09/10/11 等推进；核心 3 目标由引擎结算',
      rsvModules: '资料库 4 保护区模块全部卡片 + 造价/前置/升级逻辑', cpCertifications: '资料库 3 认证全部卡片 + CP 消耗/前置逻辑',
      ui: '320/390/430 无横向溢出；底部 5 槽/卡片触控≥44px；0 console error/未捕获异常；刷新读档状态保持'
    },
    environment: { node: process.version, platform: process.platform, cwd: root }
  };
  const outFile = path.join(root, 'reports', 'full-game-test-results.json');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2), 'utf8');
  console.log(`\n=== 动物园派对 全量测试 ===`);
  for (const s of suites) console.log(`${s.failed === 0 ? 'PASS' : 'FAIL'} ${s.name}: ${s.passed}/${s.total} (${s.durationMs || 0}ms)`);
  console.log(`TOTAL: ${passed}/${total}, failed=${failed}`);
  console.log(`REPORT: ${outFile}`);
  if (failed > 0) {
    for (const s of suites) for (const d of (s.details || [])) if (!d.ok) console.log(`  [${s.name}] FAIL ${d.name}: ${d.error || ''}`);
    process.exit(1);
  }
}

await main();

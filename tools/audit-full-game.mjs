#!/usr/bin/env node
/**
 * 《动物园派对》完整游戏自动审计（零依赖，Node >= 18）
 *
 * 用法：
 *   node tools/audit-full-game.mjs
 *   node tools/audit-full-game.mjs --test-cmd "node tests/full/run-all.mjs"
 *   node tools/audit-full-game.mjs --entry game/index.html --json
 *
 * 退出码：0 = PASS（无 P0/P1 失败）；1 = FAIL（有缺口，见输出缺失清单）；2 = 参数/运行异常。
 *
 * 约定见 docs/design/review/full-game-acceptance.md；脚本不修改任何游戏文件。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

const EXPECTED = {
  animals: 146,
  buildings: 47,
  staff: 11,
  guests: 6,
  incidents: 47,
  equipment: 13,
  rsvModules: 4,
  cpCertifications: 3,
  inventory: 21,
  goods: 11,
  experiences: 11,
  donations: 9,
  researchLines: 5,
  projects: 8,
  weeklyGoals: 12,
};

const CAT_META = {
  animals: { label: '动物', source: '03-animal-parameters.md', aliases: ['animals', 'animal', 'species', 'animalList', 'aniList'] },
  buildings: { label: '建筑', source: '04-facilities-staff-visitors.md', aliases: ['buildings', 'building', 'buildingList', 'bldList'] },
  staff: { label: '岗位', source: '04-facilities-staff-visitors.md', aliases: ['staff', 'jobs', 'roles', 'staffRoles', 'jobList'] },
  guests: { label: '客群', source: '04-facilities-staff-visitors.md', aliases: ['guests', 'visitors', 'visitorGroups', 'customerGroups'] },
  incidents: { label: '事故', source: '06-incident-parameters.md', aliases: ['incidents', 'accidents'] },
  equipment: { label: '永久设备', source: '05-items-and-commerce.md', aliases: ['equipment', 'devices', 'permanentEquipment', 'equipments'] },
  rsvModules: { label: '保护区科研模块', source: '05-items-and-commerce.md', aliases: ['rsvModules', 'reserveModules', 'rsv_modules', 'reserveResearchModules'] },
  cpCertifications: { label: 'CP 认证', source: '05-items-and-commerce.md', aliases: ['cpCertifications', 'cpCerts', 'certifications', 'cp_certifications'] },
  inventory: { label: '经营库存/成品', source: '05-items-and-commerce.md', aliases: ['inventoryItems', 'inventory', 'stockItems', 'items'] },
  goods: { label: '主题商品', source: '05-items-and-commerce.md', aliases: ['themeGoods', 'goods', 'products', 'merchandise'] },
  experiences: { label: '体验', source: '05-items-and-commerce.md', aliases: ['experiences', 'experienceItems'] },
  donations: { label: '捐赠去向', source: '05-items-and-commerce.md', aliases: ['donations', 'donationItems'] },
  researchLines: { label: '研究线', source: '07-research-and-conservation.md', aliases: ['researchLines', 'research', 'researchTrees'] },
  projects: { label: '保护项目', source: '07-research-and-conservation.md', aliases: ['projects', 'conservationProjects'] },
  weeklyGoals: { label: 'WG 周观察目标', source: '10-mobile-game-strategy.md', aliases: ['weeklyGoals', 'wgGoals', 'weekly_goals', 'WG'] },
};

const ALIAS_TO_CAT = new Map();
for (const [cat, meta] of Object.entries(CAT_META)) {
  for (const a of meta.aliases) ALIAS_TO_CAT.set(a.toLowerCase(), cat);
}

const REQUIRED_FIELDS = {
  animals: [
    ['name', ['nameZh', 'name', 'title']],
    ['category', ['category', 'taxon']],
    ['price', ['introFee', 'price', 'cost', 'buyPrice']],
    ['dailyCost', ['dailyCost', 'dayCost', 'dailyFee', 'daily_fee']],
    ['attraction', ['attraction', 'appeal']],
    ['group', ['group', 'groupSize', 'groups']],
    ['habitat', ['habitat', 'enclosure', 'habitatType', 'habitat_type']],
    ['unlock', ['unlock', 'unlockRaw', 'unlockCondition', 'unlock_condition']],
    ['transferCP', ['transferCP', 'transfer_cp', 'cp']],
  ],
  buildings: [
    ['name', ['nameZh', 'name', 'title']],
    ['category', ['category', 'cat', 'type']],
    ['cost', ['costG', 'cost', 'price']],
    ['constructionMinutes', ['constructionMinutes', 'buildMinutes', 'buildMin', 'buildTime']],
    ['footprint', ['footprint', 'size', 'sizeRaw', 'w']],
    ['maintenance', ['maintenanceRaw', 'maintenance', 'maint', 'maintenanceByLevel']],
    ['capacity', ['capacityOrEffectRaw', 'capacity', 'capacityText', 'capacityRaw']],
    ['unlock', ['unlockRaw', 'unlock', 'unlockCondition']],
  ],
  staff: [
    ['name', ['nameZh', 'name', 'nameEn']],
    ['wage', ['baseWagePerDayG', 'wage', 'salary']],
    ['coverage', ['coverageCapRaw', 'cover', 'capacity', 'coverage']],
    ['duty', ['wuTasksAndDutiesRaw', 'wu', 'workUnits', 'duty', 'tasks']],
  ],
  guests: [
    ['name', ['nameZh', 'name']],
    ['wallet', ['walletInclTicketG', 'wallet', 'budget']],
    ['stay', ['timeSlots', 'stay', 'staySlots', 'stay_slots']],
    ['foodRate', ['foodRate', 'mealRate', 'food_rate']],
    ['giftRate', ['ordinaryGiftRate', 'giftRate', 'gift_rate']],
  ],
  incidents: [
    ['name', ['nameZh', 'name', 'title']],
    ['severity', ['severity', 'level']],
    ['trigger', ['fields', 'trigger', 'precondition', 'risk', 'conditionRaw', 'rawText']],
    ['response', ['playerVisibleShortText', 'options', 'actions', 'responses', 'rawText']],
  ],
  equipment: [
    ['name', ['nameZh', 'name']],
    ['cost', ['costG', 'cost', 'price']],
    ['effect', ['clauses', 'effect', 'desc', 'rawText']],
  ],
  rsvModules: [
    ['name', ['nameZh', 'name']],
    ['cost', ['costByLevelG', 'cost', 'price']],
    ['maintenance', ['maintenanceByLevelGPer1440Min', 'maintenance', 'maint']],
    ['effect', ['clauses', 'effect', 'desc', 'rawText']],
  ],
  cpCertifications: [
    ['name', ['nameZh', 'name']],
    ['cp', ['cpCost', 'cp']],
    ['effect', ['effectRaw', 'effect', 'rawText']],
  ],
  inventory: [
    ['name', ['nameZh', 'name', 'nameRaw']],
    ['price', ['pricePerUnitG', 'price', 'cost']],
    ['unit/desc', ['unit', 'clauses', 'rawText', 'description']],
  ],
  goods: [
    ['name', ['nameZh', 'name']],
    ['cost', ['purchaseCostG', 'cost', 'buyCost']],
    ['price', ['salePriceG', 'price', 'salePrice']],
  ],
  experiences: [
    ['name', ['nameZh', 'name']],
    ['price', ['ticketPriceG', 'price', 'ticketPrice']],
    ['cost', ['costPerPersonG', 'cost', 'costPerPerson']],
    ['capacity', ['dailyCapacity', 'capacity']],
  ],
  donations: [
    ['name', ['nameZh', 'name']],
    ['amount', ['amountGPerVisitor', 'amount', 'price']],
  ],
  researchLines: [
    ['name', ['nameZh', 'name']],
    ['levels', ['setupCostByLevelG', 'levels', 'workPointsByLevel', 'runCostPerPointG']],
  ],
  projects: [
    ['name', ['nameZh', 'name']],
    ['species', ['targetSpeciesIds', 'targetSpecies', 'speciesIds', 'species']],
    ['reward', ['cpReward', 'cp']],
    ['stage/data', ['outcomesRaw', 'monitoringPeriods', 'detailsFrom21Raw']],
    ['researchLine', ['researchLine', 'boundResearchLine']],
  ],
  weeklyGoals: [
    ['name', ['nameZh', 'name']],
    ['condition', ['conditionRaw', 'condition', 'goal']],
    ['reward', ['rewardRaw', 'reward']],
  ],
};

// 从 final 文档抽取的数值锚点（用于防止 data/full 编造/抄错关键值）
const ANCHORS = [
  ['animals', 'ani_alpaca', 'introFee', ['introFee', 'price'], 160],
  ['animals', 'ani_alpaca', 'dailyCost', ['dailyCost', 'dailyFee'], 8],
  ['animals', 'ani_alpaca', 'attraction', ['attraction', 'appeal'], 3],
  ['animals', 'ani_redpanda', 'introFee', ['introFee', 'price'], 460],
  ['animals', 'ani_redpanda', 'dailyCost', ['dailyCost', 'dailyFee'], 20],
  ['animals', 'ani_redpanda', 'attraction', ['attraction', 'appeal'], 7],
  ['animals', 'ani_lion', 'introFee', ['introFee', 'price'], 2600],
  ['animals', 'ani_lion', 'dailyCost', ['dailyCost', 'dailyFee'], 90],
  ['animals', 'ani_lion', 'attraction', ['attraction', 'appeal'], 10],
  ['animals', 'ani_aq_guppy', 'introFee', ['introFee', 'price'], 80],
  ['animals', 'ani_aq_guppy', 'dailyCost', ['dailyCost', 'dailyFee'], 4],
  ['animals', 'ani_ex_stick', 'introFee', ['introFee', 'price'], 120],
  ['animals', 'ani_ex_stick', 'dailyCost', ['dailyCost', 'dailyFee'], 8],
  ['buildings', 'bld_hab_small', 'cost', ['costG', 'cost', 'price'], 120],
  ['buildings', 'bld_hab_small', 'constructionMinutes', ['constructionMinutes', 'buildMinutes'], 240],
  ['buildings', 'bld_ticket', 'cost', ['costG', 'cost', 'price'], 40],
  ['buildings', 'bld_snack', 'cost', ['costG', 'cost', 'price'], 90],
  ['buildings', 'bld_restroom', 'cost', ['costG', 'cost', 'price'], 60],
  ['staff', 'wrk_keeper', 'wage', ['baseWagePerDayG', 'wage'], 45],
  ['staff', 'wrk_vet', 'wage', ['baseWagePerDayG', 'wage'], 60],
  ['guests', 'vst_family', 'wallet', ['walletInclTicketG', 'wallet'], 65],
  ['guests', 'vst_family', 'stay', ['timeSlots', 'stay'], 6],
  ['guests', 'vst_family', 'foodRate', ['foodRate', 'mealRate'], 0.7],
  ['guests', 'vst_family', 'giftRate', ['ordinaryGiftRate', 'giftRate'], 0.6],
  ['guests', 'vst_study', 'wallet', ['walletInclTicketG', 'wallet'], 50],
  ['equipment', 'equip_camera_trap', 'cost', ['costG', 'cost'], 60],
  ['goods', 'gds_ibis_plush', 'cost', ['purchaseCostG', 'cost'], 11],
  ['goods', 'gds_ibis_plush', 'price', ['salePriceG', 'price'], 28],
  ['experiences', 'exp_ibis_wetland', 'ticketPrice', ['ticketPriceG', 'price'], 12],
  ['donations', 'don_general_park', 'amount', ['amountGPerVisitor', 'amount'], 2],
];

const CORE_UI_ICONS = [
  'cash', 'guest', 'rep', 'welfare', 'leaf', 'warning', 'ticket', 'time',
  'care', 'feed', 'photo', 'codex', 'rotate', 'swap', 'remove', 'undo',
  'park', 'animal', 'market', 'overview', 'more', 'metrics', 'pause', 'speed',
];
const ICON_SIZES = [16, 20, 24, 32, 48];
const UI_ICON_REQUIRED_SIZES = [24, 32, 48]; // 完整美术契约：51 symbols × 24/32/48
const UI_ICON_OPTIONAL_SIZES = [16, 20];
const EXPECTED_UI_ICON_SYMBOLS = 51;
const CORE_SEMANTIC_ICON_IDS = [
  'ic-cash', 'ic-guest', 'ic-rep', 'ic-welfare', 'ic-speed-pause', 'ic-speed-1', 'ic-speed-2', 'ic-speed-4',
  'ic-metrics-more', 'ic-cancel', 'ic-confirm', 'ic-close', 'ic-care-habitat', 'ic-care-leaf', 'ic-camera', 'ic-codex',
  'ic-gift-reward', 'ic-nav-park', 'ic-nav-animals', 'ic-nav-market', 'ic-nav-manage', 'ic-nav-more', 'ic-pairing', 'ic-lineage',
  'ic-transfer-reserve', 'ic-sell', 'ic-edit-rotate', 'ic-edit-move', 'ic-edit-remove', 'ic-edit-undo',
];
const MIN_PATTERNS = 6;

// ---------- CLI ----------
const argv = process.argv.slice(2);
const opts = {
  root: DEFAULT_ROOT,
  data: null,
  assets: null,
  entry: null,
  manifest: null,
  assetMap: null,
  testReport: null,
  testCmd: null,
  json: false,
  help: false,
  maxList: 20,
  timeoutMs: 600000,
};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const next = () => argv[++i];
  if (a === '--help' || a === '-h') opts.help = true;
  else if (a === '--json') opts.json = true;
  else if (a === '--root') opts.root = path.resolve(next());
  else if (a === '--data') opts.data = path.resolve(next());
  else if (a === '--assets') opts.assets = path.resolve(next());
  else if (a === '--entry') opts.entry = path.resolve(next());
  else if (a === '--manifest') opts.manifest = path.resolve(next());
  else if (a === '--asset-map') opts.assetMap = path.resolve(next());
  else if (a === '--test-report') opts.testReport = path.resolve(next());
  else if (a === '--test-cmd') opts.testCmd = next();
  else if (a === '--max-list') opts.maxList = Math.max(1, parseInt(next(), 10) || 20);
  else if (a === '--timeout-ms') opts.timeoutMs = Math.max(1000, parseInt(next(), 10) || 600000);
  else { console.error(`未知参数：${a}（用 --help 查看）`); process.exit(2); }
}
if (opts.help) {
  console.log(`用法：node tools/audit-full-game.mjs [选项]
  --root <dir>         仓库根目录（默认脚本上级）
  --data <dir>         数据目录（默认 <root>/data/full）
  --assets <dir>       像素资产目录（默认 <root>/assets/pixel）
  --entry <file>       完整游戏入口 HTML（默认自动探测 game/full/full-game/prototype/index.html）
  --manifest <file>    manifest（默认 <assets>/manifest.json）
  --asset-map <file>   asset-map（默认自动探测 data/full/asset-map.json 等）
  --test-report <file> 结构化测试报告（默认 reports/full-game-test-results.json）
  --test-cmd "<cmd>"   运行完整游戏测试命令；退出码 0 且报告通过才 PASS
  --max-list <n>       缺口清单最多显示条数（默认 20）
  --timeout-ms <ms>    测试命令超时（默认 600000）
  --json               只输出 JSON 结果`);
  process.exit(0);
}
opts.root = path.resolve(opts.root);
opts.data = opts.data || path.join(opts.root, 'data', 'full');
opts.assets = opts.assets || path.join(opts.root, 'assets', 'pixel');
opts.manifest = opts.manifest || path.join(opts.assets, 'manifest.json');
const testReportDefault = path.join(opts.root, 'reports', 'full-game-test-results.json');
opts.testReport = opts.testReport || testReportDefault;

// ---------- 通用 ----------
const checks = [];
function add(level, id, title, status, detail = '', gaps = []) {
  const clean = Array.isArray(gaps) ? gaps.filter((x) => x !== undefined && x !== null).map(String) : [];
  checks.push({ level, id, title, status, detail: String(detail || ''), gaps: clean });
}
const safeRead = (p, enc = 'utf8') => { try { return fs.readFileSync(p, enc); } catch { return null; } };
const safeExists = (p) => { try { return fs.existsSync(p); } catch { return false; } };
const safeStat = (p) => { try { return fs.statSync(p); } catch { return null; } };
const trunc = (arr, n) => arr.slice(0, n).concat(arr.length > n ? [`…另有 ${arr.length - n} 项`] : []);
const stripBom = (s) => (s && s.charCodeAt(0) === 0xfeff ? s.slice(1) : s);
const fmtList = (arr, n = opts.maxList) => trunc(arr, n).join(', ');

function readJson(p) {
  try {
    const raw = safeRead(p);
    if (raw === null) return { ok: false, error: '文件不存在/不可读' };
    return { ok: true, data: JSON.parse(stripBom(raw)) };
  } catch (e) { return { ok: false, error: `JSON 解析失败：${e.message}` }; }
}

// ---------- 数据审计 ----------
const data = {
  dir: opts.data,
  exists: safeExists(opts.data),
  files: [],
  jsonErrors: [],
  collections: {},
  ids: {},
  duplicates: [],
  counts: {},
  sourceFiles: {},
  missingCategories: [],
  fieldGaps: {},
  idGaps: {},
  anchorMismatches: [],
  tempWarnings: [],
};
for (const cat of Object.keys(EXPECTED)) data.collections[cat] = new Map();

function inferCatFromArray(fileBase, arr) {
  const lower = fileBase.toLowerCase();
  const first = arr.find((x) => x && typeof x === 'object') || {};
  const id0 = String(first.id || first.code || '');
  if (id0.startsWith('ani_') || lower.includes('animal') || lower.includes('species')) return 'animals';
  if (id0.startsWith('bld_') || lower.includes('building')) return 'buildings';
  if (id0.startsWith('wrk_') || lower.includes('staff') || lower.includes('job')) return 'staff';
  if (id0.startsWith('vst_') || lower.includes('guest') || lower.includes('visitor')) return 'guests';
  if (id0.startsWith('inc_') || id0.startsWith('inc2_') || lower.includes('incident')) return 'incidents';
  if (id0.startsWith('equip_') || lower.includes('equipment')) return 'equipment';
  if (id0.startsWith('rsv_cert_') || lower.includes('cert')) return 'cpCertifications';
  if (id0.startsWith('rsv_')) return 'rsvModules';
  if (id0.startsWith('gds_') || lower.includes('good')) return 'goods';
  if (id0.startsWith('exp_') || lower.includes('experience')) return 'experiences';
  if (id0.startsWith('don_') || lower.includes('donation')) return 'donations';
  if (id0.startsWith('item_') || lower.includes('inventory')) return 'inventory';
  if (id0.startsWith('proj_') || lower.includes('project')) return 'projects';
  if (id0.startsWith('WG-') || lower.includes('weekly') || lower.includes('goal')) return 'weeklyGoals';
  if (lower.includes('research')) return 'researchLines';
  // 结构特征兜底
  if ('introFee' in first || 'attraction' in first || 'dailyCost' in first || 'taxon' in first) return 'animals';
  if ('footprint' in first || 'constructionMinutes' in first || 'costG' in first) return 'buildings';
  if ('baseWagePerDayG' in first) return 'staff';
  if ('walletInclTicketG' in first) return 'guests';
  if ('severity' in first && ('rawText' in first || 'fields' in first || 'playerVisibleShortText' in first)) return 'incidents';
  if ('ticketPriceG' in first && 'costPerPersonG' in first) return 'experiences';
  if ('cpReward' in first && 'targetSpeciesIds' in first) return 'projects';
  return null;
}

function normalizeCollection(raw, cat, source) {
  const out = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const rec = { ...item };
      if (!rec.id && (rec.code || rec.key || rec.slug)) rec.id = rec.code || rec.key || rec.slug;
      out.push(rec);
    }
  } else if (raw && typeof raw === 'object') {
    // 支持 {id: record} 映射；跳过 meta/counts 等非记录值
    for (const [k, v] of Object.entries(raw)) {
      if (['meta', 'counts', 'notes', 'rules', 'source'].includes(k)) continue;
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      const rec = { ...v };
      if (!rec.id) rec.id = k;
      out.push(rec);
    }
  }
  return out;
}

function mergeRecords(cat, records, source) {
  const map = data.collections[cat];
  let added = 0;
  for (const rec of records) {
    const id = String(rec.id || '').trim();
    if (!id) {
      data.jsonErrors.push(`${source}: ${CAT_META[cat].label} 存在缺少 id 的记录`);
      continue;
    }
    if (map.has(id)) {
      const prev = map.get(id);
      if (JSON.stringify(prev) !== JSON.stringify(rec)) data.duplicates.push(`${cat}:${id}（${source}）`);
      continue;
    }
    map.set(id, rec);
    data.sourceFiles[cat] = data.sourceFiles[cat] || new Set();
    data.sourceFiles[cat].add(source);
    added++;
  }
  return added;
}

function detectAndCollect(obj, fileBase, source) {
  if (Array.isArray(obj)) {
    const cat = inferCatFromArray(fileBase, obj);
    if (cat) mergeRecords(cat, normalizeCollection(obj, cat, source), source);
    return;
  }
  if (!obj || typeof obj !== 'object') return;
  let matched = false;
  for (const [key, val] of Object.entries(obj)) {
    const cat = ALIAS_TO_CAT.get(key.toLowerCase());
    if (!cat) continue;
    if (Array.isArray(val) || (val && typeof val === 'object' && !Array.isArray(val) && (key === 'staff' || key === 'guests' || key === 'incidents' || key === 'equipment' || key === 'rsvModules' || key === 'cpCertifications' || key === 'researchLines'))) {
      const recs = normalizeCollection(val, cat, source);
      if (recs.length || Array.isArray(val)) { mergeRecords(cat, recs, source); matched = true; }
    }
  }
  // 支持 data/tables/collections 包裹一层
  for (const wrapper of ['data', 'tables', 'collections', 'full']) {
    if (obj[wrapper] && typeof obj[wrapper] === 'object' && !Array.isArray(obj[wrapper])) {
      detectAndCollect(obj[wrapper], fileBase, source);
    }
  }
}

function walkFiles(dir, exts) {
  const out = [];
  if (!safeExists(dir)) return out;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    let entries = [];
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const ent of entries) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      const fp = path.join(cur, ent.name);
      if (ent.isDirectory()) stack.push(fp);
      else if (exts.some((e) => ent.name.toLowerCase().endsWith(e))) out.push(fp);
    }
  }
  return out.sort();
}

if (data.exists) {
  const jsonFiles = walkFiles(opts.data, ['.json']);
  data.files = jsonFiles.map((f) => path.relative(opts.root, f).replace(/\\/g, '/'));
  for (const f of jsonFiles) {
    const rel = path.relative(opts.root, f).replace(/\\/g, '/');
    const base = path.basename(f);
    if (base.startsWith('_') || base.includes('asset-map') || base.includes('manifest')) {
      if (base.startsWith('_')) data.tempWarnings.push(`${rel}（以下划线开头，可能为临时/草稿文件；请确认最终保留）`);
      continue;
    }
    const parsed = readJson(f);
    if (!parsed.ok) { data.jsonErrors.push(`${rel}: ${parsed.error}`); continue; }
    detectAndCollect(parsed.data, base.toLowerCase(), rel);
  }
  // 若正式 animals.json 缺失但 _draft 被识别，仍尝试读取 _draft 并在缺口提示
  if (![...data.collections.animals.values()].length) {
    for (const f of jsonFiles.filter((x) => path.basename(x).startsWith('_'))) {
      const parsed = readJson(f);
      if (parsed.ok) detectAndCollect(parsed.data, path.basename(f).toLowerCase(), path.relative(opts.root, f).replace(/\\/g, '/'));
    }
  }
  for (const cat of Object.keys(CAT_META)) {
    const m = data.collections[cat];
    data.counts[cat] = m.size;
    data.ids[cat] = [...m.keys()].sort();
    if (m.size !== EXPECTED[cat]) data.missingCategories.push(`${cat}: 期望 ${EXPECTED[cat]}，实际 ${m.size}（${CAT_META[cat].label}）`);
  }
  if (!data.files.length) add('P0', 'data.files', 'data/full 数据文件', 'FAIL', `目录存在但没有 JSON：${opts.data}`);
  if (data.jsonErrors.length) add('P0', 'data.json', 'data/full JSON 可解析', 'FAIL', `${data.jsonErrors.length} 个解析/结构问题`, data.jsonErrors);
  else add('P0', 'data.json', 'data/full JSON 可解析', 'PASS', `${data.files.length} 个 JSON 全部可解析`);
} else {
  add('P0', 'data.dir', 'data/full 目录', 'FAIL', `未找到数据目录：${opts.data}（期望包含 animals.json/buildings.json/... 或单文件全量数据；见验收文档约定）`);
}

// 计数 + 字段 + ID 与 final 比对 + 锚点
function parseExpectedIds(root) {
  const dir = path.join(root, 'docs', 'design', 'final');
  const rd = (name) => safeRead(path.join(dir, name));
  const out = {};
  const uniq = (arr) => [...new Set(arr)].sort();
  const t03 = rd('03-animal-parameters.md');
  if (t03) out.animals = uniq([...t03.matchAll(/`(ani_[a-z0-9_]+)`/g)].map((m) => m[1]));
  const t04 = rd('04-facilities-staff-visitors.md');
  if (t04) {
    out.buildings = uniq([...t04.matchAll(/^\|\s*(bld_[a-z0-9_]+)\s*\|/gm)].map((m) => m[1]));
    out.staff = uniq([...t04.matchAll(/`(wrk_[a-z0-9_]+)`/g)].map((m) => m[1]));
    out.guests = uniq([...t04.matchAll(/`(vst_[a-z0-9_]+)`/g)].map((m) => m[1]));
  }
  const t05 = rd('05-items-and-commerce.md');
  if (t05) {
    out.equipment = uniq([...t05.matchAll(/^###\s+(equip_[a-z0-9_]+)/gm)].map((m) => m[1]));
    const secRsv = t05.slice(t05.indexOf('## 保护区科研模块4'), t05.indexOf('### 普通合规保育移交'));
    out.rsvModules = uniq([...secRsv.matchAll(/^###\s+(rsv_[a-z0-9_]+)/gm)].map((m) => m[1]));
    const secCert = t05.slice(t05.indexOf('### 保护区/中后期 CP 认证3项'), t05.indexOf('### 保护区摄影防刷'));
    out.cpCertifications = uniq([...secCert.matchAll(/^\|\s*`(rsv_[a-z0-9_]+)`\s*\|/gm)].map((m) => m[1]));
    const secInv = t05.slice(t05.indexOf('## 经营库存20与珍稀成品1'), t05.indexOf('## 主题商品11'));
    out.inventory = uniq([...secInv.matchAll(/^###\s+(item_[a-z0-9_]+)/gm)].map((m) => m[1]));
    const secGds = t05.slice(t05.indexOf('## 主题商品11'), t05.indexOf('## 体验11'));
    out.goods = uniq([...secGds.matchAll(/`(gds_[a-z0-9_]+)`/g)].map((m) => m[1]));
    const secExp = t05.slice(t05.indexOf('## 体验11'), t05.indexOf('## 捐赠去向9'));
    out.experiences = uniq([...secExp.matchAll(/`(exp_[a-z0-9_]+)`/g)].map((m) => m[1]));
    out.donations = uniq([...t05.matchAll(/^###\s+(don_[a-z0-9_]+)/gm)].map((m) => m[1]));
  }
  const t06 = rd('06-incident-parameters.md');
  if (t06) {
    const ids = [];
    for (const line of t06.split(/\r?\n/)) {
      if (/^#{3,4}\s+/.test(line)) ids.push(...[...line.matchAll(/`(inc2?_[a-z0-9_]+)`/g)].map((m) => m[1]));
    }
    out.incidents = uniq(ids);
  }
  const t07 = rd('07-research-and-conservation.md');
  if (t07) {
    out.researchLines = uniq([...t07.matchAll(/^\|\s*(care|enrich|disease|education|efficiency)/gm)].map((m) => m[1]));
    out.projects = uniq([...t07.matchAll(/`(proj_[a-z0-9_]+)`/g)].map((m) => m[1]));
  }
  const t10 = rd('10-mobile-game-strategy.md');
  if (t10) out.weeklyGoals = uniq([...t10.matchAll(/`(WG-\d+)`/g)].map((m) => m[1]));
  for (const k of Object.keys(out)) if (!out[k].length) delete out[k];
  return out;
}
const expectedIds = parseExpectedIds(opts.root);

if (data.exists && data.files.length) {
  // 计数
  const countGaps = [];
  for (const cat of Object.keys(EXPECTED)) {
    const actual = data.collections[cat].size;
    if (actual !== EXPECTED[cat]) countGaps.push(`${CAT_META[cat].label}(${cat}): 期望 ${EXPECTED[cat]}，实际 ${actual}`);
  }
  if (countGaps.length) add('P0', 'data.counts', '数据对象计数', 'FAIL', `${countGaps.length} 类计数不符（${data.files.length} 个 JSON）`, countGaps);
  else add('P0', 'data.counts', '数据对象计数', 'PASS', '146 动物 / 47 建筑 / 11 岗位 / 6 客群 / 47 事故 / 13 设备 / 4 rsv / 3 CP 认证 / 21 库存 / 11 商品 / 11 体验 / 9 捐赠 / 5 研究线 / 8 项目 / 12 WG 全部匹配');

  // 必需字段
  const fieldGaps = [];
  for (const [cat, fields] of Object.entries(REQUIRED_FIELDS)) {
    const map = data.collections[cat];
    if (!map.size) continue;
    for (const [label, aliases] of fields) {
      const bad = [];
      const allowNull = cat === 'animals' && label === 'transferCP'; // 保护项目物种禁止普通移交，transferCP=null 合法但字段须存在
      for (const [id, rec] of map) {
        const ok = aliases.some((a) => Object.prototype.hasOwnProperty.call(rec, a) && rec[a] !== undefined && (allowNull || (rec[a] !== null && rec[a] !== '')));
        if (!ok) bad.push(id);
      }
      if (bad.length) fieldGaps.push(`${CAT_META[cat].label}.${label}: ${bad.length} 条缺失（如 ${fmtList(bad, 5)}）`);
    }
  }
  data.fieldGaps = fieldGaps;
  if (fieldGaps.length) add('P0', 'data.fields', '数据必需字段', 'FAIL', `${fieldGaps.length} 个字段组缺失`, fieldGaps);
  else add('P0', 'data.fields', '数据必需字段', 'PASS', '全部类别的 id/名称/数值/规则字段完整');

  // ID 与 final 文档一致
  const idGaps = [];
  const idSkipped = [];
  let idCompared = 0;
  for (const [cat, exp] of Object.entries(expectedIds)) {
    const expSet = new Set(exp);
    const actual = new Set(data.ids[cat] || []);
    if (!actual.size) { idSkipped.push(`${CAT_META[cat].label}(${cat}) 无数据`); continue; }
    idCompared++;
    const missing = [...expSet].filter((x) => !actual.has(x));
    const extra = [...actual].filter((x) => !expSet.has(x));
    if (missing.length) idGaps.push(`${CAT_META[cat].label}: final 有而 data/full 缺失 ${missing.length} 个：${fmtList(missing, 8)}`);
    if (extra.length) idGaps.push(`${CAT_META[cat].label}: data/full 多出 final 未登记 ${extra.length} 个：${fmtList(extra, 8)}`);
  }
  data.idGaps = idGaps;
  if (idGaps.length) add('P0', 'data.ids', '对象 ID 与 final 一致', 'FAIL', `${idGaps.length} 处 ID 差异`, idGaps);
  else add('P0', 'data.ids', '对象 ID 与 final 一致', 'PASS', `已比对 ${idCompared}/${Object.keys(expectedIds).length} 类对象 ID（与 docs/design/final 完全一致）` + (idSkipped.length ? `；无数据跳过：${idSkipped.join('、')}` : ''));

  // 锚点值
  for (const [cat, id, label, aliases, expectedVal] of ANCHORS) {
    const rec = data.collections[cat]?.get(id);
    if (!rec) continue;
    const key = aliases.find((a) => Object.prototype.hasOwnProperty.call(rec, a));
    const actualVal = key ? rec[key] : undefined;
    const eq = typeof expectedVal === 'number' && typeof actualVal === 'number'
      ? Math.abs(actualVal - expectedVal) < 1e-9
      : String(actualVal) === String(expectedVal);
    if (!eq) data.anchorMismatches.push(`${CAT_META[cat].label}.${id}.${label}: 期望 ${expectedVal}，实际 ${actualVal}`);
  }
  if (data.anchorMismatches.length) add('P0', 'data.anchors', '关键数值锚点', 'FAIL', `${data.anchorMismatches.length} 处与 final 不一致`, data.anchorMismatches);
  else add('P0', 'data.anchors', '关键数值锚点', 'PASS', `${ANCHORS.length} 个关键数值与 final 文档一致（完整数值仍由 full-data 测试保证）`);

  if (data.duplicates.length) add('P2', 'data.duplicates', '重复 ID/草稿文件提示', 'WARN', `${data.duplicates.length} 个重复记录`, data.duplicates);
  if (data.tempWarnings.length) add('P2', 'data.temp', 'data/full 临时文件提示', 'WARN', '存在下划线开头的临时/草稿 JSON 或脚本，请确认最终交付清理', data.tempWarnings);
}

// ---------- 资产审计 ----------
const assets = {
  dir: opts.assets,
  exists: safeExists(opts.assets),
  manifestExists: safeExists(opts.manifest),
  manifestFiles: new Set(),
  manifestEntries: [],
  manifestMissing: [],
  manifestDimsMismatch: [],
  manifestCountMismatch: [],
  map: { animals: new Map(), buildings: new Map(), icons: new Map(), patterns: new Map() },
  mapSources: [],
  animalMissing: [],
  buildingMissing: [],
  animalInvalid: [],
  buildingInvalid: [],
  mappedNotManifest: [],
  manifestNotMapped: [],
  fullMap: null,
  ui: {
    found: {}, missing: [], vectorOnly: [], invalid: [], notInManifest: [],
    mapFound: false, symbols: 0, filesChecked: 0, no16: 0, no20: 0,
  },
  patterns: [],
  patternsFound: [],
  badgesFound: [],
  patternsMissing: [],
  patternsInvalid: [],
  badgesMissing: [],
  badgesInvalid: [],
  manifestUiIconMissing: [],
  manifestPatternMissing: [],
  totalBytes: 0,
  budgetWarn: [],
};
let manifestRaw = null;

function pngInfo(file) {
  try {
    const buf = fs.readFileSync(file);
    if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return { valid: false, reason: '非 PNG 文件或文件过小' };
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    const bitDepth = buf[24];
    const colorType = buf[25];
    const hasAlpha = colorType === 4 || colorType === 6 || colorType === 3; // 调色板可能含 tRNS；仅作提示
    return { valid: w > 0 && h > 0, w, h, bitDepth, colorType, hasAlpha, bytes: buf.length };
  } catch (e) { return { valid: false, reason: e.message }; }
}
function imageInfo(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.png') return { type: 'png', ...pngInfo(file) };
  if (ext === '.svg') {
    const s = safeRead(file) || '';
    return { type: 'svg', valid: /<svg[\s>]/i.test(s), bytes: Buffer.byteLength(s) };
  }
  if (ext === '.webp' || ext === '.jpg' || ext === '.jpeg') {
    try { return { type: ext.slice(1), valid: fs.statSync(file).size > 0, bytes: fs.statSync(file).size }; } catch { return { valid: false }; }
  }
  return { type: ext.slice(1) || 'unknown', valid: false };
}
function relNorm(p) { return String(p || '').replace(/\\/g, '/'); }
function resolveAssetFile(value) {
  if (!value) return null;
  const raw = String(value).replace(/\\/g, '/');
  const candidates = [];
  if (path.isAbsolute(raw)) candidates.push(raw);
  candidates.push(path.resolve(opts.assets, raw));
  candidates.push(path.resolve(opts.root, raw));
  candidates.push(path.resolve(opts.assets, path.basename(raw)));
  for (const c of candidates) if (safeExists(c) && safeStat(c)?.isFile()) return c;
  return null;
}
function resolveUiIconFile(value) {
  if (!value) return null;
  const raw = String(value).replace(/\\/g, '/');
  const candidates = [];
  if (path.isAbsolute(raw)) candidates.push(raw);
  candidates.push(path.resolve(opts.assets, 'ui-icons', raw));
  candidates.push(path.resolve(opts.assets, raw));
  candidates.push(path.resolve(opts.root, raw));
  candidates.push(path.resolve(opts.assets, 'ui-icons', path.basename(raw)));
  candidates.push(path.resolve(opts.assets, path.basename(raw)));
  for (const c of candidates) if (safeExists(c) && safeStat(c)?.isFile()) return c;
  return null;
}
function addMap(cat, id, value, source) {
  if (!id || !value) return;
  if (!assets.map[cat]) assets.map[cat] = new Map();
  if (!assets.map[cat].has(id)) assets.map[cat].set(id, { value: String(value), source });
}
function fileFromAssetValue(v) {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'object') {
    return v.file || v.path || v.filename || v.assetFile || v.suggestedFileName || v.existingPathIfAny || v.image || v.src || null;
  }
  return null;
}
function assetCatFromKey(key) {
  const k = String(key).toLowerCase();
  if (k === 'animals' || k === 'animal' || k === 'species') return 'animals';
  if (k === 'buildings' || k === 'building') return 'buildings';
  if (k === 'icons' || k === 'icon' || k === 'ui') return 'icons';
  if (k === 'patterns' || k === 'pattern' || k === 'ornaments' || k === 'textures') return 'patterns';
  return null;
}
function parseAssetMapFile(file, sourceLabel) {
  const parsed = readJson(file);
  if (!parsed.ok) { assets.mapSources.push(`${sourceLabel}: ${parsed.error}`); return; }
  const d = parsed.data;
  if (d && typeof d === 'object' && d.uiIcons && typeof d.uiIcons === 'object') {
    if (!assets.fullMap) assets.fullMap = { file, source: sourceLabel, data: d };
  }
  const handleBucket = (cat, val, src) => {
    if (!cat) return;
    if (Array.isArray(val)) {
      for (const it of val) {
        if (!it || typeof it !== 'object') continue;
        const id = it.id || it.code || it.key || it.name;
        const f = fileFromAssetValue(it);
        if (id && f) addMap(cat, id, f, src);
      }
    } else if (val && typeof val === 'object') {
      for (const [id, v] of Object.entries(val)) {
        const f = fileFromAssetValue(v);
        if (f) addMap(cat, id, f, src);
        else if (v && typeof v === 'object' && v.assets) handleBucket(cat, v.assets, src);
      }
    }
  };
  if (d && typeof d === 'object') {
    if (d.assets && typeof d.assets === 'object') {
      // building-asset-map.json: assets 是 {id: record}；按 id 前缀归类
      if (!Array.isArray(d.assets) && !assetCatFromKey('assets')) {
        for (const [id, v] of Object.entries(d.assets)) {
          const cat = id.startsWith('bld_') ? 'buildings' : id.startsWith('ani_') ? 'animals' : (v && typeof v === 'object' && v.category) ? (String(v.category).toLowerCase().includes('build') ? 'buildings' : 'animals') : 'buildings';
          const f = fileFromAssetValue(v);
          if (f) addMap(cat, id, f, sourceLabel);
        }
      } else {
        handleBucket(assetCatFromKey('assets'), d.assets, sourceLabel);
      }
    }
    for (const [k, v] of Object.entries(d)) {
      const cat = assetCatFromKey(k);
      if (cat) handleBucket(cat, v, sourceLabel);
      else if (k === 'assets' && Array.isArray(v)) {
        for (const it of v) {
          if (!it || typeof it !== 'object') continue;
          const id = it.id || it.code || it.key;
          const f = fileFromAssetValue(it) || it.file;
          if (!id || !f) continue;
          const c = id.startsWith('bld_') ? 'buildings' : id.startsWith('ani_') ? 'animals' : (it.category ? String(it.category).toLowerCase().includes('pattern') ? 'patterns' : String(it.category).toLowerCase().includes('icon') ? 'icons' : String(it.category).toLowerCase().includes('build') ? 'buildings' : 'animals' : 'animals');
          addMap(c, id, f, sourceLabel);
        }
      }
    }
    // 扁平 {id: file}
    if (!d.assets && !Object.keys(d).some((k) => assetCatFromKey(k))) {
      for (const [id, v] of Object.entries(d)) {
        const f = fileFromAssetValue(v);
        if (!f) continue;
        const cat = id.startsWith('bld_') ? 'buildings' : id.startsWith('ani_') ? 'animals' : id.startsWith('icon_') ? 'icons' : null;
        if (cat) addMap(cat, id, f, sourceLabel);
      }
    }
  }
}

if (!assets.exists) {
  add('P0', 'assets.dir', 'assets/pixel 资产目录', 'FAIL', `未找到资产目录：${opts.assets}`);
} else {
  const imageFiles = walkFiles(opts.assets, ['.png', '.webp', '.jpg', '.jpeg', '.svg']);
  assets.totalBytes = imageFiles.reduce((s, f) => s + (safeStat(f)?.size || 0), 0);
  // manifest
  if (!assets.manifestExists) add('P0', 'assets.manifest', 'manifest.json', 'FAIL', `未找到 manifest：${opts.manifest}`);
  else {
    const mp = readJson(opts.manifest);
    if (!mp.ok) add('P0', 'assets.manifest', 'manifest.json 可解析', 'FAIL', mp.error);
    else {
      const m = mp.data;
      manifestRaw = m;
      const entries = Array.isArray(m.assets) ? m.assets : Array.isArray(m) ? m : [];
      assets.manifestEntries = entries;
      const byCat = {};
      for (const ent of entries) {
        const fname = fileFromAssetValue(ent);
        if (!fname) { assets.manifestMissing.push('manifest 条目缺少 file 字段'); continue; }
        const rel = relNorm(fname);
        assets.manifestFiles.add(path.basename(rel));
        assets.manifestFiles.add(rel);
        const fp = resolveAssetFile(rel);
        if (!fp) { assets.manifestMissing.push(rel); continue; }
        const info = imageInfo(fp);
        if (!info.valid) assets.manifestMissing.push(`${rel}（图片不可读/非法）`);
        else if (ent.width && ent.height && info.type === 'png' && (Number(ent.width) !== info.w || Number(ent.height) !== info.h)) {
          assets.manifestDimsMismatch.push(`${rel}: manifest ${ent.width}×${ent.height} ≠ 实际 ${info.w}×${info.h}`);
        }
        const c = String(ent.category || ent.type || 'unknown').toLowerCase();
        byCat[c] = (byCat[c] || 0) + 1;
      }
      if (m.counts && typeof m.counts === 'object') {
        if (m.counts.total !== undefined && Number(m.counts.total) !== entries.length) assets.manifestCountMismatch.push(`counts.total=${m.counts.total}，assets.length=${entries.length}`);
        if (m.counts.total_root_assets !== undefined && Number(m.counts.total_root_assets) !== entries.length) assets.manifestCountMismatch.push(`counts.total_root_assets=${m.counts.total_root_assets}，assets.length=${entries.length}`);
        for (const key of ['by_category', 'by_category_root']) {
          if (m.counts[key] && typeof m.counts[key] === 'object') {
            for (const [c, n] of Object.entries(m.counts[key])) {
              const actualCat = c === 'animal' ? (byCat.animal || 0) : c === 'building' ? (byCat.building || 0) : c === 'icon' ? (byCat.icon || 0) : (byCat[c] || 0);
              if (Number(n) !== actualCat) assets.manifestCountMismatch.push(`${key}.${c}=${n}，实际 ${actualCat}`);
            }
          }
        }
        if (m.counts.animals !== undefined && Number(m.counts.animals) !== (byCat.animal || 0)) assets.manifestCountMismatch.push(`counts.animals=${m.counts.animals}，实际 ${byCat.animal || 0}`);
        if (m.counts.buildings !== undefined && Number(m.counts.buildings) !== (byCat.building || 0)) assets.manifestCountMismatch.push(`counts.buildings=${m.counts.buildings}，实际 ${byCat.building || 0}`);
      }
      assets.manifestByCategory = byCat;
      if (assets.manifestMissing.length) add('P0', 'assets.manifest.files', 'manifest 文件落盘', 'FAIL', `${assets.manifestMissing.length} 个 manifest 文件缺失/非法`, assets.manifestMissing);
      else add('P0', 'assets.manifest.files', 'manifest 文件落盘', 'PASS', `${entries.length} 个 manifest 条目全部找到且可读`);
      if (assets.manifestDimsMismatch.length) add('P1', 'assets.manifest.dims', 'manifest 尺寸标注', 'FAIL', `${assets.manifestDimsMismatch.length} 个尺寸标注与实际 PNG 不一致`, assets.manifestDimsMismatch);
      assets.rootManifestMismatchCount = assets.manifestCountMismatch.length;
      if (assets.manifestCountMismatch.length) add('P1', 'assets.manifest.counts', 'manifest counts 元数据', 'FAIL', `${assets.manifestCountMismatch.length} 处 counts 不一致`, assets.manifestCountMismatch);
    }
  }

  // asset maps
  const mapCandidates = [];
  if (opts.assetMap) mapCandidates.push([opts.assetMap, 'custom asset-map']);
  else {
    for (const rel of ['data/full/asset-map.json', 'assets/pixel/asset-map.json', 'assets/asset-map.json', 'data/asset-map.json']) {
      const fp = path.join(opts.root, rel);
      if (safeExists(fp)) mapCandidates.push([fp, rel]);
    }
    for (const rel of ['data/full/building-asset-map.json', 'assets/pixel/building-asset-map.json']) {
      const fp = path.join(opts.root, rel);
      if (safeExists(fp)) mapCandidates.push([fp, rel]);
    }
  }
  for (const [fp, label] of mapCandidates) parseAssetMapFile(fp, label);
  // 从 data 记录的 assetFile/assetSlug 补全 map
  for (const rec of data.collections.animals.values()) {
    const f = rec.assetFile || rec.image || rec.assetSlug || rec.asset_file;
    if (f) addMap('animals', rec.id, String(f).endsWith('.png') ? String(f) : `${f}.png`, 'data/animals.*');
  }
  for (const rec of data.collections.buildings.values()) {
    const f = rec.assetFile || rec.image || rec.suggestedFileName;
    if (f) addMap('buildings', rec.id, f, 'data/buildings.*');
    else if (rec.assetSlug) addMap('buildings', rec.id, `${rec.assetSlug}.png`, 'data/buildings.*');
  }
  assets.mapSources = mapCandidates.map((x) => relNorm(x[1]));

  // 动物/建筑覆盖
  function checkObjectAssets(cat, dirName, missingArr, invalidArr) {
    const expected = data.collections[cat]?.size ? data.ids[cat] : (expectedIds[cat] || []);
    const map = assets.map[cat] || new Map();
    if (!map.size) {
      for (const id of expected) missingArr.push(`${id}（无 asset-map/assetFile 映射）`);
      return;
    }
    for (const id of expected) {
      const mapped = map.get(id);
      if (!mapped) { missingArr.push(`${id}（无映射）`); continue; }
      const fp = resolveAssetFile(mapped.value);
      if (!fp) { missingArr.push(`${id} → ${mapped.value}（文件不存在）`); continue; }
      if (path.extname(fp).toLowerCase() !== '.png') { invalidArr.push(`${id}: 非 PNG 文件 ${relNorm(mapped.value)}`); continue; }
      const info = imageInfo(fp);
      if (!info.valid) { invalidArr.push(`${id}: ${relNorm(mapped.value)} 不可读/非有效 PNG`); continue; }
      if (info.w < 32 || info.h < 32) { invalidArr.push(`${id}: ${relNorm(mapped.value)} 尺寸 ${info.w}×${info.h} < 32×32`); continue; }
      const base = path.basename(fp);
      if (assets.manifestFiles.size && !assets.manifestFiles.has(base) && !assets.manifestFiles.has(relNorm(mapped.value))) assets.mappedNotManifest.push(`${id} → ${base}`);
    }
  }
  checkObjectAssets('animals', '动物', assets.animalMissing, assets.animalInvalid);
  checkObjectAssets('buildings', '建筑', assets.buildingMissing, assets.buildingInvalid);

  if (assets.animalMissing.length) add('P0', 'assets.animals', '146 动物 PNG 覆盖', 'FAIL', `缺失 ${assets.animalMissing.length} 个（期望 ${EXPECTED.animals}）`, assets.animalMissing);
  else add('P0', 'assets.animals', '146 动物 PNG 覆盖', 'PASS', `146/146 动物 PNG 可用且映射到 asset-map`);
  if (assets.animalInvalid.length) add('P0', 'assets.animals.invalid', '动物 PNG 有效性', 'FAIL', `${assets.animalInvalid.length} 个无效/尺寸不足`, assets.animalInvalid);
  if (assets.buildingMissing.length) add('P0', 'assets.buildings', '47 建筑 PNG 覆盖', 'FAIL', `缺失 ${assets.buildingMissing.length} 个（期望 ${EXPECTED.buildings}）`, assets.buildingMissing);
  else add('P0', 'assets.buildings', '47 建筑 PNG 覆盖', 'PASS', `47/47 建筑 PNG 可用且映射到 asset-map`);
  if (assets.buildingInvalid.length) add('P0', 'assets.buildings.invalid', '建筑 PNG 有效性', 'FAIL', `${assets.buildingInvalid.length} 个无效/尺寸不足`, assets.buildingInvalid);

  // manifest 与 asset-map 一致
  if (assets.mapSources.length === 0) add('P0', 'assets.assetMap', 'asset-map 存在', 'FAIL', '未找到 asset-map/assetFile 映射；请提供 data/full/asset-map.json（或逐对象 assetFile）');
  else add('P0', 'assets.assetMap', 'asset-map 存在', 'PASS', `发现映射来源：${assets.mapSources.join('、')}`);
  // 找出 manifest 中动物/建筑类但未被映射引用的文件（用于一致性提示）
  if (assets.manifestEntries.length) {
    const usedBases = new Set();
    for (const cat of ['animals', 'buildings']) {
      for (const { value } of assets.map[cat].values()) {
        const fp = resolveAssetFile(value);
        if (fp) usedBases.add(path.basename(fp));
        usedBases.add(path.basename(String(value)));
      }
    }
    for (const ent of assets.manifestEntries) {
      const c = String(ent.category || '').toLowerCase();
      if (!['animal', 'animals', 'building', 'buildings'].includes(c)) continue;
      const f = fileFromAssetValue(ent);
      if (!f) continue;
      const b = path.basename(relNorm(f));
      if (!usedBases.has(b)) assets.manifestNotMapped.push(b);
    }
  }
  if (assets.mappedNotManifest.length) add('P0', 'assets.manifest.sync', 'manifest 与 asset-map 一致', 'FAIL', `${assets.mappedNotManifest.length} 个已映射文件未列入 manifest`, assets.mappedNotManifest);
  else if (assets.manifestNotMapped.length) add('P1', 'assets.manifest.sync', 'manifest 与 asset-map 一致', 'FAIL', `${assets.manifestNotMapped.length} 个 manifest 动物/建筑文件未被 asset-map 引用`, assets.manifestNotMapped);
  else add('P0', 'assets.manifest.sync', 'manifest 与 asset-map 一致', 'PASS', '全部动物/建筑映射文件均列入 manifest 且相互一致');

  // 多尺寸 UI 图标（优先使用 asset-map.uiIcons 权威清单；无则回退文件扫描）
  if (assets.fullMap) {
    const fm = assets.fullMap.data;
    const uiIcons = fm.uiIcons && typeof fm.uiIcons === 'object' && !Array.isArray(fm.uiIcons) ? fm.uiIcons : {};
    const symIds = Object.keys(uiIcons);
    assets.ui.mapFound = true;
    assets.ui.symbols = symIds.length;
    const manifestUiFiles = new Set();
    if (manifestRaw && manifestRaw.uiIcons && Array.isArray(manifestRaw.uiIcons.items)) {
      for (const it of manifestRaw.uiIcons.items) {
        const files = (it && (it.files || it.sizes)) || {};
        for (const f of Object.values(files)) {
          if (typeof f !== 'string') continue;
          manifestUiFiles.add(path.basename(f));
          if (!resolveUiIconFile(f)) assets.manifestUiIconMissing.push(f);
        }
      }
    }
    let totalRequiredFiles = 0;
    for (const [id, v] of Object.entries(uiIcons)) {
      const sizes = v && typeof v === 'object' && v.sizes && typeof v.sizes === 'object' ? v.sizes : {};
      const have = [];
      for (const size of [...UI_ICON_REQUIRED_SIZES, ...UI_ICON_OPTIONAL_SIZES]) {
        const fname = sizes[String(size)] || sizes[size];
        if (!fname) continue;
        const isRequired = UI_ICON_REQUIRED_SIZES.includes(size);
        if (isRequired) totalRequiredFiles++;
        const fp = resolveUiIconFile(fname);
        if (!fp) {
          if (isRequired) assets.ui.missing.push(`${id}: 缺 ${size}px（asset-map 登记 ${fname} 不存在）`);
          continue;
        }
        if (isRequired) assets.ui.filesChecked++;
        const info = imageInfo(fp);
        if (!info.valid) { assets.ui.invalid.push(`${id}@${size}px: ${fname} 不可读/非法`); continue; }
        if (info.type === 'png' && (info.w !== size || info.h !== size)) { assets.ui.invalid.push(`${id}@${size}px: ${fname} 实际 ${info.w}×${info.h}`); continue; }
        have.push(size);
        if (manifestUiFiles.size && !manifestUiFiles.has(path.basename(fp))) assets.ui.notInManifest.push(`${id}@${size}px: ${path.basename(fp)}`);
      }
      assets.ui.found[id] = have.sort((a, b) => a - b);
      for (const req of UI_ICON_REQUIRED_SIZES) {
        if (!have.includes(req) && !assets.ui.missing.some((x) => x.startsWith(`${id}: 缺 ${req}px`))) {
          assets.ui.missing.push(`${id}: 缺 ${req}px（asset-map 未登记或文件无效）`);
        }
      }
      if (!have.includes(16)) assets.ui.no16++;
      if (!have.includes(20)) assets.ui.no20++;
    }
    if (assets.ui.symbols < EXPECTED_UI_ICON_SYMBOLS) {
      assets.ui.missing.push(`asset-map.uiIcons 仅 ${assets.ui.symbols} 个 symbol，期望 ${EXPECTED_UI_ICON_SYMBOLS} 个`);
    }
    const missingSemantic = CORE_SEMANTIC_ICON_IDS.filter((id) => !uiIcons[id]);
    if (missingSemantic.length) assets.ui.missing.push(`缺少核心语义 symbol：${missingSemantic.join(', ')}`);
    if (manifestRaw && manifestRaw.uiIcons) {
      const mu = manifestRaw.uiIcons;
      if (mu.symbols !== undefined && Number(mu.symbols) !== assets.ui.symbols) assets.manifestCountMismatch.push(`uiIcons.symbols=${mu.symbols}，asset-map=${assets.ui.symbols}`);
      if (mu.files !== undefined && Number(mu.files) !== totalRequiredFiles) assets.manifestCountMismatch.push(`uiIcons.files=${mu.files}，asset-map 24/32/48 合计=${totalRequiredFiles}`);
      if (Array.isArray(mu.sizes) && UI_ICON_REQUIRED_SIZES.some((x) => !mu.sizes.map(Number).includes(x))) assets.manifestCountMismatch.push(`uiIcons.sizes=${JSON.stringify(mu.sizes)} 缺 24/32/48`);
    } else if (manifestRaw) {
      assets.manifestCountMismatch.push('manifest 缺少 uiIcons 段落（51 symbols / 153 files）');
    }
    if (assets.manifestUiIconMissing.length) add('P1', 'assets.manifest.uiIcons', 'manifest UI 图标文件落盘', 'FAIL', `${assets.manifestUiIconMissing.length} 个 manifest.uiIcons 声明文件不存在`, assets.manifestUiIconMissing);
    else if (manifestRaw && manifestRaw.uiIcons) add('P1', 'assets.manifest.uiIcons', 'manifest UI 图标文件落盘', 'PASS', `manifest.uiIcons 声明文件全部存在（asset-map 24/32/48 文件 ${totalRequiredFiles} 个）`);
    if (assets.ui.invalid.length) add('P1', 'assets.ui.invalid', '多尺寸 UI 图标文件有效性', 'FAIL', `${assets.ui.invalid.length} 个图标文件命名/尺寸不一致`, assets.ui.invalid);
    if (assets.ui.missing.length) add('P1', 'assets.ui.icons', '多尺寸 UI 图标（24/32/48）', 'FAIL', `${assets.ui.missing.length} 个缺口（期望 ${EXPECTED_UI_ICON_SYMBOLS} symbols × 24/32/48 = ${EXPECTED_UI_ICON_SYMBOLS * 3} 文件）`, assets.ui.missing);
    else add('P1', 'assets.ui.icons', '多尺寸 UI 图标（24/32/48）', 'PASS', `${assets.ui.symbols} symbols × 24/32/48 共 ${assets.ui.filesChecked} 文件全部有效，核心语义 ${CORE_SEMANTIC_ICON_IDS.length}/${CORE_SEMANTIC_ICON_IDS.length} 覆盖` + (assets.ui.notInManifest.length ? `；${assets.ui.notInManifest.length} 个未列入 manifest.uiIcons` : ''));
    if (assets.ui.notInManifest.length) add('P1', 'assets.manifest.uiIcons.sync', 'manifest 与 asset-map UI 图标一致', 'FAIL', `${assets.ui.notInManifest.length} 个 asset-map 图标文件未列入 manifest.uiIcons`, assets.ui.notInManifest);
    if (assets.ui.no16) add('P2', 'assets.ui.icons16', '16px 图标档位（可选）', 'INFO', `${assets.ui.no16}/${assets.ui.symbols} 个 symbol 未提供 16px 档；24/32/48 已满足当前完整验收，16px 可后补`);
  } else {
    const uiAvailable = {};
    const uiVector = new Set();
    const iconFiles = imageFiles.filter((f) => {
      const rel = relNorm(path.relative(opts.assets, f));
      const base = path.basename(f).toLowerCase();
      const inDir = /(^|\/)(icons?|ui|ui-icons)\//i.test(rel);
      const isIcon = base.startsWith('icon_') || base.startsWith('ui_');
      const isPattern = rel.toLowerCase().includes('pattern') || rel.toLowerCase().includes('ornament');
      return (inDir || isIcon) && !isPattern;
    });
    for (const fp of iconFiles) {
      const rel = relNorm(path.relative(opts.assets, fp));
      const ext = path.extname(fp).toLowerCase();
      let base = path.basename(fp, ext).toLowerCase();
      let sizeFromName = null;
      const m = base.match(/[-_@]?(16|20|24|32|48)(?:x\1)?$/);
      if (m) { sizeFromName = Number(m[1]); base = base.slice(0, m.index); }
      base = base.replace(/^(icon_|ui_)/, '');
      const segSize = rel.split('/').map((s) => Number(s.replace(/px$/i, ''))).find((n) => [16, 20, 24, 32, 48].includes(n));
      if (!CORE_UI_ICONS.includes(base)) continue;
      if (ext === '.svg') {
        if (imageInfo(fp).valid) uiVector.add(base);
        else assets.ui.invalid.push(`${rel}: SVG 不可读`);
        continue;
      }
      const info = imageInfo(fp);
      if (!info.valid) { assets.ui.invalid.push(`${rel}: 图片不可读`); continue; }
      const actual = info.type === 'png' ? info.w : null;
      const size = sizeFromName || segSize || actual;
      if (!ICON_SIZES.includes(size)) continue;
      if (actual && actual !== size) { assets.ui.invalid.push(`${rel}: 文件名/目录标注 ${size}px 但实际 ${info.w}×${info.h}`); continue; }
      if (actual && actual !== info.h) { assets.ui.invalid.push(`${rel}: 非正方形 ${info.w}×${info.h}`); continue; }
      if (!uiAvailable[base]) uiAvailable[base] = new Set();
      uiAvailable[base].add(size);
    }
    for (const base of CORE_UI_ICONS) {
      const have = uiAvailable[base] ? [...uiAvailable[base]].sort((a, b) => a - b) : [];
      assets.ui.found[base] = have;
      if (uiVector.has(base)) { assets.ui.vectorOnly.push(base); continue; }
      const miss = UI_ICON_REQUIRED_SIZES.filter((s) => !have.includes(s));
      if (miss.length) assets.ui.missing.push(`${base}: 缺 ${miss.join('/')}px（现有 ${have.length ? have.join('/') + 'px' : '无'}）`);
    }
    if (assets.ui.invalid.length) add('P1', 'assets.ui.invalid', '多尺寸 UI 图标文件有效性', 'FAIL', `${assets.ui.invalid.length} 个图标文件命名/尺寸不一致`, assets.ui.invalid);
    if (assets.ui.missing.length) add('P1', 'assets.ui.icons', '多尺寸 UI 图标（24/32/48）', 'FAIL', `${assets.ui.missing.length}/${CORE_UI_ICONS.length} 个核心图标缺尺寸（期望 24/32/48，可用 SVG 替代）`, assets.ui.missing);
    else add('P1', 'assets.ui.icons', '多尺寸 UI 图标（24/32/48）', 'PASS', `${CORE_UI_ICONS.length} 个核心图标均有 24/32/48 三档（或 SVG 矢量）` + (assets.ui.vectorOnly.length ? `；${assets.ui.vectorOnly.length} 个为 SVG 矢量` : ''));
  }

  // 图案/纹样（优先 asset-map.patterns / badges）
  if (assets.fullMap && (assets.fullMap.data.patterns || assets.fullMap.data.badges)) {
    const fm = assets.fullMap.data;
    const patMap = fm.patterns && typeof fm.patterns === 'object' && !Array.isArray(fm.patterns) ? fm.patterns : {};
    const badgeMap = fm.badges && typeof fm.badges === 'object' && !Array.isArray(fm.badges) ? fm.badges : {};
    for (const [id, val] of Object.entries(patMap)) {
      const f = fileFromAssetValue(val) || val;
      const fp = resolveAssetFile(f);
      if (!fp) { assets.patternsMissing.push(`${id} → ${f}（不存在）`); continue; }
      const info = imageInfo(fp);
      if (!info.valid) { assets.patternsInvalid.push(`${id}: ${f} 不可读/非法`); continue; }
      if (info.type === 'png' && (info.w < 32 || info.h < 32)) { assets.patternsInvalid.push(`${id}: ${f} ${info.w}×${info.h} < 32`); continue; }
      assets.patternsFound.push(relNorm(path.relative(opts.assets, fp)));
    }
    for (const [id, val] of Object.entries(badgeMap)) {
      const f = fileFromAssetValue(val) || val;
      const fp = resolveAssetFile(f);
      if (!fp) { assets.badgesMissing.push(`${id} → ${f}（不存在）`); continue; }
      const info = imageInfo(fp);
      if (!info.valid) { assets.badgesInvalid.push(`${id}: ${f} 不可读/非法`); continue; }
      if (info.type === 'png' && (info.w < 32 || info.h < 32)) { assets.badgesInvalid.push(`${id}: ${f} ${info.w}×${info.h} < 32`); continue; }
      assets.badgesFound.push(relNorm(path.relative(opts.assets, fp)));
    }
    if (manifestRaw && manifestRaw.patterns) {
      const mp = manifestRaw.patterns;
      const items = Array.isArray(mp.items) ? mp.items : [];
      for (const it of items) {
        const f = it && (it.file || it.path);
        if (!f) continue;
        if (!resolveAssetFile(f)) assets.manifestPatternMissing.push(String(f));
      }
      if (mp.count !== undefined && Number(mp.count) !== Object.keys(patMap).length) assets.manifestCountMismatch.push(`patterns.count=${mp.count}，asset-map=${Object.keys(patMap).length}`);
      if (mp.badges !== undefined && Number(mp.badges) !== Object.keys(badgeMap).length) assets.manifestCountMismatch.push(`patterns.badges=${mp.badges}，asset-map=${Object.keys(badgeMap).length}`);
      if (mp.total !== undefined && Number(mp.total) !== items.length) assets.manifestCountMismatch.push(`patterns.total=${mp.total}，items.length=${items.length}`);
    }
    if (assets.manifestPatternMissing.length) add('P1', 'assets.manifest.patterns', 'manifest 图案文件落盘', 'FAIL', `${assets.manifestPatternMissing.length} 个 manifest.patterns 声明文件不存在`, assets.manifestPatternMissing);
    else if (manifestRaw && manifestRaw.patterns) add('P1', 'assets.manifest.patterns', 'manifest 图案文件落盘', 'PASS', `manifest.patterns ${Array.isArray(manifestRaw.patterns.items) ? manifestRaw.patterns.items.length : 0} 个文件全部存在`);
    const patIssues = [...assets.patternsMissing, ...assets.patternsInvalid, ...assets.badgesMissing, ...assets.badgesInvalid];
    if (patIssues.length) add('P1', 'assets.ui.patterns.', '图案/纹样与徽章有效性', 'FAIL', `${patIssues.length} 个 asset-map 图案/徽章条目无效`, patIssues);
    if (assets.patternsFound.length < MIN_PATTERNS) add('P1', 'assets.ui.patterns', '图案/纹样覆盖', 'FAIL', `有效图案 ${assets.patternsFound.length} 个（asset-map 声明 ${Object.keys(patMap).length}），期望 ≥${MIN_PATTERNS}`, [`当前有效：${assets.patternsFound.length ? assets.patternsFound.join(', ') : '无'}`]);
    else add('P1', 'assets.ui.patterns', '图案/纹样覆盖', 'PASS', `asset-map 图案 ${assets.patternsFound.length}/${Object.keys(patMap).length} 有效（≥${MIN_PATTERNS}），徽章/边框 ${assets.badgesFound.length}/${Object.keys(badgeMap).length} 有效`);
  } else {
    const patFiles = imageFiles.filter((f) => {
      const rel = relNorm(path.relative(opts.assets, f));
      if (/(^|\/)(patterns?|ornaments?|textures?)\//i.test(rel)) return true;
      const ent = assets.manifestEntries.find((e) => fileFromAssetValue(e) && path.basename(relNorm(fileFromAssetValue(e))) === path.basename(f));
      return ent && String(ent.category || '').toLowerCase() === 'pattern';
    });
    const patValid = [];
    for (const fp of [...new Set(patFiles)]) {
      const info = imageInfo(fp);
      if (!info.valid) { assets.ui.invalid.push(`pattern ${relNorm(path.relative(opts.assets, fp))}: 不可读`); continue; }
      if (info.type === 'png' && (info.w < 32 || info.h < 32)) { assets.ui.invalid.push(`pattern ${relNorm(path.relative(opts.assets, fp))}: ${info.w}×${info.h} < 32`); continue; }
      patValid.push(relNorm(path.relative(opts.assets, fp)));
    }
    assets.patternsFound = patValid;
    if (patValid.length < MIN_PATTERNS) add('P1', 'assets.ui.patterns', '图案/纹样覆盖', 'FAIL', `发现 ${patValid.length} 个，期望 ≥${MIN_PATTERNS}（纸纹/木纹/遮阳棚条纹/齿孔邮票/火漆/黄铜细线/星芒/网格等）`, [`当前：${patValid.length ? patValid.join(', ') : '无'}`]);
    else add('P1', 'assets.ui.patterns', '图案/纹样覆盖', 'PASS', `发现 ${patValid.length} 个有效图案/纹样（≥${MIN_PATTERNS}）`);
  }

  if (assets.manifestCountMismatch.length > (assets.rootManifestMismatchCount || 0)) {
    const extra = assets.manifestCountMismatch.slice(assets.rootManifestMismatchCount || 0);
    add('P1', 'assets.manifest.meta', 'manifest 图标/图案元数据', 'FAIL', `${extra.length} 处 manifest uiIcons/patterns 计数与 asset-map 不一致`, extra);
  }

  if (assets.totalBytes > 12 * 1024 * 1024) add('P2', 'assets.budget', '总资源预算', 'WARN', `图片资产合计 ${(assets.totalBytes / 1048576).toFixed(2)} MB > 12MB 预算上限（11 §2.5）`, []);
  else add('P2', 'assets.budget', '总资源预算', 'PASS', `图片资产合计 ${(assets.totalBytes / 1048576).toFixed(2)} MB ≤ 12MB`);
}

// ---------- 代码 / 入口 / 可玩性静态检查 ----------
const code = { entry: null, refs: [], missingRefs: [], externalUrls: [], keywords: {}, save: {}, css: {}, legacyPrototype: false };
let entryFile = null;
if (opts.entry) {
  if (safeExists(opts.entry)) entryFile = opts.entry;
} else {
  const candidates = ['full/index.html', 'game/index.html', 'full-game/index.html', 'prototype/index.html', 'index.html'];
  for (const c of candidates) { const fp = path.join(opts.root, c); if (safeExists(fp)) { entryFile = fp; break; } }
}
if (!entryFile) {
  add('P0', 'code.entry', '游戏入口', 'FAIL', '未找到入口 HTML（候选：full/game/full-game/prototype/index.html；可用 --entry 指定）');
} else {
  code.entry = relNorm(path.relative(opts.root, entryFile));
  const html = safeRead(entryFile) || '';
  const entryDir = path.dirname(entryFile);
  if (/prototype\/index\.html$/i.test(code.entry)) {
    // 当前 VS-0 原型可作降级诊断，但完整性由数据/测试/静态检查决定
    const readme = safeRead(path.join(entryDir, 'README.md')) || '';
    if (/VS-0|VS0|不做全量|只实现 VS-0/i.test(readme)) code.legacyPrototype = true;
  }
  const refs = [];
  for (const m of html.matchAll(/<(script|link|img)\b[^>]*?(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
    const tag = m[1].toLowerCase();
    const val = m[2].trim();
    if (!val || /^(data:|https?:|\/\/|#)/i.test(val)) continue;
    const fp = path.resolve(entryDir, val.split('?')[0].split('#')[0]);
    refs.push({ tag, val, fp, exists: safeExists(fp) });
  }
  code.refs = refs.map((r) => `${r.tag}:${r.val}${r.exists ? '' : '（缺失）'}`);
  code.missingRefs = refs.filter((r) => !r.exists).map((r) => `${r.tag}:${r.val}`);
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) add('P1', 'code.viewport', 'viewport meta', 'FAIL', '入口 HTML 缺少 viewport meta（320–430 竖屏必需）');
  else add('P1', 'code.viewport', 'viewport meta', 'PASS', '存在 viewport meta');
  if (code.missingRefs.length) add('P0', 'code.refs', '入口本地资源引用', 'FAIL', `${code.missingRefs.length} 个本地引用缺失`, code.missingRefs);
  else add('P0', 'code.refs', '入口本地资源引用', 'PASS', `${refs.length} 个本地脚本/样式/图片引用全部存在`);

  const localCodeFiles = refs.filter((r) => r.exists && /\.(js|mjs|css)$/i.test(r.fp)).map((r) => r.fp);
  // 追加入口同目录 js 目录下所有文件（用于关键词/外链检查，避免漏掉动态加载）
  const extraCode = walkFiles(path.join(entryDir, 'js'), ['.js', '.mjs']).concat(walkFiles(path.join(entryDir, 'css'), ['.css']));
  const codeFiles = [...new Set([entryFile, ...localCodeFiles, ...extraCode])];
  let allText = '';
  const urlHits = new Set();
  const allowUrl = /^https?:\/\/(www\.)?w3\.org\//i;
  for (const f of codeFiles) {
    const txt = safeRead(f) || '';
    allText += `\n/*FILE:${relNorm(path.relative(opts.root, f))}*/\n` + txt;
    for (const m of txt.matchAll(/https?:\/\/[^\s"'<>)]+/g)) {
      const u = m[0];
      if (allowUrl.test(u)) continue;
      if (/\/\/\s*(?:localhost|127\.0\.0\.1)/.test(u)) continue;
      urlHits.add(`${relNorm(path.relative(opts.root, f))}: ${u.slice(0, 120)}`);
    }
  }
  code.externalUrls = [...urlHits];
  if (code.externalUrls.length) add('P0', 'code.network', '无外链/无需联网', 'FAIL', `检测到 ${code.externalUrls.length} 个外部 URL（需确认不加载；离线包不得依赖外网）`, code.externalUrls);
  else add('P0', 'code.network', '无外链/无需联网', 'PASS', '入口及脚本/样式中未发现外部 URL（w3.org SVG 命名空间除外）');

  const lowerText = allText;
  const has = (re) => re.test(lowerText);
  code.save = {
    storage: has(/localStorage|indexedDB/i),
    export: has(/导出|export|download|Blob/i),
    import: has(/导入|import|FileReader|type=["']file/i),
  };
  const saveMissing = [];
  if (!code.save.storage) saveMissing.push('本机存储（localStorage/IndexedDB）');
  if (!code.save.export) saveMissing.push('导出（export/download/Blob/导出）');
  if (!code.save.import) saveMissing.push('导入（import/FileReader/type=file/导入）');
  if (saveMissing.length) add('P0', 'code.save', '本机存档导入/导出', 'FAIL', `未发现静态证据：${saveMissing.join('；')}`, []);
  else add('P0', 'code.save', '本机存档导入/导出', 'PASS', '发现本机存储与导出/导入静态实现；实际交互由 ui-smoke 测试确认');

  const kwGroups = {
    '建造/园区': /建造|build|园区/i,
    '动物/市场': /动物|引进|市场|market/i,
    '事故': /事故|incident/i,
    '研究': /研究|research/i,
    '保护项目': /保护项目|conservationProject|proj_/i,
    '派对/活动': /派对|party/i,
    '配对/繁育': /配对|繁育|breeding/i,
    '存档': /存档|导出|导入|save/i,
  };
  const kwMissing = [];
  for (const [k, re] of Object.entries(kwGroups)) { code.keywords[k] = re.test(allText); if (!code.keywords[k]) kwMissing.push(k); }
  if (kwMissing.length) add('P0', 'code.loops', '核心循环静态覆盖', 'FAIL', `未发现关键词/入口：${kwMissing.join('、')}（需确认这些系统已实现，或由 ui-smoke 报告覆盖；当前静态缺口视为阻断）`, []);
  else add('P0', 'code.loops', '核心循环静态覆盖', 'PASS', '建造/动物/事故/研究/保护项目/派对/繁育/存档关键词均存在（行为仍以 ui-smoke 为准）');

  // CSS 静态证据（只作提示）
  const cssText = codeFiles.filter((f) => /\.css$/i.test(f)).map((f) => safeRead(f) || '').join('\n') || allText;
  code.css = {
    touch44: /min-height\s*:\s*44px|min-height\s*:\s*48px|44px/i.test(cssText),
    overflowX: /overflow-x\s*:\s*hidden/i.test(cssText),
    responsive: /@media\s*\([^)]*max-width/i.test(cssText),
    reducedMotion: /prefers-reduced-motion/i.test(cssText),
  };
  const cssWarn = Object.entries({ touch44: '触控≥44px 证据', overflowX: '横向溢出控制', responsive: '响应式断点', reducedMotion: '减少动效' }).filter(([k]) => !code.css[k]).map(([, v]) => v);
  if (cssWarn.length) add('P2', 'code.css', '移动端 UI 静态证据', 'WARN', `未发现静态规则：${cssWarn.join('、')}（仅提示；实际 320–430/44px/对比度以 ui-smoke 与人工验收为准）`, []);
  else add('P2', 'code.css', '移动端 UI 静态证据', 'PASS', '存在 44px 触控/overflow-x 控制/响应式/减少动效静态规则');
  if (code.legacyPrototype) add('P1', 'code.entry.scope', '入口是否为完整游戏', 'WARN', `当前入口 ${code.entry} 的 README 标注为 VS-0 切片（不做 146 动物/47 建筑/47 事故等）；若最终完整版未替换入口/README，则不能视为完整交付`, []);
}

// ---------- 测试报告收集 ----------
const tests = { reportPath: opts.testReport, reportExists: safeExists(opts.testReport), ran: false, cmd: opts.testCmd, exitCode: null, stdoutTail: '', stderrTail: '', report: null, suites: {}, missingSuites: [], coverage: {}, missingCoverage: [], legacyTest: false };
if (opts.testCmd) {
  tests.ran = true;
  const r = spawnSync(opts.testCmd, { cwd: opts.root, shell: true, encoding: 'utf8', timeout: opts.timeoutMs, maxBuffer: 32 * 1024 * 1024 });
  tests.exitCode = r.status;
  tests.stdoutTail = (r.stdout || '').slice(-4000);
  tests.stderrTail = (r.stderr || '').slice(-4000);
  if (r.error) tests.stderrTail += `\n[spawn error] ${r.error.message}`;
  if (r.status !== 0) add('P0', 'tests.cmd', '完整游戏测试命令', 'FAIL', `测试命令退出码 ${r.status ?? 'null'}（命令：${opts.testCmd}）`, [tests.stderrTail.trim().slice(-500) || tests.stdoutTail.trim().slice(-500)]);
  else add('P1', 'tests.cmd', '完整游戏测试命令', 'PASS', `测试命令退出码 0（命令：${opts.testCmd}）；报告校验见 tests.report`);
} else {
  // 约定默认 runner（若存在可一条命令自动执行）
  const runnerCandidates = ['tests/full/run-all.mjs', 'tests/full/run-all.js'];
  const runner = runnerCandidates.map((x) => path.join(opts.root, x)).find((x) => safeExists(x));
  if (runner) {
    tests.ran = true;
    tests.cmd = `node ${relNorm(path.relative(opts.root, runner))}`;
    const r = spawnSync(process.execPath, [runner], { cwd: opts.root, encoding: 'utf8', timeout: opts.timeoutMs, maxBuffer: 32 * 1024 * 1024 });
    tests.exitCode = r.status;
    tests.stdoutTail = (r.stdout || '').slice(-4000);
    tests.stderrTail = (r.stderr || '').slice(-4000);
    if (r.status !== 0) add('P0', 'tests.cmd', '完整游戏测试命令', 'FAIL', `默认 runner ${tests.cmd} 退出码 ${r.status ?? 'null'}`, [tests.stderrTail.trim().slice(-500)]);
  }
}
if (safeExists(path.join(opts.root, 'prototype', 'test-engine.js'))) tests.legacyTest = true;
if (!tests.reportExists) {
  // 也检查若干替代路径
  for (const rel of ['test-results/full-game.json', 'tests/full-game-test-results.json', 'reports/test-results.json']) {
    const fp = path.join(opts.root, rel);
    if (safeExists(fp)) { tests.reportPath = fp; tests.reportExists = true; break; }
  }
}
if (!tests.reportExists) {
  add('P0', 'tests.report', '结构化测试报告', 'FAIL', `未找到 ${relNorm(path.relative(opts.root, opts.testReport))}（可用 --test-report 指定；报告须含 engine/full-data/ui-smoke 三套件与 coverage；现有 ${tests.legacyTest ? 'prototype/test-engine.js（VS-0 旧测试，不计入完整验收）' : '无测试文件'}）`);
} else {
  const parsed = readJson(tests.reportPath);
  if (!parsed.ok) add('P0', 'tests.report', '结构化测试报告', 'FAIL', `${relNorm(path.relative(opts.root, tests.reportPath))}: ${parsed.error}`);
  else {
    const rep = parsed.data;
    tests.report = rep;
    const suiteList = [];
    if (Array.isArray(rep.suites)) suiteList.push(...rep.suites);
    else if (rep.suites && typeof rep.suites === 'object') for (const [k, v] of Object.entries(rep.suites)) suiteList.push({ name: k, ...(v && typeof v === 'object' ? v : {}) });
    if (Array.isArray(rep.results)) suiteList.push(...rep.results);
    const normName = (n) => String(n || '').toLowerCase().replace(/[_\s]+/g, '-');
    for (const s of suiteList) {
      if (!s || typeof s !== 'object') continue;
      const name = normName(s.name || s.suite || s.id);
      tests.suites[name] = s;
    }
    const requiredSuites = [
      ['engine', ['engine']],
      ['full-data', ['full-data', 'data']],
      ['ui-smoke', ['ui-smoke', 'uismoke']],
    ];
    const reportGaps = [];
    const topTotal = Number(rep.total ?? rep.tests ?? NaN);
    const topFailed = Number(rep.failed ?? NaN);
    if (Number.isFinite(topTotal) && topTotal <= 0) reportGaps.push('报告 total <= 0');
    if (Number.isFinite(topFailed) && topFailed > 0) reportGaps.push(`报告 failed=${topFailed}`);
    if (!Number.isFinite(topTotal) && !suiteList.length) reportGaps.push('报告缺少 total/passed/failed 或 suites');
    for (const [label, aliases] of requiredSuites) {
      const foundKey = aliases.map(normName).find((k) => tests.suites[k]);
      if (!foundKey) { tests.missingSuites.push(label); reportGaps.push(`缺少必需套件：${label}`); continue; }
      const s = tests.suites[foundKey];
      const total = Number(s.total ?? s.count ?? NaN);
      const failed = Number(s.failed ?? NaN);
      if (!Number.isFinite(total) || total <= 0) reportGaps.push(`套件 ${label} total 无效/为 0`);
      if (Number.isFinite(failed) && failed > 0) reportGaps.push(`套件 ${label} failed=${failed}`);
      if (!Number.isFinite(failed) && Number.isFinite(total) && Number.isFinite(Number(s.passed)) && Number(s.passed) < total) reportGaps.push(`套件 ${label} passed<total`);
    }
    if (reportGaps.length) add('P0', 'tests.report', '结构化测试报告', 'FAIL', `${relNorm(path.relative(opts.root, tests.reportPath))} 未通过`, reportGaps);
    else add('P0', 'tests.report', '结构化测试报告', 'PASS', `engine / full-data / ui-smoke 三套件全部通过（total=${topTotal || 'see suites'}）`);

    // coverage
    const cov = rep.coverage || rep.objectCoverage || (tests.suites['ui-smoke']?.coverage) || (tests.suites['ui-smoke']?.objectCoverage) || (tests.suites['ui-smoke']?.objects) || null;
    if (!cov || typeof cov !== 'object') {
      tests.missingCoverage.push('报告缺少 coverage/objectCoverage（需证明 146 动物/47 建筑等全部对象可查看/筛选/操作）');
      add('P1', 'tests.coverage', '全对象覆盖证明', 'FAIL', '测试报告未提供 coverage/objectCoverage，无法证明所有对象可查看/筛选/操作', tests.missingCoverage);
    } else {
      const covAliases = {
        animals: ['animals', 'animalsCount', 'species'],
        buildings: ['buildings', 'buildingsCount'],
        staff: ['staff', 'jobs', 'roles'],
        guests: ['guests', 'visitors', 'visitorGroups'],
        incidents: ['incidents', 'accidents'],
        equipment: ['equipment', 'devices'],
        rsvModules: ['rsvModules', 'rsv'],
        cpCertifications: ['cpCertifications', 'certifications'],
        inventory: ['inventory', 'inventoryItems', 'items'],
        goods: ['goods', 'themeGoods'],
        experiences: ['experiences'],
        donations: ['donations'],
        researchLines: ['researchLines', 'research'],
        projects: ['projects', 'conservationProjects'],
        weeklyGoals: ['weeklyGoals', 'wg'],
      };
      const covGaps = [];
      for (const [cat, exp] of Object.entries(EXPECTED)) {
        const keys = covAliases[cat] || [cat];
        const k = keys.find((kk) => Object.prototype.hasOwnProperty.call(cov, kk));
        if (!k) { covGaps.push(`coverage 缺 ${cat}`); continue; }
        const v = cov[k];
        const n = Array.isArray(v) ? v.length : Number(v);
        if (!Number.isFinite(n) || n < exp) covGaps.push(`coverage.${cat}=${Array.isArray(v) ? v.length : v} < ${exp}`);
      }
      if (covGaps.length) add('P1', 'tests.coverage', '全对象覆盖证明', 'FAIL', `${covGaps.length} 项覆盖不足/缺失`, covGaps);
      else add('P1', 'tests.coverage', '全对象覆盖证明', 'PASS', 'coverage 覆盖全部 15 类对象且达到 final 计数');
    }
  }
}
if (!tests.ran && tests.legacyTest) add('P2', 'tests.legacy', '旧 VS-0 测试提示', 'INFO', '发现 prototype/test-engine.js（VS-0 旧测试）；不作为完整游戏验收，完整交付需 tests/full/run-all.mjs 或 --test-cmd + 结构化报告');

// ---------- 汇总 ----------
const fails = checks.filter((c) => c.status === 'FAIL');
const critical = fails.filter((c) => c.level === 'P0');
const required = fails.filter((c) => c.level === 'P1');
const warnings = checks.filter((c) => c.status === 'WARN' || c.level === 'P2');
const pass = critical.length === 0 && required.length === 0;
const summary = {
  result: pass ? 'PASS' : 'FAIL',
  root: opts.root,
  dataDir: relNorm(path.relative(opts.root, opts.data)),
  assetsDir: relNorm(path.relative(opts.root, opts.assets)),
  entry: code.entry,
  p0Fail: critical.length,
  p1Fail: required.length,
  p2Warn: warnings.length,
  checks: checks.length,
  dataCounts: data.counts,
  expected: EXPECTED,
  missing: {
    dataDir: !data.exists,
    dataCounts: Object.entries(EXPECTED).filter(([k, v]) => data.exists && (data.counts[k] || 0) !== v).map(([k, v]) => `${k}: ${data.counts[k] || 0}/${v}`),
    animalsMissing: assets.animalMissing.length,
    buildingsMissing: assets.buildingMissing.length,
    manifestFilesMissing: assets.manifestMissing.length,
    uiIconMissing: assets.ui.missing.length,
    uiIconsSymbols: assets.ui.symbols,
    uiIconsFilesChecked: assets.ui.filesChecked,
    patternsFound: assets.patternsFound.length,
    badgesFound: assets.badgesFound.length,
    testsReport: !tests.reportExists,
  },
};

if (opts.json) {
  console.log(JSON.stringify({ summary, checks, data: { dir: data.dir, files: data.files, jsonErrors: data.jsonErrors, counts: data.counts, expected: EXPECTED, fieldGaps: data.fieldGaps, anchorMismatches: data.anchorMismatches, idGaps: data.idGaps }, assets: { dir: assets.dir, missing: { animals: assets.animalMissing.slice(0, 200), buildings: assets.buildingMissing.slice(0, 200), manifest: assets.manifestMissing.slice(0, 200), ui: assets.ui.missing, patterns: assets.patternsFound, patternMissing: assets.patternsMissing, patternInvalid: assets.patternsInvalid, badgeMissing: assets.badgesMissing, badgeInvalid: assets.badgesInvalid }, uiSymbols: assets.ui.symbols, uiFilesChecked: assets.ui.filesChecked, patternsFound: assets.patternsFound, badgesFound: assets.badgesFound, mapSources: assets.mapSources }, code: { entry: code.entry, refs: code.refs, missingRefs: code.missingRefs, externalUrls: code.externalUrls, keywords: code.keywords, save: code.save, css: code.css }, tests: { reportPath: tests.reportPath, reportExists: tests.reportExists, ran: tests.ran, cmd: tests.cmd, exitCode: tests.exitCode, missingSuites: tests.missingSuites, missingCoverage: tests.missingCoverage } }, null, 2));
  process.exit(pass ? 0 : 1);
}

const line = '────────────────────────────────────────────────────────────';
console.log(`《动物园派对》完整游戏自动审计  ${new Date().toLocaleString('zh-CN', { hour12: false })}`);
console.log(`根目录：${opts.root}`);
console.log(`数据：${summary.dataDir}  |  资产：${summary.assetsDir}  |  入口：${code.entry || '未找到'}  |  测试报告：${relNorm(path.relative(opts.root, tests.reportPath))}`);
console.log(line);
const PREFIX = { P0: 'P0', P1: 'P1', P2: 'P2' };
let lastSection = '';
const sectionOf = (id) => id.startsWith('data.') ? '一、数据完整性' : id.startsWith('assets.') ? '二、美术资产覆盖' : id.startsWith('code.') ? '三、入口与核心循环' : id.startsWith('tests.') ? '四、自动测试' : '其他';
for (const c of checks) {
  const sec = sectionOf(c.id);
  if (sec !== lastSection) { console.log(`\n【${sec}】`); lastSection = sec; }
  const status = c.status === 'PASS' ? 'PASS' : c.status === 'FAIL' ? `FAIL` : c.status;
  console.log(`[${status} ${PREFIX[c.level] || c.level}] ${c.title}  —  ${c.detail}`);
  if (c.gaps && c.gaps.length && c.status !== 'PASS') {
    for (const g of trunc(c.gaps, opts.maxList)) console.log(`    · ${g}`);
  }
}

// 精简缺口速览（只列未通过项）
console.log('\n' + line);
if (!pass) {
  console.log('缺口速览（未通过项）：');
  for (const c of [...critical, ...required]) {
    console.log(`- [${c.level}] ${c.title}: ${c.detail}`);
    if (c.gaps.length) console.log(`  ${trunc(c.gaps, 6).join('；')}`);
  }
  console.log(`\n缺失计数：动物缺 ${assets.animalMissing.length}，建筑缺 ${assets.buildingMissing.length}，manifest 缺 ${assets.manifestMissing.length}，UI 图标缺尺寸/文件 ${assets.ui.missing.length} 项（${assets.ui.symbols} symbols / ${assets.ui.filesChecked} 文件），图案 ${assets.patternsFound.length}/${MIN_PATTERNS}，徽章/边框 ${assets.badgesFound.length}，测试报告${tests.reportExists ? '存在' : '缺失'}`);
}
console.log(`\n结果：${pass ? 'PASS' : 'FAIL'}  （P0 失败 ${critical.length} 项 / P1 失败 ${required.length} 项 / P2 提示 ${warnings.length} 项）`);
if (pass) console.log('完整游戏满足当前自动审计门槛；UI 手感/可玩性仍需按验收文档做人工/试玩确认。');
else console.log('请按上列缺口补齐后重跑：node tools/audit-full-game.mjs（可用 --json 输出机器结果）。');
process.exit(pass ? 0 : 1);

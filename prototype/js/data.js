/* 动物园派对 · 基础数据（全量扩展见 catalog.js）
 * 数值来源：docs/design/final/03/04/05/06/08/10/11（LT2.4）
 * 此文件提供基础对象；全量 146 动物/47 建筑等由 catalog.js 合并。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooData = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SAVE_FORMAT = 'zoo-party-vs0-save';
  const SAVE_VERSION = 1;
  const GAME_VERSION = '全量完整版 · 基于 LT2.4 (2026-12-22)';

  const GRID_W = 8;
  const GRID_H = 8;
  const ENTRY_SELF_SERVICE_CAP = 30;
  const OPEN_START = 9 * 60;   // 09:00
  const OPEN_END = 18 * 60;    // 18:00

  const COLORS_NOTE = '自然手账：纸 #F5F0E3 / 卡 #FFFDF7 / 墨绿 #21382F / 琥珀 #9A5B12 / 湖蓝 #1F6B78 / 绿 #2E6B4F / 红 #A12B25 / 紫 #6A4C93';

  // 建筑（基础集；全量扩展由 catalog.js 合并）
  const BUILDINGS = {
    bld_stone_path: {
      id: 'bld_stone_path', name: '石板路', cat: 'road', icon: '🛣️', image: null,
      w: 1, h: 1, cost: 10, buildMin: 0, maint: 0, roadCap: 25,
      capacityText: '通行 25 人/日/格', desc: '基础道路。新路必须紧邻已连通道路。', canRotate: false
    },
    bld_avenue: {
      id: 'bld_avenue', name: '林荫大道', cat: 'road', icon: '🌳', image: 'bld_avenue.png',
      w: 1, h: 1, cost: 30, buildMin: 0, maint: 0, roadCap: 45, scenery: 1,
      capacityText: '通行 45 人/日/格 · 景观 1', desc: '建在石板路上=原位升级为林荫（30G）；入口首格是主路拥堵瓶颈。', canRotate: false
    },
    bld_hab_small: {
      id: 'bld_hab_small', name: '小型栖地', cat: 'land', exhibitType: 'land', icon: '🏠', image: 'bld_hab_small.png',
      w: 2, h: 2, cost: 120, buildMin: 240, maint: 3, capacity: 2, view: 60,
      capacityText: '容纳 2 只 · 观展 60 人/日', desc: '适合羊驼（2–4只成群更佳）。需 4-邻有道路；羊驼需 4-邻有景观（林荫/花坛/遮阳）。', canRotate: false
    },
    bld_hab_medium: {
      id: 'bld_hab_medium', name: '中型栖地', cat: 'land', exhibitType: 'land', icon: '🏞️', image: 'bld_hab_medium.png',
      w: 2, h: 3, cost: 260, buildMin: 240, maint: 6, capacity: 4, view: 110,
      capacityText: '容纳 4 只 · 观展 110 人/日', desc: '更宽敞的陆生栖地，可养 4 只羊驼。', canRotate: true
    },
    bld_aq_fw_school: {
      id: 'bld_aq_fw_school', name: '淡水鱼群缸', cat: 'aquarium', exhibitType: 'aquarium', icon: '🐠', image: 'bld_aq_fw_school.png',
      w: 2, h: 2, cost: 180, buildMin: 240, maint: 5, capacity: 5, view: 80,
      capacityText: '容纳 5 群 · 观展 80 人/日', desc: '适合孔雀鱼（1 群 8 尾，1–5 群）。水族员照护。', canRotate: false
    },
    bld_ex_insect: {
      id: 'bld_ex_insect', name: '昆虫展箱', cat: 'exhibit', exhibitType: 'exhibit', icon: '🔬', image: 'bld_ex_insect.png',
      w: 2, h: 1, cost: 130, buildMin: 240, maint: 4, capacity: 2, slots: 4, view: 70,
      capacityText: '展箱位 4 · 容纳 2 群 · 观展 70 人/日', desc: '适合竹节虫（1 群 5 只，1–2 群）。展箱员照护。', canRotate: true
    },
    bld_snack: {
      id: 'bld_snack', name: '餐饮店', cat: 'facility', service: 'food', icon: '🍱', image: 'bld_snack.png',
      w: 2, h: 1, cost: 90, buildMin: 240, maint: 4, capacity: 60, price: 15, unitCost: 8,
      capacityText: '服务 60 人/日 · 客单 15G（成本 8G）', desc: '游客消费链第一站：餐/休优先。需清洁工维持卫生。', canRotate: true
    },
    bld_gift: {
      id: 'bld_gift', name: '纪念品店', cat: 'facility', service: 'retail', icon: '🛍️', image: 'bld_gift.png',
      w: 2, h: 1, cost: 110, buildMin: 240, maint: 4, capacity: 40, price: 22, unitCost: 11,
      capacityText: '服务 40 人/日 · 基础礼 22G（成本 11G）', desc: '用于完整体验零售消费链的可选建筑（原 7 必需建筑之外）。', canRotate: true
    },
    bld_restroom: {
      id: 'bld_restroom', name: '洗手间', cat: 'facility', service: 'wc', icon: '🚻', image: 'bld_restroom.png',
      w: 1, h: 1, cost: 60, buildMin: 240, maint: 3, capacity: 80,
      capacityText: '卫生容量 80 人/日', desc: '影响卫生满足率与餐饮卫生风险。', canRotate: false
    },
    bld_shade: {
      id: 'bld_shade', name: '遮阳棚', cat: 'landscape', icon: '⛱️', image: 'bld_shade.png',
      w: 1, h: 1, cost: 20, buildMin: 0, maint: 0, scenery: 2, restCap: 30,
      capacityText: '景观 2 · 休憩 30 人/日', desc: '4-邻可为栖地提供环境景观；游客可休憩。', canRotate: false
    },
    bld_flowerbed: {
      id: 'bld_flowerbed', name: '花坛', cat: 'landscape', icon: '🌼', image: 'bld_flowerbed.png',
      w: 1, h: 1, cost: 15, buildMin: 0, maint: 0, scenery: 2,
      capacityText: '景观 2', desc: '4-邻可为栖地提供环境景观。', canRotate: false
    }
  };

  const BUILD_ORDER = [
    'bld_hab_small', 'bld_hab_medium', 'bld_aq_fw_school', 'bld_ex_insect',
    'bld_snack', 'bld_gift', 'bld_restroom', 'bld_shade', 'bld_flowerbed',
    'bld_stone_path', 'bld_avenue'
  ];

  const BUILD_CATEGORIES = [
    { id: 'land', name: '栖地', icon: '🏠' },
    { id: 'aquarium', name: '水族', icon: '🐠' },
    { id: 'exhibit', name: '小展', icon: '🔬' },
    { id: 'facility', name: '设施', icon: '🍱' },
    { id: 'landscape', name: '景观', icon: '🌼' },
    { id: 'road', name: '道路', icon: '🛣️' }
  ];

  // 岗位（基础岗位；全量 11 岗由 catalog.js 合并）
  const STAFF_ROLES = {
    wrk_keeper: {
      id: 'wrk_keeper', name: '饲养员', icon: '🧑‍🌾', wage: 45, wu: 8, cover: 3,
      duty: '陆生栖地照护', desc: '每个有动物的陆生栖地需 2+⌈成年单位/4⌉ 工时（2羊驼=3工时）；每人覆盖最多 3 座栖地、8 工时/日。'
    },
    wrk_aquarist: {
      id: 'wrk_aquarist', name: '水族员', icon: '🐟', wage: 60, wu: 8, cover: 4,
      duty: '水族缸照护', desc: '每个有动物的水族缸需 2+⌈责任群/4⌉ 工时（1缸=3工时）；每人覆盖最多 4 缸、8 工时/日。'
    },
    wrk_exhibitry: {
      id: 'wrk_exhibitry', name: '展箱员', icon: '🔬', wage: 45, wu: 8, cover: 6,
      duty: '昆虫/小展照护', desc: '每个有动物的展箱需 2+⌈责任群/4⌉ 工时（1箱=3工时）；每人覆盖最多 6 展箱、8 工时/日。'
    },
    wrk_cleaner: {
      id: 'wrk_cleaner', name: '清洁工', icon: '🧹', wage: 30, wu: 8, capacity: 12,
      duty: '卫生与接收', desc: '每人承担 12 卫生负荷（道路/动物展位/功能设施）。缺清洁工会拉低卫生满足率、提高餐饮事故风险，并无法接收到园动物。'
    },
    wrk_vet: {
      id: 'wrk_vet', name: '兽医', icon: '🩺', wage: 60, wu: 8, cover: 4,
      duty: '医疗巡检', desc: '每个有动物的展馆每日巡检 1 工时，最多覆盖 4 馆；缺兽医会降低福利并提高风险。到园动物接收需要清洁工或兽医。'
    }
  };

  const STAFF_ORDER = ['wrk_keeper', 'wrk_aquarist', 'wrk_exhibitry', 'wrk_cleaner', 'wrk_vet'];

  const STAFF_NAMES = {
    wrk_keeper: ['小林', '阿禾', '青姐', '老周', '小满', '谷雨'],
    wrk_aquarist: ['阿澜', '海生', '小汐', '清波', '蓝姐', '潮生'],
    wrk_exhibitry: ['阿叶', '小虫', '竹青', '阿森', '叶芽', '林间'],
    wrk_cleaner: ['霞姐', '阿明', '小净', '兰姨', '阿扫', '小清'],
    wrk_vet: ['陈医生', '林医生', '白大夫', '苏医生', '何医生', '方医生']
  };

  // 物种（基础三物种；全量 146 种由 catalog.js 合并；P1 兜底价 = 卡价 ×0.95 取整；运输 25+5×交易单位）
  const SPECIES = {
    ani_alpaca: {
      id: 'ani_alpaca', name: '羊驼', en: 'Alpaca', icon: '🦙', image: 'alpaca.png',
      price: 160, fallbackPrice: 152, daily: 8, attraction: 3,
      exhibitType: 'land', unitLabel: '只', unitKind: 'individual', qtyPerUnit: 1,
      groupMin: 2, groupMax: 4, maxDaily: 2, displayQty: '2 只',
      specialDaily: 0, specialLabel: null,
      desc: '最便宜、最稳的开学招牌。成群才良好（<2 只时吸引×0.7）；需 4-邻景观（林荫/花坛/遮阳）否则福利下降。',
      requirements: '需要一座连通且完工的栖地（小型容2 / 中型容4），并有饲养员、兽医在岗。'
    },
    ani_aq_guppy: {
      id: 'ani_aq_guppy', name: '孔雀鱼', en: 'Guppy', icon: '🐟', image: 'guppy_group.png',
      price: 80, fallbackPrice: 76, daily: 4, attraction: 2,
      exhibitType: 'aquarium', unitLabel: '群(8尾)', unitKind: 'group', qtyPerUnit: 8,
      groupMin: 1, groupMax: 5, maxDaily: 2, displayQty: '1 群',
      specialDaily: 6, specialLabel: '水质剂约 6G/日',
      desc: '最低成本的活体色彩群。1 群 8 尾，单群吸引 2；需要水族员照护，日耗水质剂约 6G/日（按日直接计费；库存可在资料库采购）。',
      requirements: '需要一座连通且完工的淡水鱼群缸（容5群），并有水族员、兽医在岗。'
    },
    ani_ex_stick: {
      id: 'ani_ex_stick', name: '巨棘竹节虫', en: 'Giant Spiny Stick Insect', icon: '🪴', image: 'stick_insect_group.png',
      price: 120, fallbackPrice: 114, daily: 8, attraction: 3,
      exhibitType: 'exhibit', unitLabel: '群(5只)', unitKind: 'group', qtyPerUnit: 5,
      groupMin: 1, groupMax: 2, maxDaily: 2, displayQty: '1 群',
      specialDaily: 3, specialLabel: '新鲜叶片约 3G/日',
      desc: '低成本拟态小展，适合入门。1 群 5 只，吸引 3；需要展箱员照护，日耗叶片约 3G/日（按日直接计费）。',
      requirements: '需要一座连通且完工的昆虫展箱（容2群），并有展箱员、兽医在岗。'
    }
  };

  const SPECIES_ORDER = ['ani_alpaca', 'ani_aq_guppy', 'ani_ex_stick'];

  // 六客群（04）：份额/钱包(含票)/时间格/餐率/普通礼率/愿望物种
  const GUEST_GROUPS = [
    { id: 'vst_family', name: '家庭客', icon: '👨‍👩‍👧', share: 0.30, wallet: 65, slots: 6, foodRate: 0.70, giftRate: 0.60, wish: 'ani_alpaca' },
    { id: 'vst_study', name: '研学客', icon: '🎒', share: 0.18, wallet: 50, slots: 5, foodRate: 0.50, giftRate: 0.30, wish: 'ani_ex_stick' },
    { id: 'vst_social', name: '社交客', icon: '📸', share: 0.22, wallet: 70, slots: 5, foodRate: 0.60, giftRate: 0.55, wish: 'ani_alpaca' },
    { id: 'vst_photo', name: '摄影客', icon: '📷', share: 0.12, wallet: 85, slots: 7, foodRate: 0.30, giftRate: 0.50, wish: 'ani_aq_guppy' },
    { id: 'vst_local', name: '本地客', icon: '🏠', share: 0.10, wallet: 45, slots: 4, foodRate: 0.50, giftRate: 0.20, wish: 'ani_alpaca' },
    { id: 'vst_senior', name: '长者客', icon: '👴', share: 0.08, wallet: 50, slots: 4, foodRate: 0.40, giftRate: 0.20, wish: 'ani_alpaca' }
  ];

  // 推荐开局蓝图（08 §1）：铺路8格80 + 首格改林荫30 + WC60 + 餐饮90 + 遮阳20 + 花坛15 = 295G
  const BLUEPRINT = {
    totalCost: 295,
    existingFreeRoad: { x: 1, y: 1 },
    newStoneRoads: [
      { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 1, y: 4 }, { x: 1, y: 5 }, { x: 1, y: 6 },
      { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }
    ],
    avenueUpgrade: { x: 1, y: 1 },
    buildings: [
      { id: 'bld_restroom', x: 2, y: 2, rot: 0 },
      { id: 'bld_snack', x: 3, y: 2, rot: 0 },
      { id: 'bld_shade', x: 2, y: 3, rot: 0 },
      { id: 'bld_flowerbed', x: 2, y: 4, rot: 0 }
    ],
    staff: { wrk_keeper: 1, wrk_vet: 1, wrk_cleaner: 2 },
    staffDailyWage: 165
  };

  // 本机观察本（观察本目标；全量 12 项目标由 catalog.js 合并）
  const WEEKLY_GOALS = [
    {
      id: 'WG-12', name: '图鉴新知', icon: '🔎', target: 1,
      text: '本周让至少 1 个新物种在连通展区中合格展示',
      next: '建好展馆并买动物，等待运送到园入馆。',
      reward: '口碑 +2 · 贴纸 · 0现金 0保育点'
    },
    {
      id: 'WG-04', name: '安心栖地', icon: '❤️', target: 3,
      text: '全园在展动物福利最低值 ≥70，连续保持 3 个经营日',
      next: '确保饲养员/水族员/展箱员、兽医到位，栖地 4-邻有景观。',
      reward: '口碑 +2 · 贴纸 · 0现金 0保育点'
    },
    {
      id: 'WG-01', name: '口碑长红', icon: '📣', target: 75,
      text: '任一经营日全园游客平均满意度 ≥75',
      next: '先看游客小票找扣分项：补餐饮/遮阳/洗手间或调低票价。',
      reward: '口碑 +2 · 贴纸 · 0现金 0保育点'
    }
  ];

  // 资产引用（相对 prototype/index.html → ../assets/pixel/；缺失时降级）
  const ASSET_BASE = '../assets/pixel/';
  const ICONS = {
    cash: { file: 'icon_cash.png', emoji: '💰', alt: '现金' },
    guest: { file: 'icon_guest.png', emoji: '👥', alt: '游客' },
    rep: { file: 'icon_rep.png', emoji: '📣', alt: '口碑' },
    welfare: { file: 'icon_welfare.png', emoji: '❤️', alt: '福利' },
    leaf: { file: 'icon_leaf.png', emoji: '🌿', alt: '保育点' },
    warning: { file: 'icon_warning.png', emoji: '⚠️', alt: '预警' },
    ticket: { file: 'icon_ticket.png', emoji: '🎫', alt: '门票' },
    time: { file: 'icon_time.png', emoji: '⏱️', alt: '时间' }
  };

  const INCIDENT_FOODPOISON = {
    id: 'inc_foodpoison', name: '食物中毒', severity: 'III', icon: '🍱',
    p0: 0.04, baseLoss: 60, orderPenalty: 10, repLoss: 4, cooldownDays: 7,
    options: [
      { key: 'A', name: '停业消毒+食材封存', fee: 20, requires: 'cleaner', effect: '取消停用，挂接 240 模拟分钟清洁/消毒任务，验收后恢复（不早于 t+240）' },
      { key: 'B', name: '医务室救治+后厨复检', fee: 10, requires: 'firstaid', effect: '需已建且生效的医务室（本版未开放医务室）；取消停用并挂接 240 分钟修复' },
      { key: 'C', name: '停业整顿', fee: 0, requires: null, effect: '停用 1 个营业日（至 t+1440 模拟分钟）后恢复' }
    ],
    defaultText: '不处理/默认：涉事餐饮店停用 2 个营业日（至 t+2880 模拟分钟）后恢复。'
  };

  // 玩家可见图标/Emoji 编码（11 §2.4）
  const CAT_ICON = {
    land: '🏠', aquarium: '🐠', exhibit: '🔬', facility: '🍱', landscape: '🌼', road: '🛣️'
  };

  return {
    SAVE_FORMAT, SAVE_VERSION, GAME_VERSION,
    GRID_W, GRID_H, ENTRY_SELF_SERVICE_CAP, OPEN_START, OPEN_END,
    COLORS_NOTE,
    BUILDINGS, BUILD_ORDER, BUILD_CATEGORIES,
    STAFF_ROLES, STAFF_ORDER, STAFF_NAMES,
    SPECIES, SPECIES_ORDER,
    GUEST_GROUPS,
    BLUEPRINT, WEEKLY_GOALS,
    ASSET_BASE, ICONS, INCIDENT_FOODPOISON, CAT_ICON
  };
});

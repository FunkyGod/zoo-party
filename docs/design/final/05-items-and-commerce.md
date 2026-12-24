# 设备、经营库存、商品、体验与捐赠

LT2.4 · 2026-12-22。现行系统按[完整GDD](01-game-design-and-management-strategy.md)（LT2.4）、[参数契约](00-parameter-contract.md)、[移动端图文经营策略](10-mobile-game-strategy.md)与[手机端 UI/文案规范](11-mobile-ui-and-copy-guide.md)统一；以下为同版本逐对象快照（设备13+科研模块4、经营库存20+珍稀成品1、主题商品11、体验11、捐赠9、CP认证3计数与冻结价格不变），所有日价/日量是1440分钟等价，容量以540开放分钟等价，非手动回合。

## 永久设备13

### equip_camera_trap

监测相机；60；珍稀/羞怯动物监测：1 台使 `inc2_rare_theft` 概率 ×0.7；**2 台合计 ×0.55**（金丝猴/穿山甲等清单需×2）；`inc2_rare_stress` 监测到位；不改变 W；全部 R4/R5 珍稀及大型鸟猛禽/水族旗舰；**2 台/对象**（第3台无效，不要求购买无效第3台）；未装不影响生存；拆/停用则修正失效，恢复自动恢复；`bld_quarantine` 已建或 Day≥8

### equip_cool_pad

降温垫；60；热应激防护：`inc2_rare_stress` 中“高温/拥挤”修正 ×0.8；02 未定义普通高温日 W 项，不另设额外 W 惩罚；`ani_giant_panda`、`ani_golden_monkey`、`ani_av_ibis`、`ani_snow_leopard`（降温）、`ani_redpanda`、`ani_alpaca`、`ani_elephant`、`ani_giraffe`、`ani_av_eagleowl`、`ani_av_vulture`等热敏感物种；2 台/栖地（叠加至 ×0.7；第3台无效）；未装 → 高温/应激修正不生效；Day≥5 或 Rep≥45

### equip_nest_box

巢箱/恒温箱；80；繁育/育幼前置：有巢箱才满足珍稀/普通鸟类/哺乳育幼条件；提供登记巢位/保温功能，不增加物理槽位，不引入隐藏成活骰子；`ani_av_ibis`、`ani_macaw`（`ani_macaw`）、`ani_av_crane`、`ani_av_stork`、`ani_giant_panda`、`ani_golden_monkey`、`ani_chinese_pangolin`；2 个/稀有鸟类栖地（朱鹮链固定×2）；育幼室内 1 个/槽；未装 → 仅繁育/育幼失效，不影响治疗选项；Day≥4 或 `bld_rare_nursery` 建成

### equip_water_filter

过滤机；70；WQ 必需支持项之一：至少 1 台使 WQ 支持满足“过滤器”项（缺装则 状态检查 WQ 缺该支持项）；**第2台仅作事故/故障冗余**，不额外改变 WQ 单步更新、不降低水质剂整数剂量；对 `inc_aq_water_quality`/`inc_aq_filter_fail` 缓冲按 06；最多 2 台/对象；全部 `bld_aq_*` 水族缸、`bld_pool_large` 深水池（1–2台/池）；所有 WQ 缸（含 `ani_aq_chinese_sturgeon`）均至少 1 台即满足 WQ 硬条件，1 台高负荷≥9 只显示 WFIL 黄灯“无冗余”，补第 2 台转绿；`ani_aq_octopus`/海马/水母/海龙 至少 ×1；2 台/对象；未装/停用/故障 → WQ 支持缺过滤器项；停用或故障按 06 事件；过滤器不免水质剂整数剂量；初始（`bld_aq_fw_school` 或 `bld_aq_tank_l` 连通；`bld_pool_large` 建成）

### equip_incubator

孵化箱；90；珍稀/育种孵化：`ani_aq_chinese_sturgeon` 保育科研前置；提供合规卵孵化功能，不额外增加真实物理槽位；普通爬行卵孵化可用；`ani_aq_chinese_sturgeon`、`ani_av_ibis`（备选）、爬行/两栖卵（`ani_ex_*` 可繁育者）、`bld_rare_nursery`；1 台/稀有栖地/育幼室；未装 → 不能孵化/育幼加成；不影响成体展示；Day≥6 或 Rep≥48

### equip_uvb_lamp

UVB/晒灯；45；爬行/两栖温区+UVB：满足 ex-dry/ex-rain 温光条件；`inc_ex_thermal` 概率 ×0.7；缺灯时爬行动物 W−8；`ani_ex_leogecko`、`ani_ex_daygecko`、`ani_ex_crestedgecko`、`ani_ex_bearded`、`ani_ex_chameleon`、`ani_ex_waterdragon`、`ani_ex_skink`、`ani_ex_startortoise`、`ani_ex_poisondart`、`ani_ex_redtreefrog`；1 盏/展箱（第2盏不叠加）；未装→温光不满足、W−8、事故风险升；Day≥3 或 `bld_ex_terrarium` 连通

### equip_chiller

冷水机；180；冷水物种温控：保持凉爽；无冷水机时高温/停电 `inc_ex_thermal` 风险 ×1.5、W−10；`ani_ex_axolotl`、`ani_ex_hellbender`、`ani_giant_salamander`、`ani_aq_sturgeon`、`ani_aq_paddlefish`（耐低温大型鲟）、`ani_aq_jellyfish`（水温稳定）；1 台/缸；未装/停用 → 温控失效（06 `inc_ex_thermal`/`inc_utility`）；Day≥6 或 Rep≥50

### equip_mist_system

喷雾加湿；80；降低 `inc_ex_mite`/`inc_ex_butterfly_crash`（×0.8）；非 AIR 支持项（02：AIR 仅需岗位+维护已付，建筑自带通风，无空气耗材/设备），不改变 AIR 单步更新；`bld_ex_paludarium`、`bld_ex_butterfly`、雨林展箱（`ex-rain`）、`ani_ex_leaf`、`ani_ex_chameleon`、`ani_ex_poisondart`、`ani_ex_redtreefrog`；1 套/展箱或温室；未装/停用→无加湿/事故修正；不影响 AIR 支持判定；Day≥4 或 `bld_ex_butterfly` 连通

### equip_backup_pump

备用电池泵；120；停电/过滤故障时维持 1 个时段增氧（避免 `inc_aq_fishkill` 立即升级），无需额外耗材；每次触发后需次日重置（准备阶段免费复位）；全部水族缸（尤其 `ani_aq_octopus`、海马、海龙、水母、鲨/鲼/海龟/中华鲟）；1 台/缸；未装→停电即时按 06 `inc_utility` 处理；停用失效；Day≥5 或 Rep≥45

### equip_salinity_monitor

盐度监测仪；70；`inc_aq_salinity` 概率 ×0.7；SAL 偏离预警（即时状态检查提示）；非 SAL 必需支持项（02：SAL 支持=岗位有效+足量剂量），不改变 SAL 单步更新；全部海水/河口缸（含 `ani_manatee`、`ani_dugong`、`ani_horseshoe_crab`、海龟）；1 台/缸；未装→无预警/修正；初始（`bld_aq_reef` 连通）

### equip_venom_kit

防蜇/防咬安全套件；60；游客/员工蜇咬事故 `inc_aq_sting`/`inc_ex_visitor_bite` 的现金损失与秩序扣分 ×0.7；提供急救说明牌（不消灭事故）；`ani_aq_lionfish`、`ani_aq_jellyfish`、`ani_ex_scorpion`、`ani_ex_tarantula`、`ani_goliath_birdeater`、`ani_ex_poisondart`（仅防接触，不模拟中毒）；1 套/展箱或触摸缸；未装→无减免；停用失效；Day≥5 或 Rep≥45

### equip_ant_formicarium

蚂蚁观察巢；90；切叶蚁群落必需展示模块（无则不能展示）；非 AIR 支持项（不改变 AIR 单步更新），缺装按 06 `inc_ex_escape` 风险；`ani_ex_antcolony`；1 个/群落；未装→不可展示/`inc_ex_escape` 风险；Rep≥46 或 Day≥6 + `bld_ex_insect` Lv2

### equip_host_plant

蝴蝶寄主植物带；100；蝴蝶温室必需：满足蝴蝶繁育/羽化条件；`inc_ex_butterfly_crash` 概率 ×0.8；`ani_ex_monarch`（乳草）、`ani_ex_morpho`、`ani_ex_owlbutterfly`；`bld_ex_butterfly`；1 套/蝴蝶温室；未装→不能繁育且 crash 风险升；`bld_ex_butterfly` 连通

## 保护区科研模块4（rsv_*，独立于园内永久设备13）

> LT2.3新增。`rsv_*` 只用于野生动物保护区外业/拍摄，不占园区地图格、不混入 `equip_*` 园内永久设备（与园内防盗猎 `equip_camera_trap` 为不同对象）；不改变园内WQ/SAL单步与日剂量。造价一次付；升级240模拟分钟；维护按1440分责任；衰减模块每经营日−1，保养1WU/座+15封100；无日常耗材。外业/摄影完整评分、冷却与奖励以 `final/10-mobile-game-strategy.md` 为唯一规则源。

### rsv_outpost_station

研究前哨站（**全园最多1座**，不叠加；重复购买按钮禁用）；Lv1/2/3造价150/280/480G；升级240模拟分钟；维护4/6/9 G/1440分；前置 `bld_conservation_center` Lv1/2/3；**无地图格占地**；解锁3个生态区：`RS-GRASS` 草原与温带森林区、`RS-WET` 湿地、河口与河谷区、`RS-ALPINE` 高山与近岸海洋区；每日外业上限2/3/4次（全园由唯一前哨站等级决定；解锁`rsv_cert_megafauna`后4→5次/日）；**Lv2认证消耗4CP、Lv3认证消耗8CP**（一次性认证费，不可退、不产现金；由园内保育放归支撑）。单次外业耗时60模拟分钟，耗15G（徒步）或25G（载具）+2WU，需在岗 `wrk_conservation_specialist` 或 `wrk_vet`；Lv1/2/3不新增格点/不改变园内观赏。

### rsv_view_deck

隐蔽观景平台（**全园最多1座**，同类效果不叠加；重复购买禁用）；180G；维护3 G/1440分；前置 `rsv_outpost_station` Lv1；衰减−1/经营日、保养1WU+15封100；徒步拍摄构图分+1、惊逃×0.7；怕引擎声 `engine_shy` 物种载具惊逃由100%降至50%且行为分上限2；不改变园内设施/游客。

### rsv_camera_trap

野外红外相机阵列（**全园最多1座**，同类效果不叠加；重复购买禁用）；200G；维护3 G/1440分；前置 `rsv_outpost_station` Lv1；衰减−1/经营日、保养1WU+15封100；目标隐没未遇率p_miss 0.15→0.075、距离分+1、行为分+1；无日常耗材；与园内 `equip_camera_trap` 防盗窃效果分别计算，不可互相替代。

### rsv_acoustic_monitor

声学监测器（**全园最多1座**，同类效果不叠加；重复购买禁用）；220G；维护3 G/1440分；前置 `rsv_outpost_station` Lv2；衰减−1/经营日、保养1WU+15封100；行为分+1；徒步惊逃再×0.75；恶劣天气下自然行为触发权重由×1.4升至×1.6且`u_behav=0`保底为1；无日常耗材。

### 普通合规保育移交 `act_reserve_transfer`（非 8 项目物种独立动作，不产现金）

- **适用**：仅 `138` 种非 8 保护项目目标物种；8 项目目标物种只能走项目，禁止普通移交/双领。仅成年/壮年、健康（`H≥80`、无病、无检疫）、非退休、非项目锁；`codex_seen` 且已完成 `care L1` 研究；同一动物只能结算一次。群/群落按 1 个完整交易单位，禁止拆群。
- **入口/费用**：P05 `[更多 → 移交保护区]`；`20 G/只`（群/群落按1完整交易单位）+普通运输120模拟分钟+到园清洁工接收/交接1WU；无检疫、无现金奖、不可逆。标记 `released_to_reserve`（与 `released_to_project` 互斥），保留 `codex_seen`，解锁保护区文字摄影路径B；退休/紧急救护移交仍0 CP且不解锁摄影。
- **CP 与防刷**：按 `03` 唯一列“普通移交 CP 值”逐 ID 单值结算（群/群落按1完整交易单位计一次）；强制并入全园滚动30D CP≤60、单日≤20总防刷池；窗口定义同 `05` 保护区摄影（43200模拟分钟）。

### 保护区/中后期 CP 认证3项（`rsv_*` 认证，不是科研模块，不占模块4计数）

> 一次认证永久存入存档，不兑现金、不发现金奖；全园每类最多认证1次；CP 不足时按钮禁用并显示差额。

| 认证ID | 名称 | 前置 | CP | 效果 |
|---|---|---|---:|---|
| `rsv_partner_charter` | 跨区保育合作宪章 | `bld_conservation_center` Lv3 + `rsv_outpost_station` Lv2 | 10 | 全园8保护项目准备/移交/监测总WU合规减1WU（单任务最低1WU，不降费用） |
| `rsv_cert_scholarship` | 保护区科研学术认证 | `rsv_outpost_station` Lv3 | 12 | 全园挂载4★/5★拍立得卡的展点额外再+0.03 `sci_mult`（导览总封顶1.74）+ P14荣誉金章 |
| `rsv_cert_megafauna` | 大型旗舰野外追踪认证 | `rsv_outpost_station` Lv3 | 15 | 外业日批次上限4→5次/日 + `RS-ALPINE`极端天气5★图鉴成就（不破30D摄影CP≤8上限） |

### 保护区摄影防刷、相册与园内正反馈（与10/07同步）

- **滚动窗与上限**：单物种滚动30D（结算时回溯43200模拟分钟）摄影CP累计**≤2 CP**；5★首次且余量≥2发`+2`（一次领满2/2，否则0）；4★/3★首次且余量≥1发`+1`（否则0）；全园摄影滚动30D≤8CP、单日≤4CP；每物种拍摄冷却120模拟分钟（暂停/后台冻结），0★/1★不发奖励、不入相册，仅写日志/复盘。
- **绑定研究线与审计点**：首次≥4★时给该物种绑定研究线（按03/07登记线） +1审计点，受该线余点`min(1,floor(余下/2))`与摄影/WG分池滚动30D≤5约束；任一线余下≤1点时转荣誉标记不发0点。
- **相册满120**：1★不入相册；2★–5★满120时弹整理提示（替换旧2★记录，或仅记图鉴与领奖），不阻断探索；读档/暂停不重拍。
- **园内正反馈**：4★拍立得卡可免费挂载1个匹配展点（全园最多同时挂5张），该展点游客`Hi_i+2`、导览团途经`+0.02 sci_mult`；5★改为`Hi_i+3`、`+0.03 sci_mult`；仅展示效果不改W/D；可免费更换，旧卡仍保留相册。
- **随机游标接入**：`rsv_camera_trap`/`rsv_acoustic_monitor`效果按10§3.4固定4步游标消费：`u_flee → u_enc(红外使p_miss 0.15→0.075) → u_comp/u_dist → u_behav(声学/恶劣天气提升行为档)`；无对应模块时u仍消费但不改结果。

## 经营库存20与珍稀成品1

### item_bamboo_shoot

竹笋；5；份；`ani_giant_panda`；4 份/只/日（现行 11）；稀有缺货：W−20、吸引×0.8、`inc2_rare_supply_shortage`；补货；`bld_diet_kitchen` Lv2×0.85；初始

### item_leafy_bundle

树叶/精料；3；份；`ani_giant_panda`、`ani_golden_monkey`、叶䗛/竹节虫 `ani_ex_leaf`/`ani_ex_stick`、`ani_ex_startortoise`、`ani_ex_bearded`、`ani_ex_skink`、`ani_giant_african_snail`、`ani_ex_antcolony`（叶片）；大熊猫 2 份/只/日；金丝猴 4/只/日；叶䗛/竹节虫 1 份/群/日；星龟 1 份/只/日（与 `item_rare_grass` 1 份/只/日二选一，不双扣）；鬃狮/石龙子/蜗牛 1 份/只/日；切叶蚁 2 份/群落/日；对应对象 W−8~−20（按稀有/普通）；叶䗛/竹节虫/切叶蚁/星龟 `inc_ex_livefood_shortage`；补货；厨房折扣对稀有；星龟可用 `item_rare_grass` 1:1 替代（按 §1.2）；初始

### item_meat_rib

带骨肉；18；份；`ani_snow_leopard`、`ani_av_vulture`、`ani_av_eagleowl`（扬子鳄不适用，扬子鳄主食按 `item_live_fish`）；雪豹 2 份/只/日；秃鹫 1 份/只/日；雕鸮 1 份/只/日（可用 `item_raptor_chick` 1:1 替代，不并扣）；稀有缺货按 §1.4 W−20；猛禽 W−10、`inc_av_feather_pick`；补货；K 集合内采购按厨房折；Day≥4

### item_ant_termite

蚁类饲料；12；份；`ani_chinese_pangolin`（GDD登记）；本块无（`ani_ex_antcolony` 用叶片不喂蚁饲料）；4 份/只/日（穿山甲，现行 11）；稀有缺货 W−20、`inc2_rare_supply_shortage`；补货；厨房折；Day≥4

### item_rare_grass

珍稀牧草；4；份；`ani_przewalski_horse`（GDD登记）、`ani_ex_startortoise`（与 `item_leafy_bundle` 二选一）；野马 3 份/只/日；星龟 1 份/只/日（替代 `item_leafy_bundle`，二者不双扣）；稀有 W−20；星龟 W−8；补货；厨房折；星龟可由 `item_leafy_bundle` 1:1 替代；初始

### item_formula_milk

幼崽特配奶；10；份；珍稀哺乳幼崽（大熊猫/金丝猴）、`bld_rare_nursery` 育幼；本块 `ani_av_ibis` 不用（用活鱼）；育幼室每幼崽 1 份/日（按 `bld_rare_nursery` 内幼崽数）；需用人工奶的珍稀幼体缺货统一W−20；健康/照护继续，不抽隐藏成活或瞬杀；`inc2_rare_disease` 风险；补货；厨房折；初始（育幼室/保育中心）

### item_live_fish

活鱼；8；份；`ani_av_ibis`、`ani_aq_chinese_sturgeon`、`ani_chinese_alligator`（扬子鳄珍稀专用配方）、`ani_av_heron`、`ani_av_stork`、`ani_av_crane`、`ani_av_kingfisher`、`ani_aq_gar`/`ani_aq_arowana`/`ani_aq_piranha`；朱鹮 2 份/只/日；中华鲟 3 份/只/日；**扬子鳄 2 份/只/日**；鹭/鹳/鹤/翠鸟 1 份/只/日；**红腹食人鱼（`ani_aq_piranha`）6 份/群/日（6尾/群×1份/只/日）**；水族大型鱼按卡（1 份/只/日）；海龟不适用（用 `item_sea_greens`）；匙吻鲟不适用（滤食，用 `item_live_shrimp`）；稀有 W−20、`inc2_rare_supply_shortage`；普通 W−8~−10、`inc_aq_fishkill`/`inc_av_feather_pick`；补货；`item_live_fish` 可被厨房折扣；初始

### item_water_conditioner

水质调节剂；6；份；全部 `bld_aq_*` 水族缸、`bld_aviary_wetland`、`bld_ex_paludarium`、`bld_pool_large` 深水池、`bld_cold_house` 内置冷水池；朱鹮/中华鲟/海牛/儒艮/海龟/海马等；**去重优先级**：①物种专用配方按只/日优先——`ani_av_ibis` 1 份/只/日、`ani_aq_chinese_sturgeon` 2 份/只/日、`ani_chinese_alligator` 1 份/只/日（同舍/同缸多只按只数乘，2只=2/4/2份）；②同缸/同舍混养多物种各有专用配方时按各自配方求和；③未被任何物种专用配方覆盖的普通缸按每缸 1 份/日（无专用配方的海兽池 2 份/池/日；两栖水缸 1 份/缸/日）；④已计物种专用配方的缸不再另计普通每缸剂量（不双计、不漏计）；⑤`bld_pool_large` 普通池按每池 1 份/日；若池内有 `ani_chinese_alligator` 等有专用配方的物种，按①/②专用数量求和且不再加普通每池剂量；`bld_cold_house` 内置冷水池（企鹅）无专用配方，按每池 1 份/日；供给批次 未扣足/缺货 → 状态检查 起该对象 WQ/SAL 支持缺“剂量”项并按 本包GDD 单步更新（不是另加日降）；稀有物种缺货统一 W−20（不另叠兽医−10/其他料扣分）；普通对象按对应卡/06；`equip_water_filter` 不减少本项整数日剂量；公共库存补货并下一供给批次 足量出库恢复；事故外部配给按 §1.2；K 集合内采购按厨房折；`equip_water_filter` 不免耗材；初始

### item_med_vet

兽医耗材；15G/份。金丝猴/雪豹/穿山甲各1份/只/1440模拟分钟；熊猫/普氏野马每累计2880责任分钟一次1整份/只，周期从到园起保存，暂停/后台冻结，不按日历偶数跨午夜多扣。朱鹮/中华鲟/扬子鳄不发生本项日耗，仅明确治疗服务按1–2份使用；非稀有亦只在治疗要求时用。所有R4/R5缺任一必需料统一W−20、吸引×.8，不叠兽医−10；普通治疗没料则该方案不可执行。下一供给批次足量且实际照护恢复后重新验W/治疗；有外请医生服务已含配给则不再公共扣同份。Day4或兽医站解锁，未解锁可保留普通基础医疗与合法救护退出。

### item_quarantine_kit

检疫套件；25；套；所有新引进 R4/R5（8种核心）；P1健康证明免检者不用；P2/P3需检疫但不用套件（18）；R4/R5 1套/只，确认时即时扣库；需检疫者检疫1440模拟分钟（1经营日）；P1健康证明有效免检疫；检疫期照付基础费/耗材并占照护名额；缺货不能确认R4/R5（无未到货订单；不赊账、不先入栖地）；须已完工 `bld_quarantine` 且有1个空检疫容量；P1免检仍需合法目标容量；公共库存补货后恢复；`bld_quarantine` 容量固定；`bld_quarantine` 连通

### item_rare_souvenir_stock

珍稀限定纪念品库存；20；件；游客商品 `item_rare_souvenir`（见 §4）；不直接喂动物；每售出 1 件扣 1 件；无日常固定消耗；库存 0 → `item_rare_souvenir` 不可售（不扣库存、不可负库存）；补货；`bld_gift` Lv2 起可售；至少 1 种 R4/R5 实际在展且有效最高 `bld_gift` Lv2+（本包GDD）

### item_raptor_chick

猛禽专用雏鸡（补充）；6；份；`ani_av_falcon`、`ani_av_eagleowl`、`ani_av_vulture`；1 份/只/日（雕鸮/隼）；秃鹫用 `item_meat_rib`，不重复用本项；W−8、`inc_av_feather_pick`/`inc_av_raptor_strike`；补货；可用 `item_meat_rib` 替代（成本更高）；Day≥3

### item_live_insects

活昆虫（蟋蟀/果蝇，补充）；3；份；`ani_ex_poisondart`、`ani_ex_redtreefrog`、`ani_ex_firebellied`、`ani_ex_mantis`、`ani_ex_tarantula`、`ani_ex_scorpion`、`ani_goliath_birdeater`、`ani_ex_crestedgecko`、`ani_ex_daygecko`、`ani_ex_chameleon`、`ani_ex_bearded`、`ani_ex_skink`；1 份/展示单位/日（切叶蚁/蜗牛/蝴蝶不用）；`inc_ex_livefood_shortage`、对应 W−8~−12；蜘蛛/蝎 `inc_ex_escape` 风险；补货；`item_live_fish` 不替代；初始（`bld_ex_insect`）

### item_live_rodent

乳鼠/小啮齿（补充）；6；份；`ani_ex_ballpython`（球蟒；幼体可用乳鼠）；1 份/只/2 营业日（每累计2D责任周期到期 供给批次 扣 1 份，不拆半）；`inc_ex_livefood_shortage`、W−8；补货；无等值替代；**非 K 集合：原价**；Day≥3

### item_live_shrimp

丰年虾/糠虾/浮游微饵（补充）；6；份；`ani_aq_seahorse`、`ani_aq_seadragon`、`ani_aq_jellyfish`、`ani_aq_cuttlefish`、`ani_aq_octopus`、`ani_aq_paddlefish`（滤食浮游微饵）；1 份/展示单位/日；`ani_aq_paddlefish` 1 份/只/日；W−10、`inc_aq_fishkill`/`inc_aq_water_quality`；补货；无等值替代；Day≥3

### item_sea_greens

海草/海莴苣（补充）；5；份；`ani_manatee`、`ani_dugong`、`ani_aq_seaturtle`；海牛 2 份/只/日；儒艮 4 份/只/日；海龟 2 份/只/日；海牛/儒艮/海龟 W−12、`inc_aq_water_quality`（稀有按 §1.4）；**非 K 集合：原价（无折扣）**；补货；`bld_diet_kitchen` 不适用；Day≥5

### item_calcium

钙粉/矿物质（补充）；2；份；`ani_ex_startortoise`、`ani_ex_bearded`、`ani_ex_skink`、`ani_giant_african_snail`；1 份/展示单位/2 营业日（每累计2D责任周期到期 供给批次 扣 1 份；不拆半份）；W−5、壳/骨骼问题 `inc_ex_mite` 风险；补货；初始

### item_nectar

花蜜/蜜水（补充）；4；份；`bld_ex_butterfly` 全部蝴蝶（`ani_ex_monarch`/`ani_ex_morpho`/`ani_ex_owlbutterfly`）；1 份/温室/日；W−8、`inc_ex_butterfly_crash`、`inc_ex_livefood_shortage`；补货；可用 `item_leafy_bundle`×1 替代当日（替代日不扣 W、不触发缺货事故，成本按 3 G）；`bld_ex_butterfly` 连通

### item_reef_food

珊瑚礁营养/藻类（补充）；7；份；`bld_aq_reef` 全部礁鱼（clownfish/regalblue/yellowtang/emperor/lionfish/bluespotted）；1 份/缸/日；W−8、`inc_aq_water_quality`/`inc_aq_parasite` 风险；补货；`bld_aq_reef` 连通

### item_predator_ration

鲨/鲼/大型掠食饵料（补充）；14；份；鲨/鳐/海鳝/大型掠食（`ani_aq_reefshark`、`ani_aq_lemonshark`、`ani_aq_nurseshark`、`ani_aq_manta`、`ani_aq_cownose`、`ani_aq_moray`、`ani_aq_humphead`）；1 份/只/日（鲨/海鳝/唇鱼）；鲼 1 份/群/日；蝠鲼 2 份/只/日；W−10、`inc_aq_fishkill`/攻击应激；`inc2_rare_*` 若物种属 R4/R5 按现行稀有规则；补货；可用 `item_live_fish` 替代（2 份=1 份）；`bld_aq_predator` 连通

### item_rare_souvenir

珍稀限定纪念品（品种按当前在园 R4/R5 主题包装，不因物种数重复加容量）；45；每件扣 `item_rare_souvenir_stock`×1（采购 20 G/件）；按 本包GDD 唯一公式：限定品需求人数 = `floor((family+study+photo)×0.25)`（六客群人数先按累计最大余数法分配，并列按 family/study/social/photo/local/senior；同客群内按个人确定性序号 `1..N_i` 判定）；每客每日最多 1 件；**与普通零售共用同一游客钱包及一次零售名额**：限定品先判定（剩余钱包≥45G且未占零售名额的候选游客，取min(rare_dem,有效礼店日容量,库存件数,合格人数)成交），已购者立即占用本日唯一零售名额并退出普通礼品候选池；普通礼品只在余下未占零售名额且剩余钱包≥22G游客中按个人确定性序号取min(gift_dem,礼店剩余容量,库存,合格人数)成交，普通+限定合计≤N且每客≤1件；至少 1 种 R4/R5 实际在展且有效最高 `bld_gift` Lv2+；全园取最高有效一座：Lv1 0、Lv2 10 件/日、Lv3 15 件/日；按地图游客比例分配可达名额，再按客群表序与个人序号成交；多店/物种数不加容量；实际=min(需求, 日供给容量, 库存件数, 可达名额)；收入=实际件数×45；库存成本=实际件数×20（采购时已扣现金，销售只结转）；不改变 SA/W；仅日报主题/收藏叙事，不额外加满意分（本包GDD）；库存0不可售；缺货不影响基础纪念品；未售出无退款；已结算不退款

## 主题商品11（与普通/限定零售共一个名额）

| ID | 名称 | 采购成本 | 售价 | 毛利 | 客群偏好 |
|---|---|---:|---:|---:|---|
| `gds_ibis_plush` | 朱鹮毛绒 | 11 | 28 | 17 | family .35/photo .25/study .10 |
| `gds_crane_scarf` | 丹顶鹤丝巾 | 10 | 26 | 16 | photo .30/senior .15/family .10 |
| `gds_vulture_badge` | 兀鹫保育徽章 | 4 | 12 | 8 | study .30/photo .20 |
| `gds_hornbill_model` | 双角犀鸟木雕 | 12 | 30 | 18 | family .15/photo .25 |
| `gds_seaturtle_bottle` | 海龟再生水瓶 | 13 | 32 | 19 | study .25/photo .20 |
| `gds_manta_magnet` | 蝠鲼冰箱贴 | 3 | 10 | 7 | family .25/photo .20 |
| `gds_shark_plush` | 鲨鱼毛绒 | 12 | 30 | 18 | family .25/photo .15 |
| `gds_seahorse_keychain` | 海马钥匙扣 | 2 | 8 | 6 | family .20/study .20 |
| `gds_butterfly_book` | 蝴蝶科普图鉴 | 6 | 18 | 12 | study .30/family .15 |
| `gds_octopus_toy` | 章鱼解谜玩具 | 8 | 22 | 14 | family .20/study .20 |
| `gds_rare_guide` | 珍稀物种导览册 | 5 | 15 | 10 | study .20/family .15/photo .15 |

每SKU有库存/前置/同园主题才入可选列表，不另生客流。主题为各物种教育主题或已登记SKU匹配，库存0退回合规基础礼品，原件没卖不退款。

## 体验11（LT2.3重定标；含第11项 `exp_guided_tour`）

> **共同规则（10项常规体验）**：每项每日容量为540开放分钟等价；需求=`floor(ΣN_elig_i × 客群率_i)`按确定性累计，实际=`min(需求,日容量)`；每客最多2项且体验合计≤30G/人/经营日，参与耗2时间格、同馆体验兼算一次观展；参与个人`Hi_i+2`、同人体验上限+4；每项净=`(票价−每人成本)×实际`；缺货/停业/缺员则暂停不扣未完成费用；不可赊账、不得把未参与游客计入。

| 体验ID | 内容 | 前置（须连通/在展） | 票价G | 每人成本G | 日容量 | 客群参与率 | 备注/失败 |
|---|---|---|---:|---:|---:|---|---|
| `exp_ibis_wetland` | 朱鹮湿地远距观察+保育讲解（不触摸） | `bld_aviary_wetland` Lv2+ + `ani_av_ibis` + 在岗`wrk_aviculturist`或`wrk_guide`；Rep≥74 | 12 | 2 | 20 | photo .35 / study .30 / family .20 | 展示用鱼不计体验重复扣；缺朱鹮/停馆暂停 |
| `exp_raptor_flight` | 猛禽飞行演示（隔网） | `bld_av_large` + 任一`ani_av_vulture`/`falcon`/`eagleowl` + 在岗`wrk_aviculturist`；Rep≥48或Day≥6 | 14 | 3 | 30 | photo .40 / family .25 / study .20 | 演示日`inc_av_raptor_strike`概率按06；不额外改W |
| `exp_aq_shark_feed` | 鲨/鳐喂食秀（隔玻璃讲解） | `bld_aq_predator` + 任一鲨/鳐（reefshark/lemonshark/nurseshark/manta/cownose）+ 在岗`wrk_aquarist`；Rep≥56或Day≥9 | 16 | 3 | 30 | photo .35 / family .25 / study .20 | 无W变化；缸停用暂停 |
| `exp_aq_backstage` | 水族后台之旅（过滤/厨房/检疫科普） | `bld_quarantine` + `bld_diet_kitchen` + 在岗`wrk_aquarist`；Rep≥55且Day≥8 | 18 | 3 | 12 | study .30 / photo .25 / family .15 | 有活跃隔离/检疫暂停；不改W |
| `exp_aq_jelly` | 水母灯语讲解（暗光） | `bld_aq_jelly` + `ani_aq_jellyfish` + 在岗`wrk_aquarist` + `equip_salinity_monitor` | 10 | 2 | 25 | family .30 / photo .25 / study .15 | 不触摸；缸停用/缺货暂停 |
| `exp_aq_seahorse` | 海马育儿袋观察讲解 | `bld_aq_spec` + `ani_aq_seahorse`或`seadragon` + 在岗`wrk_aquarist`；Rep≥46或Day≥6 | 12 | 2 | 20 | study .30 / family .20 / photo .15 | 不改W；缸停用暂停 |
| `exp_touch_horseshoe` | 浅海鲎触摸科普（仅指轻触、洗手台） | `bld_aq_touch` + `ani_horseshoe_crab` + 在岗`wrk_aquarist`；Rep≥50或Day≥7 | 10 | 2 | 20 | family .30 / study .25 / senior .10 | 不改变W；缺鲎/停缸暂停 |
| `exp_butterfly_hatch` | 蝴蝶羽化观察与放飞科普 | `bld_ex_butterfly` + `equip_host_plant` + 任一蝴蝶 + 在岗`wrk_exhibitry`或`wrk_guide` | 10 | 2 | 25 | family .30 / study .25 / photo .15 | 不抓蝶；温室停用/事故暂停 |
| `exp_night_insects` | 夜探昆虫/蛛形安全讲解（隔箱手电） | `bld_ex_insect` + 任一昆虫/蛛形 + 在岗`wrk_exhibitry` + `equip_venom_kit`（有毒类）；Rep≥46或Day≥6 | 12 | 2 | 20 | family .25 / study .25 / photo .10 | 禁触摸；停箱暂停 |
| `exp_rare_encounter` | 珍稀动物远距观察专线（含讲解） | 园内≥2种R4/R5均展示中 + 在岗`wrk_guide`或`wrk_conservation_specialist` | 18 | 4 | 20 | photo .35 / study .35 / family .20 | 远距不改W；任一停展/隔离暂停 |

### exp_guided_tour（第11项体验，全园导览团）

- **基本参数**：前置 `bld_science` Lv≥1 + 在岗`wrk_guide` + 玩家选定2–4个连通合规在展展点（不含停展/隔离）；票价15G/人、成本2G/人；每团≤15人、2WU/团、90模拟分钟（参团者耗2时间格）；**全园每日≤1团/日**（同路线亦≤1团/日）；计入同客体验≤2项/≤30G；0人自动取消且不扣WU；开团前取消全退；开团后馆停展/导览员离岗→P0暂停待决（改道剩余展点或中止退未完费用，不扣游客未完时间格，读档不重抽/不重复收费）。
- **参团者选取（确定性）**：候选=同图可达、已付票、剩余时间格≥3、剩余钱包≥15G、未参团的游客；按客群意愿率 `family .35 / study .55 / social .30 / photo .45 / local .15 / senior .25` 累计 `floor(N_elig_i×rate)`；按剩余时间格降序→客群序`study>photo>family>social>senior>local`→个人序号升序取前≤15人；不足1人不成团（0人不扣WU）。
- **5维评分（各1..5，Score_tour=5..25）**：
  - `D_edu`：`distinct_topics`=路线展点已解锁且互不重复的`T1..T5`总数(1..5)；`D_edu=clamp(1,5,1+round(2×avg(E_sp))+(distinct_topics≥4?1:0))`（路线内已解锁同种主题按并集计）。
  - `D_staff`：初级2/中级3/高级4 + `(无疲劳且education专长?1:0) − 疲劳1→1/疲劳2→2 − (欠薪?2:0)`，钳1..5；education专长正式登记于04。
  - `D_guest`：开团瞬间实到团员`Hi_i`均值映射：`≥85→5,75..84→4,65..74→3,50..64→2,<50→1`；途中遇排队放弃或抗议者−1（下限1）。
  - `D_route`：按科普馆至各展点4-邻BFS最短路径距离与折返：全`d≤4`同图无折返5；全`d≤8`同图4；含d9..12或1次跨图3；含d≥13或2次跨图2；有断路禁开团。
  - `D_scenery`：沿上述BFS最短路径去重有效景观建筑`04`**景观值之和** `L_route`（林荫1/彩旗2/花坛2/遮阳2/雕像6/喷泉8）：`≥16`且无噪音/抗议→5；`12..15→4`；`6..11→3`；`1..5→2`；`0`或邻接抗议/舞台噪音→1。
- **结算**：等级`S 22..25 / A 18..21 / B 13..17 / C 8..12 / D 5..7`；参团者`Hi_i`在`[0,100]`内：先计付费体验`+2`（计入同客体验+2/项、上限+4）再`+clamp(1,4,floor(Score_tour/6))`（D/C=1、B=2、A=3、S=4）；**不叠普通演讲+4**；若`Score_tour≥13`且参团前`Edu_i`未满，置满并一次性触发满教育`Hi_i+4`（已满/离园不重发）；当日该批参团游客`sci_mult+0.05`，叠挂载拍立得卡/学术认证后总封顶`1.74`；无现金奖、不破单客2G一次捐赠；与`wrk_guide`4WU基础+1WU/场演讲共享同日WU上限（8/10/12WU）；任何满/缺WU→ST-NOSTAFF并禁用。

## 捐赠去向9

统一捐赠在同一游客离园剩余钱包中一次判定；下列项目只分流总额，不另加捐赠率/收入。

### don_general_park

园区保育基金（兜底）；任一展示物种/无 R4R5 时；初始；2 G/人/次；未选择定向项目时默认；仅计入总捐赠，无额外效果

### don_giant_panda

大熊猫栖息地保护；`ani_giant_panda`；大熊猫展示中；2 G/人/次；偏好 family/study/photo；按已解锁项目 ID 轮流分流一次（02）；日报项目进度；不改变总捐赠额

### don_golden_monkey

川金丝猴森林保护；`ani_golden_monkey`；展示中；2 G/人/次；偏好 study/photo/family；按项目 ID 轮流分流；仅分流统一捐赠，单客一次2G，不额外增加人数/收入

### don_snow_leopard

雪豹山地保护；`ani_snow_leopard`；展示中；2 G/人/次；偏好 photo/study；按项目 ID 轮流分流；仅分流统一捐赠，单客一次2G，不额外增加人数/收入

### don_chinese_pangolin

中华穿山甲保护；`ani_chinese_pangolin`；展示中；2 G/人/次；偏好 study/photo；按项目 ID 轮流分流；仅分流统一捐赠，单客一次2G，不额外增加人数/收入

### don_przewalski_horse

普氏野马草原保护；`ani_przewalski_horse`；展示中；2 G/人/次；偏好 family/photo；按项目 ID 轮流分流；仅分流统一捐赠，单客一次2G，不额外增加人数/收入

### don_chinese_alligator

扬子鳄湿地保护；`ani_chinese_alligator`；展示中；2 G/人/次；偏好 family/study/photo；按项目 ID 轮流分流；仅分流统一捐赠，单客一次2G，不额外增加人数/收入

### don_rare_ibis_wetland

朱鹮湿地恢复；`ani_av_ibis`；朱鹮展示中（R4）；2 G/人/次；偏好 photo/study/family；按已解锁项目 ID 轮流分流（02）；日报项目进度；**不额外加捐赠倍率**（倍率由 12 的 R4/R5 物种数 +0.01 计算）

### don_rare_sturgeon_river

中华鲟长江流域保护；`ani_aq_chinese_sturgeon`；中华鲟展示中（R5）；2 G/人/次；偏好 photo/study/family；按项目 ID 轮流分流（02）；仅分流统一捐赠，单客一次2G，不额外增加人数/收入


份/套的原计价单位统一96小份，连续日料逐15分钟用；检疫套件和隔期乳鼠/药品是整套/整份一次性原子扣96小份，不拆给96只动物。商品按整件不换算小份。2D责任周期从该组到园起累计，暂停/后台不变。巢箱/孵化箱提供对应功能与前置，不增育幼室真实容量；所有新增幼体仍须在真实位置预约。

---

## 派生展示口径（不改既有公式）

- **水过滤负荷仪表盘 WFIL（派生展示）**：按水族缸 `equip_water_filter` 台数与管理负荷显示：0台=红/未满足 WQ 支持；1台且高负荷≥9=黄“无冗余，建议补第2台”；2台=绿。仅作移动端仪表盘提示，不改变 WQ/SAL 单步更新、每天水剂剂量或 `equip_water_filter` 原效果；过滤器为 WQ 必需项≥1台，第2台只作事故冗余。
- **水剂安全覆盖天数/SAL仪表盘**：显示当前水质调节剂按各适用缸日需可覆盖天数与盐度稳定度状态，数值来自11/00现有剂量与规则，不新增耗材或第二套盐度规则。
- **导览团**：`exp_guided_tour` 为第11项体验；`bld_science` 与 `wrk_guide` 的并轨说明见04；预约/在途/5维评分结算与保存字段按GDD/final/10。
- **本地每周观察目标WG-01..WG-12**：每7D抽3项（不重复抽同项，仅计本周起始后新完成的动作）；每项达成奖励 `Rep+2`（Rep≤100封顶，且滚动30D WG合计Rep≤12）＋对应研究线1审计点（摄影+WG单列共池滚动30D≤5，受min(1,floor(余下/2))；若绑定线已满或余下≤1点，自动改为额外Rep+1+荣誉贴纸，绝不空提示）＋本机贴纸徽章（三项均发）；0现金0CP；不采用联网社区挑战；完整表在final/10。
- **卫生展示口径（只读派生，不改Hi数值）**：与04/06/02/11一致，P10/P13 展示“卫生满足率/洗手间可达容量/清洁负荷/建议”；数据源为04 `bld_restroom` 卫生容量、`wrk_cleaner` 卫生负荷12/15、`bld_recycling` 负荷×0.8；仅展示与预警，不改Hi公式/数值、不改WQ/SAL或事故后果。


---

## LT2.3 并轨补充（与00/01/03/07/10同步）

- **普通合规保育移交与 CP 池**：`act_reserve_transfer` 只限138非8项目物种，标记`released_to_reserve`与`released_to_project`互斥；CP按03表并入滚动30D≤60/单日≤20池并解锁路径B；退休/紧急0CP不解锁。
- **3项CP认证**：`rsv_partner_charter`(10CP)、`rsv_cert_scholarship`(12CP)、`rsv_cert_megafauna`(15CP)一次性永久存档，不发现金奖/现金；见上方认证表。
- **摄影与相册**：单物种滚动30D≤2CP、全园≤8CP/30D、单日≤4CP、120分物种冷却；5★+2/4★+1/3★+1；首次≥4★绑定研究线+1审计点（摄影+WG单独池≤5/30D，不占8项目≤10池）；相册120管理提示；4★/5★挂载展点（全园≤5）给游客Hi+2/+3、导览途经`+0.02/+0.03 sci_mult`，学术认证再+0.03。
- **体验/导览**：体验11重定价（10项常规见上表；`exp_guided_tour`全园1团/日、15G/2G、15人/团、2WU/90分、5维、选人公式）；`Hi_i∈[0,100]`；摄影/导览与园内正反馈均不改W/D物理规则。
- **研究/专长**：`enrich L3`=全园已装equip栖地的非疾病/缺货环境W惩罚减免15%（单栖地封顶5分）；`disease`9事故tag乘区0.9/0.8/0.7；7专长见04。


---

## LT2.4 产品决策回填注（不改变对象与冻结价格计数）

1. **体验/导览/CP认证/普通移交不冲突**：11项体验票价与每人成本（12/14/16/18/10/12/10/10/12/18G；成本2/3/3/3/2/2/2/2/2/4；`exp_guided_tour` 15G/人、成本2G与5维结算）、3项CP认证10/12/15CP、普通合规移交20G/只均沿用LT2.3冻结值；PD-01票务默认（`ticket_price`默认20、`entry_cap`默认自动）与PD-06新派对规则不影响体验/导览前置、票价、容量或CP/移交规则。
2. **新派对规则对导览无额外改值**：滚动7经营日第4场起舞台基础`M_ad`减半只作用于04/00/01/08的`M_ad`；导览5维`D_scenery`仍按04景观值`L_route`与“邻接舞台噪声→1”原规则，体验与导览数值不变。
3. **文案/单位校正（P1-7范围）**：相册满120统一为“1★不入相册；2★–5★满120时替换旧2★记录或仅记图鉴/领奖”，消除旧“替换旧1★2★”矛盾；本页为规则快照，玩家可见文案分层与禁止内部词由11/02执行；体验价以本页表格为准（02“体验按11”已由产品经理改为按05体验表）。

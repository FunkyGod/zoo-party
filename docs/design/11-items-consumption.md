# 11 · V2 道具、耗材、商品、付费体验与保育捐赠目录

> **目录计数（按 Markdown 首列唯一 ID 实核）**：`equip_*` 永久设备 **13**；`item_*` **21** = 成品游客商品 `item_rare_souvenir` 1 + 经营耗材/库存 20（其中 K 集合可折 9：`item_bamboo_shoot`、`item_leafy_bundle`、`item_meat_rib`、`item_ant_termite`、`item_rare_grass`、`item_formula_milk`、`item_live_fish`、`item_water_conditioner`、`item_med_vet`；非 K 11：`item_quarantine_kit`、`item_rare_souvenir_stock`、`item_raptor_chick`、`item_live_insects`、`item_live_rodent`、`item_live_shrimp`、`item_sea_greens`、`item_calcium`、`item_nectar`、`item_reef_food`、`item_predator_ration`）；`gds_*` 游客商品 **11**；`exp_*` 付费体验 **10**；`don_*` 保育捐赠 **9**。无重复首列 ID、未为凑数加 SKU。

> 对齐：`00-contract.md` 现行稿、`01-core-build.md`、`02-economy.md`（现行系统规则/采购/时序/状态唯一口径）、`03-animals-aviary/aquarium/exhibit.md`、`04/05/06` V2、`10b-expansion-roster-specialists.md`（81 物种：16+37+28；主笔65+本块81=146）。`12-rare-conservation.md` 仅作珍稀对象配套/历史算例对照，其经济算例与历史参数不作为现行规则源；如有与 00/01/02 不同处，以 00/01/02 与主笔 09 裁定为准并回写本文件。**数值均为项目原创策划初值，未经实测**。本文件为**第二策划独占**，现存对象与目录计数按 00 §1 为 equip13/item21/gds11/exp10/don9。
>
> **长期实时并轨（13 LT1/14/15/17/18）**：本文原“S2/S5/S9”仅作职责标签，实际按实时模拟时钟推进；采购/收入/应计批次每15模拟分钟，责任费按实际分钟累计、不足1G结转；物料1原份=96小份，连续出库成本按快照`floor(V0×(X+x)/Q0)−C`累计（见§1.1）；主题`gds_*`已按17恢复差异售价（§4.2），取消旧全22约束；P1健康证明免检疫、其余1440分钟检疫按18；动物/繁育/研究以14/15为准。

> **三类严格分开**：① **经营支出**（`equip_*` 永久设备、`item_*` 日耗材/药品/检疫套件）；② **游客消费商品**（`item_rare_souvenir`、`gds_*`）；③ **付费体验**（`exp_*`）与 **保育捐赠**（`don_*`）。所有金额为整数 G；数量为整数份/台/件，不出现 0.5 库存或小数金币；单价折扣取整按 `round`（.5 向上）或明示 floor。

---

## 1. 全局接口（采购、库存、扣费、时点、缺货、恢复）

1. **采购**：准备阶段（或 S9 自动补给）在**采购下单时一次性扣现金**；入库按实付金额计入该 SKU 的 `库存金额`（整数 G）。**出库**：每日 S2 固定支出（工资→动物日成本→维护）之后，按当日实际用量**只扣库存数量并结转库存金额，不再二次扣现金**；不使用不扣（永久设备不扣库存/无耐久）。库存不足 → 不赊账、不留负库存、转「缺货状态」，S3 起生效。
2. **自动补给（按 02 §1 S9）**：玩家可设「自动补给预算」（默认 0），S9 在还款→破产检查→存活者后执行；目标为未来 3 日实际日需，预算内按优先级整件加入购物车并重算 Pay/现金上限：先治疗/检疫用品，再必需日料，再限定品（最多 20 件）；类内按 SKU 字典序，逐件整数，买不起跳过；现金不足或未设预算 → 次日缺货。缺货后必须**公共库存补货到位**并完成次日 S2 足量出库/恢复照护，才解除缺货影响；事故响应外部配给按 §1.2 一次性处理；不会因停展自动免除基础日成本/维护/工资（停展只停展示容量与吸引力，不自动免饲料）。
3. **不重复扣费**：03 物种卡 `日费` 已含**基础饲料+基础照护人工**；`bld_feedstore` 的 ×0.9 仅乘基础日成本，**不乘**稀有专用耗材；`bld_diet_kitchen` 折扣**只在采购结算时**作用于符合的稀有耗材 SKU（Lv1 无折扣、Lv2 ×0.85、Lv3 ×0.75；全园取 1 座生效，不可叠加；**升级不重估旧库存**，完全按 02 §1）；建筑/栖地维护按 02 §1/04 计。**同一品项只扣一次**（基础饲料在日成本/或 03 卡“日费含”的常规部分；专用耗材在采购时扣现金、S2 只作出库成本结转，不再次扣现金或基础饲料）；事故响应外部配给按 §1.2 服务费结算，不形成公共库存。
4. **缺货通用降级**（按 00 §3/02 §2、11 本表）：R4/R5 必需耗材任意缺货统一 `W−20`（不另叠兽医−10，状态/缺货/事故额外扣分每日合计封顶30），吸引力当日系数 ×0.8（仅一次，不写成第二永久乘数），`inc2_rare_supply_shortage` 候选；缺货连续 2 日 → 追加 `inc2_rare_stress` 候选；不会立即死亡（沿用 02 §2 低福利移送）。普通/特色物种缺货按各卡与 11 表 `W−6~−12`，不套用稀有 `W−20` 除非 06 特别列明。缺货恢复须公共库存补货并在次日 S2 足量出库；事故响应外部配给是唯一一次性的 06 例外，不改变 D+2 起的公共库存要求。
5. **永久设备**：一次购入、**永久有效、无耐久/磨损隐藏值**（00 §3/02 §1；无日费；故障通过事故/维护体现）；不占员工、不占展箱位（安装于对应建筑/展箱）；每种设备在单座建筑/展箱的生效上限见目录；**搬迁**：设备随建筑迁至新址保留（不重购、不退款）；**拆除**：设备自动回收入库（保留所有权，可在准备阶段重新安装至适配对象，不退款），也可在拆除前按原价×40%（floor）一次性出售；已出售设备不回库、不可再安装；设备不销毁。停用/事故停用对象上的设备效果随对象失效、恢复后自动恢复。设备不降低水质剂等整数耗材日需（02 §2）。
6. **生效时点**：设备在准备阶段装入即时生效（当日 S1 计入覆盖/效果）；耗材采购即时入库，扣库在 S2、缺货 S3 生效；游客商品销售/体验在 S5 结算；捐赠按 02 §4 在 S5 后段计入；事故在 S8（06 规则）；S2 缺货→S3 环境单步更新/福利预估；日结阶段按 00 §3。
7. **环境状态 `WQ`/`SAL`/`AIR`（完全按 02 §2 现行支持项单步更新；现行唯一口径）**：0–100，初始 100。仅维护适用状态：
   - **WQ**：全部水族缸、湿地鸟舍、两栖水陆缸（`bld_ex_paludarium`）；专业岗对应 `wrk_aquarist`/`wrk_aviculturist`/`wrk_exhibitry`；必需维持资源=水质剂 + 至少 1 台 `equip_water_filter`。**WQ 支持 = 岗位有效且足量剂且至少1过滤器**；过滤器**不减少**水质剂整数日剂量（朱鹮1/只/日、中华鲟2/只/日、扬子鳄1/只/日，专用配方求和覆盖普通缸1份/日；无专用海兽池2份/池/日、两栖水陆缸1份/缸/日按 11 本表）。
   - **SAL**：海水/河口标签水族（含海龟/触摸缸）；专业岗 `wrk_aquarist`；必需维持资源=水质剂（`equip_salinity_monitor` 非必需，仅提供 11/06 事故修正与预警）。**SAL 支持 = 岗位有效且足量剂**。
   - **AIR**：全部鸟舍、小展；专业岗 `wrk_aviculturist`/`wrk_exhibitry`；必需维持资源=建筑自带通风，**无空气耗材/空气设备**。**AIR 支持 = 岗位有效且建筑维护本日已付**（欠维护即缺支持）。
   - **S3 唯一更新**：支持全部满足 → `state' = min(100, state + 15)`；否则 `state' = max(0, state − 10 × 缺失支持项数)`（WQ 逐项=岗位、剂量、过滤器；SAL=岗位、剂量；AIR=岗位、维护已付）。无额外日降、额外回升或缺货再扣状态；`equip_water_filter`/`equip_chiller`/`equip_mist_system`/`equip_salinity_monitor`/`equip_ant_formicarium` 等只提供事故修正/温控/冗余，不另建第二套状态，也不替代支持项。
   - **读取**：各卡最低阈值独立校验；全局状态≥80 正常、50..79 该对象动物 `W−10`、<50 `W−20`（多状态取最重一次）；事故修正分别 ×1/1.2/1.5。满配 100 稳定、70 满配两日 100；WQ 缺岗位和剂 100→80（过滤器未缺），缺过滤器再计 1 项；AIR 无专用耗材仍可满配。PL 不因半水标签新增 SAL/WQ 状态，其专用水质剂按本表配方扣一次；企鹅 C 内置冷水池按池 1 份水质剂，不另存第二套状态（02 §2/§6）。
### 1.1 购物车折扣、移动加权库存与守恒规则（已按 02 §1 执行；本文件为数值与条文源）

> 采纳 Lead 转达的新方向：**采购时厨房折扣、库存按实际采购成本移动加权出库；S2 只出库不二次扣现金；升级不重估旧库存**。下面给出完整、整数、守恒的算法，作为唯一口径（取代旧“消耗时再乘折扣”）。

1. **厨房可折扣 SKU 集合 K**（按 SKU ID 判定，与最终给谁用无关）：`item_bamboo_shoot`、`item_leafy_bundle`、`item_meat_rib`、`item_ant_termite`、`item_rare_grass`、`item_formula_milk`、`item_live_fish`、`item_water_conditioner`、`item_med_vet`。集合外（全部 `equip_*`、`item_quarantine_kit`、`item_rare_souvenir_stock`、`item_raptor_chick`、`item_live_insects`、`item_live_rodent`、`item_live_shrimp`、`item_sea_greens`、`item_calcium`、`item_nectar`、`item_reef_food`、`item_predator_ration` 等）一律**原价（无折扣）**；是否有折扣只由 SKU 是否属于 K 决定，与购买后的适用对象/用途无关。全园仅 1 座生效的 `bld_diet_kitchen`（全园取**最高等级一座，同级取建成最早**）给出统一折扣率 `r`：Lv1=1.00、Lv2=0.85、Lv3=0.75。
2. **购物车结算（可混购多 SKU）**：
   - 每行：SKU `i`、数量 `q_i`（整数）、原价单价 `p_i`、行原价 `L_i = p_i × q_i`。
   - 可折扣行集合 E = {行 i | SKU_i ∈ K}，其原价小计 `E_sum = Σ_{i∈E} L_i`；不可折扣行小计 `I_sum = Σ_{i∉E} L_i`；车原价 `T = E_sum + I_sum`。
   - **应付现金** `Pay = round(E_sum × r) + I_sum`（r=1 时 Pay=T）；**折扣总额** `D = T − Pay = E_sum − round(E_sum × r)`（整数 G，`D ≥ 0`）。
   - **折扣分摊**：仅分摊给 E 行，按各 E 行原价占比 `D_i* = D × L_i / E_sum`；用**最大余数法**取整数 `D_i`，保证 `Σ_{i∈E} D_i = D`；每行实付 `P_i = L_i − D_i`。不可折扣行 `P_i = L_i`（不吸收折扣）。校验：`Σ_i P_i = Pay`、`Σ_i D_i = D`，守恒。
   - 示例：E 行「`item_live_fish`×2 + `item_med_vet`×1」=16+15=31，I 行 `item_rare_souvenir_stock`×2=40；r=0.85 → `Pay=round(31×0.85)+40=26+40=66`；`D=31−26=5`；E 行按 16:15 分摊 5 → 2.58/2.42 → 最大余数法 `item_live_fish` 折 3（实付 13）、`item_med_vet` 折 2（实付 13）；不可折扣库存行实付 40；合计 66，守恒。**混购非折扣纪念品库存不会获得/分摊厨房折扣**。
3. **入库移动加权与小份（13 LT1）**：每个 SKU 独立记 `(qty_i, value_i)`；物料最小计量为**小份**，原11每1份=96小份。采购仍按原整份/原单价结算，入库 `qty_i += 96×q_i`（小份）、`value_i += P_i`（该行实付），并重置该SKU出库快照：`Q0=qty_i, V0=value_i, X=0, C=0`（`X`已累计出库小份、`C`已累计结转成本）。例：购1原份付6 → qty96/value6；再购1原份付7 → 加后qty192/value13，快照Q0=192,V0=13。**任何新入库（采购/自动补给/退货入库）都在加后重置快照，不重估旧库存、不丢已发生成本。**
4. **连续出库成本（累计floor差额，防96次小份各floor延迟）**：按13，每15模拟分钟/精确到期累计责任需用，达到整数小份才出库。每次出库 `x` 小份（x≤qty_i；不足转缺货，x=可用数量）：
   - `issue_cost_this = floor(V0 × (X + x) / Q0) − C`（整数G，本次成本；`C=floor(V0×X/Q0)`已结累计）。
   - 出库后：`qty_i −= x`、`X += x`、`C += issue_cost_this`、`value_i = V0 − C`；若 `qty_i=0`（全出），`value_i`归0（即取剩余全部value，`C=V0`）；新入库按上条重置快照。
   - 守恒：`累计出库成本 + 期末库存金额 = 累计采购实付金额`（整数差不出1G）。**`issue_cost_this`仅用于日报/成本核算的“耗材成本”，不再次扣现金、不影响Cash**；现金已在采购时扣过；基础日成本/维护/工资与出库成本分列。
5. **升级厨房**：已有 `(qty_i, value_i)` 原样保留，**不重估旧库存**；升级后仅新采购按新 `r` 结算。
6. **自动补给（S9，按 02 §1）**：按同一购物车规则；还款/生存检查后执行，目标为未来 3 日实际日需；优先级=先治疗/检疫用品，再必需日料，再限定品（最多 20 件）；类内按 SKU 字典序逐件加入购物车并重算 Pay 至预算/现金上限，每件整数，买不起跳过；预算不足部分转次日缺货。自动补给厨房折扣同样在采购时结算，不拆零/不赊账。
7. **缺货/恢复**：S2 出库不足 → 缺货 S3 生效；公共库存补货必须形成新的入库（采购或自动补给）且次日 S2 足量出库，缺货影响才解除；**唯一例外**：06 事故响应成功购买的外部配给按 §1.2 在指定营业日 S2 一次性替代目标组/单位需求，不形成公共入库，用后清标记，D+2 起仍须公共库存；不因停展/停用自动免基础日成本/维护/工资；缺货状态与 `issue_cost`/库存金额分开，不因缺货重估库存。**库存采购后未使用不退现金**（无退货套利；已发生采购即计入库存金额/现金）。

### 1.2 事故响应外部配给（06/11 共用；不进入公共库存）

1. **`inc2_rare_supply_shortage` A（紧急外部配给）**：
   - **响应服务费** = `round(目标展示组 D+1 全部必需配方原价合计 × 1.3)`，最低 1 G；按 11 原价合计（不按实际出库成本、不套厨房折扣）；目标展示组 = 该次事故选中的目标珍稀物种所在栖地内该种全部在园只数；D+1 为偶数营业日时计入当天应扣的 `item_med_vet`（大熊猫/普氏野马等），奇数日不计。费用在 D+1 准备阶段选择时即时扣现金，计入日报「整改投入/响应服务成本」，不占 S8 损失封顶。
   - **外部配给**：成功响应生成并持久化「事故外部配给」标记（事故ID、目标展示组/栖地/物种、锁定只数、D+1 全部必需 SKU 与数量清单、使用营业日 D+1）；不写入任何公共库存 `qty/value`，不生成采购入库行，不导致库存金额变化。
   - **S2 执行顺序**：D+1 S2 处理该目标展示组时，先以该外部配给一次性覆盖清单中全部必需配方 SKU 数量（该组本日按 11 应扣需求全部满足，不扣公共库存 `qty`、不记公共库存 `issue_cost`、不二次扣现金/不重复收费）；其他展示组、其他物种、新增只数不得共享；若只数减少，剩余外配作废、不退不转公共库存；若只数增加，新增只数需求走公共库存正常扣。
   - **标记清除/恢复**：D+1 S2 使用后立即清除标记（不可跨日、不可拆分多次使用）；该目标组 D+1 该配方视为足量，S3 不按该配方缺货扣 W；D+2 起仍以公共库存判定，无库存即再次缺货。若 D+1 S1 前目标组/栖地失效/为空，方案失败、费用不退，按 06 默认停用，标记作废。
   - **完整算例（2 只朱鹮；朱鹮无兽医日耗；假设 D+1 准备阶段期初 Cash=1000 G，D 日 S8 的 L=15 已另计）**：D+1 配方 `item_live_fish` 2×2=4 份原价 32 G + `item_water_conditioner` 1×2=2 份原价 12 G =44 G；响应服务费=round(44×1.3)=round(57.2)=**57 G**。选择时现金 1000→943 G，响应服务成本记日报 57 G；公共库存 `item_live_fish`(qty0,value0) 与 `item_water_conditioner`(qty0,value0) **不变**（不采购入库、不虚增库存）。D+1 S2 外部配给一次性覆盖 4 鱼+2 剂：公共出库 qty 0、公共出库成本 0、不二次扣现金，标记清除；D+1 S3 该组不因该两项缺货扣 W−20。D+2 起公共库存仍为 0，若需要则再次缺货；D+2 准备阶段采购 4 鱼(32 G)+2 剂(12 G)=44 G，现金 943→899 G，入库后库存 `(fish 4,32)`/`(conditioner 2,12)`；D+2 S2 公共出库 4 鱼+2 剂，公共耗材成本 44 G（仅日报成本，不再扣现金），qty/value 归 0；D+3 无库存则再次按公共缺货规则，不重复扣原 57 G，也不能再次使用已清除标记。
2. **`inc_ex_livefood_shortage` A/B（小型展示外部配给）**：
   - **目标展示单位**：06 §1.4 确定性选中的目标展箱内依赖短缺 `item_*` 的第一个计价单位（群/群落=1 群或群落；只=1 只）；`item_nectar` 以 1 座 `bld_ex_butterfly` 温室为 1 配给单位（1 份/温室/日）。
   - **数量/配方**：按 11 该目标单位 D+1 当日用量锁定；A 原配方=原短缺 `item_*` 等量；B 仅在 11 有明列替代时可选：`item_nectar`→`item_leafy_bundle`×1 份/温室/日；`ani_ex_startortoise` 的 `item_leafy_bundle`→`item_rare_grass`×1 份/只/日（二选一不双扣）；其他 `item_live_insects`/`item_live_rodent`/未列明用途无替代，B 置灰提示。D+1 配方量为 0（如球蟒乳鼠仅偶数营业日，奇数日）则 A/B 置灰提示「下一营业日无需该配方」。
   - **费用/时点**：A 费12、B 费8，均无员工要求（B 需 `bld_diet_kitchen` Lv1+ 且替代配方适用）；D+1 准备阶段即时扣，计入整改投入，不占 S8 损失封顶；成功响应持久化标记，不写公共库存、不生成入库行。
   - **S2 执行/清除/恢复**：D+1 S2 优先以外部配给一次性覆盖目标单位该短缺料需求（A 原 SKU 等量；B 替代 SKU 等量），不扣公共库存、不记公共出库成本、不二次收费；其他单位/展箱/物种不共享；用后立即清标记；D+1 该单位该料视为足量，S3 不按该料缺货扣 W；D+2 起仍按公共库存正常扣，未补货则再次缺货。若 D+1 S1 前目标单位移出/停展/为空，方案失败、费用不退，按 06 默认展箱停用1日执行，标记作废；若单位数量变化，多出需求走公共库存，剩余外配作废不退不转库存。
   - **完整算例 A（球蟒1只，D+1 为偶数营业日，鼠源短缺；期初 Cash=500 G）**：A 响应费 12 G，现金 500→488 G；外部配给锁定 `item_live_rodent`×1 份，不写公共库存（公共 `rodent` 仍 qty0/value0）；D+1 S2 外部配给覆盖 1 份，公共出库 qty0/成本0、不二次扣现金，标记清除；D+1 S3 该单位不因鼠源缺货扣 W−8。D+2 为奇数营业日球蟒无需鼠源（无缺货）；D+3 偶数日若公共库存仍0，需在 D+3 准备阶段采购1份（6 G，现金 488→482 G；入库 qty1/value6）并在 D+3 S2 出库（公共耗材成本 6 G，不扣现金；出库后 qty0/value0），否则 D+3 再次缺货；不重复扣 A 的 12 G。B 对球蟒无适用替代配方：按钮置灰并提示「11 无适用替代配方，仅可选 A/C」。
   - **完整算例 B（1 座 `bld_ex_butterfly` 温室中蝴蝶目标单位，`item_nectar` 短缺；期初 Cash=500 G）**：B 响应费 8 G，需 `bld_diet_kitchen` Lv1+ 且 11 适用替代成立；现金 500→492 G；外部配给锁定替代配方 `item_leafy_bundle`×1 份/温室/日（不再配原 `item_nectar`），不入公共库存；设公共库存 `item_nectar`(qty0,value0)、`item_leafy_bundle`(qty2,value6) 均不变（外部替代不扣公共 leafy，也不增加公共库存）；D+1 S2 外部配给覆盖温室当日花蜜需求，公共出库 qty0/成本0、不二次扣现金，标记清除；D+1 S3 该温室不因花蜜缺货扣 W−8。D+2 若不补货，公共 `nectar` 仍0则再次缺货；D+2 采购1份 `item_nectar`（4 G，现金492→488 G；入库 qty1/value4），D+2 S2 公共出库1份（成本4 G，不扣现金，qty/value归0），恢复；不重复扣 B 的 8 G，公共 leafy 2份仍留作其他用途（未被外配冒充消耗）。若短缺为 `item_live_rodent`/未登记替代的 `item_live_insects`，B 无适用替代，置灰并提示，只能选 A/C。
3. **通用边界**：外部配给只服务 06 明列事故的对应选项，不改变其他事故抽签/损失/冷却；不与其他组的公共库存/事故配给共享；不进入后备/不触发普通采购补货优先序；S2 出库单据须分列「公共库存出库」与「事故外部配给（不入库、不计公共成本）」；日报「响应服务成本」与「公共库存耗材成本」分列，保证不重复扣费、不凭空出库。

8. **护理/员工**：`wrk_conservation_specialist`（90 G/日，招聘 0）覆盖 2 个珍稀栖地；`wrk_aviculturist`/`wrk_aquarist`/`wrk_exhibitry` 为专业饲养岗（04/05 V2 定义）；设备/耗材不替代员工，缺岗按 05/06 处理。

---

## 2. 经营设备（永久设备 `equip_*`；一次购入，不逐日耗用；适用对象为具体 ID）

| ID | 名称 | 价格 G | 用途/效果（可验证） | 适用对象（动物/建筑 ID） | 单对象生效上限 | 失效/停用/缺货影响 | 解锁 |
|---|---|---|---|---|---|---|---|
| `equip_camera_trap` | 监测相机 | 60 | 珍稀/羞怯动物监测：1 台使 `inc2_rare_theft` 概率 ×0.7；**2 台合计 ×0.55**（金丝猴/穿山甲等清单需×2）；`inc2_rare_stress` 监测到位；不改变 W | 全部 R4/R5 珍稀及大型鸟猛禽/水族旗舰 | **2 台/对象**（第3台无效，不要求购买无效第3台） | 未装不影响生存；拆/停用则修正失效，恢复自动恢复 | `bld_quarantine` 已建或 Day≥8 |
| `equip_cool_pad` | 降温垫 | 60 | 热应激防护：`inc2_rare_stress` 中“高温/拥挤”修正 ×0.8；02 未定义普通高温日 W 项，不另设额外 W 惩罚 | `ani_giant_panda`、`ani_golden_monkey`、`ani_av_ibis`、`ani_snow_leopard`（降温）、`ani_redpanda`、`ani_alpaca`、`ani_elephant`、`ani_giraffe`、`ani_av_eagleowl`、`ani_av_vulture`等热敏感物种 | 2 台/栖地（叠加至 ×0.7；第3台无效） | 未装 → 高温/应激修正不生效 | Day≥5 或 Rep≥45 |
| `equip_nest_box` | 巢箱/恒温箱 | 80 | 繁育/育幼前置：有巢箱才满足珍稀/普通鸟类/哺乳育幼条件；`bld_rare_nursery` 中幼崽成活 +1（与育幼室合计上限） | `ani_av_ibis`、`ani_av_macaw`（`ani_macaw`）、`ani_av_crane`、`ani_av_stork`、`ani_giant_panda`、`ani_golden_monkey`、`ani_chinese_pangolin` | 2 个/稀有鸟类栖地（朱鹮链固定×2）；育幼室内 1 个/槽 | 未装 → 仅繁育/育幼失效，不影响治疗选项 | Day≥4 或 `bld_rare_nursery` 建成 |
| `equip_water_filter` | 过滤机 | 70 | WQ 必需支持项之一：至少 1 台使 WQ 支持满足“过滤器”项（缺装则 S3 WQ 缺该支持项）；**第2台仅作事故/故障冗余**，不额外改变 WQ 单步更新、不降低水质剂整数剂量；对 `inc_aq_water_quality`/`inc_aq_filter_fail` 缓冲按 06；最多 2 台/对象 | 全部 `bld_aq_*` 水族缸、`bld_pool_large` 深水池（1–2台/池）；`ani_aq_chinese_sturgeon` 需 ×2；`ani_aq_octopus`/海马/水母/海龙 需至少 ×1 | 2 台/对象 | 未装/停用/故障 → WQ 支持缺过滤器项；停用或故障按 06 事件；过滤器不免水质剂整数剂量 | 初始（`bld_aq_fw_school` 或 `bld_aq_tank_l` 连通；`bld_pool_large` 建成） |
| `equip_incubator` | 孵化箱 | 90 | 珍稀/育种孵化：`ani_aq_chinese_sturgeon` 保育科研前置；`bld_rare_nursery` 中鱼卵/幼体育幼 +1 槽；普通爬行卵孵化可用 | `ani_aq_chinese_sturgeon`、`ani_av_ibis`（备选）、爬行/两栖卵（`ani_ex_*` 可繁育者）、`bld_rare_nursery` | 1 台/稀有栖地/育幼室 | 未装 → 不能孵化/育幼加成；不影响成体展示 | Day≥6 或 Rep≥48 |
| `equip_uvb_lamp` | UVB/晒灯 | 45 | 爬行/两栖温区+UVB：满足 ex-dry/ex-rain 温光条件；`inc_ex_thermal` 概率 ×0.7；缺灯时爬行动物 W−8 | `ani_ex_leogecko`、`ani_ex_daygecko`、`ani_ex_crestedgecko`、`ani_ex_bearded`、`ani_ex_chameleon`、`ani_ex_waterdragon`、`ani_ex_skink`、`ani_ex_startortoise`、`ani_ex_poisondart`、`ani_ex_redtreefrog` | 1 盏/展箱（第2盏不叠加） | 未装→温光不满足、W−8、事故风险升 | Day≥3 或 `bld_ex_terrarium` 连通 |
| `equip_chiller` | 冷水机 | 180 | 冷水物种温控：保持凉爽；无冷水机时高温/停电 `inc_ex_thermal` 风险 ×1.5、W−10 | `ani_ex_axolotl`、`ani_ex_hellbender`、`ani_giant_salamander`、`ani_aq_sturgeon`、`ani_aq_paddlefish`（耐低温大型鲟）、`ani_aq_jellyfish`（水温稳定） | 1 台/缸 | 未装/停用 → 温控失效（06 `inc_ex_thermal`/`inc_utility`） | Day≥6 或 Rep≥50 |
| `equip_mist_system` | 喷雾加湿 | 80 | 降低 `inc_ex_mite`/`inc_ex_butterfly_crash`（×0.8）；非 AIR 支持项（02：AIR 仅需岗位+维护已付，建筑自带通风，无空气耗材/设备），不改变 AIR 单步更新 | `bld_ex_paludarium`、`bld_ex_butterfly`、雨林展箱（`ex-rain`）、`ani_ex_leaf`、`ani_ex_chameleon`、`ani_ex_poisondart`、`ani_ex_redtreefrog` | 1 套/展箱或温室 | 未装/停用→无加湿/事故修正；不影响 AIR 支持判定 | Day≥4 或 `bld_ex_butterfly` 连通 |
| `equip_backup_pump` | 备用电池泵 | 120 | 停电/过滤故障时维持 1 个时段增氧（避免 `inc_aq_fishkill` 立即升级），无需额外耗材；每次触发后需次日重置（准备阶段免费复位） | 全部水族缸（尤其 `ani_aq_octopus`、海马、海龙、水母、鲨/鲼/海龟/中华鲟） | 1 台/缸 | 未装→停电即时按 06 `inc_utility` 处理；停用失效 | Day≥5 或 Rep≥45 |
| `equip_salinity_monitor` | 盐度监测仪 | 70 | `inc_aq_salinity` 概率 ×0.7；SAL 偏离预警（S1 提示）；非 SAL 必需支持项（02：SAL 支持=岗位有效+足量剂量），不改变 SAL 单步更新 | 全部海水/河口缸（含 `ani_manatee`、`ani_dugong`、`ani_horseshoe_crab`、海龟） | 1 台/缸 | 未装→无预警/修正 | 初始（`bld_aq_reef` 连通） |
| `equip_venom_kit` | 防蜇/防咬安全套件 | 60 | 游客/员工蜇咬事故 `inc_aq_sting`/`inc_ex_visitor_bite` 的现金损失与秩序扣分 ×0.7；提供急救说明牌（不消灭事故） | `ani_aq_lionfish`、`ani_aq_jellyfish`、`ani_ex_scorpion`、`ani_ex_tarantula`、`ani_goliath_birdeater`、`ani_ex_poisondart`（仅防接触，不模拟中毒） | 1 套/展箱或触摸缸 | 未装→无减免；停用失效 | Day≥5 或 Rep≥45 |
| `equip_ant_formicarium` | 蚂蚁观察巢 | 90 | 切叶蚁群落必需展示模块（无则不能展示）；非 AIR 支持项（不改变 AIR 单步更新），缺装按 06 `inc_ex_escape` 风险 | `ani_ex_antcolony` | 1 个/群落 | 未装→不可展示/`inc_ex_escape` 风险 | Rep≥46 或 Day≥6 + `bld_ex_insect` Lv2 |
| `equip_host_plant` | 蝴蝶寄主植物带 | 100 | 蝴蝶温室必需：满足蝴蝶繁育/羽化条件；`inc_ex_butterfly_crash` 概率 ×0.8 | `ani_ex_monarch`（乳草）、`ani_ex_morpho`、`ani_ex_owlbutterfly`；`bld_ex_butterfly` | 1 套/蝴蝶温室 | 未装→不能繁育且 crash 风险升 | `bld_ex_butterfly` 连通 |
| `equip_uvb_lamp` 等自研设备 | — | — | 本表共 13 项 `equip_*`，即 00 §1 现行目录 equip13；该 5 项（camera_trap/cool_pad/nest_box/water_filter/incubator）已包含在表内，其余 8 项为水产/展箱/安全设备；无重复 ID | — | — | — | — |

> 注：47 建筑目录不含旧草案建筑别名；过滤统一用 `equip_water_filter` 永久设备，检疫统一用 `bld_quarantine`（+`item_quarantine_kit`）。本表 `equip_*` 为永久设备，无日耗、无日维护；建筑维护按 02 §1/04。

### 2.1 8 种珍稀核心必要设备与生效上限（现行参数清单）

| 物种（R） | 必要设备（ID×数） | 其他可加装（不强制） | 单对象生效上限/效果 |
|---|---|---|---|
| `ani_giant_panda`（R5） | `equip_cool_pad`×2、`equip_camera_trap`×1 | 无 | 降温垫 2 台上限（合计 ×0.7）；相机 2 台上限（1台×0.7/2台×0.55） |
| `ani_golden_monkey`（R4） | `equip_camera_trap`×2、`equip_cool_pad`×1 | 无 | 相机 2 台上限（×0.55）；降温垫 2 台上限 |
| `ani_snow_leopard`（R4） | `equip_cool_pad`×1、`equip_camera_trap`×1 | 无 | 各 2 台上限；第 2 台可补效，不强制 |
| `ani_chinese_pangolin`（R5） | `equip_camera_trap`×2、`equip_nest_box`×1 | 无 | 相机 2 台上限；巢箱 2 个上限（本种只需 1） |
| `ani_przewalski_horse`（R4） | `equip_camera_trap`×1、`equip_cool_pad`×1 | 无 | 各 2 台上限 |
| `ani_chinese_alligator`（R4） | `equip_water_filter`×2、`equip_cool_pad`×1、`equip_camera_trap`×1 | 无 | 过滤 2 台（WQ 支持至少1台满足过滤器项；第2台冗余，不改变 WQ 单步/不降水质剂整数剂量；事故缓冲按06）；其余各2台上限 |
| `ani_av_ibis`（R4） | `equip_nest_box`×2、`equip_camera_trap`×1 | `equip_cool_pad`×1（热应激） | 巢箱 2 个/栖地（固定×2）；相机 2 台上限 |
| `ani_aq_chinese_sturgeon`（R5） | `equip_water_filter`×2、`equip_incubator`×1 | `equip_camera_trap`×1 | 过滤 2 台上限；孵化箱 1 台/缸（第2台无效，不要求购买） |

> 结论：`equip_camera_trap` 单对象上限为 **2 台**（1 台×0.7，2 台合计×0.55，第 3 台无效且不提示购买）；现行清单中金丝猴/穿山甲×2 合法且有效；其余设备上限见 §2 表，**不要求玩家购买超过上限的无效设备**。

---

## 3. 日耗材与消耗品（`item_*`；采购入库、S2 扣库；无日耗用则写明）

> **价格与采购口径（现行 00 §1/02 §1/11 本表）**：本表 20 项经营耗材/库存与 1 项珍稀成品 `item_rare_souvenir` 构成 item21；下列价格/单位为现行参数，既有 11 项已并入并延展，现行统一按本表与 00/02。每项均**采购即时扣现金**；S2 按“适用对象×每日用量”扣公共库存（同一展示单位/建筑只扣一次）；缺货按 02 §2 与各卡/本表生效；公共库存补货+次日 S2 足量扣库后恢复，事故外部配给按 §1.2。**基础日成本已含基础饲料，表中专用耗材不重复扣基础饲料；基础日费与专用库存分列，不双计也不漏项**。

| ID | 名称 | 采购价 G/单位 | 单位 | 适用对象（动物 ID/建筑） | 每日用量 | 缺货效果（S3 起） | 替代/补货 | 解锁 |
|---|---|---|---|---|---|---|---|---|
| `item_bamboo_shoot` | 竹笋 | 5 | 份 | `ani_giant_panda` | 4 份/只/日（现行 11） | 稀有缺货：W−20、吸引×0.8、`inc2_rare_supply_shortage` | 补货；`bld_diet_kitchen` Lv2×0.85 | 初始 |
| `item_leafy_bundle` | 树叶/精料 | 3 | 份 | `ani_giant_panda`、`ani_golden_monkey`、叶䗛/竹节虫 `ani_ex_leaf`/`ani_ex_stick`、`ani_ex_startortoise`、`ani_ex_bearded`、`ani_ex_skink`、`ani_giant_african_snail`、`ani_ex_antcolony`（叶片） | 大熊猫 2 份/只/日；金丝猴 4/只/日；叶䗛/竹节虫 1 份/群/日；星龟 1 份/只/日（与 `item_rare_grass` 1 份/只/日二选一，不双扣）；鬃狮/石龙子/蜗牛 1 份/只/日；切叶蚁 2 份/群落/日 | 对应对象 W−8~−20（按稀有/普通）；叶䗛/竹节虫/切叶蚁/星龟 `inc_ex_livefood_shortage` | 补货；厨房折扣对稀有；星龟可用 `item_rare_grass` 1:1 替代（按 §1.2） | 初始 |
| `item_meat_rib` | 带骨肉 | 18 | 份 | `ani_snow_leopard`、`ani_av_vulture`、`ani_av_eagleowl`（扬子鳄不适用，扬子鳄主食按 `item_live_fish`） | 雪豹 2 份/只/日；秃鹫 1 份/只/日；雕鸮 1 份/只/日（可用 `item_raptor_chick` 1:1 替代，不并扣） | 稀有缺货按 §1.4 W−20；猛禽 W−10、`inc_av_feather_pick` | 补货；K 集合内采购按厨房折 | Day≥4 |
| `item_ant_termite` | 蚁类饲料 | 12 | 份 | `ani_chinese_pangolin`（主笔）；本块无（`ani_ex_antcolony` 用叶片不喂蚁饲料） | 4 份/只/日（穿山甲，现行 11） | 稀有缺货 W−20、`inc2_rare_supply_shortage` | 补货；厨房折 | Day≥4 |
| `item_rare_grass` | 珍稀牧草 | 4 | 份 | `ani_przewalski_horse`（主笔）、`ani_ex_startortoise`（与 `item_leafy_bundle` 二选一） | 野马 3 份/只/日；星龟 1 份/只/日（替代 `item_leafy_bundle`，二者不双扣） | 稀有 W−20；星龟 W−8 | 补货；厨房折；星龟可由 `item_leafy_bundle` 1:1 替代 | 初始 |
| `item_formula_milk` | 幼崽特配奶 | 10 | 份 | 主笔稀哺乳幼崽（大熊猫/金丝猴）、`bld_rare_nursery` 育幼；本块 `ani_av_ibis` 不用（用活鱼） | 育幼室每幼崽 1 份/日（按 `bld_rare_nursery` 内幼崽数） | 幼崽 W−10、育幼成活 −1；`inc2_rare_disease` 风险 | 补货；厨房折 | 初始（育幼室/保育中心） |
| `item_live_fish` | 活鱼 | 8 | 份 | `ani_av_ibis`、`ani_aq_chinese_sturgeon`、`ani_chinese_alligator`（扬子鳄珍稀专用配方）、`ani_av_heron`、`ani_av_stork`、`ani_av_crane`、`ani_av_kingfisher`、`ani_aq_gar`/`ani_aq_arowana`/`ani_aq_piranha` | 朱鹮 2 份/只/日；中华鲟 3 份/只/日；**扬子鳄 2 份/只/日**；鹭/鹳/鹤/翠鸟 1 份/只/日；**红腹食人鱼（`ani_aq_piranha`）6 份/群/日（6尾/群×1份/只/日）**；水族大型鱼按卡（1 份/只/日）；海龟不适用（用 `item_sea_greens`）；匙吻鲟不适用（滤食，用 `item_live_shrimp`） | 稀有 W−20、`inc2_rare_supply_shortage`；普通 W−8~−10、`inc_aq_fishkill`/`inc_av_feather_pick` | 补货；`item_live_fish` 可被厨房折扣 | 初始 |
| `item_water_conditioner` | 水质调节剂 | 6 | 份 | 全部 `bld_aq_*` 水族缸、`bld_aviary_wetland`、`bld_ex_paludarium`、`bld_pool_large` 深水池、`bld_cold_house` 内置冷水池；朱鹮/中华鲟/海牛/儒艮/海龟/海马等 | **去重优先级**：①物种专用配方按只/日优先——`ani_av_ibis` 1 份/只/日、`ani_aq_chinese_sturgeon` 2 份/只/日、`ani_chinese_alligator` 1 份/只/日（同舍/同缸多只按只数乘，2只=2/4/2份）；②同缸/同舍混养多物种各有专用配方时按各自配方求和；③未被任何物种专用配方覆盖的普通缸按每缸 1 份/日（无专用配方的海兽池 2 份/池/日；两栖水缸 1 份/缸/日）；④已计物种专用配方的缸不再另计普通每缸剂量（不双计、不漏计）；⑤`bld_pool_large` 普通池按每池 1 份/日；若池内有 `ani_chinese_alligator` 等有专用配方的物种，按①/②专用数量求和且不再加普通每池剂量；`bld_cold_house` 内置冷水池（企鹅）无专用配方，按每池 1 份/日 | S2 未扣足/缺货 → S3 起该对象 WQ/SAL 支持缺“剂量”项并按 02 §2 单步更新（不是另加日降）；稀有物种缺货统一 W−20（不另叠兽医−10/其他料扣分）；普通对象按对应卡/06；`equip_water_filter` 不减少本项整数日剂量 | 公共库存补货并次日 S2 足量出库恢复；事故外部配给按 §1.2；K 集合内采购按厨房折；`equip_water_filter` 不免耗材 | 初始 |
| `item_med_vet` | 兽医耗材 | 15 | 份 | 全部 R4/R5 稀有（金丝猴/雪豹/穿山甲每日；大熊猫/普氏野马仅偶数营业日；治疗选项消耗）；非稀有治疗选项消耗 | **R4/R5：金丝猴 1 份/只/日、雪豹 1 份/只/日、穿山甲 1 份/只/日；大熊猫 1 份/只/偶数营业日（D%2=0；奇数日不扣，不按每日固定扣、不拆半份）；普氏野马 1 份/只/偶数营业日（同上）；朱鹮/中华鲟/扬子鳄不发生日耗**，仅事故治疗消耗 1–2 份；非稀有仅事故治疗消耗 1–2 份，不做日常 | **统一缺货规则（不叠加）**：任何 R4/R5 所需耗材（含本项）缺货均统一 `W−20`、吸引×0.8、`inc2_rare_supply_shortage` 候选；不另叠兽医−10 或其他饲料扣分；缺货/状态/事故额外扣分每日合计封顶30；需用本项的 06 治疗选项不可用/转外部专家；非稀有仅治疗选项不可用，无日常 W 扣分 | 补货并次日 S2 足量出库恢复；`bld_vetclinic` 不影响库存价 | Day≥4 或 `bld_vetclinic` 连通 |
| `item_quarantine_kit` | 检疫套件 | 25 | 套 | 所有新引进 R4/R5（8种核心）；P1健康证明免检者不用；P2/P3需检疫但不用套件（18） | R4/R5 1套/只，确认时即时扣库；需检疫者检疫1440模拟分钟（1经营日）；P1健康证明有效免检疫；检疫期照付基础费/耗材并占照护名额 | 缺货不能确认R4/R5（无未到货订单；不赊账、不先入栖地）；须已完工 `bld_quarantine` 且有1个空检疫容量；P1免检仍需合法目标容量 | 公共库存补货后恢复；`bld_quarantine` 容量固定 | `bld_quarantine` 连通 |
| `item_rare_souvenir_stock` | 珍稀限定纪念品库存 | 20 | 件 | 游客商品 `item_rare_souvenir`（见 §4）；不直接喂动物 | 每售出 1 件扣 1 件；无日常固定消耗 | 库存 0 → `item_rare_souvenir` 不可售（不扣库存、不可负库存） | 补货；`bld_gift` Lv2 起可售 | 至少 1 种 R4/R5 实际在展且有效最高 `bld_gift` Lv2+（02 §4） |
| `item_raptor_chick` | 猛禽专用雏鸡（补充） | 6 | 份 | `ani_av_falcon`、`ani_av_eagleowl`、`ani_av_vulture` | 1 份/只/日（雕鸮/隼）；秃鹫用 `item_meat_rib`，不重复用本项 | W−8、`inc_av_feather_pick`/`inc_av_raptor_strike` | 补货；可用 `item_meat_rib` 替代（成本更高） | Day≥3 |
| `item_live_insects` | 活昆虫（蟋蟀/果蝇，补充） | 3 | 份 | `ani_ex_poisondart`、`ani_ex_redtreefrog`、`ani_ex_firebellied`、`ani_ex_mantis`、`ani_ex_tarantula`、`ani_ex_scorpion`、`ani_goliath_birdeater`、`ani_ex_crestedgecko`、`ani_ex_daygecko`、`ani_ex_chameleon`、`ani_ex_bearded`、`ani_ex_skink` | 1 份/展示单位/日（切叶蚁/蜗牛/蝴蝶不用） | `inc_ex_livefood_shortage`、对应 W−8~−12；蜘蛛/蝎 `inc_ex_escape` 风险 | 补货；`item_live_fish` 不替代 | 初始（`bld_ex_insect`） |
| `item_live_rodent` | 乳鼠/小啮齿（补充） | 6 | 份 | `ani_ex_ballpython`（球蟒；幼体可用乳鼠） | 1 份/只/2 营业日（偶数营业日 S2 扣 1 份，不拆半） | `inc_ex_livefood_shortage`、W−8 | 补货；无等值替代；**非 K 集合：原价** | Day≥3 |
| `item_live_shrimp` | 丰年虾/糠虾/浮游微饵（补充） | 6 | 份 | `ani_aq_seahorse`、`ani_aq_seadragon`、`ani_aq_jellyfish`、`ani_aq_cuttlefish`、`ani_aq_octopus`、`ani_aq_paddlefish`（滤食浮游微饵） | 1 份/展示单位/日；`ani_aq_paddlefish` 1 份/只/日 | W−10、`inc_aq_fishkill`/`inc_aq_water_quality` | 补货；无等值替代 | Day≥3 |
| `item_sea_greens` | 海草/海莴苣（补充） | 5 | 份 | `ani_manatee`、`ani_dugong`、`ani_aq_seaturtle` | 海牛 2 份/只/日；儒艮 4 份/只/日；海龟 2 份/只/日 | 海牛/儒艮/海龟 W−12、`inc_aq_water_quality`（稀有按 §1.4）；**非 K 集合：原价（无折扣）** | 补货；`bld_diet_kitchen` 不适用 | Day≥5 |
| `item_calcium` | 钙粉/矿物质（补充） | 2 | 份 | `ani_ex_startortoise`、`ani_ex_bearded`、`ani_ex_skink`、`ani_giant_african_snail` | 1 份/展示单位/2 营业日（偶数营业日 S2 扣 1 份；不拆半份） | W−5、壳/骨骼问题 `inc_ex_mite` 风险 | 补货 | 初始 |
| `item_nectar` | 花蜜/蜜水（补充） | 4 | 份 | `bld_ex_butterfly` 全部蝴蝶（`ani_ex_monarch`/`ani_ex_morpho`/`ani_ex_owlbutterfly`） | 1 份/温室/日 | W−8、`inc_ex_butterfly_crash`、`inc_ex_livefood_shortage` | 补货；可用 `item_leafy_bundle`×1 替代当日（替代日不扣 W、不触发缺货事故，成本按 3 G） | `bld_ex_butterfly` 连通 |
| `item_reef_food` | 珊瑚礁营养/藻类（补充） | 7 | 份 | `bld_aq_reef` 全部礁鱼（clownfish/regalblue/yellowtang/emperor/lionfish/bluespotted） | 1 份/缸/日 | W−8、`inc_aq_water_quality`/`inc_aq_parasite` 风险 | 补货 | `bld_aq_reef` 连通 |
| `item_predator_ration` | 鲨/鲼/大型掠食饵料（补充） | 14 | 份 | 鲨/鳐/海鳝/大型掠食（`ani_aq_reefshark`、`ani_aq_lemonshark`、`ani_aq_nurseshark`、`ani_aq_manta`、`ani_aq_cownose`、`ani_aq_moray`、`ani_aq_humphead`） | 1 份/只/日（鲨/海鳝/唇鱼）；鲼 1 份/群/日；蝠鲼 2 份/只/日 | W−10、`inc_aq_fishkill`/攻击应激；`inc2_rare_*` 若物种属 R4/R5 按现行稀有规则 | 补货；可用 `item_live_fish` 替代（2 份=1 份） | `bld_aq_predator` 连通 |

> 说明：表中“补充”为本策划新增项，均已列入 00 §1 现行 item21 目录，不另设待合并项；数值/库存逻辑按本表执行。任何公共库存缺货均需**补货且次日 S2 成功扣库**才解除，不因停展自动免扣；事故响应外部配给按 §1.2 一次性使用，不改变公共库存。`item_water_conditioner` 按 02 §2 WQ/SAL 支持项与 §1.2 缺货规则生效（现行唯一口径）。

---

## 4. 游客消费商品（`item_rare_souvenir` + `gds_*`；与经营耗材分开）

### 4.1 珍稀限定纪念品（现行 02 §4 独立预算；不占 39 G 基础二消）
| ID | 名称/描述 | 售价 G | 成本/库存 | 适用/目标游客 | 解锁/容量 | 需求/转化 | 收入计算 | 满意/福利 | 缺货/替代/退款 |
|---|---|---|---|---|---|---|---|---|---|
| `item_rare_souvenir` | 珍稀限定纪念品（品种按当前在园 R4/R5 主题包装，不因物种数重复加容量） | 45 | 每件扣 `item_rare_souvenir_stock`×1（采购 20 G/件） | 按 02 §4：限定品需求 `floor((family+study+photo)×0.25)`；每客每日最多 1 件；**不占 39 G**，另计珍稀收藏预算≤45 G/人/日 | 至少 1 种 R4/R5 实际在展且有效最高 `bld_gift` Lv2+；全园取最高有效一座：Lv1 0、Lv2 10 件/日、Lv3 15 件/日；按地图游客比例分配可达名额，再按客群表序与个人序号成交；多店/物种数不加容量 | 需求人数=`floor((family+study+photo)×0.25)`；实际=min(需求, 日供给容量, 库存件数, 可达名额) | 收入=实际件数×45；库存成本=实际件数×20（采购时已扣现金，销售只结转） | 不改变 SA/W；仅日报主题/收藏叙事，不额外加满意分（02 §4） | 库存0不可售；缺货不影响基础纪念品；未售出无退款；已结算不退款 |

### 4.2 其他珍稀主题商店商品（`gds_*`；放在 `bld_gift` 常规商品池，**不增加** `bld_gift` 40/60/80×a(d) 容量与 39 G 上限）
| ID | 名称 | 售价 G | 采购成本 G | 适用/目标游客（偏好权重） | 解锁 | 库存/日供给 | 需求/转化 | 满意/福利 | 缺货/退款 |
|---|---|---|---|---|---|---|---|---|---|
| `gds_ibis_plush` | 朱鹮毛绒 | 28 | 11 | family 0.35 / photo 0.25 / study 0.10 | `ani_av_ibis` 在园 + `bld_gift` | 不扣 `item_rare_souvenir_stock`；属 `bld_gift` 普通商品池，按 `bld_gift` 可达容量与普通库存，日供给=min(10,库存) | 与常规纪念品共用成交名额，按偏好权重选取；成交≤`bld_gift` 可达容量 | 不额外加满意分（仅日报主题展示，02 §4） | 缺货选其他 `gds_*`/普通纪念品 SKU；S5 前可取消退 22 G，S5 后不退 |
| `gds_crane_scarf` | 丹顶鹤丝巾 | 26 | 10 | photo 0.30 / senior 0.15 / family 0.10 | `ani_av_crane` 在园 | 同上 | 同上 | 同上 | 同上 |
| `gds_vulture_badge` | 兀鹫保育徽章 | 12 | 4 | study 0.30 / photo 0.20 | `ani_av_vulture` 在园 | 同上 | 同上 | 同上 | 同上 |
| `gds_hornbill_model` | 双角犀鸟木雕 | 30 | 12 | family 0.15 / photo 0.25 | `ani_av_hornbill` 在园 | 同上 | 同上 | 同上 | 同上 |
| `gds_seaturtle_bottle` | 海龟再生水瓶 | 32 | 13 | study 0.25 / photo 0.20 | `ani_aq_seaturtle` 在园 | 同上 | 同上 | 同上 | 同上 |
| `gds_manta_magnet` | 蝠鲼冰箱贴 | 10 | 3 | family 0.25 / photo 0.20 | `ani_aq_manta` 在园 | 同上 | 同上 | 同上 | 同上 |
| `gds_shark_plush` | 鲨鱼毛绒 | 30 | 12 | family 0.25 / photo 0.15 | 任一鲨在园（`ani_aq_reefshark`/`lemonshark`/`nurseshark`） | 同上 | 同上 | 同上 | 同上 |
| `gds_seahorse_keychain` | 海马钥匙扣 | 8 | 2 | family 0.20 / study 0.20 | 任一海马/海龙在园 | 同上 | 同上 | 同上 | 同上 |
| `gds_butterfly_book` | 蝴蝶科普图鉴 | 18 | 6 | study 0.30 / family 0.15 | 任一蝴蝶在园 | 同上 | 同上 | 同上 | 同上 |
| `gds_octopus_toy` | 章鱼解谜玩具 | 22 | 8 | family 0.20 / study 0.20 | `ani_aq_octopus` 在园 | 同上 | 同上 | 同上 | 同上 |
| `gds_rare_guide` | 珍稀物种导览册 | 15 | 5 | study 0.20 / family 0.15 / photo 0.15 | 园内≥1 种 R4/R5（或园内≥3 种 P3） | 同上 | 同上 | 同上 | 同上 |

> **主题SKU差异定价（主笔13/17/11并轨）**：取消旧“所有gds统一22 G/件”临时约束；11个`gds_*`采购成本/客群偏好/解锁/库存规则不变，17独立售价按本表：`gds_ibis_plush`28、`gds_crane_scarf`26、`gds_vulture_badge`12、`gds_hornbill_model`30、`gds_seaturtle_bottle`32、`gds_manta_magnet`10、`gds_shark_plush`30、`gds_seahorse_keychain`8、`gds_butterfly_book`18、`gds_octopus_toy`22、`gds_rare_guide`15 G/件。所有gds仍属普通商品池，不增成交人数/容量；每客每日普通或限定纪念品合计最多1件；普通二消上限按02/17统一钱包执行。**珍稀限定**`item_rare_souvenir`仍45 G/件、库存成本20 G/件，走独立珍稀收藏预算；`exp_*`10项/`don_*`9项不变。旧22 G仅作11未并轨前历史兼容，现行以本表/17为准。
---

## 5. 付费体验与服务（`exp_*`；S5 结算，需前置对象；不消耗员工覆盖/照护名额，仅要求在岗作为前置；按 02 §4 现行规则执行）

> **现行 02 §4 体验规则（现行定稿）**：每营业日玩家最多开启 **3 个项目**；按本表表序依次分配。项目单价/人数上限/每人成本及目标率取本表。每类候选 `floor(该客群人数×参与率)`，按个人序号从低到高取；逐客检查：该项目未参加、已参加体验 <2、剩余体验预算 ≥ 单价、项目容量及前置有效。通过则扣预算、记一次参与、收入单价、营业现金成本每人成本；**现金不足支付成本时停止新增名额，不借款**。不同项目可有相同人，但每客每日最多 2 项/30 G，不得超限。该客体验加分=`2×实际参与次数`（上限 4）；全园 `SA = round(Σ clamp(0,100,SA0+该客加分)/N)`，不能一项直接给 4；后续捐赠读取此 SA。体验与珍稀限定品另设独立预算，不与 39 G 普通二消混算。**收入/成本**：`体验收入=实际参与×单价`，`体验成本=实际参与×每人耗材成本`，`净贡献=(单价−每人成本)×实际参与`（不含员工工资；员工仅为在岗前置，不重复计薪）。**不改变 W**（除个别项目明列触摸压力），不改变门票/餐饮/基础二消。**退款/取消**：S5 结算前（准备阶段）可取消预约/关闭体验，不收费；结算后未参与（容量不足/前置失效）不收费；已结算收入不退款；若因事故停用前置，体验自动暂停，次日恢复。**缺货/替代**：依赖 `item_*` 的体验若耗材缺货则不可用；不适合接触的珍稀动物一律以**远距观察/讲解/周边**替代（见备注）。
>
> | ID | 名称/内容 | 前置对象（建筑/动物/员工/设备/耗材） | 解锁 | 单价 G/人 | 日容量 人 | 目标客群与参与率 | 每人成本 G | 需求/转化与收入 | 满意/福利影响 | 缺货/替代/取消 |
> |---|---|---|---|---|---|---|---|---|---|---|
> | `exp_ibis_wetland` | 朱鹮湿地远距观察+保育讲解（望远镜，不触摸） | `bld_aviary_wetland` Lv2+ + `ani_av_ibis` + 在岗 `wrk_aviculturist` 或 `wrk_guide`；耗材 `item_live_fish`（展示用，不从体验重复扣） | Rep≥74 且朱鹮在园 | 18 | 20 | photo 0.35 / study 0.30 / family 0.20 | 2 | `需求=floor(ΣN_i×率)`；`实际=min(需求,20)`；`净=(18−2)×实际` | 参与 +2 SA（02 §4：该客≤2项/30G，上限+4）；朱鹮 W 不变（不投喂不触摸） | 鸟舍停用/朱鹮停展 → 暂停；可用 `gds_ibis_plush`/`item_rare_souvenir` 替代消费 |
> | `exp_raptor_flight` | 猛禽飞行演示（隔网观看） | `bld_av_large` + 任一 `ani_av_vulture`/`ani_av_falcon`/`ani_av_eagleowl` + 在岗 `wrk_aviculturist` | Rep≥48 或 Day≥6 | 20 | 30 | photo 0.40 / family 0.25 / study 0.20 | 4 | `实际=min(需求,30)`；`净=16×实际` | 参与 +2 SA（02 §4）；训练压力以演示日 `inc_av_raptor_strike` 概率 ×1.2 表示；不额外改 W | 无猛禽/网舍停用 → 暂停；替代 `exp_rare_encounter`/周边 |
> | `exp_aq_shark_feed` | 鲨/鳐喂食秀（隔玻璃讲解，不接触） | `bld_aq_predator` + 任一鲨/鳐（`ani_aq_reefshark`/`lemonshark`/`nurseshark`/`manta`/`cownose`）+ 在岗 `wrk_aquarist` | Rep≥56 或 Day≥9 | 22 | 30 | photo 0.35 / family 0.25 / study 0.20 | 3 | `实际=min(需求,30)`；`净=19×实际` | 参与 +2 SA（02 §4）；无 W 变化 | 缸停用 → 暂停；替代 `exp_aq_backstage`/周边 |
> | `exp_aq_backstage` | 水族后台之旅（过滤/特配厨房/检疫科普） | `bld_quarantine` + `bld_diet_kitchen` + 在岗 `wrk_aquarist` | Rep≥55 且 Day≥8 | 28 | 12 | study 0.30 / photo 0.25 / family 0.15 | 5 | `实际=min(需求,12)`；`净=23×实际` | 参与 +2 SA（02 §4）；不改变 W；`inc2_rare_disease` 隔离区不开放后台（必须无活跃隔离） | 有活跃检疫/隔离 → 暂停；替代 `exp_aq_seahorse` |
> | `exp_aq_jelly` | 水母灯语讲解（暗光观察） | `bld_aq_jelly` + `ani_aq_jellyfish` + 在岗 `wrk_aquarist` + `equip_salinity_monitor` | `bld_aq_jelly` 连通 | 12 | 25 | family 0.30 / photo 0.25 / study 0.15 | 2 | `实际=min(需求,25)`；`净=10×实际` | 参与 +2 SA（02 §4）；不触摸（防刺提示） | 缸停用/缺货 → 暂停；替代 `exp_touch_horseshoe`（仅鲎，不触摸水母） |
> | `exp_aq_seahorse` | 海马育儿袋观察讲解 | `bld_aq_spec` + `ani_aq_seahorse` 或 `ani_aq_seadragon` + 在岗 `wrk_aquarist` | Rep≥46 或 Day≥6 | 14 | 20 | study 0.30 / family 0.20 / photo 0.15 | 2 | `实际=min(需求,20)`；`净=12×实际` | 参与 +2 SA（02 §4）；不改变 W | 缸停用 → 暂停；替代 `gds_seahorse_keychain` |
> | `exp_touch_horseshoe` | 浅海鲎触摸科普（仅手指轻触鲎壳，不抓取；有洗手台） | `bld_aq_touch` + `ani_horseshoe_crab` + 在岗 `wrk_aquarist` | Rep≥50 或 Day≥7 | 12 | 20 | family 0.30 / study 0.25 / senior 0.10 | 2 | `实际=min(需求,20)`；`净=10×实际` | 参与 +2 SA（02 §4）；不改变 W（触摸压力仅日报叙事提示，不写入 02 W 公式） | 缺鲎/缸停用 → 暂停；替代 `exp_aq_jelly`/科普牌 |
> | `exp_butterfly_hatch` | 蝴蝶羽化观察与放飞科普（不抓成虫） | `bld_ex_butterfly` + `equip_host_plant` + 任一蝴蝶 + 在岗 `wrk_exhibitry` 或 `wrk_guide` | `bld_ex_butterfly` 连通 | 14 | 25 | family 0.30 / study 0.25 / photo 0.15 | 2 | `实际=min(需求,25)`；`净=12×实际` | 参与 +2 SA（02 §4）；不抓蝶，`inc_ex_butterfly_crash` 当日风险不因体验改变 | 温室停用/羽化崩溃 → 暂停；替代 `gds_butterfly_book` |
> | `exp_night_insects` | 夜探昆虫/蛛形安全讲解（隔箱手电，不接触毒虫） | `bld_ex_insect` + 任一昆虫/蛛形 + 在岗 `wrk_exhibitry` + `equip_venom_kit`（有毒类） | Rep≥46 或 Day≥6 | 16 | 20 | family 0.25 / study 0.25 / photo 0.10 | 2 | `实际=min(需求,20)`；`净=14×实际` | 参与 +2 SA（02 §4）；不改变 W；禁止触摸 | 展箱停用 → 暂停；替代 `gds_butterfly_book`/科普牌 |
> | `exp_rare_encounter` | 珍稀动物远距观察专线（含导览员/保育专家讲解） | 园内≥2 种 R4/R5 且均展示中 + 在岗 `wrk_guide` 或 `wrk_conservation_specialist` | 园内≥2 种 R4/R5 | 25 | 20 | photo 0.35 / study 0.35 / family 0.20 | 4 | `实际=min(需求,20)`；`净=21×实际` | 参与 +2 SA（02 §4）；全部远距，不改变 W | 任一 R4/R5 停展/隔离 → 暂停；替代 `gds_rare_guide`+`item_rare_souvenir` |

> **不适用接触的珍稀替代**：`ani_av_ibis`（朱鹮）只用 `exp_ibis_wetland` 远距+`gds_ibis_plush`/`item_rare_souvenir`；`ani_aq_chinese_sturgeon`（中华鲟）只用 `exp_aq_backstage`/`exp_rare_encounter`+限定品+`don_rare_sturgeon_river`；`ani_snow_leopard`、`ani_giant_panda`、`ani_chinese_pangolin` 等主笔 R4/R5 亦不设触摸体验（由现行 03/05/11 定义）。**不设“每只珍稀动物都能互动收费”**：付费项目仅限表列对象与前置，每项有容量与转化上限。

---

## 6. 保育捐赠项目（`don_*`；不新增捐赠倍率公式，仅分流与展示项目）

> **完全按 02 §4 现行捐赠规则（不再用旧12口径）**：`捐赠最终率 = clamp(0, 0.35, clamp(0,0.35,(SA−68)/100) × (W_score/100) × sci_mult × (1 + 0.01×min(5, 在展珍稀种数)))`，其中 `SA` 为体验加分后的当日最终 SA（不是 SA_pre）；`W_score` 为全园福利分；`sci_mult` 取有效最高科普馆 Lv1/2/3=1.3/1.45/1.6，否则 1；每个 R4/R5 在展物种只计 1 次，最多 +0.05，最终仍 clamp 0.35。`捐赠人数=floor(N×最终捐赠率)`、**每人 2 G**（计入 39 G=餐15+普通商品22+捐2，不含门票）。`don_*` 只是把当日捐赠按项目分流/展示，不改变总捐赠额、不叠加第二套公式；02 规则：**don9 在已解锁项目按 ID 轮流分流一次**，无对应进 `don_general_park`；不设每项最低次数，游客每日仅 1 次 2 G 捐赠名额；项目总额仅用于日报/图鉴进度展示与保育合作槽对齐，不新增可兑换现金。若园内没有对应动物/项目未解锁，该项目不显示，捐赠自动进入 `don_general_park`（园区保育基金）。

| ID | 项目名/用途 | 对应物种（动物 ID） | 解锁 | 单位/金额 | 需求/分流 | 效果/上限/取消 |
|---|---|---|---|---|---|---|
| `don_general_park` | 园区保育基金（兜底） | 任一展示物种/无 R4R5 时 | 初始 | 2 G/人/次 | 未选择定向项目时默认 | 仅计入总捐赠，无额外效果 |
| `don_giant_panda` | 大熊猫栖息地保护 | `ani_giant_panda` | 大熊猫展示中 | 2 G/人/次 | 偏好 family/study/photo；按已解锁项目 ID 轮流分流一次（02） | 日报项目进度；不改变总捐赠额 |
| `don_golden_monkey` | 川金丝猴森林保护 | `ani_golden_monkey` | 展示中 | 2 G/人/次 | 偏好 study/photo/family；按项目 ID 轮流分流 | 同上 |
| `don_snow_leopard` | 雪豹山地保护 | `ani_snow_leopard` | 展示中 | 2 G/人/次 | 偏好 photo/study；按项目 ID 轮流分流 | 同上 |
| `don_chinese_pangolin` | 中华穿山甲保护 | `ani_chinese_pangolin` | 展示中 | 2 G/人/次 | 偏好 study/photo；按项目 ID 轮流分流 | 同上 |
| `don_przewalski_horse` | 普氏野马草原保护 | `ani_przewalski_horse` | 展示中 | 2 G/人/次 | 偏好 family/photo；按项目 ID 轮流分流 | 同上 |
| `don_chinese_alligator` | 扬子鳄湿地保护 | `ani_chinese_alligator` | 展示中 | 2 G/人/次 | 偏好 family/study/photo；按项目 ID 轮流分流 | 同上 |
| `don_rare_ibis_wetland` | 朱鹮湿地恢复 | `ani_av_ibis` | 朱鹮展示中（R4） | 2 G/人/次 | 偏好 photo/study/family；按已解锁项目 ID 轮流分流（02） | 日报项目进度；**不额外加捐赠倍率**（倍率由 12 的 R4/R5 物种数 +0.01 计算） |
| `don_rare_sturgeon_river` | 中华鲟长江流域保护 | `ani_aq_chinese_sturgeon` | 中华鲟展示中（R5） | 2 G/人/次 | 偏好 photo/study/family；按项目 ID 轮流分流（02） | 同上 |

- **取消/退款**：捐赠在 S5 结算后不可退；准备阶段（S5 前）可取消定向选择，不收费；若选定项目在 S5 时对应动物已不在园/停展，自动转入 `don_general_park`，不退款也不重复收费。**缺货**：不适用（无库存）；`don_*` 不可与其他 `don_*` 同日叠加（每客每日 1 次 2 G）。

---

## 7A. 8 种珍稀核心配套总表（全 8 种逐项；本块负责 `ani_av_ibis` 与 `ani_aq_chinese_sturgeon`；其余 6 种按现行 00/02 与 11 本表登记 ID/数量（12 仅作配套/历史对照，算例不抄作验收））

| 物种 ID（稀有度） | 建筑/适配 | 岗位（ID/占用） | 永久设备（ID×数/一次价） | 日耗材（ID×量，原价/日） | 特有事故 inc_ID（D+1选项） | 付费体验/商品/捐赠 |
|---|---|---|---|---|---|---|
| `ani_giant_panda`（R5） | `bld_hab_large` Lv2 或 `bld_tropical` Lv2；保育中心 Lv2；检疫1日 | `wrk_keeper`+`wrk_conservation_specialist`(1/2名额)+`wrk_vet` | `equip_cool_pad`×2(120)+`equip_camera_trap`×1(60) | `item_bamboo_shoot`×4(20)+`item_leafy_bundle`×2(6)=26 G/只/日；另 **`item_med_vet`×1(15) 仅偶数营业日/只**（奇数日不扣，不按每日固定扣；偶数日总41 G/只） | `inc2_rare_disease`(A隔离35需兽医/B停展0/C外聘60)；`inc_epidemic`/`inc_stress`/`inc_protest` | `exp_rare_encounter`；`item_rare_souvenir`；`don_giant_panda` |
| `ani_golden_monkey`（R4） | `bld_hab_large` Lv2 或 `bld_tropical` Lv2；保育中心 Lv2；检疫1日 | `wrk_keeper`+`wrk_conservation_specialist`+`wrk_vet` | `equip_camera_trap`×2(120)+`equip_cool_pad`×1(60) | `item_leafy_bundle`×4(12)+`item_med_vet`×1(15)=27 G | `inc2_rare_stress`(A丰容限流25/B停展0/C专家45)；`inc_epidemic`/`inc_stress`/`inc_protest` | `exp_rare_encounter`；`item_rare_souvenir`；`don_golden_monkey` |
| `ani_snow_leopard`（R4） | `bld_cold_house` Lv1 或 `bld_hab_large` Lv1+；保育中心 Lv1；检疫1日 | `wrk_keeper`+`wrk_conservation_specialist`+`wrk_vet`；≥1 保安在岗 | `equip_cool_pad`×1(60)+`equip_camera_trap`×1(60) | `item_meat_rib`×2(36)+`item_med_vet`×1(15)=51 G | `inc2_rare_disease`、`inc_escape`、`inc2_rare_theft`(A增派保安30/B联网围栏50/C停展0)、`inc_stress` | `exp_rare_encounter`；`item_rare_souvenir`；`don_snow_leopard` |
| `ani_chinese_pangolin`（R5） | `bld_tropical` Lv2；保育中心 Lv2；检疫1日 | `wrk_keeper`+`wrk_conservation_specialist`+`wrk_vet` | `equip_camera_trap`×2(120)+`equip_nest_box`×1(80) | `item_ant_termite`×4(48)+`item_med_vet`×1(15)=63 G | `inc2_rare_supply_shortage`(A紧急采购/B替代30需厨房Lv2/C停展0)、`inc2_rare_stress`、`inc2_rare_disease`、`inc_protest` | `exp_rare_encounter`；`item_rare_souvenir`；`don_chinese_pangolin` |
| `ani_przewalski_horse`（R4） | `bld_hab_large` Lv1；保育中心 Lv1；检疫1日；群体3–6 | `wrk_keeper`+`wrk_conservation_specialist`+`wrk_vet` | `equip_camera_trap`×1(60)+`equip_cool_pad`×1(60) | `item_rare_grass`×3(12)+`item_med_vet`×1/2日（偶数日扣1份15 G，不拆半份） | `inc_epidemic`/`inc_fight`/`inc2_rare_stress`/`inc2_rare_disease` | `exp_rare_encounter`；`item_rare_souvenir`；`don_przewalski_horse` |
| `ani_chinese_alligator`（R4） | `bld_pool_large` Lv1 或 `bld_pool` Lv1；保育中心 Lv1；检疫1日 | `wrk_keeper`+`wrk_conservation_specialist`+`wrk_vet`；≥1 保安在岗 | `equip_water_filter`×2(140)+`equip_cool_pad`×1(60)+`equip_camera_trap`×1(60) | `item_live_fish`×2份/只/日(16)+`item_water_conditioner`×1份/只/日(6)=22 G/只/日 | `inc_cold`、`inc_escape`、`inc2_rare_disease`、`inc2_rare_theft`、`inc_protest` | `exp_rare_encounter`；`item_rare_souvenir`；`don_chinese_alligator` |
| `ani_av_ibis` 朱鹮（R4） | `bld_aviary_wetland` **Lv2+（硬展示条件；09裁定）**；保育中心 Lv1；检疫1日 | `wrk_aviculturist`(1鸟舍名额)+`wrk_conservation_specialist`(1/2)+`wrk_vet` | `equip_nest_box`×2(160)+`equip_camera_trap`×1(60) | `item_live_fish`×2/只/日(16)+`item_water_conditioner`×1/只/日(6)=22 G/只/日；采购按§1.1 | `inc2_rare_disease`、`inc2_rare_stress`、`inc2_rare_supply_shortage`、`inc2_rare_theft`、`inc_stress`、`inc_weather` | `exp_ibis_wetland`、`exp_rare_encounter`；`gds_ibis_plush`、`item_rare_souvenir`；`don_rare_ibis_wetland` |
| `ani_aq_chinese_sturgeon` 中华鲟（R5） | `bld_aq_tank_l` Lv1+（水体≥45吨/只，120吨≤3大型单位）；保育中心 Lv2；检疫1日 | `wrk_aquarist`(1缸名额)+`wrk_conservation_specialist`(1/2)+`wrk_vet` | `equip_water_filter`×2(140)+`equip_incubator`×1(90) | `item_live_fish`×3/只/日(24)+`item_water_conditioner`×2/只/日(12)=36 G/只/日；按只数乘 | `inc2_rare_supply_shortage`、`inc_utility`、`inc2_rare_disease`、`inc2_rare_theft`、`inc_aq_water_quality` | `exp_aq_backstage`、`exp_rare_encounter`；`item_rare_souvenir`、`gds_rare_guide`；`don_rare_sturgeon_river` |

> 经济单位：工资 G/人/日；设备 G/台一次性；耗材 G/份（按日用量，采购时按 §1.1 折后实付入库/S2只出库）；建筑维护 G/座/日（04 §9/§10）；体验收入按 11 §5 每人；商品按 11 §4；捐赠每人 2 G。**12-rare-conservation.md 仅为珍稀对象配套/历史算例对照，其收益算例与旧暂按值不作为现行规则源；本表数值与 00/01/02/11 现行稿一致，不构成盈利承诺**。

## 7. 珍稀核心 8 种配套核对（本块负责 2 种：朱鹮、中华鲟；按现行 00/02/11 核对，12 仅作配套对照）

| 字段 | `ani_av_ibis` 朱鹮（R4） | `ani_aq_chinese_sturgeon` 中华鲟（R5） |
|---|---|---|
| 建筑/等级/容量 | `bld_aviary_wetland` **Lv2+（朱鹮硬展示条件；09裁定，Lv1不可放）**（3×4=12格；Lv1容≤6/观160，Lv2飞行120/观200/容8，Lv3飞行150/观240/容10；12格、空间120≥2只舒适48、水体30吨见04 §9）；浅滩+树巢景观≥1；`bld_quarantine` 1 日 | `bld_aq_tank_l`（4×3=12格，Lv1水体120吨/容≤3大型单位/观200；Lv2/3 扩容增至 160/200 吨、观 260/320）；`bld_quarantine` 1 日；恒温/过滤 |
| 员工岗位/占用照护量 | `wrk_aviculturist`（3 鸟舍/名；朱鹮占 1 鸟舍照护名额）+ `wrk_conservation_specialist`（覆盖 2 珍稀栖地；朱鹮占 1/2）+ `wrk_vet` | `wrk_aquarist`（4 缸/名；中华鲟占 1 缸）+ `wrk_conservation_specialist`（占 1/2）+ `wrk_vet` |
| 永久设备（ID×数/价） | `equip_nest_box`×2（80×2=160 G）+ `equip_camera_trap`×1（60 G） | `equip_water_filter`×2（70×2=140 G）+ `equip_incubator`×1（90 G） |
| 日耗材（ID×量/价/只/日） | `item_live_fish`×2 份/只/日（16 G）+ `item_water_conditioner`×1 份/只/日（6 G）=22 G/只/日；2只=44 G/日；采购按 §1.1 厨房折扣（Lv2 实付×0.85 购物车分摊） | `item_live_fish`×3 份/只/日（24 G）+ `item_water_conditioner`×2 份/只/日（12 G）=36 G/只/日；按只数乘；采购按 §1.1 厨房折扣 |
| 检疫/引进 | 2,800 G；Rep≥74、CP≥8、`bld_conservation_center` Lv1、湿地鸟舍 **Lv2+** 已建连通、`item_quarantine_kit`×1（25 G） | 4,800 G；Rep≥84、CP≥12、`bld_conservation_center` Lv2、`bld_aq_tank_l` 已建、`item_quarantine_kit`×1（25 G） |
| 特有事故（V2 新增 06） | `inc2_rare_disease`、`inc2_rare_stress`、`inc2_rare_supply_shortage`、`inc2_rare_theft`、`inc_stress`、`inc_weather` | `inc2_rare_disease`、`inc2_rare_supply_shortage`、`inc2_rare_theft`（盗捞）、`inc_utility`（停电/过滤） |
| 游客/体验/商品/捐赠 | `vst_photo`/`study`/`family`；`exp_ibis_wetland` 18 G（cap20）；`exp_rare_encounter`；`gds_ibis_plush` 28 G；`item_rare_souvenir` 45 G；`don_rare_ibis_wetland` | `vst_photo`/`study`/`family`；`exp_aq_backstage` 28 G（cap12）；`exp_rare_encounter`；`gds_rare_guide` 22 G；`item_rare_souvenir` 45 G；`don_rare_sturgeon_river` |
| 投入/日成本/收益取舍 | 首日≈2,800+160+60+16+6+25=3,067 G（+建筑另计，每只）；日固定≈45+22=67 G/只/日（2只134 G/日）+ 建筑维护/员工分摊；收入靠高票价/限定品/捐赠/CP+4，回本偏慢 | 首日≈4,800+140+90+24+12+25=5,091 G（+建筑另计，每只）；日固定≈95+36=131 G/只/日（按只数乘）+ 建筑维护/员工分摊；R5 旗舰门票+限定品+高捐赠+CP+4，投入最高、回收最长 |
| 不适用接触的替代 | 不设触摸/近身喂食；用 `exp_ibis_wetland` 远距观察+讲解，`gds_ibis_plush`/`item_rare_souvenir`/`don_rare_ibis_wetland` 替代 | 不设触摸/喂食；用 `exp_aq_backstage` 后台科普、`exp_rare_encounter` 远距观察，`item_rare_souvenir`/`don_rare_sturgeon_river` 替代 |

> 其他 6 种主笔 R4/R5（大熊猫、川金丝猴、雪豹、中华穿山甲、普氏野马、扬子鳄）在本文件只登记其用到的共享设备/耗材/商品/体验/捐赠 ID（`equip_*`、`item_*`、`item_rare_souvenir`、`exp_rare_encounter`、`don_*`），其逐种珍稀配套仅作对照，系统规则/数量/价格以 00/01/02/11 与主笔 09 裁定为准；本块 R3 特色种（丹顶鹤、白背兀鹫、双角犀鸟、绿海龟、蝠鲼、波纹唇鱼、海牛、儒艮、中国鲎、日本大鲵、美洲大鲵等）不套用 R4/R5 珍稀链，其卡片在 03 分册，配套的常规设备/耗材在 11 §2/§3 表中按具体物种列出（如 `equip_camera_trap`、`item_sea_greens`、`item_predator_ration`、`item_live_shrimp` 等）。

---

## 8. 现行并轨状态与残余核对（按 00/01/02 现行稿）

1. **世界/经济/时序/状态**：00/01/02 已为现行主稿；本文件的价格/采购/库存/状态/体验/商品/捐赠均按 00/01/02 执行并回写本表，原 10b 建议接口和 12 旧冻结口径不再作为规则源。
2. **WQ/SAL/AIR**：按 02 §2 现行支持项单步更新（见本文件 §1 第7条）；AIR 建筑内置通风无空气日料/设备；过滤器不免水质剂整数剂量；无额外日降或其他分支。
3. **付费体验 `exp_*`**：按 02 §4 接入（每日最多3项目、每客≤2项/30G、SA+2/项上限+4、全园 SA 汇总公式），见本文件 §5；按现行定稿执行。
4. **`gds_*` SKU 偏好权重与差异价**：按13/17并轨：gds只是普通商品池的主题替换，不增容量/交易人数、不额外加满意分；库存SKU按11采购成本入账、售出按实际成本出库，本表§4.2售价为17独立差异价（不再全22）；默认基础普通纪念品售价22/成本11按13/17；每客普通或限定纪念品合计≤1件、走统一钱包（旧39/45独立预算删除，旧22仅历史兼容）。
5. **设备/耗材新增 ID**：已并入 00 §1 现行目录（equip13/item21 = 经营耗材20+成品1），本表 §2/§3 为完整对象源；不再列“待并入”项。
6. **检疫/引进**：按 00 §3：普通引进仅需完工合法栖地；R4/R5 另需卡片门槛+已完工检疫站+空检疫容量+每只1套 `item_quarantine_kit`；确认即扣全款及套件，无未到货订单、不撤单退款，可按动物出售退出；购买日完整检疫、次日 S1 展示，检疫照付基础费/耗材并占照护名额；缺套件不能确认（非“延期至补货”）。
7. **稀缺/12 对照**：R4/R5 仍按现行 8 种核心（大熊猫、川金丝猴、雪豹、中华穿山甲、普氏野马、扬子鳄、朱鹮、中华鲟）；游戏稀有等级不代表现实保护等级。`12-rare-conservation.md` 的旧暂按维护/经济算例不作为现行规则源；本表只保留与现行 00/02 一致的参数；若试玩或主笔复核发现具体值与 00/02/09 冲突，按 00/02/09 修正并回写本文件。

> 文件状态：11 目录落盘并完成 00/01/02 现行稿并轨；计数 equip13/item21/gds11/exp10/don9 保持；残余只有试玩校准风险（非规则空缺）。

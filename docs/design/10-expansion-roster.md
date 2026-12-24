# 10 · LT1.0 稳定物种身份总表（146）

> 本名单维护稳定身份；现行逐对象参数与长期规则唯一采用final冻结包。名单不是PZ2官方物种数量，年龄/颜色/性别不凑物种。
> **声明**：本名单是《动物园派对》项目的 **≥140 种设计目标**，**不是**《动物园之星2》官方物种数；具体物种为项目原创选型，来源等级与参考映射逐行标注（见 §0）。所有数值为原创策划初值，非科学饲养数据；不照搬原作美术/描述/数值。

## 0. 规模、来源等级与去重规则

| 展示大类 | 目标数量 | 负责 | 清单文件（固定） |
|---|---|---|---|
| 陆生 / 半水生（大中型常规栖地动物） | 65 | 主笔（本文件 §2） | `10-expansion-roster.md` §2（详细卡 `03-animals-terrestrial.md`） |
| 飞行鸟舍（16 种必须全部为鸟） | 16 | 协作策划 | `10b-expansion-roster-specialists.md`（协作策划唯一编辑；主笔只读汇总） |
| 纯水生（淡水/海水水族馆） | 37 | 协作策划 | 同上 |
| 小型展示（展示缸/微观展区） | 28 | 协作策划 | 同上 |
| **合计（项目设计目标）** | **146** | 主笔最终合并 | 名单已落盘，65+81=146，详10b |

- **去重规则**：一物种一个稳定 `ani_` ID、一个唯一主展示类别（陆生 / 半水生 / 飞行鸟舍 / 纯水生 / 小型展示）；多栖地适配写进「栖地标签」，**不重复计数**；年龄、颜色、性别、同种变种、亚种观赏型不得凑数。
- **形态边界（本轮明确）**：
  - `陆生` = 大中型露天陆栖栖地（S/M/L）及热带/寒带陆域馆（T/C）为主类的常规动物；
  - `半水生` = 露天/半露天水陆两栖大中型栖地（P/PL）为主类的常规动物（不含完全水生的海牛/儒艮等海兽 → 归纯水生水族馆）；
  - `飞行鸟舍` = 16 种**全部为鸟**（可飞行展示；不得用蝴蝶/蛾等无脊椎凑数）；
  - `纯水生` = 淡水/海水水族馆：鱼类、水栖无脊椎、水栖爬行、海牛/儒艮/海獭等完全水生动物；
  - `小型展示` = 展示缸/微观展区：昆虫、蛛形、多足、蜗牛、小型两栖/爬行、小型哺乳、蝶/蛾、鲎等小体量展示；不得进入陆生大型栖地或半水生主类。
- **来源等级（不夸大；逐行标注）**：
  - **A 官方直证**：官方 Steam 公告称 over 130 并突出 flying / fully aquatic（`https://store.steampowered.com/oldnews/?appgroupname=Planet+Zoo&appids=703080&feed=steam_community_announcements`；仅证明方向与数量级，不证明具体名单）；官方 PZ2 West Indian Manatee spotlight（YouTube `NL-8bwErkoY`，仅证明该具体物种出现）；NHM 科普 `https://www.nhm.ac.uk/discover/what-is-a-sea-cow.html` 证明 manatees fully aquatic（生物学分类参考，非游戏收录证明）。
  - **B 第三方参考（非官方直证）**：Game Field Guide 的 Zoopedia 快照（`https://gamefieldguide.com/games/planet-zoo-2/animals/`，报道 2026-12-15 共 137 种，B 级）；AFK Times 列表（`https://afktimes.com/en/planet-zoo-2/guides/all-animals-list/`，报道 136 种/四形态/双栖标签重复计数提醒，B 级）；WWF 儒艮页面（`https://www.worldwildlife.org/species/dugong/`，生物参考，非 PZ2 收录证明）。**B = 「参考资料出现过该物种/近缘名称」，不等于官方确认或本项目照搬。**
  - **C 本项目自选**：未在已查参考资料中核到同名物种，按四形态方向原创选型；**不声称是 PZ2 现有物种**。
- **逐行来源列写法**：`V1保留`（旧 12 之一）+ `B·GFG` / `B·AFK` / `C自选`；**原作物种映射**列只写参考资料中的名称/对应关系，不抄数值；有些用泛称（如「长颈鹿」对应 GFG 的 Masai/Reticulated Giraffe），映射按近缘属级或泛称说明，不伪造精确同名。

## 1. 保留旧 12 种映射（V1.2 → V2；不重复收录）

| 旧 ID（V1.2） | V1 中文名 | V2 归属 | 处理 |
|---|---|---|---|
| `ani_alpaca` | 羊驼 | 陆生/半水生（主笔65） | 保留 ID；V2 参数重定 |
| `ani_lemur` | 环尾狐猴 | 陆生（主笔 60） | 保留 ID；重定参数 |
| `ani_redpanda` | 小熊猫 | 陆生（主笔 60） | 保留 ID；重定参数 |
| `ani_capybara` | 水豚 | 半水生（主笔 60） | 保留 ID；主类改半水生 |
| `ani_flamingo` | 火烈鸟 | 半水生（主笔 60） | 保留 ID；半水生主类 |
| `ani_elephant` | 亚洲象 | 陆生（主笔 60） | 保留 ID；重定参数 |
| `ani_giraffe` | 长颈鹿 | 陆生（主笔 60） | 保留 ID；重定参数 |
| `ani_penguin` | 企鹅（非洲企鹅代表） | 半水生（主笔 60） | 保留 ID；具体化为非洲企鹅（半水生） |
| `ani_tiger` | 孟加拉虎 | 陆生（主笔 60） | 保留 ID；重定参数 |
| `ani_macaw` | 金刚鹦鹉（蓝黄金刚鹦鹉代表） | **飞行鸟舍（协作 16 块）** | 保留 ID；主笔65不重复收录，由协作策划飞行块收录 |
| `ani_tortoise` | 象龟（加拉帕戈斯象龟） | 陆生（主笔 60） | 保留 ID；重定参数 |
| `ani_koala` | 考拉 | 陆生（主笔 60） | 保留 ID；重定参数 |

- 主笔 60 = 11 个旧 ID + 49 个新 ID；协作 80 = 16 飞行（含 `ani_macaw`）+ 36 纯水生 + 28 小型展示。
- 最终合并核验目标：`ani_` 唯一 ID = **146**、唯一物种 = 146、四形态全覆盖、旧 12 无重复无遗漏。

## 2. 主笔基础60种（追加5种见第6节）：陆生 / 半水生名单（V2.0.1 修订：已剔除微观展示/纯水生）

**统计（V2.0.2，与 10b 去重后）**：哺乳 46（陆生 36 / 半水生 10）｜鸟 6（陆生 4 / 半水生 2）｜爬行 8（陆生 4 / 半水生 4）｜两栖 0｜无脊椎 0 → **合计 60**；**唯一主展示类别：陆生 44 / 半水生 16**。
**已从 60 移出并移交协作 80 块（主笔不重复收录；已确认与 10b 行无重复）**：共 12 种——完全水生/水族：manatee、dugong；小型展示/水族：coconut_crab、goliath_beetle、giant_african_snail、emperor_scorpion、goliath_birdeater、giant_centipede、giant_millipede、horseshoe_crab、giant_salamander、hellbender（后 2 种已在 10b 小型展示行中收录，故主笔 60 再移出）。**补入 12 种常规大型陆栖**：african_elephant、black_rhino、european_bison、blue_wildebeest、common_warthog、gemsbok、sable_antelope、red_deer、spotted_hyena、african_wild_dog、moose、wild_boar。

| # | 稳定 ID | 中文名 | 英文名（学名） | 纲/类 | 唯一主展示类别 | 来源等级 | 原作物种映射/参考（非官方直证） |
|---|---|---|---|---|---|---|---|
| 1 | `ani_alpaca` | 羊驼 | Alpaca (*Vicugna pacos*) | 哺乳 | 陆生 | V1保留+C | 参考名单未核到 Alpaca → C 自选保留 |
| 2 | `ani_lemur` | 环尾狐猴 | Ring-tailed Lemur (*Lemur catta*) | 哺乳 | 陆生 | V1保留+B·GFG | GFG: Ring-Tailed Lemur |
| 3 | `ani_redpanda` | 小熊猫 | Red Panda (*Ailurus fulgens*) | 哺乳 | 陆生 | V1保留+B·GFG | GFG: Red Panda |
| 4 | `ani_elephant` | 亚洲象 | Asian Elephant (*Elephas maximus*) | 哺乳 | 陆生 | V1保留+B·GFG | GFG: Asian Elephant（另 GFG 有 African Savannah Elephant） |
| 5 | `ani_giraffe` | 长颈鹿 | Giraffe (*Giraffa camelopardalis*) | 哺乳 | 陆生 | V1保留+B·GFG | 本项目泛称；GFG: Masai Giraffe / Reticulated Giraffe（映射说明，非同名） |
| 6 | `ani_tiger` | 孟加拉虎 | Bengal Tiger (*Panthera tigris tigris*) | 哺乳 | 陆生 | V1保留+B·GFG | GFG: Sumatran Tiger（虎属映射；本项目孟加拉虎为 C 自选亚种名） |
| 7 | `ani_koala` | 考拉 | Koala (*Phascolarctos cinereus*) | 哺乳 | 陆生 | V1保留+B·AFK | AFK 提及 Koala；GFG 快照未核到 → 仅 B·AFK |
| 8 | `ani_lion` | 非洲狮 | African Lion (*Panthera leo*) | 哺乳 | 陆生 | C自选+B·GFG | GFG: Lion |
| 9 | `ani_leopard` | 花豹 | Leopard (*Panthera pardus*) | 哺乳 | 陆生 | C自选+B·GFG | GFG: African Leopard |
| 10 | `ani_cheetah` | 猎豹 | Cheetah (*Acinonyx jubatus*) | 哺乳 | 陆生 | B·GFG | GFG: Cheetah |
| 11 | `ani_gorilla` | 西部低地大猩猩 | Western Lowland Gorilla | 哺乳 | 陆生 | B·GFG | GFG: Western Lowland Gorilla |
| 12 | `ani_chimpanzee` | 黑猩猩 | Chimpanzee (*Pan troglodytes*) | 哺乳 | 陆生 | B·GFG | GFG: Western Chimpanzee |
| 13 | `ani_orangutan` | 婆罗洲红毛猩猩 | Bornean Orangutan (*Pongo pygmaeus*) | 哺乳 | 陆生 | C自选+B·GFG | GFG: Sumatran Orangutan（猩猩属映射） |
| 14 | `ani_african_elephant` | 非洲草原象 | African Savannah Elephant (*Loxodonta africana*) | 哺乳 | 陆生 | B·GFG | GFG: African Savannah Elephant |
| 15 | `ani_white_rhino` | 白犀 | Southern White Rhinoceros | 哺乳 | 陆生 | C自选 | 参考未核到白犀（GFG 有 Black Rhinoceros） |
| 16 | `ani_black_rhino` | 黑犀 | Black Rhinoceros (*Diceros bicornis*) | 哺乳 | 陆生 | B·GFG | GFG: Black Rhinoceros |
| 17 | `ani_indian_rhino` | 印度犀 | Indian Rhinoceros (*Rhinoceros unicornis*) | 哺乳 | 陆生 | C自选 | 参考未核到 |
| 18 | `ani_american_bison` | 美洲野牛 | American Bison (*Bison bison*) | 哺乳 | 陆生 | C自选+B·GFG | GFG: European Bison（野牛属映射）；美洲野牛为 C |
| 19 | `ani_european_bison` | 欧洲野牛 | European Bison (*Bison bonasus*) | 哺乳 | 陆生 | B·GFG | GFG: European Bison |
| 20 | `ani_brown_bear` | 棕熊 | Brown Bear (*Ursus arctos*) | 哺乳 | 陆生 | C自选+B·GFG | GFG: Grizzly Bear / Eurasian Brown Bear（棕熊泛称映射） |
| 21 | `ani_gray_wolf` | 灰狼 | Gray Wolf (*Canis lupus*) | 哺乳 | 陆生 | B·GFG | GFG: Grey Wolf |
| 22 | `ani_meerkat` | 狐獴 | Meerkat (*Suricata suricatta*) | 哺乳 | 陆生 | B·GFG | GFG: Meerkat |
| 23 | `ani_giant_panda` | 大熊猫 | Giant Panda (*Ailuropoda melanoleuca*) | 哺乳 | 陆生 | B·GFG | GFG: Giant Panda |
| 24 | `ani_okapi` | 㺢㹢狓 | Okapi (*Okapia johnstoni*) | 哺乳 | 陆生 | C自选+B·AFK | AFK 提及 Okapi；GFG 快照未核到 |
| 25 | `ani_plains_zebra` | 平原斑马 | Plains Zebra (*Equus quagga*) | 哺乳 | 陆生 | B·GFG | GFG: Plains Zebra |
| 26 | `ani_bactrian_camel` | 双峰驼 | Bactrian Camel (*Camelus bactrianus*) | 哺乳 | 陆生 | B·GFG | GFG: Bactrian Camel |
| 27 | `ani_blue_wildebeest` | 蓝角马 | Blue Wildebeest (*Connochaetes taurinus*) | 哺乳 | 陆生 | B·GFG | GFG: Blue Wildebeest（另 Black Wildebeest） |
| 28 | `ani_common_warthog` | 疣猪 | Common Warthog (*Phacochoerus africanus*) | 哺乳 | 陆生 | B·GFG | GFG: Common Warthog |
| 29 | `ani_gemsbok` | 南非剑羚 | Gemsbok (*Oryx gazella*) | 哺乳 | 陆生 | B·GFG | GFG: Gemsbok |
| 30 | `ani_sable_antelope` | 黑马羚 | Sable Antelope (*Hippotragus niger*) | 哺乳 | 陆生 | B·GFG | GFG: Sable Antelope |
| 31 | `ani_red_deer` | 欧洲马鹿 | Red Deer (*Cervus elaphus*) | 哺乳 | 陆生 | B·GFG | GFG: Red Deer |
| 32 | `ani_spotted_hyena` | 斑鬣狗 | Spotted Hyena (*Crocuta crocuta*) | 哺乳 | 陆生 | B·GFG | GFG: Spotted Hyena |
| 33 | `ani_african_wild_dog` | 非洲野犬 | African Wild Dog (*Lycaon pictus*) | 哺乳 | 陆生 | B·GFG | GFG: African Wild Dog |
| 34 | `ani_red_kangaroo` | 红大袋鼠 | Red Kangaroo (*Osphranter rufus*) | 哺乳 | 陆生 | C自选 | 参考未核到（Lead 建议类目，本项目自选） |
| 35 | `ani_capybara` | 水豚 | Capybara (*Hydrochoerus hydrochaeris*) | 哺乳 | 半水生 | V1保留+B·AFK | AFK 提及 Capybara；GFG 未核到 |
| 36 | `ani_hippo` | 河马 | Hippopotamus (*Hippopotamus amphibius*) | 哺乳 | 半水生 | B·GFG | GFG: Common Hippopotamus |
| 37 | `ani_asian_otter` | 亚洲小爪水獭 | Asian Small-clawed Otter | 哺乳 | 半水生 | B·GFG | GFG: Asian Small-Clawed Otter |
| 38 | `ani_sea_lion` | 加州海狮 | California Sea Lion | 哺乳 | 半水生 | C自选 | 参考未核到 |
| 39 | `ani_harbor_seal` | 港海豹 | Harbor Seal (*Phoca vitulina*) | 哺乳 | 半水生 | C自选 | 参考未核到 |
| 40 | `ani_walrus` | 海象 | Walrus (*Odobenus rosmarus*) | 哺乳 | 半水生 | C自选 | 参考未核到 |
| 41 | `ani_polar_bear` | 北极熊 | Polar Bear (*Ursus maritimus*) | 哺乳 | 半水生 | B·AFK | AFK 提及 Polar Bear；GFG 未核到 |
| 42 | `ani_platypus` | 鸭嘴兽 | Platypus (*Ornithorhynchus anatinus*) | 哺乳 | 半水生 | B·AFK | AFK 提及 Platypus；GFG 未核到 |
| 43 | `ani_malayan_tapir` | 马来貘 | Malayan Tapir (*Tapirus indicus*) | 哺乳 | 半水生 | B·GFG | GFG: Malayan Tapir |
| 44 | `ani_giant_otter` | 巨獭 | Giant Otter (*Pteronura brasiliensis*) | 哺乳 | 半水生 | B·AFK | AFK 提及 Giant Otter；GFG 未核到 |
| 45 | `ani_flamingo` | 火烈鸟 | Greater Flamingo (*Phoenicopterus roseus*) | 鸟 | 半水生 | V1保留+B·GFG | GFG: Greater Flamingo |
| 46 | `ani_penguin` | 非洲企鹅 | African Penguin (*Spheniscus demersus*) | 鸟 | 半水生 | V1保留+B·GFG | GFG: African Penguin（旧 V1 泛称企鹅 → 具体化为非洲企鹅） |
| 47 | `ani_ostrich` | 非洲鸵鸟 | Common Ostrich (*Struthio camelus*) | 鸟 | 陆生 | B·GFG | GFG: Common Ostrich |
| 48 | `ani_emu` | 鸸鹋 | Emu (*Dromaius novaehollandiae*) | 鸟 | 陆生 | B·GFG/B·AFK | GFG/AFK 提及 Emu |
| 49 | `ani_cassowary` | 南方鹤鸵 | Southern Cassowary (*Casuarius casuarius*) | 鸟 | 陆生 | C自选 | 参考未核到（GFG 有 Shoebill 等非鹤鸵） |
| 50 | `ani_kiwi` | 北岛褐几维鸟 | North Island Brown Kiwi | 鸟 | 陆生 | C自选 | 参考未核到 |
| 51 | `ani_tortoise` | 象龟（加拉帕戈斯象龟） | Galápagos Giant Tortoise | 爬行 | 陆生 | V1保留+C自选 | GFG 提及 Galápagos（需核具体条目；本项目保留象龟泛称→加拉帕戈斯） |
| 52 | `ani_komodo_dragon` | 科莫多巨蜥 | Komodo Dragon (*Varanus komodoensis*) | 爬行 | 陆生 | B·GFG | GFG: Komodo Dragon |
| 53 | `ani_galapagos_land_iguana` | 加拉帕戈斯陆鬣蜥 | Galápagos Land Iguana | 爬行 | 陆生 | C自选 | 参考未核到 |
| 54 | `ani_rhinoceros_iguana` | 犀牛鬣蜥 | Rhinoceros Iguana | 爬行 | 陆生 | C自选 | 参考未核到 |
| 55 | `ani_moose` | 驼鹿 | Moose (*Alces alces*) | 哺乳 | 陆生 | C自选 | 参考未核到（本项目自选；温带大型鹿类） |
| 56 | `ani_nile_crocodile` | 尼罗鳄 | Nile Crocodile (*Crocodylus niloticus*) | 爬行 | 半水生 | C自选 | 参考未核到（GFG 有 Nile Monitor，非鳄） |
| 57 | `ani_saltwater_crocodile` | 湾鳄 | Saltwater Crocodile (*Crocodylus porosus*) | 爬行 | 半水生 | B·GFG | GFG: Saltwater Crocodile |
| 58 | `ani_gharial` | 恒河鳄 | Gharial (*Gavialis gangeticus*) | 爬行 | 半水生 | B·GFG | GFG: Gharial |
| 59 | `ani_green_anaconda` | 绿水蚺 | Green Anaconda (*Eunectes murinus*) | 爬行 | 半水生 | C自选+B·GFG | GFG: Yellow Anaconda（水蚺属映射）；绿为 C |
| 60 | `ani_wild_boar` | 野猪 | Wild Boar (*Sus scrofa*) | 哺乳 | 陆生 | B·GFG | GFG: Wild Boar |

**基础60小计（追加5种不计在此小计内）**：哺乳 46（陆生 36：#1–34、#55、#60；半水生 10：#35–44）｜鸟 6（陆生 4：#47–50；半水生 2：#45–46）｜爬行 8（陆生 4：#51–54；半水生 4：#56–59）→ **60**；**唯一主展示类别：陆生 44 / 半水生 16**；ID 唯一 60、无重复。两栖/无脊椎均为 0（归协作 80 块）。

## 3. 特化名单与当前汇总

特化81已在10b完整落盘：飞行鸟舍16、纯水生37、小型展示28；本文件基础60加下节5为65，合并146唯一ID，无重叠。主展示唯一，年龄/颜色/性别/同种亚种不增加计数。朱鹮实际ID为ani_av_ibis，中华鲟为ani_aq_chinese_sturgeon；ani_aq_sturgeon是西伯利亚鲟，不合并。

旧移交候选只按10b实际收录计数；椰子蟹、巨人蜈蚣、巨马陆没有收录，不再保留候选ID作为现行对象。来源等级只描述已记录的参考映射，本项目物种选择不等于原作官方名单。
## 6. V2.1 珍稀追加（用户新增范围：补入辨识度稀缺动物；不封顶 140）

> 用户 2026-12-21 新增范围：珍稀动物做成完整经营链（见 `12-rare-conservation.md`）。以下为**主笔陆生/半水生块的 5 种追加**；`ani_giant_panda` 已在 §2 #23 保留；`ani_av_ibis`（朱鹮）由协作策划鸟舍块收录，`ani_aq_chinese_sturgeon`（中华鲟）已由协作水生块收录（均不在主笔 60 行中重复）。游戏稀有度与 IUCN 现实受威胁等级分开；本名单**不引用现实等级**（未逐项查 IUCN 及日期，不贴濒危标签）。

| # | 稳定 ID | 中文名 | 英文/学名 | 纲/类 | 唯一主展示类别 | 来源等级 | 备注/参考映射（非官方） |
|---|---|---|---|---|---|---|---|
| 61 | `ani_golden_monkey` | 川金丝猴 | Golden Snub-nosed Monkey (*Rhinopithecus roxellana*) | 哺乳 | 陆生 | C自选 | 参考未核到（中国特有；游戏稀有 R4） |
| 62 | `ani_snow_leopard` | 雪豹 | Snow Leopard (*Panthera uncia*) | 哺乳 | 陆生 | B·GFG | GFG: Snow Leopard（原作物种映射）；游戏稀有 R4 |
| 63 | `ani_chinese_pangolin` | 中华穿山甲 | Chinese Pangolin (*Manis pentadactyla*) | 哺乳 | 陆生 | C自选 | 参考未核到（游戏稀有 R5） |
| 64 | `ani_przewalski_horse` | 普氏野马 | Przewalski's Horse (*Equus ferus przewalskii*) | 哺乳 | 陆生 | C自选 | 参考未核到（Game Field Guide 未列；游戏稀有 R4） |
| 65 | `ani_chinese_alligator` | 扬子鳄 | Chinese Alligator (*Alligator sinensis*) | 爬行 | 半水生 | C自选 | 参考未核到（游戏稀有 R4） |

- 追加后主笔块 = **65 行 / 65 唯一 ID**：哺乳 50（陆生 40 / 半水生 10）｜鸟 6｜爬行 9（陆生 4 / 半水生 5）｜两栖 0｜无脊椎 0；唯一主展示：陆生 **48**（原 44 + 金丝猴/雪豹/穿山甲/普氏野马 4）｜半水生 **17**（原 16 + 扬子鳄 1）。
- 特化块已完成81：16/37/28，主笔65，总146。
- **移交口径更正**：10 §4 移出的 12 种中，协作 10b 实际接收 9 个物种（7 原 ID + giant_salamander/hellbender 合并入已收录行；椰子蟹/巨人蜈蚣/巨马陆未取，不在 140 内）；主笔 60 不再含它们。




# 像素美术全量资产覆盖报告（Batch 4）

- 生成时间：2026-12-23（本机）
- 规则基线：`docs/design/final/03-animal-parameters.md`（146 种动物）、`docs/design/final/04-facilities-staff-visitors.md`（47 种建筑 / 11 岗位 / 6 客群）
- 资产目录：`assets/pixel/`；配方目录：`assets/pixel/src/`；多尺寸图标：`assets/pixel/ui-icons/`；图案/徽章：`assets/pixel/patterns/`
- 引擎：Pixelbolt 0.24.0（插件内置同一引擎：`pixel_validate`/`pixel_render` 抽样复核 + 内置 CLI 批量 validate/still 导出 PNG 字节一致）

## 总览

| 项目 | 目标 | 已覆盖 | 缺失 | 说明 |
|---|---:|---:|---:|---|
| 动物 PNG（32×32 透明） | 146 | **146** | 0 | 19 复用旧素材 + 127 新生成（均为 final/03 真实 ani_* ID） |
| 建筑 PNG（32×32 透明） | 47 | **47** | 0 | 28 复用旧素材 + 19 新生成（按 data/full/building-asset-map.json） |
| UI 功能图标（24/32/48） | 51×3=153 | **153** | 0 | 51 个 `a3-icons-final.html` symbol 全覆盖，每 symbol 三尺寸 |
| 可平铺图案（32×32 透明） | ≥8 | **10** | 0 | bamboo/water/wood/awning/paw/paper/grass/fence/stone/bunting |
| 装饰徽章/边框 | 4 | **4** | 0 | 2×64 徽章、1×48 徽章、1×64 中空边框 |
| 根目录资产（assets/pixel/*.png） | 217 | **217** | 0 | 146 动物 + 47 建筑 + 24 旧版根目录图标 |
| 全套 PNG 文件（含子目录） | 384 | **384** | 0 | 217 + 153 ui-icons + 14 patterns |
| 新增配方（本轮） | 313 | **313** | 0 | 127 动物 + 19 建筑 + 153 图标 + 14 图案/徽章，全部通过 Pixelbolt validate |

## A. 动物 146/146（ani_* → PNG）

映射文件：`assets/pixel/asset-map.json` 的 `animals`；以下全部存在且为 32×32 RGBA 透明 PNG。

| # | final 动物 ID | 中文名 | PNG 文件 | 来源 |
|---:|---|---|---|---|
| 1 | `ani_alpaca` | 羊驼 | `alpaca.png` | 复用旧素材 |
| 2 | `ani_lemur` | 环尾狐猴 | `lemur.png` | Batch4 新增 |
| 3 | `ani_redpanda` | 小熊猫 | `red_panda.png` | 复用旧素材 |
| 4 | `ani_elephant` | 亚洲象 | `elephant.png` | Batch4 新增 |
| 5 | `ani_giraffe` | 长颈鹿 | `giraffe.png` | 复用旧素材 |
| 6 | `ani_tiger` | 孟加拉虎 | `tiger.png` | Batch4 新增 |
| 7 | `ani_koala` | 考拉 | `koala.png` | Batch4 新增 |
| 8 | `ani_lion` | 非洲狮 | `lion.png` | 复用旧素材 |
| 9 | `ani_leopard` | 花豹 | `leopard.png` | Batch4 新增 |
| 10 | `ani_cheetah` | 猎豹 | `cheetah.png` | Batch4 新增 |
| 11 | `ani_gorilla` | 西部低地大猩猩 | `gorilla.png` | Batch4 新增 |
| 12 | `ani_chimpanzee` | 黑猩猩 | `chimpanzee.png` | Batch4 新增 |
| 13 | `ani_orangutan` | 婆罗洲红毛猩猩 | `orangutan.png` | Batch4 新增 |
| 14 | `ani_white_rhino` | 白犀 | `white_rhino.png` | Batch4 新增 |
| 15 | `ani_indian_rhino` | 印度犀 | `indian_rhino.png` | Batch4 新增 |
| 16 | `ani_american_bison` | 美洲野牛 | `american_bison.png` | Batch4 新增 |
| 17 | `ani_brown_bear` | 棕熊 | `brown_bear.png` | Batch4 新增 |
| 18 | `ani_gray_wolf` | 灰狼 | `gray_wolf.png` | Batch4 新增 |
| 19 | `ani_meerkat` | 狐獴 | `meerkat.png` | Batch4 新增 |
| 20 | `ani_giant_panda` | 大熊猫 | `giant_panda.png` | Batch4 新增 |
| 21 | `ani_okapi` | 㺢㹢狓 | `okapi.png` | Batch4 新增 |
| 22 | `ani_plains_zebra` | 平原斑马 | `zebra.png` | 复用旧素材 |
| 23 | `ani_red_kangaroo` | 红大袋鼠 | `red_kangaroo.png` | Batch4 新增 |
| 24 | `ani_bactrian_camel` | 双峰驼 | `bactrian_camel.png` | Batch4 新增 |
| 25 | `ani_capybara` | 水豚 | `capybara.png` | 复用旧素材 |
| 26 | `ani_hippo` | 河马 | `hippo.png` | Batch4 新增 |
| 27 | `ani_asian_otter` | 亚洲小爪水獭 | `otter.png` | 复用旧素材 |
| 28 | `ani_sea_lion` | 加州海狮 | `sea_lion.png` | Batch4 新增 |
| 29 | `ani_harbor_seal` | 港海豹 | `harbor_seal.png` | Batch4 新增 |
| 30 | `ani_walrus` | 海象 | `walrus.png` | Batch4 新增 |
| 31 | `ani_polar_bear` | 北极熊 | `polar_bear.png` | Batch4 新增 |
| 32 | `ani_platypus` | 鸭嘴兽 | `platypus.png` | Batch4 新增 |
| 33 | `ani_malayan_tapir` | 马来貘 | `malayan_tapir.png` | Batch4 新增 |
| 34 | `ani_giant_otter` | 巨獭 | `giant_otter.png` | Batch4 新增 |
| 35 | `ani_african_elephant` | 非洲草原象 | `african_elephant.png` | Batch4 新增 |
| 36 | `ani_black_rhino` | 黑犀 | `black_rhino.png` | Batch4 新增 |
| 37 | `ani_european_bison` | 欧洲野牛 | `european_bison.png` | Batch4 新增 |
| 38 | `ani_blue_wildebeest` | 蓝角马 | `blue_wildebeest.png` | Batch4 新增 |
| 39 | `ani_common_warthog` | 疣猪 | `common_warthog.png` | Batch4 新增 |
| 40 | `ani_gemsbok` | 南非剑羚 | `gemsbok.png` | Batch4 新增 |
| 41 | `ani_sable_antelope` | 黑马羚 | `sable_antelope.png` | Batch4 新增 |
| 42 | `ani_red_deer` | 欧洲马鹿 | `red_deer.png` | Batch4 新增 |
| 43 | `ani_spotted_hyena` | 斑鬣狗 | `spotted_hyena.png` | Batch4 新增 |
| 44 | `ani_african_wild_dog` | 非洲野犬 | `african_wild_dog.png` | Batch4 新增 |
| 45 | `ani_moose` | 驼鹿 | `moose.png` | Batch4 新增 |
| 46 | `ani_wild_boar` | 野猪 | `wild_boar.png` | Batch4 新增 |
| 47 | `ani_flamingo` | 火烈鸟 | `flamingo.png` | 复用旧素材 |
| 48 | `ani_penguin` | 非洲企鹅 | `penguin.png` | 复用旧素材 |
| 49 | `ani_ostrich` | 非洲鸵鸟 | `ostrich.png` | Batch4 新增 |
| 50 | `ani_emu` | 鸸鹋 | `emu.png` | Batch4 新增 |
| 51 | `ani_cassowary` | 南方鹤鸵 | `cassowary.png` | Batch4 新增 |
| 52 | `ani_kiwi` | 北岛褐几维鸟 | `kiwi.png` | Batch4 新增 |
| 53 | `ani_tortoise` | 象龟（加拉帕戈斯象龟） | `tortoise.png` | Batch4 新增 |
| 54 | `ani_komodo_dragon` | 科莫多巨蜥 | `komodo_dragon.png` | Batch4 新增 |
| 55 | `ani_galapagos_land_iguana` | 加拉帕戈斯陆鬣蜥 | `galapagos_land_iguana.png` | Batch4 新增 |
| 56 | `ani_rhinoceros_iguana` | 犀牛鬣蜥 | `rhinoceros_iguana.png` | Batch4 新增 |
| 57 | `ani_nile_crocodile` | 尼罗鳄 | `nile_crocodile.png` | Batch4 新增 |
| 58 | `ani_saltwater_crocodile` | 湾鳄 | `saltwater_crocodile.png` | Batch4 新增 |
| 59 | `ani_gharial` | 恒河鳄 | `gharial.png` | Batch4 新增 |
| 60 | `ani_green_anaconda` | 绿水蚺 | `green_anaconda.png` | Batch4 新增 |
| 61 | `ani_golden_monkey` | 川金丝猴 | `golden_monkey.png` | Batch4 新增 |
| 62 | `ani_snow_leopard` | 雪豹 | `snow_leopard.png` | Batch4 新增 |
| 63 | `ani_chinese_pangolin` | 中华穿山甲 | `chinese_pangolin.png` | Batch4 新增 |
| 64 | `ani_przewalski_horse` | 普氏野马 | `przewalski_horse.png` | Batch4 新增 |
| 65 | `ani_chinese_alligator` | 扬子鳄 | `chinese_alligator.png` | Batch4 新增 |
| 66 | `ani_macaw` | 蓝黄金刚鹦鹉 | `macaw.png` | Batch4 新增 |
| 67 | `ani_av_budgerigar` | 虎皮鹦鹉 | `budgerigar.png` | 复用旧素材 |
| 68 | `ani_av_cockatiel` | 玄凤鹦鹉 | `cockatiel.png` | Batch4 新增 |
| 69 | `ani_av_gouldian` | 七彩文鸟 | `gouldian.png` | Batch4 新增 |
| 70 | `ani_av_lorikeet` | 彩虹吸蜜鹦鹉 | `lorikeet.png` | Batch4 新增 |
| 71 | `ani_av_hornbill` | 双角犀鸟 | `hornbill.png` | Batch4 新增 |
| 72 | `ani_av_toucan` | 托哥巨嘴鸟 | `toucan.png` | Batch4 新增 |
| 73 | `ani_av_peafowl` | 蓝孔雀 | `peafowl.png` | Batch4 新增 |
| 74 | `ani_av_eagleowl` | 雕鸮 | `eagleowl.png` | Batch4 新增 |
| 75 | `ani_av_vulture` | 白背兀鹫 | `vulture.png` | Batch4 新增 |
| 76 | `ani_av_ibis` | 朱鹮 | `ibis.png` | 复用旧素材 |
| 77 | `ani_av_kingfisher` | 普通翠鸟 | `kingfisher.png` | Batch4 新增 |
| 78 | `ani_av_heron` | 苍鹭 | `heron.png` | Batch4 新增 |
| 79 | `ani_av_stork` | 白鹳 | `stork.png` | Batch4 新增 |
| 80 | `ani_av_crane` | 丹顶鹤 | `crane.png` | Batch4 新增 |
| 81 | `ani_av_falcon` | 游隼 | `falcon.png` | Batch4 新增 |
| 82 | `ani_aq_koi` | 锦鲤 | `koi.png` | Batch4 新增 |
| 83 | `ani_aq_goldfish` | 金鱼 | `goldfish.png` | Batch4 新增 |
| 84 | `ani_aq_guppy` | 孔雀鱼 | `guppy_group.png` | 复用旧素材 |
| 85 | `ani_aq_neon` | 霓虹脂鲤 | `neon.png` | Batch4 新增 |
| 86 | `ani_aq_angelfish` | 神仙鱼 | `angelfish.png` | Batch4 新增 |
| 87 | `ani_aq_discus` | 七彩神仙鱼 | `discus.png` | Batch4 新增 |
| 88 | `ani_aq_cichlid` | 黄唇电光慈鲷 | `cichlid.png` | Batch4 新增 |
| 89 | `ani_aq_corydoras` | 胡椒鼠鱼 | `corydoras.png` | Batch4 新增 |
| 90 | `ani_aq_arowana` | 亚洲龙鱼 | `arowana.png` | Batch4 新增 |
| 91 | `ani_aq_piranha` | 红腹锯脂鲤 | `piranha.png` | Batch4 新增 |
| 92 | `ani_aq_sturgeon` | 西伯利亚鲟 | `sturgeon.png` | Batch4 新增 |
| 93 | `ani_aq_gar` | 鳄雀鳝 | `gar.png` | Batch4 新增 |
| 94 | `ani_aq_paddlefish` | 匙吻鲟 | `paddlefish.png` | Batch4 新增 |
| 95 | `ani_aq_silverdollar` | 红钩银板鱼 | `silverdollar.png` | Batch4 新增 |
| 96 | `ani_aq_clownfish` | 眼斑小丑鱼 | `clownfish.png` | Batch4 新增 |
| 97 | `ani_aq_regalblue` | 蓝倒吊 | `regalblue.png` | Batch4 新增 |
| 98 | `ani_aq_yellowtang` | 黄金吊 | `yellowtang.png` | Batch4 新增 |
| 99 | `ani_aq_emperor` | 皇后神仙鱼 | `emperor.png` | Batch4 新增 |
| 100 | `ani_aq_lionfish` | 狮子鱼 | `lionfish.png` | Batch4 新增 |
| 101 | `ani_aq_seahorse` | 膨腹海马 | `seahorse.png` | Batch4 新增 |
| 102 | `ani_aq_seadragon` | 叶海龙 | `seadragon.png` | Batch4 新增 |
| 103 | `ani_aq_jellyfish` | 海月水母 | `jellyfish.png` | 复用旧素材 |
| 104 | `ani_aq_octopus` | 普通章鱼 | `octopus.png` | Batch4 新增 |
| 105 | `ani_aq_cuttlefish` | 普通乌贼 | `cuttlefish.png` | Batch4 新增 |
| 106 | `ani_aq_moray` | 绿裸胸鳝 | `moray.png` | Batch4 新增 |
| 107 | `ani_aq_reefshark` | 黑鳍礁鲨 | `reefshark.png` | 复用旧素材 |
| 108 | `ani_aq_lemonshark` | 柠檬鲨 | `lemonshark.png` | Batch4 新增 |
| 109 | `ani_aq_nurseshark` | 铰口鲨 | `nurseshark.png` | Batch4 新增 |
| 110 | `ani_aq_manta` | 双吻前口蝠鲼 | `manta.png` | Batch4 新增 |
| 111 | `ani_aq_cownose` | 牛鼻鲼 | `cownose.png` | Batch4 新增 |
| 112 | `ani_aq_bluespotted` | 蓝斑条尾魟 | `bluespotted.png` | Batch4 新增 |
| 113 | `ani_aq_seaturtle` | 绿海龟 | `seaturtle.png` | 复用旧素材 |
| 114 | `ani_aq_humphead` | 波纹唇鱼 | `humphead.png` | Batch4 新增 |
| 115 | `ani_manatee` | 西印度海牛 | `manatee.png` | Batch4 新增 |
| 116 | `ani_dugong` | 儒艮 | `dugong.png` | Batch4 新增 |
| 117 | `ani_horseshoe_crab` | 中国鲎 | `horseshoe_crab.png` | Batch4 新增 |
| 118 | `ani_aq_chinese_sturgeon` | 中华鲟 | `chinese_sturgeon.png` | 复用旧素材 |
| 119 | `ani_ex_leogecko` | 豹纹守宫 | `leogecko.png` | Batch4 新增 |
| 120 | `ani_ex_daygecko` | 马达加斯加日行守宫 | `daygecko.png` | Batch4 新增 |
| 121 | `ani_ex_crestedgecko` | 睫角守宫 | `crestedgecko.png` | Batch4 新增 |
| 122 | `ani_ex_bearded` | 鬃狮蜥 | `bearded.png` | Batch4 新增 |
| 123 | `ani_ex_chameleon` | 高冠变色龙 | `chameleon.png` | 复用旧素材 |
| 124 | `ani_ex_ballpython` | 球蟒 | `ballpython.png` | Batch4 新增 |
| 125 | `ani_ex_waterdragon` | 澳洲水龙 | `waterdragon.png` | Batch4 新增 |
| 126 | `ani_ex_skink` | 蓝舌石龙子 | `skink.png` | Batch4 新增 |
| 127 | `ani_ex_startortoise` | 印度星龟 | `startortoise.png` | Batch4 新增 |
| 128 | `ani_ex_axolotl` | 美西螈 | `axolotl.png` | Batch4 新增 |
| 129 | `ani_ex_poisondart` | 钴蓝箭毒蛙 | `poisondart.png` | Batch4 新增 |
| 130 | `ani_ex_redtreefrog` | 红眼树蛙 | `redtreefrog.png` | Batch4 新增 |
| 131 | `ani_ex_firebellied` | 东方铃蟾 | `firebellied.png` | Batch4 新增 |
| 132 | `ani_giant_salamander` | 日本大鲵 | `giant_salamander.png` | Batch4 新增 |
| 133 | `ani_ex_hellbender` | 美洲大鲵 | `hellbender.png` | Batch4 新增 |
| 134 | `ani_ex_stick` | 巨棘竹节虫 | `stick_insect_group.png` | 复用旧素材 |
| 135 | `ani_ex_leaf` | 菲律宾叶䗛 | `leaf.png` | Batch4 新增 |
| 136 | `ani_goliath_beetle` | 歌利亚大甲虫 | `goliath_beetle.png` | Batch4 新增 |
| 137 | `ani_ex_mantis` | 兰花螳螂 | `mantis.png` | Batch4 新增 |
| 138 | `ani_ex_antcolony` | 切叶蚁群落 | `antcolony.png` | Batch4 新增 |
| 139 | `ani_ex_hissing` | 马达加斯加发声蟑螂 | `hissing.png` | Batch4 新增 |
| 140 | `ani_ex_tarantula` | 墨西哥红膝捕鸟蛛 | `tarantula.png` | Batch4 新增 |
| 141 | `ani_ex_scorpion` | 帝王蝎 | `scorpion.png` | Batch4 新增 |
| 142 | `ani_goliath_birdeater` | 亚马逊巨人捕鸟蛛 | `goliath_birdeater.png` | Batch4 新增 |
| 143 | `ani_giant_african_snail` | 非洲大蜗牛 | `giant_african_snail.png` | Batch4 新增 |
| 144 | `ani_ex_monarch` | 帝王蝶 | `monarch.png` | 复用旧素材 |
| 145 | `ani_ex_morpho` | 大蓝闪蝶 | `morpho.png` | Batch4 新增 |
| 146 | `ani_ex_owlbutterfly` | 欧氏猫头鹰蝶 | `owlbutterfly.png` | Batch4 新增 |

## B. 建筑 47/47（bld_* → PNG）

映射文件：`assets/pixel/asset-map.json` 的 `buildings`；按 `data/full/building-asset-map.json` 的 47 个 `suggestedFileName` 对齐。

| # | final 建筑 ID | 中文名 | 类别 | PNG 文件 | 来源 |
|---:|---|---|---|---|---|
| 1 | `bld_stone_path` | 石板路 | 道路 | `bld_stone_path.png` | Batch4 新增 |
| 2 | `bld_avenue` | 林荫大道 | 道路 | `bld_avenue.png` | 复用旧素材 |
| 3 | `bld_flag_path` | 派对彩旗路 | 道路 | `bld_flag_path.png` | Batch4 新增 |
| 4 | `bld_hab_small` | 小型栖地 | 栖地 | `bld_hab_small.png` | 复用旧素材 |
| 5 | `bld_hab_medium` | 中型栖地 | 栖地 | `bld_hab_medium.png` | 复用旧素材 |
| 6 | `bld_hab_large` | 大型栖地 | 栖地 | `bld_hab_large.png` | 复用旧素材 |
| 7 | `bld_pool` | 水栖池 | 栖地 | `bld_pool.png` | 复用旧素材 |
| 8 | `bld_tropical` | 热带温室 | 栖地 | `bld_tropical.png` | 复用旧素材 |
| 9 | `bld_ticket` | 售票处 | 功能设施 | `bld_ticket.png` | Batch4 新增 |
| 10 | `bld_restroom` | 洗手间 | 功能设施 | `bld_restroom.png` | 复用旧素材 |
| 11 | `bld_snack` | 餐饮店 | 功能设施 | `bld_snack.png` | 复用旧素材 |
| 12 | `bld_gift` | 纪念品店 | 功能设施 | `bld_gift.png` | 复用旧素材 |
| 13 | `bld_firstaid` | 医务室 | 功能设施 | `bld_firstaid.png` | Batch4 新增 |
| 14 | `bld_security` | 保安亭 | 功能设施 | `bld_security.png` | Batch4 新增 |
| 15 | `bld_feedstore` | 饲料仓库 | 功能设施 | `bld_feedstore.png` | Batch4 新增 |
| 16 | `bld_vetclinic` | 兽医站 | 功能设施 | `bld_vetclinic.png` | 复用旧素材 |
| 17 | `bld_staffroom` | 员工休息室 | 功能设施 | `bld_staffroom.png` | Batch4 新增 |
| 18 | `bld_party_stage` | 派对舞台 | 功能设施 | `bld_party_stage.png` | Batch4 新增 |
| 19 | `bld_science` | 科普馆 | 功能设施 | `bld_science.png` | 复用旧素材 |
| 20 | `bld_recycling` | 垃圾回收站 | 功能设施 | `bld_recycling.png` | Batch4 新增 |
| 21 | `bld_flowerbed` | 花坛 | 景观 | `bld_flowerbed.png` | 复用旧素材 |
| 22 | `bld_shade` | 遮阳棚 | 景观 | `bld_shade.png` | 复用旧素材 |
| 23 | `bld_fountain` | 喷泉广场 | 景观 | `bld_fountain.png` | Batch4 新增 |
| 24 | `bld_statue` | 吉祥物雕像 | 景观 | `bld_statue.png` | Batch4 新增 |
| 25 | `bld_av_large` | 大型飞鸟舍 | 飞行鸟舍 | `bld_av_large.png` | Batch4 新增 |
| 26 | `bld_av_walk` | 步入式鸟园 | 飞行鸟舍 | `bld_av_walk.png` | 复用旧素材 |
| 27 | `bld_aviary_wetland` | 湿地鸟舍 | 飞行鸟舍 | `bld_aviary_wetland.png` | 复用旧素材 |
| 28 | `bld_av_nocturnal` | 夜行鸟舍 | 飞行鸟舍 | `bld_av_nocturnal.png` | Batch4 新增 |
| 29 | `bld_aq_fw_school` | 淡水鱼群缸 | 水族馆 | `bld_aq_fw_school.png` | 复用旧素材 |
| 30 | `bld_aq_tank_l` | 淡水大型缸 | 水族馆 | `bld_aq_tank_l.png` | Batch4 新增 |
| 31 | `bld_aq_reef` | 珊瑚礁海水缸 | 水族馆 | `bld_aq_reef.png` | 复用旧素材 |
| 32 | `bld_aq_predator` | 海水掠食大缸 | 水族馆 | `bld_aq_predator.png` | Batch4 新增 |
| 33 | `bld_aq_spec` | 海马/头足专用缸 | 水族馆 | `bld_aq_spec.png` | Batch4 新增 |
| 34 | `bld_aq_jelly` | 水母浮游缸 | 水族馆 | `bld_aq_jelly.png` | 复用旧素材 |
| 35 | `bld_aq_turtle` | 海龟康复池 | 水族馆 | `bld_aq_turtle.png` | 复用旧素材 |
| 36 | `bld_aq_mammal` | 海牛/儒艮大型海兽池 | 水族馆 | `bld_aq_mammal.png` | Batch4 新增 |
| 37 | `bld_aq_touch` | 浅海鲎/触摸缸 | 水族馆 | `bld_aq_touch.png` | Batch4 新增 |
| 38 | `bld_ex_terrarium` | 爬行动物展箱 | 小型展示 | `bld_ex_terrarium.png` | 复用旧素材 |
| 39 | `bld_ex_paludarium` | 两栖水陆缸 | 小型展示 | `bld_ex_paludarium.png` | Batch4 新增 |
| 40 | `bld_ex_insect` | 昆虫/蛛形展箱 | 小型展示 | `bld_ex_insect.png` | 复用旧素材 |
| 41 | `bld_ex_butterfly` | 蝴蝶温室 | 小型展示 | `bld_ex_butterfly.png` | 复用旧素材 |
| 42 | `bld_quarantine` | 检疫站 | 功能设施 | `bld_quarantine.png` | 复用旧素材 |
| 43 | `bld_conservation_center` | 保育合作中心 | 功能设施 | `bld_conservation_center.png` | 复用旧素材 |
| 44 | `bld_rare_nursery` | 育幼室 | 功能设施 | `bld_rare_nursery.png` | 复用旧素材 |
| 45 | `bld_diet_kitchen` | 特配厨房 | 功能设施 | `bld_diet_kitchen.png` | 复用旧素材 |
| 46 | `bld_pool_large` | 大型半水栖池 | 栖地（半水生） | `bld_pool_large.png` | 复用旧素材 |
| 47 | `bld_cold_house` | 寒带/极地馆 | 栖地（寒带/极地） | `bld_cold_house.png` | 复用旧素材 |

## C. UI 多尺寸图标 51 个 symbol × 24/32/48 = 153 文件

索引：`assets/pixel/ui-icons/index.json`（symbol id → label / semantic / color / files / recipes）；文件命名 `icon_<slug>_24.png`、`_32.png`、`_48.png`。
- 24×24：直接由 SVG symbol 几何在 24 网格栅格化为像素线条；
- 32×32：按同一几何单独在 32 网格栅格化（线宽按比例加重）；
- 48×48：24×24 像素图的精确 2× 最近邻放大（保证像素风一致，非模糊抗锯齿）；
- 全部为透明底单色语义线条，颜色取自纸感 UI 协调色板（深琥珀/森林绿/湖蓝/暖棕/珊瑚红/墨色）。

| # | symbol id | 语义 | 颜色 | 24 | 32 | 48 |
|---:|---|---|---|---|---|---|
| 1 | `ic-cash` | 现金 / 资金与收入 | `#9a6410` | ✅ `icon_cash_24.png` | ✅ `icon_cash_32.png` | ✅ `icon_cash_48.png` |
| 2 | `ic-guest` | 游客 / 在园游客数 | `#2f6f8f` | ✅ `icon_guest_24.png` | ✅ `icon_guest_32.png` | ✅ `icon_guest_48.png` |
| 3 | `ic-rep` | 口碑 / 园区口碑 | `#a33a2b` | ✅ `icon_rep_24.png` | ✅ `icon_rep_32.png` | ✅ `icon_rep_48.png` |
| 4 | `ic-weather-sun` | 天气·晴 / 天气与时段 | `#a86412` | ✅ `icon_weather_sun_24.png` | ✅ `icon_weather_sun_32.png` | ✅ `icon_weather_sun_48.png` |
| 5 | `ic-welfare` | 福利 / 动物福利均值 | `#a33a2b` | ✅ `icon_welfare_24.png` | ✅ `icon_welfare_32.png` | ✅ `icon_welfare_48.png` |
| 6 | `ic-reserve` | 责任预留 / 未来责任支出预留 | `#2f6b4f` | ✅ `icon_reserve_24.png` | ✅ `icon_reserve_32.png` | ✅ `icon_reserve_48.png` |
| 7 | `ic-education` | 科普教育 / 科普主题与讲解 | `#2f6f8f` | ✅ `icon_education_24.png` | ✅ `icon_education_32.png` | ✅ `icon_education_48.png` |
| 8 | `ic-panda` | 小熊猫档案 / 对象档案/小熊猫 | `#2a2723` | ✅ `icon_panda_24.png` | ✅ `icon_panda_32.png` | ✅ `icon_panda_48.png` |
| 9 | `ic-speed-pause` | 暂停 / 暂停游戏时间 | `#9a6410` | ✅ `icon_speed_pause_24.png` | ✅ `icon_speed_pause_32.png` | ✅ `icon_speed_pause_48.png` |
| 10 | `ic-speed-1` | 1倍速 / 正常倍速 | `#9a6410` | ✅ `icon_speed_1_24.png` | ✅ `icon_speed_1_32.png` | ✅ `icon_speed_1_48.png` |
| 11 | `ic-speed-2` | 2倍速 / 双倍速 | `#9a6410` | ✅ `icon_speed_2_24.png` | ✅ `icon_speed_2_32.png` | ✅ `icon_speed_2_48.png` |
| 12 | `ic-speed-4` | 4倍速 / 四倍速 | `#9a6410` | ✅ `icon_speed_4_24.png` | ✅ `icon_speed_4_32.png` | ✅ `icon_speed_4_48.png` |
| 13 | `ic-metrics-more` | 更多指标 / 展开更多经营指标 | `#2f6f8f` | ✅ `icon_metrics_more_24.png` | ✅ `icon_metrics_more_32.png` | ✅ `icon_metrics_more_48.png` |
| 14 | `ic-zone-climb` | 攀爬区 / 栖地分区·攀爬区 | `#4f7a2a` | ✅ `icon_zone_climb_24.png` | ✅ `icon_zone_climb_32.png` | ✅ `icon_zone_climb_48.png` |
| 15 | `ic-zone-bamboo` | 竹林区 / 栖地分区·竹林区 | `#2f745d` | ✅ `icon_zone_bamboo_24.png` | ✅ `icon_zone_bamboo_32.png` | ✅ `icon_zone_bamboo_48.png` |
| 16 | `ic-zone-water` | 水池 / 栖地分区·水池 | `#356f8c` | ✅ `icon_zone_water_24.png` | ✅ `icon_zone_water_32.png` | ✅ `icon_zone_water_48.png` |
| 17 | `ic-zone-hide` | 躲避屋 / 栖地分区·躲避屋 | `#9a5b1d` | ✅ `icon_zone_hide_24.png` | ✅ `icon_zone_hide_32.png` | ✅ `icon_zone_hide_48.png` |
| 18 | `ic-zone-view` | 观景窗 / 栖地分区·观景窗 | `#9a6410` | ✅ `icon_zone_view_24.png` | ✅ `icon_zone_view_32.png` | ✅ `icon_zone_view_48.png` |
| 19 | `ic-zone-empty` | 可布置空位 / 栖地分区·空位 | `#8a6d4a` | ✅ `icon_zone_empty_24.png` | ✅ `icon_zone_empty_32.png` | ✅ `icon_zone_empty_48.png` |
| 20 | `ic-zone-path` | 后勤动线 / 栖地分区·后勤动线 | `#7a6a55` | ✅ `icon_zone_path_24.png` | ✅ `icon_zone_path_32.png` | ✅ `icon_zone_path_48.png` |
| 21 | `ic-legend-help` | 图例说明 / 打开布局图例 | `#2f6f8f` | ✅ `icon_legend_help_24.png` | ✅ `icon_legend_help_32.png` | ✅ `icon_legend_help_48.png` |
| 22 | `ic-edit-rotate` | 旋转 / 布置工具·旋转 | `#2f6f8f` | ✅ `icon_edit_rotate_24.png` | ✅ `icon_edit_rotate_32.png` | ✅ `icon_edit_rotate_48.png` |
| 23 | `ic-edit-move` | 换位 / 布置工具·换位 | `#2f6b4f` | ✅ `icon_edit_move_24.png` | ✅ `icon_edit_move_32.png` | ✅ `icon_edit_move_48.png` |
| 24 | `ic-edit-remove` | 撤下 / 布置工具·撤下 | `#a33a2b` | ✅ `icon_edit_remove_24.png` | ✅ `icon_edit_remove_32.png` | ✅ `icon_edit_remove_48.png` |
| 25 | `ic-edit-undo` | 还原 / 布置工具·还原 | `#9a6410` | ✅ `icon_edit_undo_24.png` | ✅ `icon_edit_undo_32.png` | ✅ `icon_edit_undo_48.png` |
| 26 | `ic-cancel` | 取消 / 取消当前操作 | `#a33a2b` | ✅ `icon_cancel_24.png` | ✅ `icon_cancel_32.png` | ✅ `icon_cancel_48.png` |
| 27 | `ic-confirm` | 确认 / 确认当前操作 | `#2f6b4f` | ✅ `icon_confirm_24.png` | ✅ `icon_confirm_32.png` | ✅ `icon_confirm_48.png` |
| 28 | `ic-tools` | 布置工具 / 布置工具分组 | `#6b4226` | ✅ `icon_tools_24.png` | ✅ `icon_tools_32.png` | ✅ `icon_tools_48.png` |
| 29 | `ic-care-habitat` | 照护栖地 / 主照护入口 | `#2f6b4f` | ✅ `icon_care_habitat_24.png` | ✅ `icon_care_habitat_32.png` | ✅ `icon_care_habitat_48.png` |
| 30 | `ic-care-view` | 查看照护 / 查看照护任务 | `#2f6f8f` | ✅ `icon_care_view_24.png` | ✅ `icon_care_view_32.png` | ✅ `icon_care_view_48.png` |
| 31 | `ic-inventory` | 补料/库存 / 补料与库存 | `#6b4226` | ✅ `icon_inventory_24.png` | ✅ `icon_inventory_32.png` | ✅ `icon_inventory_48.png` |
| 32 | `ic-camera` | 拍照 / 拍照模式（需解锁） | `#2f6f8f` | ✅ `icon_camera_24.png` | ✅ `icon_camera_32.png` | ✅ `icon_camera_48.png` |
| 33 | `ic-care-leaf` | 照护与档案 / 照护与档案分组 | `#2f6b4f` | ✅ `icon_care_leaf_24.png` | ✅ `icon_care_leaf_32.png` | ✅ `icon_care_leaf_48.png` |
| 34 | `ic-codex` | 图鉴 / 动物图鉴入口 | `#6b4226` | ✅ `icon_codex_24.png` | ✅ `icon_codex_32.png` | ✅ `icon_codex_48.png` |
| 35 | `ic-more-actions` | 更多操作 / 展开更多操作 | `#6b4226` | ✅ `icon_more_actions_24.png` | ✅ `icon_more_actions_32.png` | ✅ `icon_more_actions_48.png` |
| 36 | `ic-tab-intro` | 简介 / 档案页签·简介 | `#6b4226` | ✅ `icon_tab_intro_24.png` | ✅ `icon_tab_intro_32.png` | ✅ `icon_tab_intro_48.png` |
| 37 | `ic-tab-habits` | 习性 / 档案页签·习性 | `#2f6b4f` | ✅ `icon_tab_habits_24.png` | ✅ `icon_tab_habits_32.png` | ✅ `icon_tab_habits_48.png` |
| 38 | `ic-tab-cost` | 花费 / 档案页签·花费 | `#9a6410` | ✅ `icon_tab_cost_24.png` | ✅ `icon_tab_cost_32.png` | ✅ `icon_tab_cost_48.png` |
| 39 | `ic-expand-stats` | 展开数值 / 展开完整数值 | `#2f6f8f` | ✅ `icon_expand_stats_24.png` | ✅ `icon_expand_stats_32.png` | ✅ `icon_expand_stats_48.png` |
| 40 | `ic-gift-reward` | 查看奖励 / 查看目标奖励 | `#9a6410` | ✅ `icon_gift_reward_24.png` | ✅ `icon_gift_reward_32.png` | ✅ `icon_gift_reward_48.png` |
| 41 | `ic-nav-park` | 园区 / 底部导航·园区 | `#2f6b4f` | ✅ `icon_nav_park_24.png` | ✅ `icon_nav_park_32.png` | ✅ `icon_nav_park_48.png` |
| 42 | `ic-nav-animals` | 动物 / 底部导航·动物 | `#a33a2b` | ✅ `icon_nav_animals_24.png` | ✅ `icon_nav_animals_32.png` | ✅ `icon_nav_animals_48.png` |
| 43 | `ic-nav-market` | 市场 / 底部导航·市场 | `#9a6410` | ✅ `icon_nav_market_24.png` | ✅ `icon_nav_market_32.png` | ✅ `icon_nav_market_48.png` |
| 44 | `ic-nav-manage` | 经营总览 / 底部导航·经营总览 | `#2f6f8f` | ✅ `icon_nav_manage_24.png` | ✅ `icon_nav_manage_32.png` | ✅ `icon_nav_manage_48.png` |
| 45 | `ic-nav-more` | 更多 / 底部导航·更多 | `#6b4226` | ✅ `icon_nav_more_24.png` | ✅ `icon_nav_more_32.png` | ✅ `icon_nav_more_48.png` |
| 46 | `ic-close` | 关闭 / 关闭抽屉/弹层 | `#2a2723` | ✅ `icon_close_24.png` | ✅ `icon_close_32.png` | ✅ `icon_close_48.png` |
| 47 | `ic-lineage` | 看谱系 / 查看谱系 | `#6b4226` | ✅ `icon_lineage_24.png` | ✅ `icon_lineage_32.png` | ✅ `icon_lineage_48.png` |
| 48 | `ic-pairing` | 配对规划 / 配对规划入口 | `#a33a2b` | ✅ `icon_pairing_24.png` | ✅ `icon_pairing_32.png` | ✅ `icon_pairing_48.png` |
| 49 | `ic-move-habitat` | 移馆 / 移馆规划 | `#2f6f8f` | ✅ `icon_move_habitat_24.png` | ✅ `icon_move_habitat_32.png` | ✅ `icon_move_habitat_48.png` |
| 50 | `ic-transfer-reserve` | 普通合规移交 / 普通合规移交到保护区 | `#2f6b4f` | ✅ `icon_transfer_reserve_24.png` | ✅ `icon_transfer_reserve_32.png` | ✅ `icon_transfer_reserve_48.png` |
| 51 | `ic-sell` | 出售/移出园区 / 出售或移出园区 | `#a33a2b` | ✅ `icon_sell_24.png` | ✅ `icon_sell_32.png` | ✅ `icon_sell_48.png` |

## D. 图案与徽章 14 文件

目录：`assets/pixel/patterns/`；全部透明背景。

| 类型 | 文件 | 尺寸 | 可平铺/说明 |
|---|---|---:|---|
| 图案 | `pattern_bamboo.png` | 32×32 | 竹叶（透明底；边距留白，可平铺） |
| 图案 | `pattern_water.png` | 32×32 | 水波（透明底；周期波纹，可平铺） |
| 图案 | `pattern_wood.png` | 32×32 | 木纹（透明底；横向纹理，可平铺） |
| 图案 | `pattern_awning.png` | 32×32 | 遮阳棚条纹（透明底；8px 周期竖条，可平铺） |
| 图案 | `pattern_paw.png` | 32×32 | 爪印（透明底；错位爪印，可平铺） |
| 图案 | `pattern_paper.png` | 32×32 | 纸纹纤维（透明底；细微纤维点，可平铺） |
| 图案 | `pattern_grass.png` | 32×32 | 草地（透明底；草丛，可平铺） |
| 图案 | `pattern_fence.png` | 32×32 | 木栅栏（透明底；横向栏杆连续，可平铺） |
| 图案 | `pattern_stone.png` | 32×32 | 石板路（透明底；错缝石板，可平铺） |
| 图案 | `pattern_bunting.png` | 32×32 | 派对彩旗（透明底；横向旗绳连续，可平铺） |
| 徽章 | `badge_guardian_64.png` | 64×64 | 守护者之星徽章（金/叶） |
| 徽章 | `badge_conservation_64.png` | 64×64 | 保育绿叶徽章（绿/金） |
| 徽章 | `badge_welcome_48.png` | 48×48 | 迎宾爪印徽章（暖木/纸色） |
| 边框 | `frame_leaf_64.png` | 64×64 | 藤叶角饰边框（透明中空，可叠放 UI 边角） |

## E. 校验结果

- **配方校验**：本轮 313 个新增配方全部通过 Pixelbolt `validate`（0 error / 0 warning）；旧 71 个配方保持可用。
- **插件抽样复核**：`pixel_validate` 校验 `tiger`、`bld_fountain`、`icon_cash_24` 均 `ok:true`、`warnings:[]`；插件 `pixel_render` 导出 `tiger.png` 与 CLI 输出 MD5 完全一致（`182eb8689c928ead54b3f7abaeb43cac`）。
- **PNG 文件完整性**：384/384 文件存在；新增 313 PNG 全部为合法 RGBA（PNG ctype 6）、含透明与不透明像素、无损坏；动物/建筑均为 32×32，UI 图标严格 24/32/48，图案 32×32，徽章 48/64。
- **透明与描边**：全部动物/建筑/图标/图案/徽章透明底；动物/建筑均带统一深色描边 `#2a2723`；动物非透明像素最小 233，建筑最小 421，图标 24px 最小 58；无重复动物/建筑 PNG（MD5 唯一）。
- **映射一致性**：`asset-map.json` 动物 146 条、建筑 47 条路径全部存在；`ui-icons/index.json` 51 个 symbol 三尺寸路径全部存在；`manifest.json` 根资产 217 条与 `assets/pixel/*.png` 217 个文件一致。
- **平铺检查**：图案在 32×32 透明底上绘制；bamboo/paw/paper/stone/fence 边界差异为 0；grass 修正边距后边界差异 0；awning/water/wood/bunting 按 8/16px 周期连续跨边界（无空白断带）。
- **未完成项**：无。未改动 `docs/design/final/`、`prototype/`、`opendesign-projects/`；旧 71 个素材与旧配方文件未被覆盖（复用文件保持原字节）。

## F. 关键文件路径

- 全量映射：`assets/pixel/asset-map.json`（animals 146 / buildings 47 / uiIcons 51 / patterns 10 / badges 4）
- 清单：`assets/pixel/manifest.json`（root assets 217 + uiIcons 51×3 + patterns 14；counts 动物146/建筑47/图标153+旧24/图案10/徽章4）
- 图标索引：`assets/pixel/ui-icons/index.json`
- 配方：`assets/pixel/src/*.json`（动物/建筑）、`assets/pixel/src/ui-icons/*.json`（153）、`assets/pixel/src/patterns/*.json`（14）
- 覆盖报告：本文件 `assets/pixel/coverage-report.md`

## 说明

- 动物命名沿用现有风格（如 `red_panda.png`、`otter.png`），新物种按“去除 ani_/av_/aq_/ex_ 前缀的短名”命名，保证无冲突；已有 19 个复用素材通过 `asset-map.json` 映射到对应 final ID（如 `ani_asian_otter → otter.png`、`ani_aq_guppy → guppy_group.png`）。
- final/03 无“赤狐”物种，未虚构；蝴蝶使用 final/03 真实物种 `ani_ex_monarch` 帝王蝶（另有 `ani_ex_morpho` 大蓝闪蝶、`ani_ex_owlbutterfly` 欧氏猫头鹰蝶）。
- 127 种新动物/19 建筑采用统一 32×32 程序化像素模板（深色描边 + 3–4 层明暗 + 物种特征色/纹样）保证全量覆盖与风格统一；后续如某单个物种需要精修，可直接在 `src/<name>.json` 网格上做 Pixelbolt patch 迭代。

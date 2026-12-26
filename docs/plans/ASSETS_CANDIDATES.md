# FittingRoom 男女基础模 GLB 来源与许可候选清单

更新：2026-12-24（joshuaflores5633 / 3D 模特资产岗）
结论先行：**首选方案 A（MPFB2 / MakeHuman，CC0）做可 morph 的基础模；方案 B（Microsoft Rocketbox，MIT）做好看程度与 Pose 的对照/备选；方案 C（Mixamo）只建议借 Pose 动画，不建议做基础模资产。**

## 方案 A：MPFB2（MakeHuman Plugin for Blender）— 首选

- 来源：https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md
- 许可：插件代码 GPLv3；**捆绑资产（base mesh、targets/modifiers、textures、rigs、poses、expressions 等）为 CC0 1.0**；官方许可说明明确输出（FBX/OBJ/DAE/MHX2 等导出、渲染、保存的模型文件）归使用者处置、无限制。商用、修改、再分发均可，无需署名（建议仍在 ASSETS.md 记录来源）。
- 男女与身材：同一参数化基础网格可调性别、年龄、肌肉、体重、身高等，正好对应产品需要的男女 × 偏瘦/强壮/偏胖，并可把 slim / fat / muscular 做成同一拓扑的 morph targets，体重滑杆映射 morph 权重平滑过渡；身高走骨骼/根节点缩放。
- 产出路径：Blender + MPFB2 生成男女基础模 → 精修脸/皮肤/头发 → 导出 GLB（glTF），保留骨骼与 morph targets 供 Three.js 使用。
- 风险/工作量：默认长相偏“参数化人偶”，离“模特要好看”的硬要求有距离，需要一轮美术精修（脸型、皮肤材质、发型、眉眼）；社区资产库里的头发/衣服逐件核对许可（可能是 CC-BY，需署名），只用 CC0 件可保持零负担。
- 适合度：★★★★★（唯一同时满足商用零风险 + 同拓扑 morph + 男女同源的方案）

## 方案 B：Microsoft Rocketbox Avatar Library — 备选/对照

- 来源：https://github.com/microsoft/Microsoft-Rocketbox
- 许可：**MIT License**（2020 年 12 月起）。可商用、修改、再分发；再分发时须保留 Microsoft 版权与 MIT 许可声明。库内含 115 个已绑骨骼的高清 avatars（成年女性 19、成年男性 21，另有职业装等）。
- 产出路径：原库为 FBX + 贴图，在 Blender 中选男女各 1 个成年模 → 转 GLB；骨骼完整，可直接套 Pose 动画。
- 风险/工作量：模特自带日常服装且服装与身体多为一体网格，做试衣需剥离/重建身体与内衣层；**没有现成的胖瘦/肌肉 morph**，不同 avatars 拓扑不保证一致，身材平滑过渡要靠自制 morph 或骨骼缩放，工作量反而更大；长相是 2010 年代 VR 风格，好看程度需实测截图拍板。
- 适合度：★★★☆☆（许可干净、立刻有真人感模特可看效果；但身材系统要另做）

## 方案 C：Adobe Mixamo 角色与动画 — 只借动画，不做基础模

- 来源：https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400
- 许可：角色与动画可免版税用于个人/商用/非营利项目（含游戏），无需署名；**但不得分发原始角色/动画文件**（不能做资产包/模板/素材站再分发），团队内协作使用可以；不得用于训练机器学习模型。
- 风险/工作量：X Bot / Y Bot 等是无脸素模，不满足“模特好看”；没有身材 morph；原始 GLB 不能进公开仓库分发，与我们“资产进仓库登记”的协作方式冲突；另有账号地区限制的说法，抖音/国内主体使用前需再核 Adobe 当期条款。
- 适合度：★★☆☆☆（Pose 动画库很好用，基础模不合适）

## 明确排除

- **SMPL / SMPL-X**：模型许可为非商用科研用途，商用须经 Meshcapade 另行授权（价格不公开、需谈判）：https://smpl-x.is.tue.mpg.de/modellicense.html 。在拿到书面商用授权前不进产品。
- **Ready Player Me**：网站生成的 avatar 为 CC BY-NC-SA（非商用），且服务已于 2026 年 1 月关闭、无商用授权通道，不采用。

## 建议下一步（等组长/藤田拍板）

1. 用方案 A 生成男女各 1 个基础模 + slim/fat/muscular 三个 morph，导出 GLB 进 Three.js 舞台验证 360°/Pose/滑杆过渡，并出正/侧/背截帧。
2. 同步用方案 B 选男女各 1 个转 GLB 出对照截帧，只比“好看程度”，由藤田拍板审美路线。
3. 选定后把最终资产的来源、许可、生成方式登记进仓库 `docs/ASSETS.md`，许可不清的资产不进正式包。

## 命名骨骼与 slim/fat/muscular morph 支持对照（2026-12-24 补充）

团队接口契约（据 GARMENT_FITTING_PLAN.md）：GLB 须保留命名骨骼供贴合/舞台查询锚点，至少 `hips`、`spine`、`shoulder.L`、`shoulder.R`；身材 morph 命名统一为 `slim` / `fat` / `muscular`，男女同名。无论选哪个方案，导出前都要在 Blender 里把骨骼重命名/映射到这套契约名并在 GLB 里逐项核对，不能假设源资产自带同名。

| 方案 | 源骨骼命名 | 映射到契约的工作量 | slim/fat/muscular morph |
|---|---|---|---|
| A. MPFB2 / MakeHuman（CC0） | 自带多套 rig（如 default / game_engine 等），骨骼名与契约名不完全一致 | 中：选一套 rig 后批量重命名关键骨骼（hips/spine/shoulder.L/R 等），男女共用同一映射表 | **原生支持路径最完整**：性别/体重/肌肉等参数化 targets 同拓扑，可在 Blender 里烘焙为 `slim`/`fat`/`muscular` 三个 shape keys 并随 GLB 导出为 morph targets；体重滑杆映射 morph 权重 |
| B. Microsoft Rocketbox（MIT） | 3ds Max Biped 骨骼（成年模 `Bip01` 前缀，如 Bip01 Pelvis / Spine / L UpperArm 一类命名） | 中：写一张 Bip01 → 契约名映射表即可，男女成年模骨骼结构一致 | **无身材 morph**：只有面部 blendshapes；slim/fat/muscular 需在选定男女模上自制 shape keys，且不同 avatar 拓扑不保证一致，无法跨模复用 |
| C. Mixamo（免版税商用、禁分发原始文件） | `mixamorig:` 前缀骨骼（如 mixamorig:Hips / Spine / LeftArm） | 低：命名规整，映射表简单 | **无身材 morph**；且原始文件不能进仓库分发，不适合做团队基础模 |

结论不变：只有方案 A 能同时满足「商用许可干净 + 同拓扑 slim/fat/muscular morph + 男女同源骨骼映射」；方案 B 适合做审美对照，方案 C 只借 Pose 动画（动画骨骼需重定向到契约骨骼）。

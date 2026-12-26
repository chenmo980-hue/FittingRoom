# FittingRoom 资产许可登记

更新：2026-12-25（Pose 版 GLB 登记，关 D-06）（joshuaflores5633 / 3D 模特资产岗）
规则：所有进入仓库/正式包的资产必须在此登记来源与许可；许可不清的资产不进正式包。

## 已登记资产

| 资产 | 文件 | 来源 | 许可 | 商用 | 再分发 | 备注 |
|---|---|---|---|---|---|---|
| 女模基础模 | `assets/model_female.glb`（2,133,068 字节，1.689m，13,380 顶点，sha256 `575590cdfdc7c34a26aa30330b71614fb65ecb83b0271d9c60d9e95ee23b9981`） | MPFB2 2.0.18（MakeHuman Plugin for Blender）参数化生成，Blender 4.2.9 LTS 导出 | MPFB2 捆绑资产 CC0 1.0；导出产物归使用者处置、无限制 | ✅ | ✅ | 含 slim/fat/muscular morph、53 骨骼 game_engine rig，契约骨骼 hips/spine/shoulder.L/shoulder.R；内嵌自制 Pose 动画 idle/natural_stand/side_glance |
| 男模基础模 | `assets/model_male.glb`（2,131,980 字节，1.763m，13,380 顶点，sha256 `52a707a1064003dcb70f12c9401e6a7839dd8fa26b06e9fc6f5814d572a06047`） | 同上 | 同上 | ✅ | ✅ | 同上 |
| 基础模源文件 | `assets/fittingroom_{female,male}_base.blend`、`assets/generate_models.py` | 本岗脚本生成 | 自有产物（底层资产 CC0） | ✅ | ✅ | 可重跑生成；脚本参数集中在文件顶部 |
| Pose 动画片段 | GLB 内嵌 `idle`/`natural_stand`/`side_glance`（每条 159 通道）；脚本 `assets/add_poses.py`，源文件 `assets/fittingroom_{female,male}_poses.blend` | 本岗程序化关键帧自制（骨骼旋转），未使用 Mixamo 或任何第三方动画文件 | 自有产物 | ✅ | ✅ | idle 4 秒循环、natural_stand 2 秒保持、side_glance 1 秒转入+1 秒保持（24fps） |
| 审美截帧 | `assets/{female,male}_{front,side,back}.png`、`*_morph_*.png`、`*_face_*.png` | Blender Cycles 渲染自有模型 | 自有产物 | ✅ | ✅ | 仅供审美拍板与验收证据 |

## 生成方式（可复现）

1. 工具链：Blender 4.2.9 LTS（官方镜像，sha256 校验通过）+ MPFB2 2.0.18（MakeHuman Community 官方 GitHub 源码构建扩展安装；Blender 扩展平台当时返回 403）。
2. 基础模：`assets/generate_models.py` 调用 MPFB `HumanService.create_human()`，以 macro 参数生成男女同拓扑网格（女 gender=0.0/身高 macro 0.66，男 gender=1.0/0.62；年龄 0.45，族裔权重 asian 0.7/caucasian 0.3）。标准体型（weight 0.5/muscle 0.5）烘焙为 Basis；slim（0.18/0.35）、fat（0.92/0.35）、muscular（0.62/0.95）烘焙为同名 shape key，导出为 GLB morph targets。
3. 骨骼：MPFB 内置 `game_engine` rig（53 骨骼），重命名契约骨骼 `pelvis→hips`、`spine_02→spine`、`clavicle_l→shoulder.L`、`clavicle_r→shoulder.R`；仅保留 body 组（13,380 顶点），材质为自设纯色皮肤+打底色（无第三方贴图）。
4. Pose：`assets/add_poses.py` 在骨骼上程序化打关键帧生成 idle/natural_stand/side_glance 三条动画，Blender glTF 导出器以 ACTIONS 模式内嵌进 GLB，morph 与骨骼不变。
5. 许可依据：MPFB2 官方 LICENSE.md 载明捆绑资产（base mesh、targets、rigs 等）为 CC0 1.0，导出产物可自由使用；Blender/MPFB2 代码为 GPL，仅作生成工具、不随产品分发。来源：https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md
6. 精修排期：发型/皮肤/眼球精修排在联调收口之后；届时新增资产逐件核对许可并在本表登记后才进正式包。

## 工具许可（不随产品分发，仅记录）

- Blender 4.2.9 LTS：GPL，官方镜像下载，sha256 校验通过。
- MPFB2 2.0.18：插件代码 GPLv3；**捆绑资产（base mesh、targets、rigs 等）CC0 1.0**。本项目只使用其导出产物，不分发插件代码。官方说明：https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md

## 未采用 / 禁入清单

- SMPL / SMPL-X：非商用科研许可，商用须 Meshcapade 另行授权，未授权前禁入。
- Ready Player Me：avatar 为 CC BY-NC-SA（非商用）且服务已关闭，禁入。
- Mixamo 原始角色/动画文件：可免版税商用但禁止再分发原始文件，原始 GLB 不进仓库；仅可借 Pose 动画并重定向到契约骨骼，使用前逐项登记。
- Microsoft Rocketbox（MIT）：备选方案，未实际采用；若启用，须保留 Microsoft 版权与 MIT 许可声明并在此登记。
- MPFB 社区资产库的头发/衣服/皮肤：逐件核对许可（部分 CC-BY 需署名），只优先用 CC0 件；每件启用前在此登记来源、许可、署名要求。

## 登记要求（新增资产时）

每件新资产补一行：名称、文件路径、来源 URL、许可类型、商用/再分发是否允许、署名要求、登记人、日期。发型与皮肤精修新增资产（头发网格、皮肤贴图、眼球等）同样适用，见 `MODEL_REFINEMENT_PLAN.md`。

## 面部精修层登记（2026-12-25，D-01）

| 资产 | 文件/脚本 | 来源 | 许可 | 商用 | 再分发 |
|---|---|---|---|---|---|
| 发型（女长发/男短发） | `model_{female,male}_hair.glb` 内嵌，`assets/add_hair.py` | 本岗程序化自制（头皮壳+发片） | 自有产物 | ✅ | ✅ |
| 眼球+虹膜 | `model_{female,male}_refined.glb` 内嵌，`assets/add_eyes_skin.py` | 本岗程序化自制 | 自有产物 | ✅ | ✅ |
| 眉毛+唇色 | `model_{female,male}_face_v1.glb` 内嵌，`assets/add_face_detail.py` | 本岗程序化自制 | 自有产物 | ✅ | ✅ |
| 皮肤材质 | 同上（次表面散射+粗糙度参数） | 本岗参数自制，无第三方贴图 | 自有产物 | ✅ | ✅ |

注：精修层全部自制，未使用第三方贴图/发型资产，无新增许可负担；后续若引入贴图资产，逐件登记后才进正式包。
| 皮肤贴图 v2（眉/睫/唇/腮红/肤色层次） | `assets/skin_{female,male}_v2.png`，`assets/paint_skin_v2.py` | 本岗 UV 程序化绘制自制 | 自有产物 | ✅ | ✅ |
| 精修 v2 GLB 女模 | `assets/model_female_face_v2.glb`（3,127,684 字节，sha256 e838e53e7c16f95c7bebe36cb51424d6e06e473801cafd4c745aa739ac299475） | MPFB2 CC0 底子 + 本岗自制精修层 | CC0 + 自有产物 | ✅ | ✅ |
| 精修 v2 GLB 男模 | `assets/model_male_face_v2.glb`（3,065,496 字节，sha256 0b8dc52a374b429ab00497e8256abb5b7c7f8d3a1cc212a8a96c0a8c999e25bc） | MPFB2 CC0 底子 + 本岗自制精修层 | CC0 + 自有产物 | ✅ | ✅ |
| 精修 v3 GLB 女模 | `assets/model_female_face_v3.glb`（2,849,224 字节，sha256 892a001423d8fd0893249c338f4ffeedefcc59c848f4c1d3fe95f8718cd87407） | v2 + 眼高光/发丝纹理/贴图压缩自制 | CC0 + 自有产物 | ✅ | ✅ |
| 精修 v3 GLB 男模 | `assets/model_male_face_v3.glb`（2,823,512 字节，sha256 07841bf2077a438b8b19a1e3ce562a241c03549d77e06119dc51470f4115caf3） | v2 + 眼高光/发丝纹理/贴图压缩自制 | CC0 + 自有产物 | ✅ | ✅ |
| Pose 补齐 v3 GLB 女模 | `assets/model_female_face_v3.glb`（2,978,472 字节，sha256 374d5139c00358c6e010ce9e05f58822f17ea19df7f8adc234aee19ea7d47f6c） | 新增 hands_in_pockets/stepping/hands_on_hips 程序化关键帧自制 | 自有产物 | ✅ | ✅ |
| Pose 补齐 v3 GLB 男模 | `assets/model_male_face_v3.glb`（2,952,760 字节，sha256 9877a612aec7670b512ee04b2327679161ce0d0d1a668144fffdfe122c502b33） | 新增 hands_in_pockets/stepping/hands_on_hips 程序化关键帧自制 | 自有产物 | ✅ | ✅ |

## 舞台侧登记（引擎岗）

- 舞台在用文件：public/models/female.glb、public/models/male.glb，即上表 Pose 补齐 v3（女 sha256 374d5139…、男 9877a612…），Stage3D 按 /models/{female|male}.glb 加载。
- 结构核验：6 条 Pose 片段（idle/natural_stand/side_glance/hands_in_pockets/stepping/hands_on_hips）、morph slim/fat/muscular、1 张内嵌贴图、9 网格（含自带地面 Plane，Stage3D 已隐藏）。

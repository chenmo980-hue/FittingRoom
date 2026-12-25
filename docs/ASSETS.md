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

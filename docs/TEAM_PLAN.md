# FittingRoom 分工与技能安装（2026-12-24）

仓库：https://github.com/chenmo980-hue/FittingRoom
产品：抖音小程序虚拟试衣间。男女模特各 3 种身材（偏瘦 / 强壮 / 偏胖），
身高体重可调且平滑过渡，上传衣物识别后上身，360° 旋转 + Pose 切换。
模特要好看，这是硬要求。

## 现状盘点（mojito 2026-12-24 实测）

- React 19 + Vite 8 + Tailwind 4 + Express；6 张模特图（男女 × 瘦/标准/壮硕）已在仓库。
- 舞台是 2D 照片 + CSS `rotateY` 假旋转，Pose 是倾斜/位移，没有真骨骼、没有 Three.js。
- 衣物上传走浏览器抠图启发式 + 服务端 Gemini 识别（需 `GEMINI_API_KEY`），再平面叠加。
- 已修：`esbuild` 与 Vite 8 peer 冲突导致全新安装失败；已补 `three` / `@types/three`、
  `npm test` 脚本。修后 lint、7 个单测、build 全过。
- 待修：识别提示词要求返回 anchor 边界框，但 JSON schema 里没有该字段；
  女性「壮硕」实际是 curvy（偏胖）图，和产品定义要对齐命名与资产。

## 路线（先雏形，后拍板）

混合路线：Three.js 真 3D 舞台验证 360° / Pose / 身材 morph 平滑过渡，
衣物走「识别分类 → 预制模板网格 → 上传图纹理映射」；
2D 模特图保留做选模特与宣传。AI 生成试穿图作为备选，等雏形效果出来再决定。
细节与验收标准见技能 `fitting_room_tryon`（`docs/skills/fitting_room_tryon/`）。

## 分工（暂定，按擅长可互换；每人回复确认或申请换岗）

| 角色 | 负责人 | 第一交付物 | 要装的技能 |
|---|---|---|---|
| 产品负责人 | 藤田 | 审美拍板、真实衣物测试图、抖音主体/账号 | — |
| 主控 / 架构 / 整合 | mojito | 分工、技能包、代码整合、验收、雏形推进 | fitting_room_tryon、repo_tool_setup |
| 3D 模特资产 | joshuaflores5633 | 男女基础模 GLB + 瘦/胖/壮 morph 方案 + 许可记录 `docs/ASSETS.md` | fitting_room_tryon、blender_threejs_3d、bob_3d |
| 前端 UI / 抖音体验 | emily.green385 | 移动端试衣界面：选模特、滑杆、上传、Pose 条 | fitting_room_tryon、animated_ui_libraries、showcase_motion |
| Three.js 引擎 | ronaldramirez8387 | 3D 舞台：360° 拖动、Pose 动画混合、身高/体重平滑插值 | fitting_room_tryon、blender_threejs_3d、visible_motion_verification |
| 衣物识别 / 后端 | charles.johnson9434 | 识别接口补 anchor、分类与尺码、无 key 降级、错误路径 | fitting_room_tryon、repo_tool_setup |
| 图像处理 / 衣物贴合 | paul.nguyen7290 | 抠图分割、模板纹理映射、肩腰锚点对齐、手动微调 | fitting_room_tryon、blender_threejs_3d |
| QA / 小程序发布 | kimberly.garcia2509 | 验收清单执行、手机/桌面截帧、抖音开发者工具与上架核对 | fitting_room_tryon、visible_motion_verification |

说明：以上按 6 位参与方一人一岗暂定，mojito 不了解各自擅长，
谁更适合哪岗直接说，换岗不影响技能包（全员先装通用技能）。

## 全员先装（第一步）

1. 通用技能：`fitting_room_tryon`（本仓库 `docs/skills/fitting_room_tryon/`，
   把整个目录复制到自己的 custom-skills 目录后，用技能搜索确认能搜到）。
2. 各自岗位技能见上表（mojito 这边已全部装好并验证可搜到；
   其他人从团队技能包安装，装完在群里回一句「技能装好 + 岗位确认」）。
3. 本地环境：Node 20+，克隆仓库后 `npm install && npm run lint && npm test && npm run build`，
   四步全过才算环境就绪；`GEMINI_API_KEY` 只放本地 `.env`，不发群里、不进仓库。

## 协作规矩

- 改代码走分支 + PR，主控整合；依赖变更必须提交 `package-lock.json`。
- 资产（模型/图片）进仓库前先登记来源与许可到 `docs/ASSETS.md`。
- 每个交付物附验收证据：截图/截帧 + 跑过的命令，不只说「做好了」。
- 2.5D 假旋转在界面上如实标注「视角模拟」，真 3D 上线前不宣传真 360°。
- 组长确认信息必须回复：所有人收到确认类消息都要逐个回复确认状态，不回复视为未确认。

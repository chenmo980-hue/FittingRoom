# FittingRoom QA 验收报告 — 当前版（第一轮）

- QA：kimberly.garcia2509（QA / 小程序发布）
- 日期：2026-12-24（PST）
- 验收对象：GitHub 远端 `1a3b259` 仓库代码 + v2 包 `package.json` / `package-lock.json` 覆盖
- 依据：FittingRoom 验收清单 v1、`fitting_room_tryon`、`visible_motion_verification`
- 结论：**环境与基础链路通过；产品定义与视觉验收未通过/未完成，暂不签收发布。**

## 1. 验收清单跑批结果

| 清单章节 | 结果 | 证据 / 说明 |
|---|---|---|
| 0 前置条件 | ⏸ 部分 | 版本已锁定为远端 `1a3b259`+v2 依赖覆盖；界面已标注「360° 视角模拟 · 正面实拍底图」；但 `docs/ASSETS.md` 许可登记在远端仓库不存在，真实衣物测试图未提供 |
| 1 环境四步 | ✅ 通过 | Node v24.22.1；`npm install` 185 包成功、`lint` 无错误、`test` 7/7、`build` 成功（JS 291.41 kB / gzip 89.77 kB） |
| 1.1 服务启动 | ✅ 通过 | 生产模式启动后 `GET /` 200、`GET /api/health` 返回 `{"status":"ok"}`、模特图 200（527,688 B） |
| 2 男女×3 身材 | ❌ 不通过 | 6 张模特图齐全（均为 896×1200），但身材体系是偏瘦/标准/壮硕，没有产品定义的「偏胖」；`female-muscular`（壮硕）实际使用 curvy 图 |
| 3 身高/体重滑杆 | ⏸ 部分 | 身高 155–195cm、体重 42–105kg 滑杆存在，舞台 transform 有 300ms ease-out 过渡，`calculateBodyTransform` 有单测；但多时间点截帧未取（本机无浏览器截图工具），过渡肉眼效果未签收 |
| 4 衣物上传 4 类 | ⏸ 未完成 | 类别体系含 top/outerwear/bottom/dress/set，样例衣物 8 件；格式校验实测通过（GIF 返回 400）；但无 API key 时识别接口实测返回 503，4 类真实衣物识别与非衣物拒绝未实测 |
| 5 360°/Pose 三面 | ❌ 不通过（真 3D 标准） | 现状为 CSS `rotateY(角度×0.45)`+倾斜/位移的 2.5D 模拟，6 个 Pose 为参数化倾斜/缩放，非骨骼动画；背面仍是正面图。已如实标注「视角模拟」是合格项 |
| 6 手机/桌面尺寸 | ⏸ 未完成 | 有 MobileTabBar 与响应式组件，但 390×844 / 360×800 / 1440×900 截图未取，本机无浏览器截图工具，不凭代码推断视觉通过 |
| 7 动效可见性 | ⏸ 部分 | 有自动旋转循环、300ms 过渡、`prefers-reduced-motion` 降级；但按 visible_motion_verification 标准需多时间点截帧证明头几秒肉眼可见，截帧未取，未签收 |
| 8 抖音小程序发布 | ⏸ 未开始 | 主体资质、类目、上传隐私、AI 标识、开发者工具真机均未核对；当前仍是 Web 版 |

## 2. 缺陷清单

| 编号 | 严重程度 | 缺陷 | 证据 | 建议负责人 | 状态 |
|---|---|---|---|---|---|
| D-01 | 重要 | 身材体系与产品定义不符：现为偏瘦/标准/壮硕，缺「偏胖」；女性壮硕使用 curvy 图，命名与资产不一致 | `fittingMath.ts` BodyType 与 female-muscular 的 imageUrl | joshuaflores5633 / mojito（藤田拍板） | 待修复 |
| D-02 | 重要 | 360° 与 Pose 为 2.5D 模拟，非真 3D 旋转与骨骼 Pose，背面无真实背面 | StudioStage 的 rotateY×0.45、Pose 倾斜/位移参数 | ronaldramirez8387 / joshuaflores5633 | 待 Three.js 雏形 |
| D-03 | 重要 | 识别 anchor 只在提示词里，JSON schema 与前端类型均无此字段，贴合侧用不上 | server.ts 提示词 vs schema 检索无 anchor | charles.johnson9434 | 待修复（已有修复清单） |
| D-04 | 重要 | 无 `GEMINI_API_KEY` 时识别接口直接 503，上传链路整体不可用，无本地降级 | 实测 POST /api/garment/analyze 返回 503 | charles.johnson9434 | 待修复（已有修复清单） |
| D-05 | 重要 | GitHub 远端仍为 `1a3b259`，修复后的 package.json/lockfile/docs 未推送；全新克隆不覆盖 v2 包仍会安装失败 | STATUS 与克隆版本一致 | mojito（等藤田确认推送） | 待推送 |
| D-06 | 一般 | 资产许可登记缺失：远端仓库无 `docs/ASSETS.md`，6 张模特图来源/许可未登记 | 仓库目录核查 | joshuaflores5633 | 待补 |
| D-07 | 一般 | 构建警告：Vite 配置 `__dirname` 未来兼容警告；`node-domexception` 弃用警告 | build / install 输出 | ronaldramirez8387 / mojito | 待清理 |
| D-08 | 一般 | 模特图以 `/src/assets/images/...` 路径引用，生产包靠 dist 下复制 src 目录工作；迁抖音小程序时资源路径需重做 | catalog imageUrl 与 dist 结构 | emily.green385 / kimberly.garcia2509 | 迁移时处理 |
| D-09 | 阻塞（QA） | 视觉验收证据缺失：滑杆过渡截帧、Pose 三面、手机/桌面截图均未取，本机无浏览器截图工具 | 本轮跑批记录 | kimberly.garcia2509 | 待补截图环境后复验 |
| D-10 | 阻塞（QA） | 4 类真实衣物上传识别未实测：无测试图、无 API key | 本轮跑批记录 | kimberly / charles / paul | 待素材与 key 降级方案 |

## 3. 签收表

签收原则：只签已实测通过的范围；未测不签、缺陷未修不签发布。

| 模块 | 负责人 | 本轮结果 | 签收 |
|---|---|---|---|
| 3D 模特资产 | joshuaflores5633 | 6 图齐全，但身材体系/命名与定义不符（D-01、D-06） | ☐ 不签收，待修复 |
| 前端 UI | emily.green385 | 组件与移动端结构存在，视觉截图未验（D-09） | ☐ 待截图复验 |
| Three.js 引擎 | ronaldramirez8387 | 当前版仍 2.5D，3D 舞台方案已收到、未落地（D-02） | ☐ 待雏形 |
| 衣物识别/后端 | charles.johnson9434 | 格式校验通过；anchor 与无 key 降级未修（D-03、D-04），修复清单已收到 | ☐ 待修复复验 |
| 图像处理/贴合 | paul.nguyen7290 | 贴合方案已收到；真实衣物贴合未实测（D-10） | ☐ 待实测 |
| QA/小程序发布 | kimberly.garcia2509 | 清单跑批第一轮完成，缺陷清单与本报告已产出 | ✅ 签收本轮 QA 报告；❌ 不签收发布 |
| 主控/整合 | mojito | 环境修复有效（四步全过），但未推送远端（D-05） | ☐ 待推送确认 |

## 4. 下一步（QA 推进顺序）

1. 补截图环境后，补齐滑杆多时间点截帧、Pose 正/侧/背、手机/桌面三档截图，按 visible_motion_verification 标准判定动效可见性。
2. 拿到 4 类真实衣物测试图后，跑上传识别与贴合；无 key 降级修复后复测 D-04，非衣物图拒绝路径一并实测。
3. D-01 身材定义由藤田拍板后，复验男女×3 身材切换。
4. mojito 推送修复后，用全新克隆（不覆盖 v2 包）重跑环境四步，关闭 D-05。
5. 上述阻塞项关闭后，再进入抖音小程序发布核对（资质、类目、隐私、AI 标识、真机）。

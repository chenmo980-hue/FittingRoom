# FittingRoom 衣物识别/后端修复清单

负责人岗位：衣物识别/后端
核查基线：GitHub 远端 `1a3b259`（`server.ts`、`src/App.tsx`、`src/utils/fittingMath.ts` 静态核查）
日期：2026-12-24

## 1. 补 anchor 字段（提示词与 schema 不一致）

现状：
- `server.ts` 提示词要求模型估计主衣物在原图中的居中边界百分比（anchor）。
- 但 `response_format.schema.properties` 里没有 `anchor`，`required` 里也没有，前端 `GarmentItem` 也没有对应字段，`App.tsx` 组装上传单品时不接收 anchor。结果：模型即使返回也不会被结构化约束，前端也用不上。

修复：
- [ ] schema 新增 `anchor` 对象：`x`、`y`、`width`、`height` 均为 0–100 的百分比数值（左上角坐标 + 宽高），并写明坐标系定义；加入 `required`。
- [ ] 服务端解析后做校验与钳制：四值必须是有限数字，钳制到 0–100，`width/height > 0`，`x+width <= 100`、`y+height <= 100`；不合法时回退到默认居中框（如 x=15,y=10,width=70,height=80）并打日志，不直接 500。
- [ ] `GarmentItem` 新增可选 `anchor?: { x: number; y: number; width: number; height: number }`，`App.tsx` 接收 `analysis.anchor`。
- [ ] 抠图/贴合侧用 anchor 做主体裁剪与肩腰对齐的初始框（与图像处理岗位对接），手动微调仍可覆盖。
- [ ] 验收：4 类衣物图（纯色上装、图案上装、裤子、连衣裙）返回的 anchor 框住主体，不含大面积背景；记录每类的 anchor 数值。

## 2. 无 API key 降级（现在整条链路直接死）

现状：
- `getAiClient()` 无 `GEMINI_API_KEY` 返回 null，接口直接 503，前端抛错，上传衣物完全不能用；本地抠图其实已在前端完成，却被识别失败连带放弃。

修复：
- [ ] 无 key 时返回结构化降级结果而不是死路：HTTP 200 + `analysis` 占位（`isGarment: true`、`category: "top"` 待用户改、名称“已上传单品”、默认 anchor），并带 `degraded: true`、`degradedReason: "missing_api_key"`，前端提示“未配置识别密钥，已按手动模式上身，可改类别/尺码”。
- [ ] 或保留 503 但带机器可读 `code: "missing_api_key"`，前端据此走本地降级（用抠图结果 + 默认值建单品），而不是只弹错误。两种方案选一，接口契约写进 README/TEAM_PLAN。
- [ ] 前端降级单品 `isAiRecognized: false`，类别、尺码、位置可手动改；补 key 后可对同一张图重新识别。
- [ ] key 无效（401）、额度耗尽（429）同样走降级路径并区分提示文案，不要和“识别失败”混成一句。
- [ ] 密钥只放本地 `.env`/服务端环境变量，不进聊天、不进仓库；`.env.example` 只留占位。
- [ ] 验收：删掉本地 key 后上传衣物仍能上身并可手动调整；恢复 key 后识别结果覆盖默认值。

## 3. 非衣物拒绝路径（现在只靠模型自觉）

现状：
- 提示词要求非衣物时 `isGarment=false`，前端收到 false 会提示换图；但 schema 里其余字段全部 `required`，模型对非衣物也必须编造名称/类别/尺码，容易为了凑齐字段而把非衣物报成衣物。
- 服务端对返回 JSON 不做任何字段校验，`JSON.parse` 后直接透传；类别/尺码等枚举值、hexColor 格式都不验。

修复：
- [ ] schema 增加 `rejectReason`（非衣物时说明原因，如“图片主体是宠物/风景/人物全身照”）；`isGarment=false` 时其余字段允许为空/默认值（放宽 required 或分两段 schema），不要逼模型编造。
- [ ] 服务端校验：`isGarment` 必须是布尔；为 false 时直接返回 `{ analysis: { isGarment: false, rejectReason } }`（或 422 + code `not_a_garment`），不透传编造字段。
- [ ] 服务端校验枚举与格式：category/fitType/season/recommendedSize 在白名单内，hexColor 匹配 `#RRGGBB`，style 为字符串数组；不合法字段用默认值替换并记录，不整单失败。
- [ ] `JSON.parse` 失败单独捕获，返回 502 + code `bad_model_output`，前端提示重试，不落到通用 500。
- [ ] 前端拒绝时保留已上传原图预览，提示具体原因和重拍建议（正面、单件、背景干净），不要清空用户已选模特/身材设置。
- [ ] 验收：至少 1 张非衣物图（宠物/风景/食物）被明确拒绝且不生成单品；衣物图不误拒；多件衣物图取主单品并在 stylingTip 或提示中说明。

## 4. 附带核查（顺手修）

- [ ] 图片大小校验口径不一致：服务端按 base64 长度 12MB 拦截，文案却说“压缩至 8MB 以内”；统一为解码后字节数与文案一致，前端 `validateImageFile` 与服务端同口径。
- [ ] `modelProfile` 数值未做范围校验（heightCm/weightKg 可传任意值）；钳制到产品范围（如身高 140–200、体重 35–150），非法回退默认。
- [ ] 识别接口加超时与重试上限，避免模型调用挂起拖住上传流程；错误码统一带机器可读 `code` 字段供前端分流。

## 验收证据要求

- 每项修复附：改动文件、跑过的命令、4 类衣物 + 1 张非衣物 + 无 key 三组用例的实际返回 JSON。
- 环境四步（`npm install && npm run lint && npm test && npm run build`）全过后才报环境就绪；依赖变更必须提交 `package-lock.json`。

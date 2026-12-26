# FittingRoom 3D 舞台技术方案（Three.js 引擎岗）

日期：2026-12-25
范围：360° 拖动、Pose 动画混合、身高/体重 morph 平滑插值。衣物识别与贴合由对应岗位提供模板网格与纹理，本方案只定义舞台侧接口。

## 1. 总体结构

- `StageCanvas`（React 组件）：只负责挂载/卸载 canvas、转发 UI 状态（模特、身高、体重、Pose、衣物模板），不直接操作 Three.js 对象。
- `StageEngine`（纯 TS 类）：持有 renderer / scene / camera / controls / clock / AnimationMixer，对外暴露 `setModel`、`setBodyParams`、`setPose`、`setGarment`、`dispose`。
- 资源层：GLTFLoader 加载模特与服装模板 GLB；纹理用 TextureLoader，统一 colorSpace = SRGB、anisotropy 取设备上限。
- 状态单向流动：UI 状态 → Engine 目标值（target）→ 每帧插值逼近 → 渲染。滑杆拖动只改 target，不直接改 morph，避免跳变与 React 重渲染进渲染循环。

## 2. 360° 拖动

- OrbitControls：`enableDamping`（dampingFactor 约 0.08）、`enablePan = false`、距离上下限锁定在全身取景范围、极角限制在水平线上下小范围（如 70°–95°）防穿地与俯视畸变。
- 目标点固定在模特腰部高度，相机只绕 Y 轴水平环绕为主；自动旋转默认关，UI 按钮显式开启。
- 触摸：单指旋转、双指缩放，`touch-action: none` 防页面滚动抢手势；移动端像素比上限 2，桌面上限 2–3，兼顾清晰与帧率。
- 取景自适应：按模特包围盒与身高缩放计算相机距离，窗口 resize 只改 aspect 与 renderer 尺寸，不重置角度。

## 3. Pose 动画混合

- 每个模特 GLB 内含骨骼与命名动画片段（idle / pose A / B / C…），资产岗交付时统一命名并登记在 ASSETS.md。
- AnimationMixer 管理动作：切换 Pose 用 `action.reset().fadeIn(0.35)` 与旧动作 `fadeOut(0.35)` 交叉淡化，不瞬间切姿势；idle 作为常驻底动作低权重叠加呼吸感。
- Pose 与 morph 正交：骨骼动画只动关节，morph 只动形体，互不覆盖；换 Pose 时身材参数保持不变。
- 验收：每个 Pose 正/侧/背三面截帧，重点看衣物模板在肩、腋下、腰胯是否穿模；穿模先调模板蒙皮权重，再考虑 Pose 幅度收敛。

## 4. 身高/体重 morph 平滑插值

- 资产约定：男女各一个基础模，同拓扑，morph targets 至少含 `slim`、`fat`、`muscular`；女性壮硕与偏胖是两个独立 morph，不混名。
- 体重映射：体重滑杆归一化后分段映射 morph 权重——低于标准值渐增 slim，高于标准值按 BMI 区间在 fat 与 muscular 间分配（具体公式沿用并扩展仓库 `fittingMath.ts`，补单测覆盖端点与中间值）。
- 身高映射：身高映射骨骼根节点 Y 缩放，并同步脚底接地（根节点位移补偿），肩宽/腰围联动走可解释公式，不做整图拉伸。
- 平滑：Engine 内保存 current 与 target，每帧用帧率无关的指数插值（`1 - exp(-dt / tau)`，tau 约 0.12–0.2s）逼近，整体过渡约 300–600ms 肉眼可见；滑杆连续拖动时 target 连续更新，画面跟手不跳变。
- 衣物同步：服装模板网格与模特共用同一组 morph 权重与身高缩放，同一帧内一起更新，避免衣服与身体错位一帧。

## 5. 与其他岗位的接口

- 3D 模特资产岗：交付 GLB + morph 命名表 + Pose 片段清单 + 许可记录；无 morph 的占位模只能验证舞台，不能验收身材过渡。
- 前端 UI 岗：提供模特选择、身高/体重滑杆、Pose 条、上传入口的状态回调；舞台不读 DOM。
- 衣物贴合岗：交付按类别（上装/外套/下装/连衣裙）的模板网格与纹理映射约定、肩腰锚点；舞台负责把纹理贴到模板并随 morph/Pose 同步。
- QA 岗：按验收清单出手机/桌面截帧与录屏，多时间点看过渡，不只看静态图。

## 6. 降级与真实性

- WebGL 不可用或 GLB 加载失败时，回退现有 2D 照片舞台并如实标注「视角模拟」，不宣传真 360°。
- 加载中显示骨架/进度，不用假旋转冒充 3D 已就绪。
- 密钥不进前端包；识别走服务端，舞台只接收分类结果与纹理。

## 7. 实施顺序

1. 舞台骨架：renderer/scene/camera/灯光/地面阴影 + OrbitControls，先用占位 GLB 验证 360° 拖动与取景。
2. Pose 混合：接 AnimationMixer 与交叉淡化，UI Pose 条联调。
3. 身材系统：morph 权重映射 + 身高缩放 + 平滑插值，补 fittingMath 单测。
4. 衣物模板接入：纹理映射 + morph 同步 + 手动微调接口。
5. 验收：男女 × 3 身材、滑杆两端与中间值截帧、360° 一圈、每 Pose 三面、手机/桌面各一轮。

## 8. 风险

- GLB 资产质量决定写实度：模特「好看」是硬要求，资产未定版前舞台效果只能算结构验证。
- 上传平面衣物图不会自动变 3D 衣服，必须走模板网格纹理映射；复杂版型（褶皱、垂坠）效果有限，需在产品文案上如实预期管理。
- 抖音小程序迁移：Three.js 在小程序环境需适配层（canvas、GLTF 加载、触摸事件），Web 雏形阶段就把 Engine 与 DOM 解耦，降低迁移成本。

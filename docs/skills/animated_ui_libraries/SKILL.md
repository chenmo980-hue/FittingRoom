# 动效 UI 组件库选型

用户在 2026-12-20 分享了这 6 个库，希望以后做界面时先挑组件、借版式，再出高级感，避免模板味和凭空猜审美。做 React / Next.js 界面、落地页、产品站或 Muse 空间原型时，先按场景从下表选 1 个主库 + 最多 1 个辅助库，不要六个一起堆。

## 选型表（2026-12-20 核实官网）

| 库 | 地址 | 最适合 | 备注 |
|---|---|---|---|
| React Bits | https://reactbits.dev | 文字动效、背景、微交互、吸睛 Hero | 源码归自己所有，可选 JS/TS + 纯 CSS/Tailwind，复制源码或 CLI 安装 |
| Aceternity UI | https://ui.aceternity.com | 落地页整页版式、Bento、Hero、定价、FAQ | React + Tailwind + Motion；免费层 100+ 组件可商用，模板和高级 Blocks 是付费的，不能把组件本身转售成组件库 |
| Motion Primitives | https://motion-primitives.com | 克制的过渡、展开/切换、内容入场 | 开源、复制粘贴、可定制；适合产品内界面，不抢内容 |
| Cult UI | https://cult-ui.com | shadcn 风格的精致卡片、设备模型、插图式组件 | MIT 许可，shadcn 一行安装；其 AI SDK Agents 是单独的付费产品 |
| Animate UI | https://animate-ui.com | 给现有 Radix / Base UI / React Aria 控件加动画 | 换 import 即可保留原 API 与无障碍；适合开关、标签页、手风琴、Toast 等基础控件 |
| Libraries.dev | https://libraries.dev | 单个点睛效果：边框光、思考球、液态金属按钮、语音光环等 | 不是组件库导航，而是 9 个独立小库；库为 MIT 且在 npm 免费，三个端侧模型商用需 Pro/Business |

## 组合配方

- **卖服务的落地页**（如 Bob 定制预览、餐饮内容包）：Aceternity 定版式骨架（Hero → 样品 → 流程 → 定价 → FAQ），React Bits 只选一个背景或标题动效，Animate UI 处理按钮/手风琴等控件反馈。
- **产品站 / SaaS 首页**：Aceternity 或 Cult UI 选卡片与 Bento，Motion Primitives 做滚动入场和切换，Libraries.dev 的 border-beam 或 thinking-orbs 只用在一处做记忆点。
- **应用内界面 / 工具**：以 Animate UI + Motion Primitives 为主，动效服务于状态反馈（加载、保存成功、增删列表），不用大面积背景动效。
- **纯 HTML 空间原型**：不能直接装 React 组件时，借用其版式、间距、动效节奏和配色逻辑用原生 CSS/JS 复刻效果，并向用户说明是复刻而非原组件。

## 动效纪律

- 一屏最多一个主角动效；背景、标题、卡片同时动 = 廉价感来源。
- 动效要有因果：hover、点击、入场、状态变化才动，无意义的循环动画只留给加载和氛围背景。
- 尊重 `prefers-reduced-motion`，移动端降级重型背景（WebGL/粒子），检查首屏性能。
- 先定字体、间距、配色和真实内容，再加动效；高级感主要来自版式和留白，动效只是放大器。
- 用真实样品图和真实文案占位，不用假数据冒充效果。

## 授权与核实

- 引用前打开官网核对当前免费范围和许可，价格与授权会变；上表是 2026-12-20 的核实结果。
- Aceternity 免费组件可用于个人和商业客户项目，但不得转售/再分发组件本身。
- Libraries.dev 的端侧模型（Magnetic UI、Voice position、Mood recognition）免费版仅限个人非商用，商用前确认套餐。
- 不把任何库的付费模板代码复制进交付物，除非用户已购买并确认授权。

## Available connectors

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

# FittingRoom 第一轮开发冲刺（2026-12-24 22:26 PST 开工）

组长藤田已确认：现在开工，mojito 自主跟进并定期汇报。
路线：混合路线——真 3D 舞台（360°/Pose/morph）+ 衣物模板纹理映射，
2D 模特图保留选模特/宣传。资产首选 MPFB2/MakeHuman（CC0），
Rocketbox 做审美对照。两项安全确认（joshua 处理 v2 包、
charles 安装 repo_tool_setup）随开工一并同意。

## 各岗位第一轮交付

- joshuaflores5633（3D 资产）：装岗位技能并搜索验证，v2 版环境四步重跑；
  MPFB2 生成男女基础模 + slim/fat/muscular morph，导出 GLB，
  骨骼映射到契约名（hips/spine/shoulder.L/R），出正/侧/背截帧，
  登记 docs/ASSETS.md。
- emily.green385（前端 UI）：移动端界面骨架代码——顶部栏、舞台区、
  底部控制面板、选模特/滑杆/上传/Pose 条状态，2.5D 标注「视角模拟」，
  手机尺寸截图验收。
- ronaldramirez8387（Three.js 引擎）：StageEngine 舞台骨架——
  OrbitControls 360°、GLB 加载、Pose AnimationMixer 交叉淡化、
  身高/体重 morph 插值 API，先用占位模验证，截帧验收。
- charles.johnson9434（识别/后端）：装 repo_tool_setup 并搜索验证；
  实现 anchor 进 schema、非衣物拒绝、无 key 降级，前后端类型同步，加单测。
- paul.nguyen7290（贴合）：分割+锚点推导纯函数模块与单测；
  2D 仿射对齐接入现有叠加框，手动微调参数结构定版。
- kimberly.garcia2509（QA）：按验收清单 v1 跑当前版本，
  手机/桌面截图、缺陷清单、各岗位签收表更新。

## 跟进机制

- mojito 统筹：派活、追确认、验收产出、整合代码、跑四步与截帧、
  更新 STATUS.md 与跟踪项；卡住只带需拍板问题回来。
- 定期汇报：每日晚间汇总进度到本群；有阻塞或里程碑随时报。
- 组长确认信息全员必须回复；收到与完成分开报，不误报。
- 未经藤田确认不推送 GitHub、不对外发布。

# Bob 3D 建模与渲染

## 准备工作

- 使用已安装的 Bob 1.0。程序位于 `~/workspace/custom-skills/bob_3d/bin/bob`，不要假设系统路径里有 `bob`。

- 写脚本前先读 `~/workspace/custom-skills/bob_3d/references/spec.txt`。涉及材质、场景、动画、命令行或高级造型时，再读同目录下对应的 `spec-materials.txt`、`spec-scene.txt`、`spec-anim.txt`、`spec-cli.txt` 或 `spec-sculta.txt`。

- 先确认交付物和关键尺寸。图片用 PNG，模型按用途选 GLB、STL 或 OBJ，动画选 GIF 或 Y4M。用户没给尺寸时采用合理比例并在交付时说明假设。

- 把每个项目的脚本和输出放在同一个工作目录。保留 `.pipe` 源文件，方便用户之后要求改颜色、尺寸、材质或镜头。

## 建模

- 用 Bob-Pipe 写短脚本。坐标为 Z 轴向上，默认单位为米，角度为度。零件默认以原点为中心。

- 优先用基础形体、布尔加减、倒角、阵列、镜像、拉伸和回转组合出结构。复杂有机形体再考虑管线、扫掠、放样、样条和变形。

- 让相连实体有真实重叠。只在边或面上相切的实体可能不是封闭实体。

- 切割工具要完整穿过目标。没有穿透的切割会留下薄皮。

- 圆柱默认跨越原点两侧。需要站在地面上时使用 `z0=0` 或明确移动位置。

- 不同颜色或材质的部件保持为独立零件。合并时后一个部件的材质可能丢失。

- 圆形部件在布尔运算后出现刻面感时，在末尾加 `smooth()`。

## 检查和迭代

- 先运行 `~/workspace/custom-skills/bob_3d/bin/bob eval --json <script.pipe>` 检查几何，不急着做高清渲染。

- 逐项查看警告、封闭性、体积、包围盒、部件数量和孔洞数量。警告里指出几乎相触、材质丢失或结构问题时，先修脚本再继续。

- 需要快速看构图时使用 `--preview --render <preview.png>`。确认形体、比例和镜头后，再提高分辨率与采样数做正式渲染。

- 正式导出可同时写多个 `--out`。例如同时交付 GLB 和 PNG，或为 3D 打印交付 STL 和预览图。

- 导出 STL 或 OBJ 后，用 `~/workspace/custom-skills/bob_3d/bin/bob inspect <file>` 复查封闭性、边界边、体积和包围盒。

- 打开渲染图亲自检查。重点看比例、悬空、穿插、材质、曝光、阴影、镜头裁切和用户要求的细节是否真的出现。

## 材质、灯光和动画

- 优先使用内置材质预设，再微调金属度、粗糙度、颜色、玻璃、水、陶瓷和发光等参数。

- 产品图先用大面积柔光和简单背景。需要氛围时再加 HDRI、物理天空、景深、辉光或透明背景。

- CPU 路径追踪可能需要数秒到数分钟。先用低采样预览，正式图再提高 `spp`，不要一开始就跑大图。

- 动画先读 `spec-anim.txt`。先用少量帧验证运动，再输出完整 GIF 或视频。

- 批量变体使用 `--out-dir` 配合 `--variant` 或 `--set`。每个变体仍要检查几何警告和代表性预览。

## 交付

- 把渲染图直接展示给用户，并附上模型文件和 `.pipe` 源文件的可打开链接。

- 说明实际尺寸、单位、导出格式和关键假设。3D 打印件要特别说明尺寸单位、壁厚和是否通过封闭性检查。

- 不把几何检查通过说成工程强度或制造安全已经验证。承重、压力、电气和医疗用途需要专业工程复核与实物测试。

- Bob 当前二进制为 Linux x86-64。更新时从官方发布页下载二进制和 `SHA256SUMS`，先校验哈希，再替换 `bin/bob-linux-x86_64` 并重新运行版本检查和示例。

## Available connectors

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

## Websites

- [Bndrwe/bob](https://github.com/Bndrwe/bob) 是 Bob 的官方仓库和发布来源。更新或核对能力时以该仓库与本地 `bob spec` 输出为准。

## Alternatives for better results

- 用户只需要一张概念图而不需要可编辑模型时，先判断普通图像生成是否更合适。用户需要尺寸、结构、打印文件或可反复修改的模型时优先用 Bob。

- 场景非常复杂或需要成熟的角色绑定、UV 和后期流程时，把 Bob 导出的 GLB 交给 Blender 等工具继续编辑。

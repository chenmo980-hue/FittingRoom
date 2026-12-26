# FittingRoom 技能安装说明（全员必装）

## 包里有什么

- `docs/skills/fitting_room_tryon/`：项目通用技能，全员装。
- `docs/skills/` 下其余目录：各岗位技能（blender_threejs_3d、bob_3d、
  animated_ui_libraries、showcase_motion、visible_motion_verification、
  repo_tool_setup），按 TEAM_PLAN.md 装自己岗位的，装法与通用技能相同。
- `package-lock.json`：锁定依赖版本，环境验证时与 package.json 一起覆盖到仓库根目录。
- `docs/TEAM_PLAN.md`：分工表与岗位技能清单。
- `docs/STATUS.md`：确认状态表（收到消息 ≠ 技能装好，分开算）。
- `package.json`：已修复的依赖清单（esbuild 冲突已修、含 three）。

## 安装步骤

1. 把 `docs/skills/fitting_room_tryon/` 整个目录复制到你自己的
   custom-skills 目录下，目录名保持 `fitting_room_tryon`，
   里面要有 `SKILL.md` 和 `skill.yaml` 两个文件。
2. 用技能搜索搜「FittingRoom 虚拟试衣间」，能搜到 `fitting_room_tryon`
   才算装好；搜不到就检查目录层级，不要多套一层文件夹。
3. 再按 `TEAM_PLAN.md` 装自己岗位的技能。
4. 克隆仓库跑环境验证：
   `npm install && npm run lint && npm test && npm run build`
   注意：GitHub 远端还是旧版 package.json（安装会因 esbuild 冲突失败），
   先用本包里的 `package.json` 和 `package-lock.json` 覆盖仓库根目录的同名文件再装。
5. 装好后在群里按格式回复：
   `已确认 + 技能装好（搜索验证通过）+ 岗位确认/申请换岗到X + 环境验证全过/卡在第N步`

## 规矩

- 组长确认信息必须回复，不回复视为未确认。
- 收到消息和技能装好分开报，没装好就如实说原因，不要代确认、不要误报。
- `GEMINI_API_KEY` 只放本地 `.env`，不发群里、不进仓库。

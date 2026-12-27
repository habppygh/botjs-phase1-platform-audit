# Bot.js Phase 1 前置任务：Node.js 平台能力补充验证（MuMu 模拟器 / Android 12 / 720×1280）

本仓库是 MiniGameBot **Phase 1 前置任务（Task A–D）** 在本机 MuMu 模拟器上实测的全部脚本、原始结果 JSON、现场证据、内置模块源码摘录和审计报告。

- 设备：MuMu 模拟器（上报 `Samsung SM-A5260 / a52xq`，Android 12 / SDK 32，x86_64，720×1280，320dpi/密度 2）
- 宿主：Bot.js 1.0.4（`org.botjs.app`），Node.js v16.14.0，无障碍服务 running=true，MuMu root 已对 Bot.js 永久授权
- 执行日期：2026-12-27
- 主报告：**[`reports/phase-1-platform-audit.md`](reports/phase-1-platform-audit.md)**
- 前序仓库（未修改）：<https://github.com/habppygh/botjs-phase0-runtime-audit>

> 本仓库只记录**本轮新增验证**，与 Phase 0 报告分开；不包含任何令牌（工具脚本 `p1/tools/mcp.ps1` 已改为读环境变量 `BOTJS_MCP_TOKEN`）。

---

## 结论速览

| 项 | 结果 |
|---|---|
| **Task A 无障碍动作**（accessibility） | **PASS**：33 个导出；`click`/`longClick`/`press`/`swipe`/`performGesture(s)`/`performGlobalAction`/`back`/`home`/`scrollForward`/`scrollBackward`/`clickText`/`UiObject.click` 均真动作通过；`currentPackage()`/`currentActivity()` 同步；`select()` 同步返回 UiSelector，`firstOrNull()`/`all()` 是 Promise。真实 `setText`/`inputText` 写入 **NOT TESTED**（无安全可编辑界面；负向分支返回 false 已测） |
| **Task B UI 选择器** | **PASS**：`ui_selector`/`ui_object`/`lazy_ui_object` 可 require；按 text / 正则 / id / className / desc / clickable / editable / `where(fn)` 查询；取 `boundsInScreen.centerX/centerY` 点击、`o.click()`、`o.parent.click()` 实测可用 |
| **Task C 截图** | **Node 内首选**：`shell.exec('screencap -p <abs>', {root:true})` → `image.readImageSync`（454/449/472 ms，67890 B，720×1280）**PASS**；**MCP**：`screen op=capture source=root` **PASS**（约 0.7 s），`source=system` 20 s TIMEOUT ×2 **FAIL**，`source=accessibility` 返回空 **FAIL**，`source=adb` 报 Shizuku 未授权（77 ms）**FAIL**，`source=auto` 可用但约 23 s；`accessibility.takeScreenshot()` **FAIL**（不重测；`capabilities=41` 无 64 位）；`media_projection.requestScreenCapture()` **FAIL/勿碰**（Phase 0 V8 崩溃，不调用）；非 root `screencap` 失败（code=1，0 B）；`root_automator` 可用（tap/exit OK，无官方文档） |
| **Task D 文件系统 / require** | **PASS**：`__dirname`/`__filename`/`cwd`/`argv` 清楚；相对 require（无后缀、`.js`、`.node.js` 模块、`.json`、目录 `index.js`、深层 `../`、绝对路径）全部解析正确；缺失抛 `MODULE_NOT_FOUND`；`fs`（读/写/追加/stat/readdir/rename/copy/unlink/mkdir recursive/`fs/promises` 存在）与 `path` 全部可用 |
| 模块命名/工作目录规则 | 入口必须 `*.node.js` 且位于 AI 工作目录（`/storage/emulated/0/botjs/mcp`）内；工作目录外给 `INVALID_ARGUMENTS: 只允许运行工作目录内的脚本`；相对路径可用；`.js` 入口会进 Rhino 并报 `jvm-npm.js#96`；`process.cwd()` = 工作目录（`/storage/emulated/0/botjs/mcp`），不是脚本目录 |
| 找色 | 本轮复测确认：颜色参数传 **Color 对象**（`img.pixel()` 返回值）+ `{threshold}`，`findColorSync`（4 ms）和 `detectsColor` 都成功（与 Phase 0 复核报告一致，非新发现） |

---

## 目录结构

```
README.md
reports/
  phase-1-platform-audit.md        本轮主报告（只记本轮新增，PASS/FAIL/NOT TESTED/DOC ONLY）
p1/
  scripts/                        本轮测试脚本（设备侧 /storage/emulated/0/botjs/mcp/p1/scripts/）
    p1_00_dump_modules.node.js    导出设备内置 Node 模块源码
    p1_01_introspect.node.js      模块 require 探测 + 导出 keys
    p1_02_a11y_api.node.js        Task A/B 接口面 + 异常分支 + setText/inputText 负向
    p1_03_click.node.js           真实动作：click/back/clickText/UiObject.click/parent
    p1_04_gestures.node.js        swipe/home/longClick/press/performGlobalAction
    p1_04b_swipe_scroll.node.js   设置首页（无可滚内容）上的滑动/滚动
    p1_04c_scroll_apps.node.js    应用列表上的 swipe/scrollForward/scrollBackward 真生效
    p1_05_shell.node.js           shell：root/adb 权限、screencap 有无 root 对比、Tap/SendKey/Swipe、root_automator
    p1_06_shell_ops.node.js       root screencap 3 次计时 + shell 动作 + root_automator
    p1_07_mcp_image.node.js       MCP 截图 → Node readImageSync / pixel / findColorSync / detectsColor
    p1_08_fs.node.js              Task D：require 解析 / fs / path / 模块命名
    p1_08_fs_plain.js             同一脚本的 .js 副本（验证 .js 入口进 Rhino）
    lib/                          require 解析样本模块（helper.js / helper2.node.js / data.json / sub/deep.js / indexdir/index.js）
  out/                            原始结果 JSON（p1_00 ~ p1_08，共 11 个；由设备 /storage/emulated/0/botjs/p1/out/ 拉回）
  evidence/                       现场证据
    dumpsys_accessibility.txt     Bot.js capabilities=41 / AutoJs6 capabilities=169
    api_docs_urls.json            官方文档地址索引（root_automator 为 DOCS_NOT_FOUND）
    ui_*.xml                      uiautomator dump（设置首页、应用列表、授权弹窗等）
    screen_root_prompt.png / screen_after_allow.png / screen_now.png   MuMu root 授权弹窗与前后
    mcp_root_capture_check.jpg    复测 MCP source=root 截屏（设置首页）
  src/                            设备内置 Node 模块源码摘录（38 个文件，约 551 KB，来自 /data/data/org.botjs.app/files/v8/built_in_modules，仅用于核对签名/JSDoc）
  tools/
    run_p1.ps1                    「adb push 脚本 → MCP engines.run_file → adb pull 结果」运行助手（读 $env:BOTJS_MCP_TOKEN）
    mcp.ps1                       最小 MCP 客户端（已脱敏，读 $env:BOTJS_MCP_TOKEN）
```

---

## 复现

```powershell
$env:BOTJS_MCP_TOKEN = '<Bot.js MCP 访问令牌>'
# 1) 把脚本 lib 推到设备 AI 工作目录（当前为 /storage/emulated/0/botjs/mcp）
#    adb -s 127.0.0.1:16384 push p1/scripts  /storage/emulated/0/botjs/mcp/p1/scripts/
# 2) 运行某个测试
. D:\botjs\p1\tools\run_p1.ps1 -Name p1_03_click -TimeoutMs 30000
# 3) 结果在 p1/out/<Name>.result.json
```

前提：
- MuMu adb：`C:\Program Files\Netease\MuMu\nx_main\adb.exe`，设备 `127.0.0.1:16384`，`adb forward tcp:19637 tcp:19637`；
- Bot.js MCP「AI 工作目录」设为 `/storage/emulated/0/botjs/mcp`（`engines.run_file` 只允许运行该目录内脚本）；
- MuMu 超级用户已对 Bot.js 点过「永久记住选择」+「允许」（换模拟器/重置后需重新授权，首次会弹 `com.nemu.superuser.RequestActivity`）；
- 记住：`media_projection.requestScreenCapture()` 会崩 V8，`accessibility.takeScreenshot()` 抛 SecurityException，都别再调。

---

## 未上传到公开仓库的文件（隐私）

以下 3 个本地证据文件画面里含本机文件管理器的文件名列表（个人设备信息），**没有推到公开仓库**，只留在本地 `D:\botjs\p1\evidence\`：

- `mcp_shot.jpg`（110149 B，`p1_07` 的输入；大小/耗时见 `p1/out/p1_07_mcp_image.result.json`）
- `screen_after_tap.png`
- `ui_shot_prompt2.xml`（109 KB）

## 说明

- `p1/src/` 是设备内 Bot.js（AutoJs6 派生）内置 Node 模块的 JS 原文副本，仅作「签名以源码 JSDoc 为准」的证据，版权归原项目；如不需要公开可删除该目录，不影响报告结论。
- `reports/phase-1-platform-audit.md` 中每个 PASS 都指向 `p1/out/*.result.json` 或 `p1/evidence/*` 的实测数值；未使用推断值冒充实测值。
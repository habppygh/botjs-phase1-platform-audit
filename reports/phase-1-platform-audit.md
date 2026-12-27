# MiniGameBot — Phase 1 前置任务：Bot.js 平台能力补充验证报告

- **执行日期**：2026-12-27（上午，UTC+8）
- **任务来源**：架构师下发的「MiniGameBot — Phase 1 前置任务：Node.js 平台能力补充验证（Task A–E）」
- **执行方式**：Bot.js MCP（`http://127.0.0.1:19637/mcp`，客户端名 `probe`）+ adb（MuMu，`127.0.0.1:16384`）+ 设备内 Node 脚本（`engines.run_file`）
- **执行环境**：**仅 MuMu 模拟器**（用户答复：真机以后再说）。`device op=info` 上报的 `Samsung / SM-A5260 / a52xq` 是模拟器模拟出来的机型，不是真机。
- **设备侧路径**：脚本 `/storage/emulated/0/botjs/mcp/p1/scripts/`，结果 `/storage/emulated/0/botjs/p1/out/`，导出源码 `/storage/emulated/0/botjs/p1/src/`
- **PC 侧路径（原始）**：`D:\botjs\p1\{scripts,out,evidence,src,tools}`，本报告原始位置 `D:\botjs\reports\phase-1-platform-audit.md`
- **仓库内目录**：`reports/phase-1-platform-audit.md`（本报告），`p1/scripts`、`p1/out`、`p1/evidence`、`p1/src`、`p1/tools`

> **范围声明**
> 1. 本报告**只记录本轮新增验证**，与 Phase 0（`botjs-phase0-runtime-audit` 仓库里的 `reports/phase-0-runtime-audit.md`、`phase-0-verification.md`）分开；Phase 0 原报告未做任何修改。
> 2. 两个已有仓库（`botjs-phase0-runtime-audit`、`botjs-auto-grant-screen-capture`）未修改。
> 3. 本轮**未安装任何第三方依赖**，**未自行开发 MiniGameBot 框架**，只做平台能力验证。
> 4. 状态标签只有四种：**PASS**（本轮实测通过，附证据）、**FAIL**（本轮实测失败或确认不可用）、**NOT TESTED**（本轮未做动作测试）、**DOC ONLY**（只读了源码/文档，没实测）。
> 5. 所有数字来自 `p1/out/*.result.json` 和当轮 MCP 返回；没有推断值冒充实测值的地方都已注明「源码推断」。

---

## 0. 一句话结论

**能用的都摸清了：Node 内「无障碍动作 + UI 选择器 + Node 文件系统/相对 require」全部实测 PASS；截图在 Node 里走 `shell.exec('screencap -p <文件>', {root:true})`（约 450ms，落文件再读）已经通了，MCP 截屏 `source=root` 也能用（约 0.7s），但 `source=system`（MediaProjection 弹窗授权）本轮 20s 超时、`source=accessibility` 返回空、`source=adb` 要 Shizuku 被拒，`accessibility.takeScreenshot()` 和 `media_projection.requestScreenCapture()` 依旧是死路。另：找色参数用 Color 对象（`img.pixel()` 返回值）+ `{threshold}` 本轮复测确认可用（与 Phase 0 复核报告一致，不是新发现）；MCP 截屏图交给 Node `readImageSync` 读图的交接链路也实测通了。**

---

## 1. 本轮环境与本轮新增的前提条件

### 1.1 设备/宿主机（本轮 MCP `device op=info` 实测）

| 项 | 值 |
|---|---|
| 宿主 | `org.botjs.app` 版本 **1.0.4**（versionCode 10004） |
| 上报机型 | Samsung SM-A5260 / `a52xq`（**模拟器上报值**），Android 12 / SDK 32 |
| ABI | x86_64, arm64-v8a, x86, armeabi-v7a, armeabi |
| 屏幕 | 720 × 1280，density 2 / 320dpi，rotation 0 |
| 内存 | total 4,131,684,352 B（4.13 GB）/ available 2,230,562,816 B |
| 电池 | 73%，charging=false，36℃ |
| 无障碍服务 | running = true |
| 语言/时区 | zh-Hans-CN / Asia/Shanghai |
| 连接 | adb `127.0.0.1:16384`，`adb forward tcp:19637 tcp:19637` 已在 |

### 1.2 本轮对设备做过的改动（如实记录）

| 改动 | 说明 |
|---|---|
| MuMu 超级用户授权 | 首次执行 `shell.exec(..., {root:true})` 时弹出 `com.nemu.superuser.RequestActivity`（「Bot.js 正在请求超级用户访问权限」）。通过 adb 点「**永久记住选择**」再点「**允许**」，之后不再弹窗，`exec('id',{root:true})` 直接给 `uid=0(root)`。 |
| MediaProjection 授权框 | 测 MCP `screen op=capture source=system` 时弹「要开始使用Bot.js录制或投射内容吗？」，用 adb 点过一次「立即开始」。该授权是会话级的，本轮 `source=system` 仍 20s 超时。 |
| 未改动 | 未修改 Bot.js 任何设置项以外的配置；测试界面只做了只读导航（设置首页 / 显示子页 / 应用列表 / 桌面 / 最近任务），结束都退回设置首页；未切账号、未清数据。 |

> 注：上一轮（Phase 0 / 本轮准备阶段）已把 Bot.js MCP 的「AI 工作目录」设为 `/storage/emulated/0/botjs/mcp`，本轮沿用。这是下面 §1.3 各种路径行为的前提。

### 1.3 工作目录限制（本轮新发现的硬约束）

| 行为 | 实测结果 | 状态 | 证据 |
|---|---|---|---|
| `engines.run_file` 传**工作目录外**绝对路径 | `INVALID_ARGUMENTS: script_run_file: 只允许运行工作目录内的脚本: /storage/emulated/0/botjs/tests/p0_01_runtime.node.js` | **PASS（限制已确认）** | 本轮 MCP 直调 |
| `engines.run_file` 传**相对工作目录**的路径 `p1/scripts/p1_08_fs.node.js` | `engine=node status=finished`，正常运行 | **PASS** | 本轮 MCP 直调 |
| `engines.run_file` 传 `.js` 入口（非 `.node.js`） | `engine=rhino status=error`，异常 `Error: Module "/storage/emulated/0/botjs/mcp/fs" not found. (file:///android_asset/modules/jvm-npm.js#96)`（line 96） | **PASS（规则确认）** | `p1/scripts/p1_08_fs_plain.js` 实跑 |
| 入口必须是 `*.node.js` 才会进 Node 引擎 | 同上 | **PASS** | 同上 |

**结论**：所有会用到 `engines.run_file` 的 Node 脚本必须放在 AI 工作目录（当前 `/storage/emulated/0/botjs/mcp`）内，且入口文件名以 `.node.js` 结尾；脚本内部相对 require 按脚本自身所在目录解析（见 Task D）。本轮 p1 脚本因此全部放在 `/storage/emulated/0/botjs/mcp/p1/scripts/`，结果文件仍可写到工作目录外的 `/storage/emulated/0/botjs/p1/out/`（用绝对路径写即可）。

### 1.4 设备内置 Node 模块目录（本轮导出源码，作为签名依据）

`p1_00_dump_modules` 把 `/data/data/org.botjs.app/files/v8/built_in_modules` 复制到 `/storage/emulated/0/botjs/p1/src`，共 **34 项**（复制到 PC 后 38 个文件，约 551 KB）：

```
@autojs/(opencv.js), accessibility.js(42,450B), app.js, clip_manager.js, color.js, convert.js, datastore.js,
device.js, dialogs.js, engines.js, floating_window.js, handler_thread.js, image.js, java_utils.js, lang.js,
lazy_ui_object.js, media.js, media_projection.js, node_modules/(@autojs,@types,axios,follow-redirects),
notification.js, ocr.js, plugins.js, power_manager.js, rhino.js, root_automator.js, sensors.js, settings.js,
shell.js, toast.js, ui/(activity,index,layout,res,util,view,web), ui_object.js, ui_selector.js, work_manager.js, zip.js
```

本轮 `require` 探测（`p1_01_introspect`）：

| 模块 | require | keys | 状态 |
|---|---|---|---|
| `accessibility` | OK | 32 | PASS |
| `ui_selector` | OK | 3（`UiSelector`/`NotFoundError`/`TraversalOrder`） | PASS |
| `ui_object` | OK | 2（`UiObject`/`Rect`） | PASS |
| `lazy_ui_object` | OK | 1（`LazyUiObject`） | PASS |
| `shell` | OK | 10 | PASS |
| `media_projection` | OK | 5 | 仅 require（见 Task C） |
| `media` | OK | 3（`MediaPlayer`/`scanFile`/`playMusic`） | DOC ONLY |
| `root_automator` | OK | 2（`createRootAutomator`/`createRootAutomator2`） | PASS（见 Task C） |
| `ui` | OK | 14（`Activity`/`setMainActivity`/`R`/`Widget`/`inflateXml`…） | 本轮未测 |
| `floating_window` | OK | 12（`createWindow`/`canDrawOverlays`/`manageDrawOverlays`/`FLAG_*`） | 本轮未测（DOC ONLY） |
| `engines` / `lang` / `device` / `image` / `color` | OK | 5 / 6 / 4 / 32 / 4 | PASS |
| `settings` | OK | 5（`stableMode`/`enableAccessibilityServiceByRoot`/`stopAllOnVolumeUp`/`noConsoleOnLaunch`/`foregroundService`） | 本轮未测（DOC ONLY） |
| `ui_activity`/`ui_layout`/`ui_view` | **不存在** | — | 保持 Phase 0 结论 |
| `storage`/`screen`/`legacy_camera`/`android` | **不存在** | — | 保持 Phase 0 结论 |

官方文档地址（MCP `api_docs` 返回，已存 `p1/evidence/api_docs_urls.json`）：`https://docs.botjs.org/nodejs/api/modules/<name>.html`（accessibility、ui_selector、ui_object、media_projection、media、shell、engines、device、image、color）；`root_automator` 在 api_docs 里 `DOCS_NOT_FOUND`。**注意 `api_docs op=url` 只返回地址文本，不返回正文；本报告的签名以设备内置源码 JSDoc 为准，没有抓网页正文。**

---

## 2. Task A：无障碍动作 API（`require('accessibility')`）

### 2.1 导出面（33 个，`p1_02_a11y_api.result.json` → `exports`）

| 类别 | 导出 | 实测 |
|---|---|---|
| 实例 | `accessibility`（AccessibilityImpl 实例） | keys：`root`/`rootOrNull`/`windows`/`enabled`/`service`/`requiresService`/`goToSettings`/`onAccessibilityEvent`/`onKeyEvent`/`enableService`/`enableKeyEvents`/`disableKeyEvents`/`clearCache`/`hasSecureSettingsPermission`… |
| 点按 | `click(x,y)`、`longClick(x,y)`、`press(x,y,duration)` | 均返回 Promise |
| 滑动/手势 | `swipe(x1,y1,x2,y2,duration)`、`performGesture(points,duration,delay=0)`、`performGestures(gestures)`、`StrokeDescription` | 均返回 Promise |
| 全局动作 | `performGlobalAction(action)`、`back()`、`home()`、`toggleRecents()`、`openNotifications()`、`openQuickSettings()`、`togglePowerDialog()`、`toggleSplitScreen()`、`lockScreen()`、`sendKeyCodeHeadsethook()`、`triggerAccessibilityButton()`、`triggerAccessibilityShortcut()`、`showLauncherAllApps()` | back/home/performGlobalAction 实测，其余存在未测 |
| 截图 | `takeScreenshot(displayId=0)` | FAIL（Phase 0 + 本轮旁证，见 Task C） |
| 前台信息 | `currentPackage(clearCache=true)`、`currentActivity()` | **同步**返回 string |
| 选择器 | `select(query)`、`clickText(text,index=0)` | select 同步返回 UiSelector；clickText 返回 Promise |
| 文本输入 | `inputText(text,index=0)`、`setText(text,index=0)` | 见 §2.4 |
| 滚动 | `scrollForward(index)`、`scrollBackward(index)` | 见 §2.3 |
| 事件 | `nextEvent(event,options={})`、`nextEventOrNull(event,options={})` | 存在，未测 |

### 2.2 同步 / 异步特性（源码 + 实测）

| 项 | 实测 | 状态 |
|---|---|---|
| `currentPackage()` / `currentActivity()` | 同步返回 `"com.android.settings"` / `"com.android.settings.homepage.SettingsHomepageActivity"` | PASS |
| `click` 等动作 | 源码为 `function click(x,y){ return __awaiter(...) }`，返回 Promise；实测 `await` 后拿到 `true` | PASS |
| `select(q)` | **同步**返回 UiSelector（`select_isUiSelector=true`），不返回 Promise | PASS |
| `select(q).firstOrNull()` | 返回 **Promise**；命中给 UiObject，未命中给 `null`，未命中耗时 **141 ms**（本轮；上次 152 ms） | PASS |
| `accessibility.enabled` | `true` | PASS |
| `accessibility.root()` | 有返回（见 §2.5 `root`），但只取到 FrameLayout 根，下面用 `select`/`windows` 更实用 | PASS |
| `windows` | 长度 **2**：`{title:"",type:3,active:false,bounds:[0,0,720,48]}`（状态栏）与 `{title:"设置",type:1,active:true,bounds:[0,0,720,1280]}`（应用窗口） | PASS |
| `where(fn)` 谓词 | 可用：`select().where(n=>n.clickable)` 计数 **16** | PASS |
| 未开无障碍时的报错 | `requiresService()` 抛 `Error('accessibility service is not enabled')`（源码 accessibility.js:360-366） | DOC ONLY |

### 2.3 真实动作测试（设置页，只读导航；`p1_03_click` / `p1_04_gestures` / `p1_04b_swipe_scroll` / `p1_04c_scroll_apps`）

目标：设置首页行「显示」`id=title`，`bounds=[144,1016,224,1070]`，中心 `(184,1043)`；可点祖先为 `android.widget.LinearLayout`（向上 2 层，`clickable=true`）。查找 `firstOrNull()` 耗时 50 ms。

| API | 实测结果 | 状态 |
|---|---|---|
| `await acc.click(184,1043)` | `true`，218 ms；跳到 `com.android.settings.SubSettings`（出现 显示/外观/深色主题/字体大小…） | **PASS** |
| `await acc.back()` | `true`；回到 `SettingsHomepageActivity` | **PASS** |
| `await acc.clickText('显示')` | `true`，90 ms；跳到 SubSettings；`back()` 回首页 | **PASS** |
| `uiObject.click()`（UiObject 实例） | `true`，6 ms；跳到 SubSettings；back 回首页 | **PASS** |
| `await acc.swipe(360,1050,360,350)`（设置首页） | `true`，443 ms，但页面文本不变 → **设置首页总共 16 行、一屏放得下，无可滚内容**，属「没得滚」不是「滚不动」 | 见下行 |
| 同上 → 换到 `android.settings.APPLICATION_SETTINGS`（`Settings$ManageApplicationsActivity`，「应用」列表） | `swipe(360,1050→360,350)` 后列表文本变化（新增 图库/文件/相机/虚拟身份管理/应用分身，移除 3-Color Picker 等 6 项） | **PASS** |
| 应用列表 `swipe` 向下 | 回到顶部（文本与初始一致） | **PASS** |
| 应用列表 `acc.scrollForward()` | `true`，文本变化（移除 3-Color Picker…浏览器，新增 图库…游戏中心） | **PASS** |
| 应用列表 `acc.scrollBackward()` | `true`，回到顶部（文本与初始一致） | **PASS** |
| `await acc.home()` | `true`，**2 ms**；`currentPackage()` → `app.lawnchair`（LawnchairLauncher） | **PASS** |
| 桌面空白点 `(200,860)` `await acc.longClick(200,860)` | `true`，509 ms；弹出 `[主屏幕设置 \| 微件 \| 壁纸 \| 一键整理]` 弹窗，`back()` 关闭 | **PASS** |
| `await acc.press(200,860,200)` | `true`，212 ms；无副作用 | **PASS** |
| `await acc.performGlobalAction('recents')` | `true`；最近任务页出现（文本含 全部清除、灵妖劫、大话西游、我叫MT：崛起）；最后回设置首页 | **PASS** |
| `acc.scrollForward()`/`scrollBackward()` 于设置首页 | `true` 但文本不变（同上，无可滚内容） | 记录，不判失败 |
| `acc.performGesture([{x:360,y:1050},{x:360,y:350}], 400)` 于设置首页 | `true` 但文本不变（同上） | 记录，不判失败 |

- 参数依据（源码）：`click` = `press(x,y, TAB_TIMEOUT)`，`TAB_TIMEOUT = ViewConfiguration.getTapTimeout()+50`；`longClick` = `press(x,y, LONG_PRESS_TIMEOUT)`，`LONG_PRESS_TIMEOUT = ViewConfiguration.getLongPressTimeout()+100`；`swipe(x1,y1,x2,y2,duration)` 内部转成两点 `performGesture`。
- 返回语义：`dispatchGesture` 的 `onCompleted→true`，`onCancelled` 或 `dispatchGesture` 返回 false → `false`（源码 accessibility.js:559-571）；`performGlobalAction` 透传系统布尔值。**返回值是 boolean，不能用返回 true 当作「页面一定变了」，要自己再查文本/前台。**

### 2.4 `setText` / `inputText`

| 项 | 结果 | 状态 | 证据 |
|---|---|---|---|
| `inputText(text, index=0)` | 当前屏 editable 节点 0 个 → 返回 `false`（不抛异常） | **PASS（负向分支）** | `p1_02` `inputText_noEditable=false` |
| `setText(text, index=0)` | 同上，返回 `false` | **PASS（负向分支）** | `p1_02` `setText_noEditable=false` |
| 真实输入框写入 | 本轮没找到安全、独立的可编辑界面（设置首页 0 个 editable；试过 `android.settings.APP_SEARCH_SETTINGS` 无此 Activity，`ui_search.xml` 同为设置首页），**没有做过真实写入** | **NOT TESTED** | `p1/evidence/ui_search.xml` |
| 源码语义（DOC ONLY） | `inputText(text,index=0)`：找第 index 个 editable 的 UiObject，把「现有文本 + text」写进去；`setText(text,index=0)`：直接覆盖为 text；两者都返回 `Promise<boolean>`（源码 `findEditableUiObject(index)`，accessibility.js） | **DOC ONLY** | `p1/src/accessibility.js.txt` |

### 2.5 只读查询面（`p1_02`）

| 查询 | 结果 | 状态 |
|---|---|---|
| `select({text:'显示'}).firstOrNull()` | UiObject，`bounds.centerX=184/centerY=1043` | PASS |
| `select({id:'title'}).all()` | 16 个；示例 `{网络和互联网, id=title}`、`{应用, id=title}`、`{通知, id=title}` | PASS |
| `select({id:/title/}).all()`（id 正则） | 16 个 | PASS |
| `select({className:'android.widget.TextView'}).all()` | 32 个 | PASS |
| `select({desc:/.*/}).all()`（desc 正则） | 109 个（含系统节点） | PASS |
| `select({text:/正则/})`、`{editable:true}`、`{clickable:true}`、`{scrollable:true}`、`{text:{">=": n}}`、`where(fn)` | 源码/原型支持、本轮 `where` 实测可用 | PASS（where）/ DOC ONLY（运算符对象） |
| `accessibility.root()` | `{className:"android.widget.FrameLayout", packageName:"com.android.settings", text:"", id:"", childCount:2, bounds:{0,0,720,1280,cx:360,cy:640}}`；`rootOrNull()` 给 UiObject（`boundsInScreen` 有 left/top/right/bottom/width/height/centerX/centerY） | PASS |
| 同步实例属性 | `acc.accessibility.enabled === true` | PASS |

### 2.6 异常行为（不触发真实动作的负向调用）

| 调用 | 结果 | 状态 |
|---|---|---|
| `acc.performGestures([])` | **同步**抛 `Error('gestures must be non-empty')` | PASS（异常符合源码） |
| `await acc.performGesture([], 100)` | 异步 **rejected Promise**：`Error('points array must be non-empty')`（不 await 时不会同步抛；`gestureEmptyPoints_isPromise=true`） | PASS |
| `parseInt`/参数类型错误等 | 源码未做统一参数校验，非法值会落到 Android 侧抛 Java 异常（如 `Undefined` 转 int 失败） | DOC ONLY 提醒 |

**Task A 小结**：无障碍动作面 **PASS**（点击类/滑动类/全局动作类/文本负向分支都实测），**唯一没测的是真实可编辑控件上的 setText/inputText**（NOT TESTED）。

---

## 3. Task B：UI 选择器（`ui_selector` / `ui_object` / `lazy_ui_object`）

### 3.1 require 与导出

| 模块 | require | 导出 | 状态 |
|---|---|---|---|
| `ui_selector` | OK | `UiSelector`、`NotFoundError`、`TraversalOrder` | PASS |
| `ui_object` | OK | `UiObject`、`Rect` | PASS |
| `lazy_ui_object` | OK | `LazyUiObject` | PASS |

### 3.2 查询写法（实测）

```js
const acc = require('accessibility');
acc.select({ text: '显示' })          // 文本精确
acc.select({ text: /正则/ })           // 正则
acc.select({ id: 'title' })            // id（实测 16 个）
acc.select({ id: /title/ })            // id 正则（实测 16 个）
acc.select({ className: 'android.widget.TextView' }) // 实测 32 个
acc.select({ desc: /.*/ })             // desc 正则（实测 109 个）
acc.select({ editable: true })         // 当前屏 0 个
acc.select({ clickable: true })        // 16 个
acc.select({ scrollable: true })       // 存在（未单独计数）
acc.select({ text: { '>=': 'A' } })    // 运算符对象（DOC ONLY，本轮无合适样本）
acc.select().where(n => n.clickable)   // 谓词（实测可用）
```

### 3.3 `UiSelector` 原型方法（实测枚举，`p1_02` → `UiSelector_proto`）

`where`、`from`、`atMost`、`atLeast`、`atLeastOne`、`timeout`、`maxRetries`、`retryInterval`、`all`、`firstOrNull`、`first`、`findFirst`、`findFirstOrNull`、`lastOrNull`、`last`、`findLast`、`findLastOrNull`、`takeAtOrNull`、`takeAt`、`findAt`、`findAtOrNull`、`find`、`iterator`、`withFindOptions`；静态属性 `defaultUiObjectProvider`、`defaultRetryInterval`。
- 实测 `firstOrNull()` 返回 **Promise**（未命中 → `null`，141 ms）；`all()` 返回 **Promise<数组>**（`await` 后得到数组）。
- `NotFoundError`：`first()`/`findFirst()` 找不到时抛（DOC ONLY，本轮没触发）。

### 3.4 `UiObject` / `LazyUiObject` 属性与动作（实测枚举）

- 属性：`text`、`desc`、`id`、`fullId`、`className`、`packageName`、`boundsInScreen`（`left/top/right/bottom/width/height/centerX/centerY`）、`clickable`、`editable`、`scrollable`、`enabled`、`visibleToUser`、`checked`、`selected`、`focused`、`longClickable`、`checkable`、`scrollable`、`isPassword`、`parent`、`children`、`childCount`、`windowId`、`drawingOrder`、`maxTextLength`、`hintText`、`error`、`tooltipText`、`paneTitle`、`inputType`…（LazyUiObject 原型共 90+ 项，见 `p1_02_a11y_api.result.json` → `LazyUiObject_proto`）
- 动作：`click()`、`longClick()`、`focus()`、`clearFocus()`、`setText()`、`scrollForward()`、`scrollBackward()`、`scrollUp()`、`scrollDown()`、`scrollLeft()`、`scrollRight()`、`pageUp()`、`pageDown()`、`pageLeft()`、`pageRight()`、`expand()`、`collapse()`、`dismiss()`、`copy()`、`paste()`、`cut()`、`select()`、`clearSelection()`、`accessibilityFocus()`、`clearAccessibilityFocus()`、`showOnScreen()`、`scrollToPosition()`、`contextClick()`、`performAction()`、`performActionWithExtras()`、`refresh()`、`recycle()`、`tree()`
- 实测：`o.parent` 可取到 `LinearLayout`（`clickable=true`，up=2），`o.click()` 返回 `true`（6 ms）且成功导航（`p1_03`）。

### 3.5 最小可用示例（本轮已跑通，来自 `p1_03_click.node.js`）

```js
const acc = require('accessibility');
const o = await acc.select({ text: '显示' }).firstOrNull();   // Promise<UiObject|null>
if (o) {
  const cx = o.boundsInScreen.centerX;      // 184
  const cy = o.boundsInScreen.centerY;      // 1043
  await acc.click(cx, cy);                  // true
  await acc.back();                         // true
}
await acc.clickText('显示');                // true，90ms
const o2 = await acc.select({ text: '显示' }).firstOrNull();
await o2.parent.click();                    // true，6ms
```

**Task B 小结**：**PASS**。选择器可按 text / 正则 / id / className / desc / clickable / editable / where 谓词查询，能拿坐标、能点、能取父节点、能点父节点；`firstOrNull()`/`all()` 是 Promise 要 `await`，`currentPackage()/currentActivity()` 是同步。

---

## 4. Task C：截图路线

### 4.0 总表（先看这张）

| 路线 | 结论 | 证据 | 备注 |
|---|---|---|---|
| **Node 内 `shell.exec('screencap -p <路径>', {root:true})` 落文件 → `image.readImageSync` 读** | **PASS（本轮首选）** | `p1_05` 68239B；`p1_06` 454/449/472ms，67890B，720×1280 | 需要 MuMu 的 root 授权（已永久授予）；无 root 会 code=1、0 字节 |
| **MCP `screen op=capture`，`source=root`** | **PASS** | 本轮实测 wall 726ms（内部 durationMs 651，attempts=1），720×1280 jpeg q80；`mcp_shot.jpg` 110149B | 外部调用；给 Phase 1 的「MCP 截图 → 写文件 → Node 读」链路（`p1_07`） |
| MCP `screen op=capture`，`source=system` | **FAIL（本轮）** | 两次 20s TIMEOUT | 弹 `MediaProjectionPermissionActivity`，adb 点过「立即开始」仍超时 → 会话没拿到；不建议再依赖 |
| MCP `screen op=capture`，`source=accessibility` | **FAIL** | `HOST_ERROR: 截图失败：无障碍截图返回空`（约 2.5s） | 与 Bot.js 无障碍服务无截图能力位一致 |
| MCP `screen op=capture`，`source=adb` | **FAIL** | `CAPABILITY_DENIED: Shizuku 未授权`（77ms；hint：unlock the phone and approve screenshot permission…） | 本机没 Shizuku（`shell.checkAccess('adb')=false`） |
| MCP `screen op=capture`，`source=auto` | 可用但慢 | 本轮实测约 23s（先等 system 失败再回落 root） | 不建议；直接指定 `source=root` |
| Node 内 `accessibility.takeScreenshot(displayId=0)` | **FAIL（不重测）** | Phase 0：`java.lang.SecurityException: Services don't have the capability of taking the screenshot.`；本轮旁证：`dumpsys accessibility` 里 Bot.js 服务 `capabilities=41`，**不含 64（CAPABILITY_CAN_TAKE_SCREENSHOT）位**（AutoJs6=169，同样不含 64） | 本轮按任务要求**未再调用**；`p1/evidence/dumpsys_accessibility.txt` |
| Node 内 `media_projection.requestScreenCapture()` | **FAIL（严禁调用）** | Phase 0：调用即 V8 致命崩溃 `FatalError(v8::ToLocalChecked): Empty MaybeLocal.`；本轮只读了源码确认内部 `$java.wrap({onRequestResult,...})` 桥接，**未调用** | 不要再碰 |
| Node 内 `media` 模块 | 无截图能力 | 导出仅 `MediaPlayer`/`scanFile`/`playMusic` | DOC ONLY |
| `root_automator` | **PASS（动作，不含截图）** | `await createRootAutomator()` 成功（keys：`slotIdMap`/`tracingId`/`onExit`/`shell`/`orientationAware`）；`tap(360,60)` 调用成功、`exit` ok | 无官方文档页（`DOCS_NOT_FOUND`） |
| 其他系统层截屏 / 复用已有 MediaProjection 会话 | 理论上存在 | 本轮无可行入口 | 未验证（NOT TESTED） |

### 4.1 Node 内首选：`shell.exec` root 截屏（`p1_05_shell` / `p1_06_shell_ops`）

| 测项 | 实测 | 状态 |
|---|---|---|
| `shell.checkAccess('root')` / `isRootAvailable()` | `true` / `true` | PASS |
| `shell.checkAccess('adb')` | `false`（Shizuku 不可用） | PASS |
| `shell.exec('id')`（默认） | code 0，`uid=10052(u0_a52) … context=u:r:untrusted_app:s0:c52,c256,c512,c768` | PASS |
| `shell.exec('id', {root:true})` | code 0，`uid=0(root) gid=0(root) … context=u:r:su:s0` | PASS |
| `shell.exec('screencap -p <path>')`（不带 root） | **code=1**，文件 **0 字节** | FAIL（无 root 走不通） |
| `shell.exec('screencap -p <path>', {root:true})` | code 0，**68239 B** → `readImageSync` 720×1280 | PASS |
| 连续 3 次 root 截屏（`p1_06`） | `454 ms / 449 ms / 472 ms`，每次 67890 B，720×1280 | PASS |
| 读图 | `image.readImageSync` 直接读 png | PASS |
| `shell.Tap(184,1043)` | 221 ms，跳到 `SubSettings`（点进「显示」） | PASS |
| `shell.SendKey('BACK')` | 43 ms，回设置首页 | PASS |
| `shell.Swipe(360,1050,360,300,500)` | 575 ms，应用列表文本变化（滚动生效） | PASS |
| `shell.exec` 默认选项 | `{root:false, adb:false, env:{PATH:…termux/usr/bin…}}` | PASS |
| `shell` 导出 | `setDefaultShellOptions`/`getDefaultShellOptions`/`createShell`/`exec`/`checkAccess`/`isRootAvailable`/`Tap`/`Swipe`/`SendKey`/`InputText` | PASS |

**用法（Phase 1 可直接抄）**：

```js
const shell = require('shell');
const image = require('image');
const out = '/storage/emulated/0/botjs/p1/out/shot.png';
const r = shell.exec('screencap -p ' + out, { root: true });   // 同步返回 {code, stdout, stderr}；实测 ~450ms
if (r.code === 0) {
  const img = image.readImageSync(out);   // 720x1280
  // img.pixel(x, y) -> Color
}
```

> 说明：首次 root 执行会弹 `com.nemu.superuser.RequestActivity`；已点「永久记住选择」+「允许」，现在不弹了。**换一台 MuMu 或重置模拟器后要重新授权一次。**

### 4.2 MCP `screen op=capture`（本轮复测）

| source | 结果 | 数值 | 状态 |
|---|---|---|---|
| `root` | 成功 | 本轮复测 wall **726 ms**（`durationMs:651`, `attempts:1`, `source:"root"`）；返回 text + image 两段 content；720×1280 jpeg q80；`structuredContent.bytes=85228`（base64 字符串长度），解码后 jpeg **63920 B** 存为 `p1/evidence/mcp_root_capture_check.jpg`；更早一次 `p1/evidence/mcp_shot.jpg` 110149 B（不同页面压缩率不同） | **PASS** |
| `system` | 超时 | 两次 20s TIMEOUT；弹 `MediaProjectionPermissionActivity`（文字「要开始使用Bot.js录制或投射内容吗？」，按钮「立即开始」在 `(566,831)`），adb 点过之后仍然超时 | **FAIL** |
| `accessibility` | 报错 | `HOST_ERROR: 截图失败：无障碍截图返回空`（约 2.5s） | **FAIL** |
| `adb` | 报错 | `CAPABILITY_DENIED: Shizuku 未授权`（77ms） | **FAIL** |
| `auto` | 成功但慢 | 约 23s（先等 system 20s 失败再回落 root） | 可用不推荐 |

**MCP 截屏图 → Node 交接链路（`p1_07_mcp_image`）**：MCP `source=root` 截屏 → PC 存 jpg → `adb push` 到 `/storage/emulated/0/botjs/p1/out/mcp_shot.jpg` → Node `image.readImageSync` **57 ms** 得到 720×1280；`img.pixel(360,640)` 返回 **Color**（`value=-921606`）；`image.findColorSync(img, px, {threshold:16})` **4 ms** 返回 `{x:0,y:0}`；`image.detectsColor(img, px, 360, 640, {threshold:16})` 返回 `true`。**PASS**。

> **找色参数复测确认（非新发现）**：Phase 0 原报告里 `findColor`/`findColorSync`/`detectsColor` 传字符串或数字颜色全失败；Phase 0 复核报告已给出正确用法（颜色传 Color 对象 + `options.threshold` 必填）。本轮在 MCP 截屏图上复测：`findColorSync(img, px, {threshold:16})`（4ms，返回 `{x:0,y:0}`）与 `detectsColor(img, px, 360, 640, {threshold:16})`（返回 `true`）均成功，**与复核报告结论一致**。`color` 模块导出 `Color`/`toColorInt`/`HSVColor`/`HSLColor`（可另行构造 Color，本轮未测）。

### 4.3 `accessibility.takeScreenshot` 的旁证（未重测）

- Phase 0 已实锤 `SecurityException: Services don't have the capability of taking the screenshot.`
- 本轮 `dumpsys accessibility`（`p1/evidence/dumpsys_accessibility.txt`）：`Bound services` 里 `Service[label=Bot.js, …, capabilities=41, eventTypes=TYPES_ALL_MASK]`，`Service[label=AutoJs6, …, capabilities=169]`。Android 的 `CAPABILITY_CAN_TAKE_SCREENSHOT = 64`，**41 和 169 都不含 64 位**（41=32+8+1，169=128+32+8+1）。
- 结论：**FAIL**，且与「无障碍服务没有截图能力位」一致；本轮未再调用（避免重复触发异常）。

### 4.4 `media_projection` 的旁证（未调用）

- `require('media_projection')` 导出 5 项：`requestScreenCapture`、`ScreenCapturer`、`Orientation`、`ImageUnavailableError`、`ScreenCaptureRequestError`。
- 源码（`p1/src/media_projection.js.txt`）显示 `requestScreenCapture` 内部用 `$java.wrap({ onRequestResult, ... })` 桥接；Phase 0 调用即 V8 `FatalError`。
- 本轮**没有调用** `requestScreenCapture`（任务要求严禁）。结论维持 **FAIL / 勿碰**。

### 4.5 `root_automator`（本轮新发现）

| 项 | 实测 | 状态 |
|---|---|---|
| `require('root_automator')` | 导出 `createRootAutomator`、`createRootAutomator2` | PASS |
| `await createRootAutomator()` | 成功，返回对象 keys：`slotIdMap`、`tracingId`、`onExit`、`shell`、`orientationAware` | PASS |
| `tap(360,60)` | 调用成功（`tap60:"called"`，点在状态栏安全区，无副作用） | PASS |
| `exit()` | ok | PASS |
| 官方文档 | `api_docs` 查 `root_automator` 返回 `DOCS_NOT_FOUND` | — |

### 4.6 结论分类（按架构师要求的四档）

1. **Node 内直接可用**：`shell.exec('screencap -p <file>', {root:true})` → 落文件 → `image.readImageSync`（约 450ms 截图 + 读图）；另有 `shell.Tap/Swipe/SendKey`、`root_automator`、`accessibility` 动作/选择器。
2. **只能 MCP 外部调用**：`screen op=capture`，其中只有 `source=root` 可用（~0.7s）；`system` 需 MediaProjection 授权且本轮超时；`accessibility` 返回空；`adb` 需 Shizuku（无）。
3. **只能用 Rhino**：本机不适用（他人的 Rhino 版截图授权仓库不并入主框架，本轮未使用）。
4. **理论存在、未验证**：其他系统层截屏 / 复用现有 MediaProjection 会话（NOT TESTED）。

---

## 5. Task D：Node 文件系统 / 相对 require / 模块命名规则（`p1_08_fs`）

### 5.1 运行时变量

| 变量 | 实测值 |
|---|---|
| `__dirname` | `/storage/emulated/0/botjs/mcp/p1/scripts` |
| `__filename` | `/storage/emulated/0/botjs/mcp/p1/scripts/p1_08_fs.node.js` |
| `process.cwd()` | `/storage/emulated/0/botjs/mcp`（**注意：Phase 0 时为 `/storage`；工作目录改成 AI 工作目录后 cwd 跟着变了**） |
| `process.argv` | `["node", "/storage/emulated/0/botjs/mcp/p1/scripts/p1_08_fs.node.js"]` |
| `process.version` | v16.14.0 |
| `require.main === module` | true（入口脚本自身） |

### 5.2 require 解析（全部 PASS）

| 写法 | 结果 |
|---|---|
| `require('./lib/helper')`（无后缀） | OK，解析为 `…/scripts/lib/helper.js`（`value:42`） |
| `require('./lib/helper.js')` | OK，同一模块 |
| `require('./lib/helper2.node.js')` | OK（普通模块文件，仅入口强制 `.node.js`） |
| `require('./lib/data.json')` | OK，解析成对象 `{name, nums:[1,2,3], nested:{ok:true}}` |
| `require('./lib/sub/deep')` 内部 `require('../helper')` 和 `require('./../indexdir')` | OK，**相对 require 按「当前模块文件所在目录」解析**（deep.js 在 `lib/sub`，`../helper` 解析到 `lib/helper.js`） |
| `require('./lib/indexdir')`（目录） | OK → 自动取 `indexdir/index.js` |
| `require(path.join(__dirname,'lib','helper.js'))`（绝对路径） | OK |
| `require('./lib/not_exists')` | 抛错：`MODULE_NOT_FOUND: Cannot find module './lib/not_exists'` |
| 入口 `.js` vs `.node.js` | 入口必须是 `*.node.js` 才进 Node；`.js` 入口会进 Rhino 并报错（见 §1.3）；**被 require 的模块文件还是普通 `.js` 就可以** |

### 5.3 `fs`（全部 PASS，`p1_08_fs`）

| API | 实测结果 |
|---|---|
| `fs.mkdirSync(p, {recursive:true})` | OK（建出 `…/p1/out/fs_test/a/b`） |
| `fs.writeFileSync(p, str, 'utf8')` | OK（6 字节） |
| `fs.appendFileSync(p, str, 'utf8')` | OK → 读回 `"line1\nline2"` |
| `fs.readFileSync(p, 'utf8')` / 无 encoding | OK；无 encoding 返回 `Buffer`（isBuffer=true，11 字节） |
| `fs.existsSync` / `fs.statSync().isDirectory()/isFile()` | OK |
| `fs.readdirSync(dir)` | OK → `["b"]` |
| `fs.renameSync` | OK |
| `fs.copyFileSync` | OK（内容一致） |
| `fs.unlinkSync` | OK（删后 exists=false） |
| `require('fs/promises').writeFile` | `typeof === "function"`（存在；未实际写） |

### 5.4 `path`（全部 PASS）

| 表达式 | 结果 |
|---|---|
| `path.join('/a','b','..','c','d.txt')` | `/a/c/d.txt` |
| `path.resolve('rel','x.txt')` | `/storage/emulated/0/botjs/mcp/rel/x.txt`（**相对 cwd，不是脚本目录**） |
| `path.dirname(__filename)` / `basename` / `extname` | `/storage/emulated/0/botjs/mcp/p1/scripts` / `p1_08_fs.node.js` / `.js` |
| `path.sep` | `/` |

**Task D 小结**：**PASS**。多文件组织可以放心用相对 require（无后缀、目录 index.js、json、`.node.js` 后缀模块都行）；入口脚本必须 `*.node.js` 且放在 AI 工作目录内；要拿「脚本自己所在目录」用 `__dirname`，不要用 `process.cwd()`（那是工作目录 `/storage/emulated/0/botjs/mcp`）。

---

## 6. 新发现的 API（相对 Phase 0 报告新增）

| 模块/入口 | 新发现 | 状态 |
|---|---|---|
| `shell`（root 模式） | `shell.exec(cmd, {root:true})`：第一次用时弹出 MuMu 超级用户框，授权后 `uid=0(root)`；`screencap -p` 落文件 → `image.readImageSync` 是**本轮打通的新截图通道**（~450ms）；`shell.Tap/Swipe/SendKey`（`InputText` 存在未测）可用；`checkAccess('root'/'adb')`、`isRootAvailable()` | PASS |
| MCP `screen op=capture` | `source=root` 可用（~0.7s）；`source=adb` 明确报 Shizuku 未授权；`source=auto` 会回落 root 但 ~23s | PASS/FAIL 见 §4.2 |
| `accessibility` | 完整 33 个导出；`select` 同步返回 UiSelector，`firstOrNull/all` 是 Promise；`windows`（2 个）、`rootOrNull()`、`accessibility.enabled`、`where(fn)` 谓词；`performGestures([])` 同步抛错、`performGesture([],d)` 异步 reject；真实点击/滑动/长按/全局动作全覆盖（§2） | PASS |
| `ui_selector` / `ui_object` / `lazy_ui_object` | 三个模块都可 require；按 text/正则/id/className/desc/clickable/editable/where 查询；UiObject 属性和动作方法清单；`UiObject.parent.click()` 可点可点祖先 | PASS |
| `root_automator` | 可 require，`createRootAutomator()` 可用，有 `tap`/`exit`；无官方文档页 | PASS（未测其它方法） |
| `image` 找色参数 | **Color 对象**（`img.pixel()` 的返回值）可作为颜色参数：`findColorSync(img, colorObj, {threshold})` 4ms 出结果、`detectsColor(img, colorObj, x, y, {threshold})` 返回 true → **复测确认**（Phase 0 复核报告已给出此结论，非本轮新发现） | PASS（§4.2） |
| 截图文件 → Node 读图交接 | MCP `source=root` 截屏落 jpg → adb push 到设备 → `image.readImageSync` 57ms，720×1280，`pixel` 得 Color | PASS（§4.2） |
| `engines.run_file` | 支持相对工作目录的路径；工作目录外报 `INVALID_ARGUMENTS`；`.js` 入口进 Rhino 报 `jvm-npm.js#96` | PASS（§1.3） |
| `process.cwd()` | 随 AI 工作目录变化（现在 `/storage/emulated/0/botjs/mcp`，Phase 0 是 `/storage`） | PASS（§5.1） |
| `floating_window` | 导出 `createWindow`/`canDrawOverlays`/`manageDrawOverlays`/`FLAG_*`（文档注释说需要在 UI 线程；悬浮窗做 Phase 1 的「游戏内启动脚本」UI 可能用得上） | DOC ONLY（未测） |
| `settings` | 导出 `stableMode`/`enableAccessibilityServiceByRoot`/`stopAllOnVolumeUp`/`noConsoleOnLaunch`/`foregroundService`（`foregroundService` 注释说「用于保活、截图权限」） | DOC ONLY（未测） |
| `@autojs/opencv` | `node_modules/@autojs/opencv.js` 存在 | 未测（NOT TESTED） |
| `ui` | `Activity`/`setMainActivity`/`inflateXml`/`Widget`/`R` 等 14 项 | 未测（NOT TESTED） |

---

## 7. 可以安全使用的 API（给 Phase 1 框架的白名单）

**运行方式**
- 入口脚本：`*.node.js`，放在 AI 工作目录内（当前 `/storage/emulated/0/botjs/mcp`），`engines.run_file` 绝对或相对路径都行；结果自己 `fs.writeFileSync` 写 JSON（`console.log` 不进 MCP 日志，Phase 0 结论未变）。
- 模块组织：多文件用相对 `require`（`./lib/x`、目录 `index.js`、`.json` 都行）；要文件绝对路径用 `__dirname`，不要依赖 `process.cwd()`。

**界面控制（全部实测 PASS）**
- `require('accessibility')`：`click(x,y)`、`longClick(x,y)`、`press(x,y,d)`、`swipe(x1,y1,x2,y2,d)`、`performGesture(points,d)`、`performGlobalAction(name)`、`back()`、`home()`、`scrollForward()`、`scrollBackward()`、`clickText(text)`；`currentPackage()`、`currentActivity()`（同步）。
- `require('accessibility').select(query)` + `await firstOrNull()` / `await all()`；拿 `boundsInScreen.centerX/centerY` 再 `click`；或 `o.click()`；或 `o.parent.click()`。
- `require('shell')`：`exec(cmd,{root:true})`、`Tap(x,y)`、`Swipe(x1,y1,x2,y2,d)`、`SendKey('BACK')`（root 已授权；动作耗时 20–600ms）。
- `require('root_automator')`：`createRootAutomator()`（备用）。

**截图 / 读图**
- **首选**：Node 内 `shell.exec('screencap -p ' + absPath, {root:true})` → `image.readImageSync(absPath)`（~450ms + 读图 57ms）。
- **备选**：外部 MCP `screen op=capture source=root`（~0.7s）→ 落文件 → `adb push`/`files` 写入 → Node `image.readImageSync`。
- 读图后：`img.pixel(x,y)` 得 Color 对象；`image.findColorSync(img, colorObj, {threshold})`、`image.detectsColor(img, colorObj, x, y, {threshold})`、`image.matchTemplate(tpl, img, 'TM_CCOEFF_NORMED')`（Phase 0）、`image.findImage(tpl, img)`（Phase 0）。
- 时间：`require('lang').delay(ms)`（Phase 0）。

**文件 / 路径**：Node 自带 `fs` / `path` / `fs/promises` 全可用（§5）。

---

## 8. 不要碰 / 已确认死路

| 项 | 原因 |
|---|---|
| `media_projection.requestScreenCapture()` | 调用即 V8 致命崩溃（Phase 0）；本轮未调用，勿再试 |
| `accessibility.takeScreenshot()` | SecurityException；`capabilities=41` 无截图能力位（Phase 0 + 本轮 dumpsys 旁证） |
| MCP `screen source=system`（当前 MuMu） | 本轮两次 20s TIMEOUT；要授权「MediaProjection 立即开始」且会话不稳，不放进主链路 |
| MCP `screen source=accessibility` | `HOST_ERROR: 截图失败：无障碍截图返回空` |
| MCP `screen source=adb` | `CAPABILITY_DENIED: Shizuku 未授权`（本机无 Shizuku） |
| 非 root 的 `shell.exec('screencap …')` | code=1、0 字节 |
| `require('storage'/'screen'/'ui_activity'/'ui_layout'/'ui_view'/'legacy_camera'/'android')` | 模块不存在 |
| `console.log` 当日志通道 | 不进 MCP console 日志（Phase 0）；结果写文件 |
| 入口用 `.js` | 会进 Rhino 报错（§1.3） |
| `performGestures([])` / `performGesture([], d)` | 必抛错（同步 / 异步 reject）——调用前先判空 |
| 其它 Rhino 版截图授权仓库 | 不并入主框架，本轮未使用 |

---

## 9. 尚未解决 / NOT TESTED

| 项 | 现状 | 建议 |
|---|---|---|
| `setText` / `inputText` 真实写入 | 只测了负向分支（无可编辑控件返回 false）；MuMu 设置里没找到安全可编辑页（`APP_SEARCH_SETTINGS` 无此 Activity） | 需要时在可控输入框（如自己写的测试 Activity 或搜索框）补测；源码语义见 §2.4 |
| MCP `screen source=system` 超时根因 | 弹窗可点「立即开始」，但仍 20s 超时；未深挖（MediaProjection 会话级授权/服务端实现） | 不依赖；Phase 1 直接走 `source=root` 或 `shell(root)+screencap` |
| `accessibility.takeScreenshot` | 未重测（要求不重测）；capabilities 无 64 位 | 保持 FAIL |
| `media_projection` | 严禁调用 | 保持 FAIL/勿碰 |
| `performGlobalAction` 其它动作名（如 `toggleRecents`、`openNotifications`、`openQuickSettings`、`togglePowerDialog`、`toggleSplitScreen`、`lockScreen`） | 只测了 `recents`；其余导出存在未测 | 需要时逐个在受控界面测 |
| `nextEvent`/`nextEventOrNull` | 存在，未测 | Phase 1 若做事件驱动再测 |
| `clickText(text,index=0)` 的 index 行为、`inputText` 的追加语义 | 只测了默认 index=0 命中 | 同上 |
| `floating_window` / `settings` / `ui` / `@autojs/opencv` | 只确认存在/导出（DOC ONLY） | Phase 1 若要做「游戏内悬浮窗」或加速识别时再单独验证 |
| `shell.InputText` | 存在，未测 | — |
| `color` 模块构造 Color 对象 | 本轮只用 `img.pixel()` 返回值；没测 `color.Color`/`toColorInt` | 需要字符串色值时可再测 |
| 真机 | 用户答复只用 MuMu，以后再说 | — |

---

## 10. 对 Phase 1 核心框架的建议

1. **截图链路定死一条主、一条备**：
   - 主：Node 内 `shell.exec('screencap -p <abs file>', {root:true})` → `image.readImageSync`（一次 ~450ms；整条链路在 Node 内部闭环，不用外部搬图）。
   - 备：MCP `screen op=capture` 固定 `source=root`（~0.7s），不要用 `system`/`auto`/`accessibility`/`adb`。
   - 截图文件按调用序号轮换或复用同一路径（避免 `/storage` 堆积）；截图前先判 `shell.checkAccess('root')`，为 false 时给出明确提示（需在 MuMu 里授权「永久记住选择」）。
2. **动作层以 `accessibility` 为主，`shell` 做兜底**：点击优先 `select(query).firstOrNull()` → 取 `boundsInScreen.centerX/centerY` → `acc.click(cx,cy)`（实测 218ms 返回 true），或 `o.click()`（6ms）；`acc.clickText(text)`（90ms）适合文本按钮。对返回值只当「系统已受理」，**是否生效另用 `currentPackage()/currentActivity()` 或页面文本二次确认**（本轮证明 swipe 在无可滚页面也返回 true）。
3. **滑动/滚动区分场景**：`acc.swipe`/`scrollForward` 都真的生效（应用列表已实测），但「页面放得下一屏」时会返回 true 且文本不变——框架里可以用「前后文本快照 diff」来判断有没有滚动。
4. **UI 识别优先用无障碍树而不是像素**：`select({id/text/desc/className/clickable})` + `all()`/`firstOrNull()` 成本低（未命中 141ms）；像素识别（findColor/matchTemplate/findImage）只给游戏画面用（游戏一般拿不到无障碍节点，且 MuMu 里游戏界面还没验过，属于 Phase 2 的事）。
5. **找色参数要传 Color 对象**（`img.pixel` 的返回值）+ `{threshold}`（复核报告结论，本轮复测确认），不要再传字符串/数字；找图一律 `{level:0}`、`matchTemplate` 带第 3 参 method（Phase 0 复核报告）。
6. **模块与路径规范**：所有入口 `*.node.js` 放 AI 工作目录；库文件同目录相对 require；结果 JSON 写 `/storage/emulated/0/botjs/...` 绝对路径；用 `__dirname` 拼路径，不依赖 `process.cwd()`；`console.log` 不进日志。
7. **错误处理**：`performGestures`/`performGesture` 传空数组会抛错（同步/异步不同），封装时先判空并 `try/catch`；`firstOrNull` 未命中给 `null` 不抛错，`first()` 才会抛 `NotFoundError`。
8. **先别碰**：`media_projection`、`accessibility.takeScreenshot`、MCP `source=system`、非 root screencap。
9. **环境提醒**：root 授权是 MuMu 层面的持久授权（本轮已「永久记住」）；MediaProjection 授权是会话级的（本轮点过但没用）；换模拟器/重置镜像后都需要重新授权，框架启动自检里应检查 root 可用性。

---

## 11. 证据文件清单（仓库路径）

### `p1/scripts/`（本轮测试脚本；设备副本在 `/storage/emulated/0/botjs/mcp/p1/scripts/`）
| 文件 | 用途 |
|---|---|
| `p1_00_dump_modules.node.js` | 导出设备内置 Node 模块源码到 `/storage/emulated/0/botjs/p1/src` |
| `p1_01_introspect.node.js` | 模块 require 探测 + 导出 keys 枚举 |
| `p1_02_a11y_api.node.js` | Task A/B 接口面（同步异步、windows、root、where、按 id/class/desc 查询、异常分支、setText/inputText 负向） |
| `p1_03_click.node.js` | 真实动作：click / back / clickText / UiObject.click / parent |
| `p1_04_gestures.node.js` | 真实动作：swipe / home / longClick / press / performGlobalAction('recents') |
| `p1_04b_swipe_scroll.node.js` | 设置首页上 swipe/scrollForward/scrollBackward/performGesture（页面无可滚内容，未变化） |
| `p1_04c_scroll_apps.node.js` | 「应用」列表上 swipe / scrollForward / scrollBackward 真生效 |
| `p1_05_shell.node.js` | shell：checkAccess、exec 默认 vs root、无 root screencap 失败、root screencap 成功、Tap/SendKey/Swipe、root_automator |
| `p1_06_shell_ops.node.js` | root screencap 3 次计时 + shell.Tap/SendKey/Swipe 真动作 + root_automator tap/exit |
| `p1_07_mcp_image.node.js` | MCP 截图 → Node `readImageSync` / `pixel` / `findColorSync` / `detectsColor` |
| `p1_08_fs.node.js` | Task D：__dirname/__filename/cwd/argv、相对 require 各种写法、fs、path、MODULE_NOT_FOUND |
| `p1_08_fs_plain.js` | 同一脚本的 `.js` 副本，用于验证「`.js` 入口进 Rhino」 |
| `lib/helper.js`、`lib/helper2.node.js`、`lib/data.json`、`lib/sub/deep.js`、`lib/indexdir/index.js` | Task D 的 require 解析样本模块 |

### `p1/out/`（原始结果 JSON）
`p1_00_modules.result.json`、`p1_01_introspect.result.json`、`p1_02_a11y_api.result.json`（重跑版，含新增查询与 `performGesture([],100)` 异步拒绝证据）、`p1_03_click.result.json`、`p1_04_gestures.result.json`、`p1_04b_swipe_scroll.result.json`、`p1_04c_scroll_apps.result.json`、`p1_05_shell.result.json`（root 成功版）、`p1_06_shell_ops.result.json`、`p1_07_mcp_image.result.json`、`p1_08_fs.result.json`

### `p1/evidence/`（现场证据）
| 文件 | 说明 |
|---|---|
| `mcp_shot.jpg` | MCP `screen source=root` 截取的 720×1280 jpeg（110149 B），`p1_07` 的输入。**画面为 Bot.js 文件管理页（含本机文件/脚本名），未随公开仓库上传，仅本地留存**；大小/耗时数值见 `p1_07_mcp_image.result.json` |
| `mcp_root_capture_check.jpg` | 本轮复测 `source=root` 的截图（63920 B，`structuredContent.bytes=85228`） |
| `dumpsys_accessibility.txt` | `dumpsys accessibility` 关键片段：Bot.js `capabilities=41`、AutoJs6 `capabilities=169` |
| `api_docs_urls.json` | MCP `api_docs op=url` 返回的官方文档地址索引（含 root_automator `DOCS_NOT_FOUND`） |
| `ui_settings.xml` / `ui_search.xml` / `ui_now*.xml` / `ui_via.xml` / `ui_shot_prompt.xml` | adb `uiautomator dump` 的界面层级快照（设置首页、应用列表、授权弹窗等）。另 `ui_shot_prompt2.xml`（109 KB，Bot.js 文件管理页，含本机文件名）未随公开仓库上传 |
| `screen_now.png` / `screen_root_prompt.png` / `screen_after_allow.png` | adb 截屏证据（「Bot.js 正在请求超级用户访问权限」弹窗、点允许后进入的声音/设置页）。另 `screen_after_tap.png`（Bot.js 文件管理页，含本机文件名）未随公开仓库上传；`mcp_root_capture_check.jpg` 为复测的 `source=root` 截图（设置首页） |

### `p1/src/`（设备内置模块源码摘录，38 个文件约 551 KB）
`accessibility.js.txt`、`ui_selector.js.txt`、`ui_object.js.txt`、`lazy_ui_object.js.txt`、`shell.js.txt`、`media_projection.js.txt`、`media.js.txt`、`root_automator.js.txt`、`floating_window.js.txt`、`settings.js.txt`、`engines.js.txt` 等（均来自 `/data/data/org.botjs.app/files/v8/built_in_modules`，只用于读签名/JSDoc，未修改）

### `p1/tools/`
| 文件 | 说明 |
|---|---|
| `run_p1.ps1` | 「adb push 脚本 → MCP `engines.run_file` → adb pull 结果」的运行助手（读环境变量 `$env:BOTJS_MCP_TOKEN`，**不含令牌**） |
| `mcp.ps1` | 最小 MCP 客户端（已脱敏：令牌改为读 `$env:BOTJS_MCP_TOKEN`，不含明文） |

### 复现方式
```powershell
$env:BOTJS_MCP_TOKEN = '<Bot.js MCP 访问令牌>'
. D:\botjs\p1\tools\run_p1.ps1 -Name p1_03_click -TimeoutMs 30000
```

---

## 12. 本轮结论对照表（PASS / FAIL / NOT TESTED / DOC ONLY）

| 任务 | 项 | 状态 |
|---|---|---|
| 环境 | MuMu 模拟器 Android 12 SDK32 720×1280 320dpi；Bot.js 1.0.4；Node v16.14.0；无障碍 running | PASS |
| 环境 | run_file 只允许工作目录内脚本；相对路径可用；`.js` 入口进 Rhino | PASS |
| A | accessibility 33 导出、点击/长按/按压/滑动/手势/全局动作/clickText/UiObject.click 真动作 | PASS |
| A | currentPackage/currentActivity 同步；select 同步返回 UiSelector；firstOrNull Promise | PASS |
| A | setText/inputText 无编辑控件返回 false（负向） | PASS |
| A | setText/inputText 真实输入框写入 | NOT TESTED |
| A | performGestures([]) 同步抛错；performGesture([],d) 异步 reject | PASS |
| A | toggleRecents/openNotifications/openQuickSettings/togglePowerDialog/toggleSplitScreen/lockScreen 等 | NOT TESTED |
| B | ui_selector / ui_object / lazy_ui_object require + 查询（text/正则/id/className/desc/clickable/editable/where） | PASS |
| B | UiSelector 原型方法、UiObject 属性与动作清单 | PASS（枚举） |
| B | 最小示例（firstOrNull → bounds → click；clickText；parent.click）实跑 | PASS |
| C | Node `shell.exec('screencap -p <file>', {root:true})` → 读图（454/449/472ms，720×1280） | PASS |
| C | 无 root 的 screencap（code=1，0 字节） | FAIL |
| C | MCP `screen capture source=root`（726ms，attempts=1） | PASS |
| C | MCP `screen capture source=system`（20s TIMEOUT×2） | FAIL |
| C | MCP `screen capture source=accessibility`（无障碍截图返回空） | FAIL |
| C | MCP `screen capture source=adb`（Shizuku 未授权） | FAIL |
| C | MCP 截图 → Node readImageSync/pixel/findColorSync/detectsColor 交接（57ms/4ms） | PASS |
| C | `accessibility.takeScreenshot()`（不重测；capabilities=41 无 64 位） | FAIL（旁证） |
| C | `media_projection.requestScreenCapture()`（不调用；Phase 0 V8 崩溃） | FAIL（勿碰） |
| C | `media` 模块无截图能力 | DOC ONLY |
| C | `root_automator` createRootAutomator/tap/exit | PASS |
| C | shell.Tap/Swipe/SendKey 真动作 | PASS |
| D | __dirname/__filename/cwd/argv、require（无后缀/.js/.node.js/.json/目录 index/深层相对/绝对/缺失 MODULE_NOT_FOUND） | PASS |
| D | fs 读写追加、stat、readdir、rename、copy、unlink、mkdir recursive、fs/promises 存在 | PASS |
| D | path.join/resolve/dirname/basename/extname/sep | PASS |
| 其他 | floating_window / settings / ui / @autojs/opencv / shell.InputText / nextEvent | DOC ONLY / NOT TESTED |

---

## 附：报告路径与交付

- **本报告**：`reports/phase-1-platform-audit.md`（原始：`D:\botjs\reports\phase-1-platform-audit.md`）
- **本轮物料**：`p1/scripts`、`p1/out`、`p1/evidence`、`p1/src`、`p1/tools`（不打包 zip，直接推 GitHub 给 URL）
- **Phase 0 报告**（未修改，仅作参照，在另一个仓库）：`https://github.com/habppygh/botjs-phase0-runtime-audit`

*所有结论基于本轮 `p1/out/*.result.json`、`p1/evidence/*` 与 MCP 当轮返回；未使用推断值冒充实测值；未重跑或引用未经本轮验证的第三方文档内容。*
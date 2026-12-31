# NATO APP-6 ORBAT Generator

基于纯原生 SVG 与 JavaScript 的北约 APP-6D / MIL-STD-2525D 战术兵牌与军队编制图（ORBAT）生成器。零外部依赖、无需构建工具，双击 `index.html` 即可在浏览器中使用，同时核心模块也支持在 Node.js 中直接引入。

## 项目结构

项目已从原来的单文件拆分为三个职责清晰的独立部分：

1. **北约兵牌生成器**：[`src/nato-symbol.js`](src/nato-symbol.js)
   - UMD 模块，无 DOM 依赖，导出 `NatoSymbol`（浏览器全局 `window.NatoSymbol` 或 Node.js `require("./src/nato-symbol.js")`）。
   - 提供标准 3:2 友军矩形框架，以及敌军（菱形）、中立（正方形）、未知（四叶形）阵营外框与现役/预计线型。
   - 覆盖 12 个一级分类、83 个兵种图标、14 级纯矢量梯队标记（无/`Ø`/`·`/`··`/`···`/`I`/`II`/`III`/`X`/`XX`/`XXX`/`XXXX`/`XXXXX`/`XXXXXX`）、11 种机动方式、16 种附加标识、叠牌、任务支队框和司令部旗杆。
   - 对非矩形外框自动使用 `<clipPath>` 裁剪全框线条，并对内部图标等比缩放居中。

2. **编制牌拓扑图生成器**：[`src/orbat-topology.js`](src/orbat-topology.js)
   - UMD 模块，仅依赖 `NatoSymbol`，无 DOM 依赖，导出 `OrbatTopology`。
   - 内置默认示例「合成装甲旅」与「空白编制」数据结构，以及数据规范化函数 `normalizeOrbatData()`。
   - 布局引擎按每个单位的真实包围盒（梯队、任务支队框、旗杆、牵引轮轴、叠牌及中英文标题宽度）动态计算列宽与行高，支持主官领队型、直属平级型与左右总部侧挂，避免卡片重叠和负坐标裁切。

3. **可视化编辑页面**：[`index.html`](index.html)、[`css/app.css`](css/app.css)、[`src/app.js`](src/app.js)
   - 桌面端三栏布局（编制大纲 / 缩放画布 / 节点属性），窄屏（`<= 900px`）自动切换为上下分屏。
   - 支持浅色 / 深色模式、内置 `帮助` 使用教程弹窗（涵盖界面操作、从零建图步骤、常用兵种组合速查、导出说明与快捷键）、JSON 弹窗导入导出、全图 SVG / 2x PNG / 透明 PNG 导出、单兵牌 SVG 导出。
   - 使用语义化 DOM、`data-testid`、`aria-label`、事件委托与键盘支持，并通过 `window.OrbatApp` 提供编程接口，方便人工操作与 computer-use AI agent 调用。

## 快速开始

### 浏览器直接使用

直接双击打开 `index.html`，或在项目目录下启动本地静态服务：

```bash
python -m http.server 8000
```

然后访问 `http://localhost:8000`。也可直接部署到 GitHub Pages。

### Node.js 中调用核心模块

```js
const NatoSymbol = require("./src/nato-symbol.js");
const OrbatTopology = require("./src/orbat-topology.js");

// 1. 生成单个兵牌 SVG
const symbolSvg = NatoSymbol.renderStandaloneSVG(
  {
    branch: "artillery",
    mobility: "towed",
    echelon: "II",
    affiliation: "friendly",
    status: "present",
    color: "#5B8FF9",
    title: "第1榴弹炮营",
    desc: "155mm 牵引榴弹炮"
  },
  { includeText: true, theme: "light" }
);

// 2. 生成完整编制拓扑图 SVG
const data = OrbatTopology.createDefaultOrbat();
const chart = OrbatTopology.renderOrbatSVG(data, {
  colGap: 54,
  rowGap: 32,
  theme: "light",
  forExport: true
});
console.log(chart.width, chart.height, chart.svg.length);
```

### 页面脚本接口（`window.OrbatApp`）

页面加载后可通过 `window.OrbatApp` 进行批量操作或自动化测试：

- 状态与数据：`getState()`、`setData(data)`、`loadPreset(key)`、`reset()`、`clear()`、`exportJSONString()`
- 节点与列操作：`selectNode(type, colIdx, unitIdx)`、`updateSelectedUnit(prop, value)`、`addColumn(title, type)`、`removeColumn(colIdx)`、`addUnit(colIdx, unitData)`、`removeUnit(colIdx, unitIdx)`、`moveUnit(colIdx, unitIdx, dir)`、`setColumnType(colIdx, type)`、`setColumnTitle(colIdx, title)`、`addHqAttachment(hqData)`、`removeHqAttachment()`
- 视图与导出：`setLayoutOptions({ colGap, rowGap })`、`setTheme("light" | "dark")`、`fitToScreen()`、`exportOrbatSVGString(includeBg)`、`exportSelectedUnitSVGString(includeText)`、`openJsonModal()`、`closeJsonModal()`、`openHelpModal()`、`closeHelpModal()`

## 验证测试

项目包含基于 Node.js 的自动化检查脚本，覆盖全部兵种、阵营、状态、梯队、机动、附加标识、XML 转义和拓扑边界/碰撞检测：

```bash
node tests/verify.mjs
```

## 更新记录

### 2026-12-31：按参考图标准化战斗支援与后勤勤务兵牌

- **战斗支援 (`support`)**：
  - `cbrn`：修正烧瓶方向，将两个斜置实心椭球体移至上方两侧，曲颈向内下方交叉延伸。
  - `air-comm` / `comm-repair`：重新校准顶部旋翼标（补充中心竖线）与双头扳手位置，与通信折线保持清晰间距。
  - `rgr`：调整 `RGR` 与底部雪橇标记的间距和底边留白。
- **后勤勤务 (`sustainment`)**：
  - `sustainment`：改为标准右侧开口折角（`<`）勤务总标。
  - `supply-transport`：上移轮毂并缩小至 `r = 9.5`，与底部补给横线保持清晰间距不重叠。
  - `ammunition`：调整为更修长的立式弹体轮廓与平底线。
  - `pol`：改为标准闭合倒三角漏斗与单竖直管柄。
  - `ordnance`：空心圆调整为 `r = 9`，四条短斜线精确从圆周向外延伸。
  - `food`：修正为约 90° 右向开口扇形。
  - `maintenance` / `aircraft-maint`：放大居中扳手比例，并将 `drawAviationClover` 升级为标准四叶实心螺旋桨轮廓（同步应用于 `air-force` 与 `sof-aviation`）。
- 在 `tests/verify.mjs` 中补充 `cbrn`、`sustainment`、`pol`、`ordnance` 等兵牌的关键几何断言。

### 2026-12-27：精简默认示例与内置使用教程

- 移除多余的「空突营级战斗群」测试示范模板与顶栏左上角模板下拉框，仅保留「合成装甲旅」默认示例与空白编制，`重置` 按钮统一恢复默认示例。
- 在顶栏新增 `帮助` 按钮与页面内教程弹窗，提供界面分区说明、从零制作编制图的分步指引、常用兵种/机动组合对照表、梯队说明、导出与快捷键指南。
- 精简右侧属性栏「状态」下拉文案为 `现役 (实线)` / `预计 (虚线)`，避免窄栏文字截断。
- `window.OrbatApp` 新增 `reset()`、`openHelpModal()`、`closeHelpModal()` 接口。

### 2026-12-27：架构拆分、北约标准修正与可用性优化

- **三段式拆分**：将原有单文件 `index.html` 拆分为 `src/nato-symbol.js`（兵牌生成器）、`src/orbat-topology.js`（拓扑图生成器）和 `index.html` + `css/app.css` + `src/app.js`（编辑页面）。
- **兵牌标准修正**：
  - 外框改为标准 3:2 比例（72×48），新增敌军菱形、中立正方形、未知四叶形外框与预计/计划虚线状态，以及 `<clipPath>` 裁剪。
  - 梯队标记改为纯矢量绘制，补齐 `Ø`、`··`、`XXX`、`XXXXX`，任务支队框按梯队实际宽度动态包裹。
  - 修复 `hq-armor` 胶囊与顶横线重叠、`artillery-ta-uav` 雷达/炮点/无人机重叠、`ordnance` 射线起点悬空未贴圆、`cbrn` 交叉曲颈烧瓶颈部不明显、`combined-mech` 交叉线端点未贴内壁、`sustainment` 改为标准 `CSS` 标识、`fixed-wing` 改为标准空心双半圆轮廓、`sof-boats` 改为艇体轮廓。
  - 修复 `mobility: "towed"`（牵引式）移至外框下方 Field R、`airmobile`（空中突击）改为标准底部海鸥翼、新增 `mountain`（山地）机动方式；`amphibious`（两栖）在非空兵种下移至底部扇区避免贯穿中心图标。
  - 修复 `badge: "lo"` 误清空原兵种图标的问题，并补齐此前下拉菜单中未实现的 7 个附加标识（`fa`、`cargo`、`patrol`、`attack`、`utility`、`recon`、`aslt`）以及 `medium`（`M`）。
  - 司令部旗杆改为独立 `hqStaff` 开关（`hq-staff` 兵种默认开启），支持与任意兵种组合。
- **拓扑引擎与 Bug 修复**：
  - 动态计算列宽和行高，解决长标题跨列溢出以及叠牌/旗杆/牵引轮轴/任务支队框引起的纵向重叠。
  - 修复空列导致渲染崩溃的问题；修复左侧挂总部与单列/零列情况下的负坐标裁切问题。
  - 对所有 SVG 文本与属性进行 XML 转义；导出改为直接调用 `renderOrbatSVG(..., { forExport: true })`，并增加 PNG 渲染失败回调与对象 URL 释放。
  - 修复右侧属性栏输入中文/颜色时被重绘打断焦点和光标的问题，以及非标准颜色值导致颜色选择器报错的问题。
- **界面与文档清理**：
  - 移除冗余副标题、过量 emoji 与阻塞式 `window.confirm`，改为二次点击确认清空。
  - 新增模板切换、JSON 导入导出弹窗、单兵牌 SVG 导出、`data-testid` / `aria-label` 与 `window.OrbatApp` 接口。
  - 修复原 `README.md` 中的 Markdown 转义格式问题并重写说明文档。

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。

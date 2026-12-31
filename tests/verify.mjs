import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const NatoSymbol = require("../src/nato-symbol.js");
const OrbatTopology = require("../src/orbat-topology.js");

function assertValidSvg(svg, label) {
  assert.equal(typeof svg, "string", `${label}: svg must be string`);
  assert.ok(svg.startsWith("<svg ") && svg.endsWith("</svg>"), `${label}: missing root <svg>`);
  assert.ok(!svg.includes("undefined"), `${label}: contains undefined`);
  assert.ok(!svg.includes("NaN"), `${label}: contains NaN`);
  assert.ok(!svg.includes("null\""), `${label}: contains null attribute`);
}

function assertNoNodeOverlap(layout, label) {
  const nodes = layout.nodes;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      const ax1 = a.x + a.metrics.contentLeftX;
      const ax2 = a.x + a.metrics.contentRightX;
      const ay1 = a.visualTopY;
      const ay2 = a.visualBottomY;
      const bx1 = b.x + b.metrics.contentLeftX;
      const bx2 = b.x + b.metrics.contentRightX;
      const by1 = b.visualTopY;
      const by2 = b.visualBottomY;

      const overlapX = ax1 < bx2 && ax2 > bx1;
      const overlapY = ay1 < by2 && ay2 > by1;
      assert.ok(
        !(overlapX && overlapY),
        `${label}: nodes overlap -> ${a.unit.id} [${ax1},${ay1},${ax2},${ay2}] vs ${b.unit.id} [${bx1},${by1},${bx2},${by2}]`
      );
    }
  }
}

function assertNonNegativeCoords(layout, label) {
  for (const n of layout.nodes) {
    assert.ok(n.x + n.metrics.contentLeftX >= 0, `${label}: node ${n.unit.id} left X < 0`);
    assert.ok(n.visualTopY >= 0, `${label}: node ${n.unit.id} top Y < 0`);
    assert.ok(n.x + n.metrics.contentRightX <= layout.width, `${label}: node ${n.unit.id} right X > width`);
    assert.ok(n.visualBottomY <= layout.height, `${label}: node ${n.unit.id} bottom Y > height`);
  }
  for (const l of layout.lines) {
    assert.ok(l.x1 >= 0 && l.x2 >= 0, `${label}: line X < 0`);
    assert.ok(l.y1 >= 0 && l.y2 >= 0, `${label}: line Y < 0`);
  }
}

let passed = 0;

// 1. 验证全部兵种
const allBranches = Object.values(NatoSymbol.BRANCH_CATALOG).flatMap((g) => g.items);
assert.ok(allBranches.length >= 60, `expected >= 60 branches, got ${allBranches.length}`);
for (const item of allBranches) {
  const svgLight = NatoSymbol.renderStandaloneSVG({ branch: item.id, title: item.name, desc: "test", echelon: "II" }, { theme: "light", includeText: true });
  const svgDark = NatoSymbol.renderStandaloneSVG({ branch: item.id, title: item.name, desc: "test", echelon: "II" }, { theme: "dark", includeText: true });
  assertValidSvg(svgLight, `branch-light:${item.id}`);
  assertValidSvg(svgDark, `branch-dark:${item.id}`);
  passed += 2;
}

// 2. 验证全部阵营、状态、梯队、机动、附加标识、叠牌、旗杆、任务支队
for (const aff of NatoSymbol.AFFILIATION_OPTIONS) {
  for (const st of NatoSymbol.STATUS_OPTIONS) {
    const svg = NatoSymbol.renderStandaloneSVG({ affiliation: aff.id, status: st.id, branch: "infantry", echelon: "X", taskForce: true, hqStaff: true });
    assertValidSvg(svg, `aff:${aff.id}-status:${st.id}`);
    passed += 1;
  }
}

for (const ech of NatoSymbol.ECHELON_OPTIONS) {
  const svg = NatoSymbol.renderStandaloneSVG({ branch: "armor", echelon: ech.id, taskForce: true });
  assertValidSvg(svg, `echelon:${ech.id}`);
  passed += 1;
}

for (const mob of NatoSymbol.MOBILITY_OPTIONS) {
  const svg = NatoSymbol.renderStandaloneSVG({ branch: "infantry", mobility: mob.id, echelon: "II" });
  assertValidSvg(svg, `mobility:${mob.id}`);
  passed += 1;
}

for (const badge of NatoSymbol.BADGE_OPTIONS) {
  const svg = NatoSymbol.renderStandaloneSVG({ branch: "mi", badge: badge.id, echelon: "I" });
  assertValidSvg(svg, `badge:${badge.id}`);
  if (badge.id === "lo") {
    assert.ok(svg.includes(">MI<"), "badge lo must NOT erase base branch MI");
    assert.ok(svg.includes(">LO<"), "badge lo must render LO");
  }
  passed += 1;
}

// 3. 验证 XML 转义与危险字符
const escapedSvg = NatoSymbol.renderStandaloneSVG(
  { title: `<script>alert("x")</script> & 'y'`, desc: `A > B & C < D`, branch: "infantry" },
  { includeText: true }
);
assertValidSvg(escapedSvg, "xml-escaping");
assert.ok(!escapedSvg.includes("<script>"), "raw <script> must be escaped");
assert.ok(escapedSvg.includes("&lt;script&gt;"), "expected escaped &lt;script&gt;");
assert.ok(escapedSvg.includes("&amp;"), "expected escaped &amp;");
passed += 1;

// 4. 验证 ordnance 几何修正（对角线起点精确落在 r=9 的圆周上）
const ordSvg = NatoSymbol.renderStandaloneSVG({ branch: "ordnance" });
assertValidSvg(ordSvg, "ordnance");
assert.ok(ordSvg.includes("r=\"9\""), "ordnance circle radius should be 9");
assert.ok(ordSvg.includes("39.6") && ordSvg.includes("52.4"), "ordnance diagonal rays should start at 9 * sqrt(1/2) ~= 6.4 from center (46,50)");
passed += 1;

// 4b. 验证 CBRN / Sustainment / POL / Aircraft Maintenance 关键几何特征
const cbrnSvg = NatoSymbol.renderStandaloneSVG({ branch: "cbrn" });
assertValidSvg(cbrnSvg, "cbrn");
assert.ok(cbrnSvg.includes("<ellipse ") && cbrnSvg.includes("rotate(-28 ") && cbrnSvg.includes("rotate(28 "), "cbrn should render upper tilted oval retort bulbs");
assert.equal((cbrnSvg.match(/<ellipse /g) || []).length, 2, "cbrn should have 2 retort bulbs");

const sustSvg = NatoSymbol.renderStandaloneSVG({ branch: "sustainment" });
assertValidSvg(sustSvg, "sustainment");
assert.ok(sustSvg.includes("M 82,26 L 46,50 L 82,74"), "sustainment should render standard right-edge chevron (<)");
assert.ok(!sustSvg.includes(">CSS<"), "sustainment should not render legacy CSS text");

const polSvg = NatoSymbol.renderStandaloneSVG({ branch: "pol" });
assertValidSvg(polSvg, "pol");
assert.ok(polSvg.includes("Z") && polSvg.includes("<line x1=\"46\" y1=\"49\" x2=\"46\" y2=\"64\""), "pol should render closed inverted triangle with single vertical stem");

for (const branch of ["air-comm", "comm-repair", "rgr", "supply-transport", "ammunition", "food", "maintenance", "aircraft-maint"]) {
  const s = NatoSymbol.renderStandaloneSVG({ branch });
  assertValidSvg(s, `std:${branch}`);
}
passed += 1;

// 5. 验证所有拓扑预设及边界条件（空列、空编制、左挂 HQ、0/1 列、超长标题+stacks=5+towed+hqStaff+taskForce）
for (const [key, preset] of Object.entries(OrbatTopology.PRESETS)) {
  const res = OrbatTopology.renderOrbatSVG(preset.data, { forExport: true });
  assertValidSvg(res.svg, `preset:${key}`);
  assertNonNegativeCoords(res.layout, `preset:${key}`);
  assertNoNodeOverlap(res.layout, `preset:${key}`);
  passed += 1;
}

// 空列不崩溃
const withEmptyCol = OrbatTopology.createDefaultOrbat();
withEmptyCol.columns.push({ id: "col_empty", title: "空列", type: "commander", units: [] });
withEmptyCol.columns.push({ id: "col_empty_d", title: "空直属列", type: "direct", units: [] });
const emptyColRes = OrbatTopology.renderOrbatSVG(withEmptyCol, { forExport: true });
assertValidSvg(emptyColRes.svg, "empty-columns");
assertNonNegativeCoords(emptyColRes.layout, "empty-columns");
assertNoNodeOverlap(emptyColRes.layout, "empty-columns");
passed += 1;

// 左侧 HQ + 0 列
const leftHq0 = {
  root: { id: "root", title: "旅指挥部", branch: "hq", echelon: "X" },
  hqAttachment: { id: "hq", title: "参谋部", branch: "hq", echelon: "II", side: "left" },
  columns: []
};
const leftHq0Res = OrbatTopology.renderOrbatSVG(leftHq0, { forExport: true });
assertValidSvg(leftHq0Res.svg, "left-hq-0-col");
assertNonNegativeCoords(leftHq0Res.layout, "left-hq-0-col");
assertNoNodeOverlap(leftHq0Res.layout, "left-hq-0-col");
passed += 1;

// 左侧 HQ + 1 列
const leftHq1 = {
  root: { id: "root", title: "旅指挥部", branch: "armor", echelon: "X", hqStaff: true },
  hqAttachment: { id: "hq", title: "左侧参谋组名称较长测试", desc: "参谋与通信保障", branch: "hq-armor", echelon: "II", side: "left" },
  columns: [
    {
      id: "c1",
      title: "重装列",
      type: "commander",
      units: [
        { id: "u1", title: "超长名称第1重型装甲机械化合成营", desc: "Stacks 5 + Towed + TaskForce + Staff", branch: "artillery-ta-uav", mobility: "towed", echelon: "XXXXXX", taskForce: true, hqStaff: true, stacks: 5 },
        { id: "u2", title: "超长名称第2重型装甲机械化合成营", desc: "155mm 牵引榴弹炮 x 18", branch: "artillery", mobility: "towed", echelon: "II", stacks: 3 },
        { id: "u3", title: "第3侦察分队", desc: "LO + MI", branch: "mi", badge: "lo", echelon: "I" }
      ]
    },
    {
      id: "c2",
      title: "保障列",
      type: "direct",
      units: [
        { id: "u4", title: "联合后勤保障营", desc: "CSS", branch: "sustainment", echelon: "II", affiliation: "neutral" },
        { id: "u5", title: "假想敌机步营", desc: "预计部署", branch: "infantry", mobility: "tracked", echelon: "II", affiliation: "hostile", status: "anticipated" },
        { id: "u6", title: "未知目标单位", desc: "待确认", branch: "fixed-wing", echelon: "I", affiliation: "unknown" }
      ]
    }
  ]
};
const stressRes = OrbatTopology.renderOrbatSVG(leftHq1, { forExport: true, theme: "dark" });
assertValidSvg(stressRes.svg, "stress-layout");
assertNonNegativeCoords(stressRes.layout, "stress-layout");
assertNoNodeOverlap(stressRes.layout, "stress-layout");
passed += 1;

console.log(`ALL CHECKS PASSED (${passed} assertions). Branches tested: ${allBranches.length}.`);

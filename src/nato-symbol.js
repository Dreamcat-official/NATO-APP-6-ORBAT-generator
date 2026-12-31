/**
 * 北约 APP-6D / MIL-STD-2525D 兵牌矢量生成器
 * 零外部依赖、无 DOM 依赖，可在浏览器全局 (window.NatoSymbol) 与 Node.js (require) 中直接使用。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.NatoSymbol = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // 标准友军矩形框 3:2 比例及内部基准坐标
  const FRAME_WIDTH = 72;
  const FRAME_HEIGHT = 48;
  const STROKE_WIDTH = 2.4;
  const ORIGIN_X = 10;
  const ORIGIN_Y = 26;
  const CENTER_X = ORIGIN_X + FRAME_WIDTH / 2; // 46
  const CENTER_Y = ORIGIN_Y + FRAME_HEIGHT / 2; // 50
  const STACK_OFFSET = 5;
  const HQ_STAFF_HEIGHT = 22;
  const FONT_FAMILY = 'Arial, "Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif';

  // 常用战术底色矩阵（50 色）
  const TACTICAL_PALETTE = [
    "#1a3a6b", "#2c4d82", "#3b6bb3", "#4d84d6", "#5B8FF9", "#80B3FF", "#a3c8ff", "#0ea5e9", "#38bdf8", "#99D9EA",
    "#14532d", "#15803d", "#16a34a", "#22c55e", "#4ade80", "#538242", "#65a30d", "#84cc16", "#a3e635", "#bef264",
    "#78350f", "#92400e", "#b45309", "#d97706", "#f59e0b", "#fbbf24", "#fcd34d", "#E5B02B", "#fde047", "#fef08a",
    "#7f1d1d", "#991b1b", "#b91c1c", "#dc2626", "#ef4444", "#E52B2B", "#D66F11", "#ea580c", "#f97316", "#fb923c",
    "#0f172a", "#1e293b", "#334155", "#475569", "#64748b", "#94a3b8", "#cbd5e1", "#e2e8f0", "#f8fafc", "#FFFFFF"
  ];

  const AFFILIATION_OPTIONS = [
    { id: "friendly", name: "友军 (矩形)" },
    { id: "hostile", name: "敌军 (菱形)" },
    { id: "neutral", name: "中立 (正方形)" },
    { id: "unknown", name: "未知 (四叶形)" }
  ];

  const STATUS_OPTIONS = [
    { id: "present", name: "现役 (实线)" },
    { id: "anticipated", name: "预计 (虚线)" }
  ];

  const ECHELON_OPTIONS = [
    { id: "", name: "无" },
    { id: "Ø", name: "组 / 车组 (Ø)" },
    { id: "·", name: "班 (·)" },
    { id: "··", name: "分排 / 节 (··)" },
    { id: "···", name: "排 (···)" },
    { id: "I", name: "连 (I)" },
    { id: "II", name: "营 (II)" },
    { id: "III", name: "团 (III)" },
    { id: "X", name: "旅 (X)" },
    { id: "XX", name: "师 (XX)" },
    { id: "XXX", name: "军 (XXX)" },
    { id: "XXXX", name: "集团军 (XXXX)" },
    { id: "XXXXX", name: "集团军群 (XXXXX)" },
    { id: "XXXXXX", name: "战区 (XXXXXX)" }
  ];

  const MOBILITY_OPTIONS = [
    { id: "none", name: "默认 / 徒步" },
    { id: "motorized", name: "摩托化" },
    { id: "towed", name: "牵引式" },
    { id: "tracked", name: "履带式 / 机械化" },
    { id: "wheeled", name: "轮式机动" },
    { id: "armour-wheeled", name: "轮式装甲" },
    { id: "airborne", name: "伞降空降" },
    { id: "airmobile", name: "空中突击" },
    { id: "amphibious", name: "两栖" },
    { id: "arctic", name: "极地 / 雪地" },
    { id: "mountain", name: "山地" }
  ];

  const BADGE_OPTIONS = [
    { id: "none", name: "无" },
    { id: "cbt", name: "战斗 (CBT)" },
    { id: "lo", name: "联络 (LO)" },
    { id: "sof", name: "特战 (SOF)" },
    { id: "spt", name: "支援 (SPT)" },
    { id: "light", name: "轻型 (L)" },
    { id: "medium", name: "中型 (M)" },
    { id: "heavy", name: "重型 (H)" },
    { id: "suw", name: "反舰 (SUW)" },
    { id: "ta", name: "目标指示 (TA)" },
    { id: "fa", name: "战斗轰炸 (F/A)" },
    { id: "cargo", name: "运输 (C)" },
    { id: "patrol", name: "巡逻 (P)" },
    { id: "attack", name: "攻击 (A)" },
    { id: "utility", name: "通用 (U)" },
    { id: "recon", name: "侦察 (R)" },
    { id: "aslt", name: "突击 (ASLT)" }
  ];

  // 完整保留原有全部 branch id，便于旧 JSON 数据无损兼容
  const BRANCH_CATALOG = {
    hq: {
      name: "指挥与总部",
      items: [
        { id: "hq", name: "通用指挥所 (Headquarters)" },
        { id: "hq-service", name: "指挥与勤务部 (HQ & Service)" },
        { id: "hq-text", name: "司令部 (HQ)" },
        { id: "hq-staff", name: "旗杆指挥所" },
        { id: "hq-infantry", name: "步兵指挥所" },
        { id: "hq-armor", name: "装甲指挥所" },
        { id: "hq-artillery", name: "炮兵指挥所" }
      ]
    },
    joint: {
      name: "合成与联合力量",
      items: [
        { id: "unspecified-combined", name: "综合合成力量" },
        { id: "jtf", name: "联合特遣部队 (JTF)" },
        { id: "mtf", name: "海上特遣部队 (MTF)" },
        { id: "ltf", name: "陆上特遣部队 (LTF)" },
        { id: "atf", name: "空中特遣部队 (ATF)" },
        { id: "combined-mech", name: "合成机械化部队" },
        { id: "combined-airborne", name: "合成空降力量" },
        { id: "air-assault-force", name: "空中突击力量" },
        { id: "magtf", name: "海空陆战特遣队 (MAGTF)" },
        { id: "carrier-tf", name: "航母打击群" },
        { id: "amphib-tf", name: "两栖特遣群" }
      ]
    },
    infantry: {
      name: "步兵",
      items: [
        { id: "infantry", name: "步兵 (Infantry)" }
      ]
    },
    armor: {
      name: "装甲 / 骑兵",
      items: [
        { id: "armor", name: "装甲 / 坦克 (Armour)" },
        { id: "recon", name: "侦察 / 骑兵 (Recon)" }
      ]
    },
    artillery: {
      name: "炮兵",
      items: [
        { id: "artillery", name: "身管火炮 (Artillery)" },
        { id: "artillery-fo", name: "炮兵前沿观测 (FO)" },
        { id: "rocket", name: "火箭炮 (Rocket Artillery)" },
        { id: "mortar", name: "迫击炮 (Mortar)" },
        { id: "artillery-ta-uav", name: "目标指示与无人机" }
      ]
    },
    antitank: {
      name: "反坦克",
      items: [
        { id: "antitank", name: "反坦克 (Anti-Tank)" },
        { id: "antitank-missile", name: "反坦克导弹 (ATGM)" }
      ]
    },
    airdefense: {
      name: "防空与导弹",
      items: [
        { id: "air-defense", name: "野战防空 (Air Defence)" },
        { id: "air-defense-missile", name: "防空导弹 (AD Missile)" },
        { id: "ss-missile", name: "地对地导弹 (SSM)" },
        { id: "coastal-missile", name: "岸舰导弹 (Coastal Missile)" },
        { id: "tacp", name: "战术空管组 (TACP)" }
      ]
    },
    engineer: {
      name: "工程兵",
      items: [
        { id: "engineer", name: "基础工兵 (Engineer)" },
        { id: "engineer-armoured", name: "装甲工兵" },
        { id: "engineer-wheeled", name: "轮式工兵" },
        { id: "engineer-armour-wheeled", name: "轮式装甲工兵" },
        { id: "engineer-cbt", name: "战斗工兵 (CBT)" },
        { id: "engineer-cbt-tracked", name: "履带战斗工兵" },
        { id: "engineer-cbt-wheeled", name: "轮式战斗工兵" },
        { id: "engineer-spt", name: "工兵支援 (SPT)" },
        { id: "engineer-eod", name: "排爆 (EOD)" }
      ]
    },
    aviation: {
      name: "航空力量",
      items: [
        { id: "air-force", name: "综合航空 (Aviation)" },
        { id: "fixed-wing", name: "固定翼 (Fixed Wing)" },
        { id: "fighter", name: "战斗 / 攻击机 (F/A)" },
        { id: "cargo", name: "运输机 (C)" },
        { id: "patrol", name: "巡逻机 (P/LR)" },
        { id: "helicopters", name: "旋翼机 / 直升机" },
        { id: "attack-helo", name: "攻击直升机 (A)" },
        { id: "utility-helo", name: "通用直升机 (U)" },
        { id: "recon-helo", name: "侦察直升机 (R)" },
        { id: "aslt-helo", name: "突击直升机 (ASLT)" },
        { id: "uav", name: "无人机 (UAV)" }
      ]
    },
    support: {
      name: "战斗支援",
      items: [
        { id: "cs", name: "战斗支援 (CS)" },
        { id: "cbrn", name: "核生化防卫 (CBRN)" },
        { id: "mi", name: "军事情报 (MI)" },
        { id: "cis", name: "通信 (CIS)" },
        { id: "ew", name: "电子战 (EW)" },
        { id: "air-comm", name: "对空通信" },
        { id: "comm-repair", name: "通信维修" },
        { id: "cybr", name: "网络战 (CYBR)" },
        { id: "mp", name: "宪兵 (MP)" },
        { id: "sec", name: "安全部队 (SEC)" },
        { id: "rgr", name: "游骑兵 (RGR)" }
      ]
    },
    sustainment: {
      name: "后勤勤务",
      items: [
        { id: "sustainment", name: "勤务总标 (Sustainment)" },
        { id: "supply", name: "补给 (Supply)" },
        { id: "transportation", name: "运输 (Transportation)" },
        { id: "supply-transport", name: "运输与补给" },
        { id: "ammunition", name: "弹药 (Ammunition)" },
        { id: "pol", name: "油料 (POL)" },
        { id: "ordnance", name: "军械 (Ordnance)" },
        { id: "food", name: "给养 (Class I)" },
        { id: "maintenance", name: "装备维修 (Maintenance)" },
        { id: "aircraft-maint", name: "航空器维修" },
        { id: "medical", name: "卫勤医疗 (Medical)" }
      ]
    },
    sof: {
      name: "特种作战",
      items: [
        { id: "sof-hq", name: "特战总部 (SOF)" },
        { id: "sof-infantry", name: "特战步兵" },
        { id: "sof-recon", name: "特战侦察" },
        { id: "sof-aviation", name: "特战航空" },
        { id: "sof-boats", name: "特战舟艇" },
        { id: "sof-divers", name: "特战潜水" },
        { id: "sof-engineer", name: "特战工兵" },
        { id: "sof-snipers", name: "特战狙击" }
      ]
    }
  };

  // 用于内部 clipPath 的唯一 ID 计数器
  let clipIdCounter = 0;

  // XML 属性与文本转义，防止特殊字符破坏 SVG
  function escapeXml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // 校验颜色值，非法输入回退到默认色
  function sanitizeColor(color, fallback) {
    if (typeof color !== "string") return fallback;
    const trimmed = color.trim();
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) return trimmed;
    if (/^(rgb|rgba|hsl|hsla)\([^)]+\)$/i.test(trimmed)) return trimmed;
    if (/^[a-zA-Z]{3,20}$/.test(trimmed)) return trimmed;
    return fallback;
  }

  // 根据兵种 ID 反查一级分类 ID
  function findCategoryByBranch(branchId) {
    const keys = Object.keys(BRANCH_CATALOG);
    for (let i = 0; i < keys.length; i++) {
      const cat = keys[i];
      if (BRANCH_CATALOG[cat].items.some((item) => item.id === branchId)) {
        return cat;
      }
    }
    return "infantry";
  }

  // 规范化单位数据，兼容旧字段 modifier
  function normalizeUnit(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const validAffiliation = AFFILIATION_OPTIONS.some((a) => a.id === src.affiliation)
      ? src.affiliation
      : "friendly";
    const validStatus = STATUS_OPTIONS.some((s) => s.id === src.status)
      ? src.status
      : "present";
    const mobilityRaw = src.mobility !== undefined ? src.mobility : src.modifier;
    const validMobility = MOBILITY_OPTIONS.some((m) => m.id === mobilityRaw)
      ? mobilityRaw
      : "none";
    const validBadge = BADGE_OPTIONS.some((b) => b.id === src.badge) ? src.badge : "none";
    const validEchelon = ECHELON_OPTIONS.some((e) => e.id === src.echelon) ? src.echelon : "";
    const branch = typeof src.branch === "string" && src.branch.trim() !== "" ? src.branch.trim() : "infantry";
    const stacksNum = parseInt(src.stacks, 10);
    const stacks = Number.isFinite(stacksNum) ? Math.max(1, Math.min(5, stacksNum)) : 1;

    return {
      id: typeof src.id === "string" && src.id.trim() !== "" ? src.id.trim() : "unit",
      title: typeof src.title === "string" ? src.title : "",
      desc: typeof src.desc === "string" ? src.desc : "",
      color: sanitizeColor(src.color, "#5B8FF9"),
      affiliation: validAffiliation,
      status: validStatus,
      branch,
      mobility: validMobility,
      badge: validBadge,
      echelon: validEchelon,
      taskForce: !!src.taskForce,
      hqStaff: src.hqStaff !== undefined ? !!src.hqStaff : branch === "hq-staff",
      stacks,
      side: src.side === "left" ? "left" : (src.side === "right" ? "right" : undefined)
    };
  }

  // 估算中英文混排文本渲染宽度（不依赖 DOM measureText）
  function estimateTextWidth(text, fontSize) {
    if (!text) return 0;
    const fs = fontSize || 13;
    let width = 0;
    const s = String(text);
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code > 0x7f) {
        width += fs * 1.02;
      } else if (code >= 65 && code <= 90) {
        width += fs * 0.68;
      } else if (code === 32 || code === 105 || code === 108 || code === 46) {
        width += fs * 0.34;
      } else {
        width += fs * 0.56;
      }
    }
    return Math.ceil(width);
  }

  // 返回不同阵营外框的几何定义
  function getFrameGeometry(affiliation, dx, dy) {
    const ox = ORIGIN_X + dx;
    const oy = ORIGIN_Y + dy;
    const cx = CENTER_X + dx;
    const cy = CENTER_Y + dy;

    if (affiliation === "hostile") {
      // 敌军菱形外框
      const hw = 34;
      const hh = 28;
      const d = `M ${cx},${cy - hh} L ${cx + hw},${cy} L ${cx},${cy + hh} L ${cx - hw},${cy} Z`;
      return {
        type: "hostile",
        tag: "path",
        d,
        left: cx - hw,
        right: cx + hw,
        top: cy - hh,
        bottom: cy + hh,
        staffX: cx - hw,
        staffStartY: cy,
        innerScale: 0.72
      };
    }

    if (affiliation === "neutral") {
      // 中立正方形外框
      const s = 50;
      const left = cx - s / 2;
      const top = cy - s / 2;
      const d = `M ${left},${top} H ${left + s} V ${top + s} H ${left} Z`;
      return {
        type: "neutral",
        tag: "rect",
        x: left,
        y: top,
        width: s,
        height: s,
        d,
        left,
        right: left + s,
        top,
        bottom: top + s,
        staffX: left,
        staffStartY: top + s,
        innerScale: 0.84
      };
    }

    if (affiliation === "unknown") {
      // 未知四叶形外框
      const r = 21;
      const d =
        `M ${cx - r},${cy - r * 0.5} ` +
        `A ${r * 0.8},${r * 0.72} 0 0,1 ${cx + r},${cy - r * 0.5} ` +
        `A ${r * 0.72},${r * 0.8} 0 0,1 ${cx + r},${cy + r * 0.5} ` +
        `A ${r * 0.8},${r * 0.72} 0 0,1 ${cx - r},${cy + r * 0.5} ` +
        `A ${r * 0.72},${r * 0.8} 0 0,1 ${cx - r},${cy - r * 0.5} Z`;
      return {
        type: "unknown",
        tag: "path",
        d,
        left: cx - 35,
        right: cx + 35,
        top: cy - 30,
        bottom: cy + 30,
        staffX: cx - 24,
        staffStartY: cy + 16,
        innerScale: 0.76
      };
    }

    // 默认友军 3:2 矩形
    return {
      type: "friendly",
      tag: "rect",
      x: ox,
      y: oy,
      width: FRAME_WIDTH,
      height: FRAME_HEIGHT,
      d: `M ${ox},${oy} H ${ox + FRAME_WIDTH} V ${oy + FRAME_HEIGHT} H ${ox} Z`,
      left: ox,
      right: ox + FRAME_WIDTH,
      top: oy,
      bottom: oy + FRAME_HEIGHT,
      staffX: ox,
      staffStartY: oy + FRAME_HEIGHT,
      innerScale: 1
    };
  }

  // 绘制纯矢量梯队标记并返回精确宽高，供任务支队括号与布局引擎使用
  function renderEchelonVector(echelon, frameTop, stroke) {
    if (!echelon) {
      return { markup: "", width: 0, height: 0, topY: frameTop, bottomY: frameTop };
    }

    const markB = frameTop - 4;
    const lineH = 11;
    const markT = markB - lineH;
    const dotY = markB - 5;
    const dotR = 2.7;
    const sw = STROKE_WIDTH;

    // 辅助函数：绘制居中排列的 X
    const drawXs = (count) => {
      const size = count >= 5 ? 4.0 : 4.6;
      const step = count >= 6 ? 9.5 : (count >= 5 ? 10.5 : 11.5);
      const startX = CENTER_X - ((count - 1) * step) / 2;
      const cyX = markB - 5.2;
      let s = "";
      for (let i = 0; i < count; i++) {
        const x = startX + i * step;
        s += `<line x1="${(x - size).toFixed(1)}" y1="${(cyX - size).toFixed(1)}" x2="${(x + size).toFixed(1)}" y2="${(cyX + size).toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square" />`;
        s += `<line x1="${(x - size).toFixed(1)}" y1="${(cyX + size).toFixed(1)}" x2="${(x + size).toFixed(1)}" y2="${(cyX - size).toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square" />`;
      }
      const totalW = (count - 1) * step + size * 2;
      return { markup: s, width: totalW, height: size * 2 + 2, topY: cyX - size - 1, bottomY: markB };
    };

    // 辅助函数：绘制居中排列的竖线
    const drawBars = (count) => {
      const step = 7;
      const startX = CENTER_X - ((count - 1) * step) / 2;
      let s = "";
      for (let i = 0; i < count; i++) {
        const x = startX + i * step;
        s += `<line x1="${x.toFixed(1)}" y1="${markB}" x2="${x.toFixed(1)}" y2="${markT}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square" />`;
      }
      return { markup: s, width: (count - 1) * step + sw, height: lineH, topY: markT, bottomY: markB };
    };

    // 辅助函数：绘制居中排列的实心圆点
    const drawDots = (count) => {
      const step = 8.5;
      const startX = CENTER_X - ((count - 1) * step) / 2;
      let s = "";
      for (let i = 0; i < count; i++) {
        const x = startX + i * step;
        s += `<circle cx="${x.toFixed(1)}" cy="${dotY}" r="${dotR}" fill="${stroke}" />`;
      }
      return { markup: s, width: (count - 1) * step + dotR * 2, height: dotR * 2 + 2, topY: dotY - dotR - 1, bottomY: dotY + dotR + 1 };
    };

    if (echelon === "Ø") {
      const r = 4.2;
      const cyO = markB - 5;
      const m =
        `<circle cx="${CENTER_X}" cy="${cyO}" r="${r}" fill="none" stroke="${stroke}" stroke-width="2" />` +
        `<line x1="${CENTER_X - 5.5}" y1="${cyO + 5.5}" x2="${CENTER_X + 5.5}" y2="${cyO - 5.5}" stroke="${stroke}" stroke-width="2" stroke-linecap="round" />`;
      return { markup: m, width: 12, height: 12, topY: cyO - 5.5, bottomY: cyO + 5.5 };
    }
    if (echelon === "·") return drawDots(1);
    if (echelon === "··") return drawDots(2);
    if (echelon === "···") return drawDots(3);
    if (echelon === "I") return drawBars(1);
    if (echelon === "II") return drawBars(2);
    if (echelon === "III") return drawBars(3);
    if (echelon === "X") return drawXs(1);
    if (echelon === "XX") return drawXs(2);
    if (echelon === "XXX") return drawXs(3);
    if (echelon === "XXXX") return drawXs(4);
    if (echelon === "XXXXX") return drawXs(5);
    if (echelon === "XXXXXX") return drawXs(6);

    return { markup: "", width: 0, height: 0, topY: frameTop, bottomY: frameTop };
  }

  // 计算单位渲染包围盒与连线锚点（供拓扑排版引擎无碰撞计算）
  function getUnitMetrics(rawUnit) {
    const unit = normalizeUnit(rawUnit);
    const frame = getFrameGeometry(unit.affiliation, 0, 0);
    const stackExtra = (unit.stacks - 1) * STACK_OFFSET;

    let visualTopY = frame.top;
    if (unit.echelon) {
      const ech = renderEchelonVector(unit.echelon, frame.top, "#000000");
      visualTopY = Math.min(visualTopY, ech.topY);
    }
    if (unit.taskForce) {
      const tfTop = unit.echelon ? visualTopY - 4 : frame.top - 12;
      visualTopY = Math.min(visualTopY, tfTop);
    }

    let visualBottomY = frame.bottom + stackExtra;
    if (unit.mobility === "towed") {
      // Field R 牵引轮轴置于外框正下方
      visualBottomY = Math.max(visualBottomY, frame.bottom + 10.5);
    }
    if (unit.hqStaff) {
      visualBottomY = Math.max(visualBottomY, frame.staffStartY + HQ_STAFF_HEIGHT);
    }

    const textX = Math.max(frame.right, ORIGIN_X + FRAME_WIDTH) + stackExtra + 14;
    const titleW = estimateTextWidth(unit.title, 13);
    const descW = estimateTextWidth(unit.desc, 11);
    const hasText = unit.title.length > 0 || unit.desc.length > 0;
    const maxTextW = Math.max(titleW, descW);
    const contentRightX = hasText ? textX + maxTextW : frame.right + stackExtra;

    return {
      frameLeftX: frame.left,
      frameRightX: frame.right + stackExtra,
      frameTopY: frame.top,
      frameBottomY: frame.bottom + stackExtra,
      centerX: CENTER_X,
      centerY: CENTER_Y,
      visualTopY,
      visualBottomY,
      connectorBottomY: Math.max(frame.bottom + stackExtra, unit.mobility === "towed" ? frame.bottom + 10 : frame.bottom + stackExtra),
      textX,
      contentLeftX: frame.left,
      contentRightX,
      totalWidth: contentRightX - frame.left,
      totalHeight: visualBottomY - visualTopY
    };
  }

  // 根据附加标识判定所在扇区
  const SECTOR1_BADGES = {
    cbt: "CBT",
    lo: "LO",
    sof: "SOF",
    spt: "SPT",
    suw: "SUW",
    ta: "TA",
    fa: "F/A",
    cargo: "C",
    patrol: "P",
    attack: "A",
    utility: "U",
    recon: "R",
    aslt: "ASLT"
  };

  const SECTOR2_BADGES = {
    light: "L",
    medium: "M",
    heavy: "H"
  };

  // 哪些兵种已经自带了特定的 Sector 1 文字，避免重复叠加
  const BUILTIN_SECTOR1_TEXT = {
    "coastal-missile": "SUW",
    "engineer-cbt": "CBT",
    "engineer-cbt-tracked": "CBT",
    "engineer-cbt-wheeled": "CBT",
    "engineer-spt": "SPT",
    "engineer-eod": "EOD",
    "fighter": "F/A",
    "cargo": "C",
    "patrol": "P",
    "attack-helo": "A",
    "utility-helo": "U",
    "recon-helo": "R",
    "aslt-helo": "ASLT",
    "sof-infantry": "SOF",
    "sof-recon": "SOF",
    "sof-aviation": "SOF",
    "sof-boats": "SOF",
    "sof-divers": "SOF",
    "sof-engineer": "SOF",
    "sof-snipers": "SOF"
  };

  // 纯文字居中兵种（存在顶部/底部修饰时自动微调垂直位置）
  const CENTER_TEXT_BRANCHES = new Set([
    "hq-text", "jtf", "mtf", "ltf", "atf", "tacp",
    "cs", "mi", "ew", "cybr", "mp", "sec", "sof-hq"
  ]);

  // 内置自带底部元素的兵种（影响 tracked 与文字避让）
  const BUILTIN_SECTOR2_BRANCHES = new Set([
    "engineer-wheeled",
    "engineer-armour-wheeled",
    "engineer-cbt-tracked",
    "engineer-cbt-wheeled",
    "patrol",
    "rgr",
    "artillery-ta-uav"
  ]);

  // 辅助绘制：立式导弹（哥特式尖拱）
  function drawMissile(cx, topY, bottomY, fill, stroke) {
    const bodyTop = topY + 7;
    return (
      `<path d="M ${cx - 4},${bottomY} V ${bodyTop} ` +
      `Q ${cx - 4},${topY} ${cx},${topY} ` +
      `Q ${cx + 4},${topY} ${cx + 4},${bodyTop} V ${bottomY} ` +
      `M ${cx},${topY} V ${bottomY}" ` +
      `fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round" />`
    );
  }

  // 辅助绘制：三柱工兵桥
  function drawEngineerBridge(cx, topY, bottomY, halfW, stroke, sw) {
    const w = sw || STROKE_WIDTH;
    return (
      `<path d="M ${cx - halfW},${bottomY} V ${topY} H ${cx + halfW} V ${bottomY} ` +
      `M ${cx},${topY} V ${bottomY}" ` +
      `fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="square" stroke-linejoin="miter" />`
    );
  }

  // 辅助绘制：固定翼镂空双半圆螺旋桨（APP-6D 标准空心轮廓）
  function drawFixedWingIcon(cx, cy, stroke) {
    return (
      `<path d="M ${cx},${cy} L ${cx - 11},${cy - 6} A 6,6 0 0,0 ${cx - 11},${cy + 6} Z" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" />` +
      `<path d="M ${cx},${cy} L ${cx + 11},${cy - 6} A 6,6 0 0,1 ${cx + 11},${cy + 6} Z" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" />`
    );
  }

  // 辅助绘制：旋翼机实心蝴蝶结
  function drawRotaryWingIcon(cx, cy, halfW, halfH, stroke, haloFill) {
    const hw = halfW || 15;
    const hh = halfH || 6;
    const halo = haloFill
      ? `<polygon points="${cx - hw},${cy - hh} ${cx + hw},${cy + hh} ${cx + hw},${cy - hh} ${cx - hw},${cy + hh}" fill="${haloFill}" stroke="${haloFill}" stroke-width="2.6" stroke-linejoin="round" />`
      : "";
    return `${halo}<polygon points="${cx - hw},${cy - hh} ${cx + hw},${cy + hh} ${cx + hw},${cy - hh} ${cx - hw},${cy + hh}" fill="${stroke}" />`;
  }

  // 辅助绘制：四叶航空螺旋桨标（陆航 / 空军 / 航空器维修）
  function drawAviationClover(cx, cy, armLen, tipR, stroke) {
    const a = Number(armLen);
    const r = Number(tipR);
    return (
      `<path d="M ${cx},${cy} L ${cx - r},${cy - a} A ${r},${r} 0 0,1 ${cx + r},${cy - a} Z" fill="${stroke}" />` +
      `<path d="M ${cx},${cy} L ${cx - r},${cy + a} A ${r},${r} 0 0,0 ${cx + r},${cy + a} Z" fill="${stroke}" />` +
      `<path d="M ${cx},${cy} L ${cx - a},${cy - r} A ${r},${r} 0 0,0 ${cx - a},${cy + r} Z" fill="${stroke}" />` +
      `<path d="M ${cx},${cy} L ${cx + a},${cy - r} A ${r},${r} 0 0,1 ${cx + a},${cy + r} Z" fill="${stroke}" />`
    );
  }

  // 辅助绘制：三轮圆点（轮式机动）
  function drawWheels(cx, wy, spacing, radius, stroke) {
    const sw = radius <= 2.6 ? 1.6 : 1.9;
    return (
      `<circle cx="${cx - spacing}" cy="${wy}" r="${radius}" fill="none" stroke="${stroke}" stroke-width="${sw}" />` +
      `<circle cx="${cx}" cy="${wy}" r="${radius}" fill="none" stroke="${stroke}" stroke-width="${sw}" />` +
      `<circle cx="${cx + spacing}" cy="${wy}" r="${radius}" fill="none" stroke="${stroke}" stroke-width="${sw}" />`
    );
  }

  // 辅助绘制：居中双头开口扳手（装备维修）
  function drawWrench(cx, cy, halfSpan, r, stroke, sw) {
    const w = sw || STROKE_WIDTH;
    const inner = halfSpan - r;
    return (
      `<path d="M ${cx - halfSpan},${cy - r} A ${r},${r} 0 0,1 ${cx - halfSpan},${cy + r} ` +
      `M ${cx - inner},${cy} H ${cx + inner} ` +
      `M ${cx + halfSpan},${cy - r} A ${r},${r} 0 0,0 ${cx + halfSpan},${cy + r}" ` +
      `fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" />`
    );
  }

  // 辅助绘制：居中文字标签
  function drawLabel(text, x, y, fontSize, stroke, anchor) {
    return `<text x="${x}" y="${y}" font-size="${fontSize}" font-weight="900" fill="${stroke}" text-anchor="${anchor || "middle"}" dominant-baseline="central" font-family="${escapeXml(FONT_FAMILY)}">${escapeXml(text)}</text>`;
  }

  // 辅助绘制：标准装甲胶囊圆角框
  function drawArmorOval(cx, cy, w, h, stroke) {
    return `<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
  }

  // 生成单个兵牌的 SVG 内部标记（可用于独立 SVG 或拓扑图中的 <g transform>）
  function renderSymbolMarkup(rawUnit, options) {
    const opts = options && typeof options === "object" ? options : {};
    const theme = opts.theme === "dark" ? "dark" : "light";
    const isDark = theme === "dark";
    const includeText = opts.includeText !== false;

    const unit = normalizeUnit(rawUnit);
    const ox = ORIGIN_X;
    const oy = ORIGIN_Y;
    const cx = CENTER_X;
    const cy = CENTER_Y;
    const W = FRAME_WIDTH;
    const H = FRAME_HEIGHT;

    let fill = unit.color;
    if (isDark && (fill.toLowerCase() === "#ffffff" || fill.toLowerCase() === "#fff")) {
      fill = "#161D2F";
    }
    const stroke = isDark ? "#FFFFFF" : "#000000";
    const textMain = isDark ? "#FFFFFF" : "#000000";
    const textSub = isDark ? "#94a3b8" : "#64748b";
    const dashAttr = unit.status === "anticipated" ? ` stroke-dasharray="5,3"` : "";

    const mob = unit.mobility;
    const branch = unit.branch;
    const badge = unit.badge;

    // 1. 叠牌与主外框
    let frames = "";
    for (let i = unit.stacks - 1; i >= 0; i--) {
      const f = getFrameGeometry(unit.affiliation, i * STACK_OFFSET, i * STACK_OFFSET);
      if (f.tag === "rect") {
        frames += `<rect x="${f.x}" y="${f.y}" width="${f.width}" height="${f.height}" fill="${fill}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}"${dashAttr} />`;
      } else {
        frames += `<path d="${f.d}" fill="${fill}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}"${dashAttr} />`;
      }
    }

    const frontFrame = getFrameGeometry(unit.affiliation, 0, 0);
    clipIdCounter += 1;
    const clipId = `nato-clip-${clipIdCounter}-${Math.random().toString(36).slice(2, 6)}`;
    const defs = `<defs><clipPath id="${clipId}"><path d="${frontFrame.d}" /></clipPath></defs>`;

    // 2. 判定 Sector 1 / Sector 2 是否已有内容，用于垂直避让
    const s1BadgeText = SECTOR1_BADGES[badge] && BUILTIN_SECTOR1_TEXT[branch] !== SECTOR1_BADGES[badge]
      ? SECTOR1_BADGES[badge]
      : "";
    const s2BadgeText = SECTOR2_BADGES[badge] || "";
    const hasSector1 = !!s1BadgeText || !!BUILTIN_SECTOR1_TEXT[branch];
    const hasSector2Mobility =
      mob === "wheeled" ||
      mob === "armour-wheeled" ||
      mob === "airborne" ||
      mob === "airmobile" ||
      mob === "arctic" ||
      mob === "mountain";
    const hasSector2 = !!s2BadgeText || hasSector2Mobility || BUILTIN_SECTOR2_BRANCHES.has(branch);

    // 居中文字兵种垂直偏移（避免与顶部/底部修饰冲突）
    let textCY = cy;
    if (CENTER_TEXT_BRANCHES.has(branch)) {
      if (hasSector1 && !hasSector2) textCY = cy + 4;
      else if (!hasSector1 && hasSector2) textCY = cy - 4;
    }

    // 3. 区分全框贯通线条（clippedFull）与居中缩放图标（inner）
    let fullLines = "";
    let inner = "";

    // 摩托化贯穿竖线（APP-6D 全框竖线）
    if (mob === "motorized") {
      fullLines += `<line x1="${cx}" y1="${oy}" x2="${cx}" y2="${oy + H}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
    }

    // 履带/装甲胶囊圈（hq-armor 与 combined-mech 单独精确绘制）
    const autoTracked =
      mob === "tracked" ||
      mob === "armour-wheeled" ||
      branch === "armor" ||
      branch === "engineer-armoured" ||
      branch === "engineer-armour-wheeled";

    if (autoTracked && branch !== "hq-armor" && branch !== "combined-mech") {
      const hasBottomStuff =
        mob === "wheeled" ||
        mob === "armour-wheeled" ||
        branch === "engineer-armour-wheeled" ||
        mob === "airborne" ||
        mob === "airmobile" ||
        mob === "arctic" ||
        mob === "mountain" ||
        !!s2BadgeText;
      const ovalW = 46;
      const ovalH = hasBottomStuff ? 19 : 23;
      const ovalY = hasBottomStuff ? (cy - 4) : (hasSector1 ? cy + 2 : cy);
      inner += drawArmorOval(cx, ovalY, ovalW, ovalH, stroke);
    }

    // 4. 各兵种主图标绘制（均按北约 APP-6D 比例校对）
    if (branch === "hq" || branch === "hq-infantry" || branch === "hq-armor" || branch === "hq-artillery") {
      const hqBarY = oy + 12;
      fullLines += `<line x1="${ox}" y1="${hqBarY}" x2="${ox + W}" y2="${hqBarY}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
      if (branch === "hq-infantry") {
        fullLines +=
          `<line x1="${ox}" y1="${hqBarY}" x2="${ox + W}" y2="${oy + H}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
          `<line x1="${ox}" y1="${oy + H}" x2="${ox + W}" y2="${hqBarY}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
      } else if (branch === "hq-armor") {
        // 装甲胶囊严格位于 HQ 顶横线下方，互不相交
        inner += drawArmorOval(cx, oy + 30, 42, 19, stroke);
      } else if (branch === "hq-artillery") {
        inner += `<circle cx="${cx}" cy="${oy + 30}" r="5.5" fill="${stroke}" />`;
      }
    } else if (branch === "hq-service") {
      fullLines +=
        `<line x1="${ox}" y1="${oy + 12}" x2="${ox + W}" y2="${oy + 12}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${ox}" y1="${oy + H - 12}" x2="${ox + W}" y2="${oy + H - 12}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
    } else if (branch === "hq-text") {
      inner += drawLabel("HQ", cx, textCY, 17, stroke);
    } else if (branch === "hq-staff" || branch === "unspecified-combined") {
      // 空白框架（hq-staff 默认带左侧旗杆）
    } else if (branch === "jtf") {
      inner += drawLabel("JTF", cx, textCY, 15, stroke);
    } else if (branch === "mtf") {
      inner += drawLabel("MTF", cx, textCY, 15, stroke);
    } else if (branch === "ltf") {
      inner += drawLabel("LTF", cx, textCY, 15, stroke);
    } else if (branch === "atf") {
      inner += drawLabel("ATF", cx, textCY, 15, stroke);
    } else if (branch === "combined-mech") {
      // 合成机械化：精确计算内接交叉线端点，贴合装甲椭圆内壁
      const ovalW = 48;
      const ovalH = 24;
      const rx = ovalW / 2;
      const ry = ovalH / 2;
      const t = 0.78;
      const xOff = Math.round(rx * t * 10) / 10;
      const yOff = Math.round(ry * Math.sqrt(1 - t * t) * 10) / 10;
      inner += drawArmorOval(cx, cy, ovalW, ovalH, stroke);
      inner +=
        `<line x1="${cx - xOff}" y1="${cy - yOff}" x2="${cx + xOff}" y2="${cy + yOff}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${cx - xOff}" y1="${cy + yOff}" x2="${cx + xOff}" y2="${cy - yOff}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
    } else if (branch === "combined-airborne") {
      inner += `<path d="M ${cx - 19},${cy + 4} Q ${cx - 9.5},${cy - 6} ${cx},${cy + 1} Q ${cx + 9.5},${cy - 6} ${cx + 19},${cy + 4}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" />`;
    } else if (branch === "air-assault-force") {
      fullLines +=
        `<line x1="${ox}" y1="${oy}" x2="${ox + W}" y2="${oy + H}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${ox}" y1="${oy + H}" x2="${ox + W}" y2="${oy}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<path d="M ${ox},${oy + H - 10} H ${cx - 7} L ${cx},${oy + H - 3} L ${cx + 7},${oy + H - 10} H ${ox + W}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" />`;
    } else if (branch === "magtf") {
      fullLines +=
        `<line x1="${ox}" y1="${oy}" x2="${ox + W}" y2="${oy + H}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${ox}" y1="${oy + H}" x2="${ox + W}" y2="${oy}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<path d="M ${ox},${oy + H - 5} q 6,-5 12,0 t 12,0 t 12,0 t 12,0 t 12,0 t 12,0" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" />`;
      inner += drawRotaryWingIcon(cx, cy - 3, 12, 5, stroke, fill);
    } else if (branch === "carrier-tf") {
      inner +=
        `<path d="M ${cx - 18},${oy + H - 6} V ${cy - 2} L ${cx - 11},${oy + 10}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" />` +
        `<path d="M ${cx + 18},${oy + H - 6} V ${cy - 2} L ${cx + 11},${oy + 10}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" />` +
        `<polygon points="${cx - 7},${oy + 14} ${cx + 7},${oy + 14} ${cx},${oy + 29}" fill="${stroke}" />` +
        `<rect x="${cx - 6}" y="${oy + 8}" width="4" height="6" fill="${stroke}" />`;
    } else if (branch === "amphib-tf") {
      inner +=
        `<path d="M ${cx - 18},${oy + H - 6} V ${cy - 2} L ${cx - 11},${oy + 10}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" />` +
        `<path d="M ${cx + 18},${oy + H - 6} V ${cy - 2} L ${cx + 11},${oy + 10}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" />` +
        `<polygon points="${cx - 3},${oy + 11} ${cx + 3},${oy + 11} ${cx + 3},${oy + 21} ${cx + 8},${oy + 21} ${cx},${oy + 30} ${cx - 8},${oy + 21} ${cx - 3},${oy + 21}" fill="${stroke}" />` +
        `<line x1="${cx}" y1="${oy + 34}" x2="${cx + 13}" y2="${oy + 34}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linecap="square" />`;
    } else if (branch === "infantry") {
      fullLines +=
        `<line x1="${ox}" y1="${oy}" x2="${ox + W}" y2="${oy + H}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${ox}" y1="${oy + H}" x2="${ox + W}" y2="${oy}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
    } else if (branch === "recon") {
      fullLines += `<line x1="${ox}" y1="${oy + H}" x2="${ox + W}" y2="${oy}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
    } else if (branch === "artillery") {
      inner += `<circle cx="${cx}" cy="${hasSector2 ? cy - 2 : cy}" r="6" fill="${stroke}" />`;
    } else if (branch === "artillery-fo") {
      fullLines += `<line x1="${ox}" y1="${oy + H}" x2="${ox + W}" y2="${oy}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
      inner += `<circle cx="${cx}" cy="${cy}" r="6" fill="${stroke}" />`;
    } else if (branch === "artillery-ta-uav") {
      // 上部左侧雷达弧+电波，中部炮兵实心点，下部无人机三角翼，三层分离不重叠
      inner +=
        `<path d="M ${cx - 19},${oy + 7} Q ${cx - 15},${oy + 15} ${cx - 8},${oy + 17}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" />` +
        `<polyline points="${cx - 15},${oy + 14} ${cx - 11},${oy + 9} ${cx - 12},${oy + 13} ${cx - 7},${oy + 8}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="miter" />` +
        `<circle cx="${cx}" cy="${cy - 2}" r="4.8" fill="${stroke}" />` +
        `<polygon points="${cx - 12},${oy + 35} ${cx},${oy + 39} ${cx + 12},${oy + 35} ${cx},${oy + 44}" fill="${stroke}" />`;
    } else if (branch === "rocket") {
      inner +=
        `<circle cx="${cx}" cy="${cy + 7}" r="5" fill="${stroke}" />` +
        `<polyline points="${cx - 8},${cy - 1} ${cx},${cy - 7} ${cx + 8},${cy - 1}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" stroke-linecap="round" />` +
        `<polyline points="${cx - 8},${cy - 8} ${cx},${cy - 14} ${cx + 8},${cy - 8}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" stroke-linecap="round" />`;
    } else if (branch === "mortar") {
      inner +=
        `<circle cx="${cx}" cy="${oy + 36}" r="4.5" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${cx}" y1="${oy + 31.5}" x2="${cx}" y2="${oy + 10}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<polyline points="${cx - 5},${oy + 16} ${cx},${oy + 10} ${cx + 5},${oy + 16}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="miter" />`;
    } else if (branch === "antitank") {
      fullLines += `<polyline points="${ox},${oy + H} ${cx},${oy} ${ox + W},${oy + H}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" />`;
    } else if (branch === "antitank-missile") {
      fullLines += `<polyline points="${ox},${oy + H} ${cx},${oy} ${ox + W},${oy + H}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" />`;
      inner += drawMissile(cx, oy + 14, oy + H, fill, stroke);
    } else if (branch === "air-defense") {
      fullLines += `<path d="M ${ox},${oy + H} Q ${cx},${oy + H - 34} ${ox + W},${oy + H}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
    } else if (branch === "air-defense-missile") {
      fullLines += `<path d="M ${ox},${oy + H} Q ${cx},${oy + H - 34} ${ox + W},${oy + H}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
      inner += drawMissile(cx, oy + 12, oy + H, fill, stroke);
    } else if (branch === "ss-missile") {
      inner += drawMissile(cx, oy + 10, oy + H, fill, stroke);
    } else if (branch === "coastal-missile") {
      inner += drawLabel("SUW", cx, oy + 9, 8.5, stroke);
      inner += drawMissile(cx, oy + 17, oy + H, fill, stroke);
    } else if (branch === "tacp") {
      inner += drawLabel("TACP", cx, textCY, 12.5, stroke);
    } else if (branch === "engineer") {
      inner += drawEngineerBridge(cx, cy - 6, cy + 7, 17, stroke, STROKE_WIDTH);
    } else if (branch === "engineer-armoured") {
      inner += drawEngineerBridge(cx, cy - 5, cy + 6, 13, stroke, 2.2);
    } else if (branch === "engineer-wheeled") {
      inner += drawEngineerBridge(cx, oy + 16, oy + 31, 16, stroke, STROKE_WIDTH);
      inner += drawWheels(cx, oy + H - 7, 14, 2.8, stroke);
    } else if (branch === "engineer-armour-wheeled") {
      inner += drawEngineerBridge(cx, oy + 16, oy + 28, 12, stroke, 2.1);
      inner += drawWheels(cx, oy + H - 7, 14, 2.8, stroke);
    } else if (branch === "engineer-cbt") {
      inner += drawLabel("CBT", cx, oy + 10, 10, stroke);
      inner += drawEngineerBridge(cx, oy + 21, oy + 36, 16, stroke, STROKE_WIDTH);
    } else if (branch === "engineer-cbt-tracked") {
      inner += drawLabel("CBT", cx, oy + 9, 9.5, stroke);
      inner += drawEngineerBridge(cx, oy + 18, oy + 31, 14, stroke, 2.1);
      inner += `<rect x="${cx - 12}" y="${oy + 35}" width="24" height="7" rx="3.5" fill="none" stroke="${stroke}" stroke-width="1.8" />`;
    } else if (branch === "engineer-cbt-wheeled") {
      inner += drawLabel("CBT", cx, oy + 9, 9.5, stroke);
      inner += drawEngineerBridge(cx, oy + 18, oy + 31, 14, stroke, 2.1);
      inner += drawWheels(cx, oy + 39, 10, 2.5, stroke);
    } else if (branch === "engineer-spt") {
      inner += drawLabel("SPT", cx, oy + 10, 10, stroke);
      inner += drawEngineerBridge(cx, oy + 21, oy + 36, 16, stroke, STROKE_WIDTH);
    } else if (branch === "engineer-eod") {
      inner += drawLabel("EOD", cx, oy + 10, 9.5, stroke);
      inner += drawEngineerBridge(cx, oy + 21, oy + 36, 16, stroke, STROKE_WIDTH);
    } else if (branch === "air-force") {
      inner += drawAviationClover(cx, cy, 7.5, 3.0, stroke);
    } else if (branch === "fixed-wing" || branch === "fighter" || branch === "cargo" || branch === "patrol") {
      if (branch === "fighter") inner += drawLabel("F/A", cx, oy + 10, 9.5, stroke);
      if (branch === "cargo") inner += drawLabel("C", cx, oy + 10, 10, stroke);
      if (branch === "patrol") {
        inner += drawLabel("P", cx, oy + 9, 9.5, stroke);
        inner += drawLabel("LR", cx, oy + H - 8, 8.5, stroke);
      }
      inner += drawFixedWingIcon(cx, cy, stroke);
    } else if (
      branch === "helicopters" ||
      branch === "attack-helo" ||
      branch === "utility-helo" ||
      branch === "recon-helo" ||
      branch === "aslt-helo"
    ) {
      if (branch === "attack-helo") inner += drawLabel("A", cx, oy + 10, 10, stroke);
      if (branch === "utility-helo") inner += drawLabel("U", cx, oy + 10, 10, stroke);
      if (branch === "recon-helo") inner += drawLabel("R", cx, oy + 10, 10, stroke);
      if (branch === "aslt-helo") inner += drawLabel("ASLT", cx, oy + 10, 8.8, stroke);
      inner += drawRotaryWingIcon(cx, cy + (branch === "helicopters" ? 0 : 2), 15, 6, stroke);
    } else if (branch === "uav") {
      inner += `<polygon points="${cx - 16},${cy - 6} ${cx},${cy + 1} ${cx + 16},${cy - 6} ${cx},${cy + 9}" fill="${stroke}" />`;
    } else if (branch === "cs") {
      inner += drawLabel("CS", cx, textCY, 14, stroke);
    } else if (branch === "cbrn") {
      // 标准 APP-6 交叉曲颈烧瓶：斜置实心椭球位于上方两侧，曲颈向内下方交叉延伸
      inner +=
        `<path d="M ${cx - 10.5},${cy - 5.5} Q ${cx - 1.5},${cy - 2.5} ${cx + 8},${cy + 12}" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" />` +
        `<path d="M ${cx + 10.5},${cy - 5.5} Q ${cx + 1.5},${cy - 2.5} ${cx - 8},${cy + 12}" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" />` +
        `<ellipse cx="${cx - 11}" cy="${cy - 6.5}" rx="5.6" ry="3.3" transform="rotate(-28 ${cx - 11} ${cy - 6.5})" fill="${stroke}" />` +
        `<ellipse cx="${cx + 11}" cy="${cy - 6.5}" rx="5.6" ry="3.3" transform="rotate(28 ${cx + 11} ${cy - 6.5})" fill="${stroke}" />`;
    } else if (branch === "mi") {
      inner += drawLabel("MI", cx, textCY, 14, stroke);
    } else if (branch === "cis") {
      fullLines += `<path d="M ${ox},${oy} L ${cx},${cy + 5} V ${cy - 5} L ${ox + W},${oy + H}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" />`;
    } else if (branch === "ew") {
      inner += drawLabel("EW", cx, textCY, 14, stroke);
    } else if (branch === "air-comm") {
      fullLines += `<path d="M ${ox},${oy} L ${cx},${cy + 5} V ${cy - 5} L ${ox + W},${oy + H}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" />`;
      inner += drawRotaryWingIcon(cx, oy + 8, 8.5, 3.8, stroke, fill);
      inner += `<line x1="${cx}" y1="${oy + 3.5}" x2="${cx}" y2="${oy + 12.5}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" />`;
    } else if (branch === "comm-repair") {
      fullLines += `<path d="M ${ox},${oy} L ${cx},${cy + 5} V ${cy - 5} L ${ox + W},${oy + H}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" />`;
      inner += drawWrench(cx, oy + 8, 9.5, 3, stroke, 1.8);
    } else if (branch === "cybr") {
      inner += drawLabel("CYBR", cx, textCY, 11.5, stroke);
    } else if (branch === "mp") {
      inner += drawLabel("MP", cx, textCY, 14, stroke);
    } else if (branch === "sec") {
      inner += drawLabel("SEC", cx, textCY, 13, stroke);
    } else if (branch === "rgr") {
      inner += drawLabel("RGR", cx, cy - 5, 13.5, stroke);
      inner += `<path d="M ${cx - 8},${oy + H - 13} C ${cx - 12},${oy + H - 13} ${cx - 12},${oy + H - 8} ${cx - 7},${oy + H - 8} L ${cx + 7},${oy + H - 8} C ${cx + 12},${oy + H - 8} ${cx + 12},${oy + H - 13} ${cx + 8},${oy + H - 13}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" />`;
    } else if (branch === "sustainment") {
      // 标准右侧开口折角 (<) 勤务总标
      fullLines += `<path d="M ${ox + W},${oy} L ${cx},${cy} L ${ox + W},${oy + H}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" />`;
    } else if (branch === "supply") {
      fullLines += `<line x1="${ox}" y1="${oy + H - 10}" x2="${ox + W}" y2="${oy + H - 10}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
    } else if (branch === "transportation") {
      const r = 11;
      const d = Math.round(r * Math.SQRT1_2 * 10) / 10;
      inner +=
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="${stroke}" stroke-width="1.7" />` +
        `<line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}" stroke="${stroke}" stroke-width="1.7" />` +
        `<line x1="${cx - d}" y1="${cy - d}" x2="${cx + d}" y2="${cy + d}" stroke="${stroke}" stroke-width="1.7" />` +
        `<line x1="${cx - d}" y1="${cy + d}" x2="${cx + d}" y2="${cy - d}" stroke="${stroke}" stroke-width="1.7" />`;
    } else if (branch === "supply-transport") {
      const r = 9.5;
      const wy = oy + 19;
      const d = Math.round(r * Math.SQRT1_2 * 10) / 10;
      fullLines += `<line x1="${ox}" y1="${oy + H - 10}" x2="${ox + W}" y2="${oy + H - 10}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
      inner +=
        `<circle cx="${cx}" cy="${wy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${cx - r}" y1="${wy}" x2="${cx + r}" y2="${wy}" stroke="${stroke}" stroke-width="1.6" />` +
        `<line x1="${cx}" y1="${wy - r}" x2="${cx}" y2="${wy + r}" stroke="${stroke}" stroke-width="1.6" />` +
        `<line x1="${cx - d}" y1="${wy - d}" x2="${cx + d}" y2="${wy + d}" stroke="${stroke}" stroke-width="1.6" />` +
        `<line x1="${cx - d}" y1="${wy + d}" x2="${cx + d}" y2="${wy - d}" stroke="${stroke}" stroke-width="1.6" />`;
    } else if (branch === "ammunition") {
      // 细长立式炮弹轮廓
      inner +=
        `<path d="M ${cx - 5},${oy + H - 10} V ${oy + 21} Q ${cx - 5},${oy + 12} ${cx},${oy + 10} Q ${cx + 5},${oy + 12} ${cx + 5},${oy + 21} V ${oy + H - 10} Z" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH - 0.2}" stroke-linejoin="round" />` +
        `<line x1="${cx - 9}" y1="${oy + H - 10}" x2="${cx + 9}" y2="${oy + H - 10}" stroke="${stroke}" stroke-width="${STROKE_WIDTH - 0.2}" stroke-linecap="square" />`;
    } else if (branch === "pol") {
      // 标准倒三角漏斗 + 单竖直管柄
      inner +=
        `<path d="M ${cx - 8},${oy + 11} H ${cx + 8} L ${cx},${oy + 23} Z" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="miter" />` +
        `<line x1="${cx}" y1="${oy + 23}" x2="${cx}" y2="${oy + H - 10}" stroke="${stroke}" stroke-width="2.1" stroke-linecap="square" />`;
    } else if (branch === "ordnance") {
      // 空心圆 (r=9) + 精确贴合圆周的四条短斜线
      const r = 9;
      const len = 4;
      const p1 = Math.round(r * Math.SQRT1_2 * 10) / 10;
      const p2 = Math.round((r + len) * Math.SQRT1_2 * 10) / 10;
      inner +=
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH - 0.2}" />` +
        `<line x1="${cx - p1}" y1="${cy - p1}" x2="${cx - p2}" y2="${cy - p2}" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" />` +
        `<line x1="${cx + p1}" y1="${cy - p1}" x2="${cx + p2}" y2="${cy - p2}" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" />` +
        `<line x1="${cx - p1}" y1="${cy + p1}" x2="${cx - p2}" y2="${cy + p2}" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" />` +
        `<line x1="${cx + p1}" y1="${cy + p1}" x2="${cx + p2}" y2="${cy + p2}" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" />`;
    } else if (branch === "food") {
      // 右侧约 90° 开口扇形（±45°）
      inner += `<path d="M ${cx},${cy} L ${cx + 7.8},${cy - 7.8} A 11,11 0 1,0 ${cx + 7.8},${cy + 7.8} Z" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH - 0.2}" stroke-linejoin="miter" />`;
    } else if (branch === "maintenance") {
      inner += drawWrench(cx, cy, 19, 6, stroke, 2.2);
    } else if (branch === "aircraft-maint") {
      inner += drawWrench(cx, oy + 8, 9.5, 3, stroke, 1.8);
      inner += drawAviationClover(cx, cy + 5.5, 6.2, 2.5, stroke);
    } else if (branch === "medical") {
      fullLines +=
        `<line x1="${ox}" y1="${cy}" x2="${ox + W}" y2="${cy}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${cx}" y1="${oy}" x2="${cx}" y2="${oy + H}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
    } else if (branch === "sof-hq") {
      inner += drawLabel("SOF", cx, textCY, 14, stroke);
    } else if (branch === "sof-infantry") {
      fullLines +=
        `<line x1="${ox}" y1="${oy}" x2="${ox + W}" y2="${oy + H}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />` +
        `<line x1="${ox}" y1="${oy + H}" x2="${ox + W}" y2="${oy}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
      inner += drawLabel("SOF", cx, oy + 9, 9.5, stroke);
    } else if (branch === "sof-recon") {
      fullLines += `<line x1="${ox}" y1="${oy + H}" x2="${ox + W}" y2="${oy}" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" />`;
      inner += drawLabel("SOF", cx, oy + 10, 10, stroke);
    } else if (branch === "sof-aviation") {
      inner += drawLabel("SOF", cx, oy + 9, 9.5, stroke);
      inner += drawAviationClover(cx, cy + 6.5, 6.4, 2.6, stroke);
    } else if (branch === "sof-boats") {
      // 标准小艇船体轮廓
      inner += drawLabel("SOF", cx, oy + 10, 10, stroke);
      inner +=
        `<path d="M ${cx - 14},${cy + 4} H ${cx + 12} L ${cx + 16},${cy + 4} L ${cx + 11},${cy + 12} H ${cx - 11} Z" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" />` +
        `<path d="M ${cx - 6},${cy + 4} V ${cy - 1} H ${cx + 3} L ${cx + 6},${cy + 4}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round" />`;
    } else if (branch === "sof-divers") {
      inner += drawLabel("SOF", cx, oy + 10, 10, stroke);
      inner +=
        `<circle cx="${cx}" cy="${cy + 7}" r="6" fill="none" stroke="${stroke}" stroke-width="2" />` +
        `<line x1="${cx - 4.2}" y1="${cy + 2.8}" x2="${cx + 4.2}" y2="${cy + 11.2}" stroke="${stroke}" stroke-width="1.8" />` +
        `<line x1="${cx + 4.2}" y1="${cy + 2.8}" x2="${cx - 4.2}" y2="${cy + 11.2}" stroke="${stroke}" stroke-width="1.8" />`;
    } else if (branch === "sof-engineer") {
      inner += drawLabel("SOF", cx, oy + 10, 10, stroke);
      inner += drawEngineerBridge(cx, oy + 21, oy + 36, 16, stroke, STROKE_WIDTH);
    } else if (branch === "sof-snipers") {
      // 十字准星 + SOF
      inner +=
        `<line x1="${cx - 10}" y1="${oy + 10}" x2="${cx - 3}" y2="${oy + 10}" stroke="${stroke}" stroke-width="2" />` +
        `<line x1="${cx + 3}" y1="${oy + 10}" x2="${cx + 10}" y2="${oy + 10}" stroke="${stroke}" stroke-width="2" />` +
        `<line x1="${cx}" y1="${oy + 5}" x2="${cx}" y2="${oy + 15}" stroke="${stroke}" stroke-width="2" />` +
        drawLabel("SOF", cx, cy + 7, 11, stroke);
    }

    // 5. 机动方式修饰（towed 放在外框底外 Field R，其余在框内扇区）
    let modInside = "";
    let modOutside = "";

    if (mob === "towed") {
      const wy = frontFrame.bottom + 6;
      modOutside =
        `<line x1="${cx - 11}" y1="${wy}" x2="${cx + 11}" y2="${wy}" stroke="${stroke}" stroke-width="2" />` +
        `<circle cx="${cx - 14.5}" cy="${wy}" r="3.4" fill="${fill}" stroke="${stroke}" stroke-width="2" />` +
        `<circle cx="${cx + 14.5}" cy="${wy}" r="3.4" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
    } else if (mob === "wheeled" || mob === "armour-wheeled") {
      modInside = drawWheels(cx, oy + H - 6.5, 14, 2.9, stroke);
    } else if (mob === "airborne") {
      modInside = `<path d="M ${cx - 18},${oy + H - 5} Q ${cx - 9},${oy + H - 15} ${cx},${oy + H - 8} Q ${cx + 9},${oy + H - 15} ${cx + 18},${oy + H - 5}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" />`;
    } else if (mob === "airmobile") {
      // 标准 APP-6D 空中突击：底部下凹海鸥翼
      modInside = `<path d="M ${cx - 16},${oy + H - 12} H ${cx - 6} L ${cx},${oy + H - 4} L ${cx + 6},${oy + H - 12} H ${cx + 16}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" stroke-linecap="round" />`;
    } else if (mob === "amphibious") {
      const isCenterWave = branch === "infantry" || branch === "unspecified-combined";
      const wy = isCenterWave ? cy : (oy + H - 8);
      fullLines += `<path d="M ${ox},${wy} q 6,-3.5 12,0 t 12,0 t 12,0 t 12,0 t 12,0 t 12,0" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" />`;
    } else if (mob === "arctic") {
      modInside = `<path d="M ${cx - 12},${oy + H - 11} C ${cx - 17},${oy + H - 11} ${cx - 17},${oy + H - 5} ${cx - 11},${oy + H - 5} L ${cx + 11},${oy + H - 5} C ${cx + 17},${oy + H - 5} ${cx + 17},${oy + H - 11} ${cx + 12},${oy + H - 11}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" />`;
    } else if (mob === "mountain") {
      // 标准 APP-6D 山地实心三角
      modInside = `<polygon points="${cx - 11},${oy + H - 3} ${cx},${oy + H - 13} ${cx + 11},${oy + H - 3}" fill="${stroke}" />`;
    }

    // 6. 附加标识（不再清除原兵种图标，支持全部 16 个有效值）
    let bdgSvg = "";
    if (s1BadgeText) {
      const fs = s1BadgeText.length >= 4 ? 8.8 : 9.8;
      bdgSvg += drawLabel(s1BadgeText, cx, oy + 9, fs, stroke);
    }
    if (s2BadgeText) {
      bdgSvg += drawLabel(s2BadgeText, cx, oy + H - 8.5, 10.5, stroke);
    }

    // 7. 司令部旗杆（从左边框底角向下延伸）
    const staffSvg = unit.hqStaff
      ? `<line x1="${frontFrame.staffX}" y1="${frontFrame.staffStartY}" x2="${frontFrame.staffX}" y2="${frontFrame.staffStartY + HQ_STAFF_HEIGHT}" stroke="${stroke}" stroke-width="${STROKE_WIDTH * 1.25}" stroke-linecap="square" />`
      : "";

    // 8. 梯队与任务支队框（纯矢量梯队）
    const echObj = renderEchelonVector(unit.echelon, frontFrame.top, stroke);
    let echMarkup = echObj.markup;
    if (unit.taskForce) {
      const halfW = Math.max(11, Math.ceil(echObj.width / 2) + 5);
      const tfBottom = frontFrame.top - 2;
      const tfTop = unit.echelon ? echObj.topY - 4 : frontFrame.top - 12;
      echMarkup += `<path d="M ${cx - halfW},${tfBottom} V ${tfTop} H ${cx + halfW} V ${tfBottom}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linejoin="miter" />`;
    }

    // 非矩形外框对内部图标做等比缩放居中，防止溢出外框
    const innerAll = `${inner}${modInside}${bdgSvg}`;
    const scaledInner =
      frontFrame.innerScale < 1 && innerAll
        ? `<g transform="translate(${cx},${cy}) scale(${frontFrame.innerScale}) translate(${-cx},${-cy})">${innerAll}</g>`
        : innerAll;

    const clippedContent = `<g clip-path="url(#${clipId})">${fullLines}${scaledInner}</g>`;

    // 9. 右侧单位标题与说明文字
    let textGroup = "";
    if (includeText && (unit.title || unit.desc)) {
      const tx = Math.max(frontFrame.right, ox + W) + (unit.stacks - 1) * STACK_OFFSET + 14;
      textGroup =
        `<text x="${tx}" y="${cy - 5}" font-size="13" font-weight="700" fill="${textMain}" dominant-baseline="central" font-family="${escapeXml(FONT_FAMILY)}">${escapeXml(unit.title)}</text>` +
        `<text x="${tx}" y="${cy + 12}" font-size="11" font-weight="400" fill="${textSub}" dominant-baseline="central" font-family="${escapeXml(FONT_FAMILY)}">${escapeXml(unit.desc)}</text>`;
    }

    return `${defs}${frames}${staffSvg}${clippedContent}${modOutside}${echMarkup}${textGroup}`;
  }

  // 生成单个独立可保存/渲染的完整 SVG 字符串
  function renderStandaloneSVG(rawUnit, options) {
    const opts = options && typeof options === "object" ? options : {};
    const padding = Number.isFinite(opts.padding) ? opts.padding : 12;
    const includeText = opts.includeText !== undefined ? !!opts.includeText : false;
    const unit = normalizeUnit(rawUnit);
    const metrics = getUnitMetrics(includeText ? unit : Object.assign({}, unit, { title: "", desc: "" }));

    const minX = Math.floor(metrics.contentLeftX - padding);
    const minY = Math.floor(metrics.visualTopY - padding);
    const width = Math.ceil((metrics.contentRightX - metrics.contentLeftX) + padding * 2);
    const height = Math.ceil((metrics.visualBottomY - metrics.visualTopY) + padding * 2);
    const bgRect = opts.includeBackground
      ? `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${opts.theme === "dark" ? "#090d16" : "#f8fafc"}" />`
      : "";
    const markup = renderSymbolMarkup(unit, Object.assign({}, opts, { includeText }));

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}">${bgRect}${markup}</svg>`;
  }

  function getCatalog() {
    return {
      branches: BRANCH_CATALOG,
      echelons: ECHELON_OPTIONS,
      mobilities: MOBILITY_OPTIONS,
      badges: BADGE_OPTIONS,
      affiliations: AFFILIATION_OPTIONS,
      statuses: STATUS_OPTIONS,
      palette: TACTICAL_PALETTE
    };
  }

  return {
    FRAME_WIDTH,
    FRAME_HEIGHT,
    STROKE_WIDTH,
    ORIGIN_X,
    ORIGIN_Y,
    CENTER_X,
    CENTER_Y,
    STACK_OFFSET,
    HQ_STAFF_HEIGHT,
    TACTICAL_PALETTE,
    AFFILIATION_OPTIONS,
    STATUS_OPTIONS,
    ECHELON_OPTIONS,
    MOBILITY_OPTIONS,
    BADGE_OPTIONS,
    BRANCH_CATALOG,
    escapeXml,
    normalizeUnit,
    findCategoryByBranch,
    estimateTextWidth,
    getUnitMetrics,
    renderSymbolMarkup,
    renderStandaloneSVG,
    getCatalog
  };
});

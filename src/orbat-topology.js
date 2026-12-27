/**
 * 编制牌（ORBAT）拓扑图布局与 SVG 生成器
 * 仅依赖 NatoSymbol，无 DOM 依赖，可在浏览器全局 (window.OrbatTopology) 与 Node.js (require) 中直接使用。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./nato-symbol.js"));
  } else {
    root.OrbatTopology = factory(root.NatoSymbol);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (NatoSymbol) {
  "use strict";

  const SUB_INDENT = 18;
  const MIN_CARD_WIDTH = 240;
  const MIN_ROW_STEP = 76;
  const TRUNK_GAP = 42;
  const BUS_DROP = 34;
  const BREATHING_GAP = 6;
  const HQ_SIDE_GAP = 44;

  // 默认预设模板
  const PRESETS = {
    combinedBrigade: {
      label: "合成机甲旅",
      data: {
        root: {
          id: "root",
          title: "通用第一合成机甲旅",
          desc: "旅指挥部",
          color: "#5B8FF9",
          branch: "armor",
          echelon: "X"
        },
        hqAttachment: {
          id: "hq",
          title: "旅总部 (HQ)",
          desc: "旅直属参谋组",
          color: "#5B8FF9",
          branch: "hq",
          echelon: "II",
          side: "right"
        },
        columns: [
          {
            id: "col_1",
            title: "坦克营",
            type: "commander",
            units: [
              { id: "u_1", title: "第1主战坦克营", desc: "主战坦克 x 31", color: "#5B8FF9", branch: "armor", echelon: "II" },
              { id: "u_2", title: "第2主战坦克营", desc: "主战坦克 x 31", color: "#5B8FF9", branch: "armor", echelon: "II" },
              { id: "u_3", title: "第3主战坦克营", desc: "主战坦克 x 31", color: "#5B8FF9", branch: "armor", echelon: "II" }
            ]
          },
          {
            id: "col_2",
            title: "机步营",
            type: "commander",
            units: [
              { id: "u_4", title: "第1机械化步兵营", desc: "履带步战车 x 31", color: "#5B8FF9", branch: "infantry", mobility: "tracked", echelon: "II" },
              { id: "u_5", title: "第2机械化步兵营", desc: "履带步战车 x 31", color: "#5B8FF9", branch: "infantry", mobility: "tracked", echelon: "II" }
            ]
          },
          {
            id: "col_3",
            title: "炮兵营",
            type: "commander",
            units: [
              { id: "u_6", title: "第1自行加榴炮营", desc: "155mm 自行火炮 x 18", color: "#5B8FF9", branch: "artillery", mobility: "tracked", echelon: "II" },
              { id: "u_7", title: "第2自行加榴炮营", desc: "155mm 自行火炮 x 18", color: "#5B8FF9", branch: "artillery", mobility: "tracked", echelon: "II" }
            ]
          },
          {
            id: "col_direct",
            title: "旅直属分队",
            type: "direct",
            units: [
              { id: "u_8", title: "战斗勤务支援营", desc: "旅综合后勤", color: "#5B8FF9", branch: "sustainment", echelon: "II" },
              { id: "u_9", title: "装甲侦察连", desc: "装甲侦察车", color: "#5B8FF9", branch: "recon", echelon: "I" },
              { id: "u_10", title: "野战防空连", desc: "近程低空防空", color: "#5B8FF9", branch: "air-defense", echelon: "I" },
              { id: "u_11", title: "战斗工兵连", desc: "破障与架桥", color: "#5B8FF9", branch: "engineer", badge: "cbt", echelon: "I" },
              { id: "u_12", title: "战术通信连", desc: "多路战术通信", color: "#5B8FF9", branch: "cis", echelon: "I" },
              { id: "u_13", title: "情报联络连", desc: "情报与联络", color: "#5B8FF9", branch: "mi", badge: "lo", echelon: "I" },
              { id: "u_14", title: "核生化防卫连", desc: "侦检与洗消", color: "#5B8FF9", branch: "cbrn", echelon: "I" }
            ]
          }
        ]
      }
    },
    airAssaultBtg: {
      label: "空突营级战斗群",
      data: {
        root: {
          id: "root",
          title: "第1空中突击营战斗群",
          desc: "任务支队指挥部",
          color: "#5B8FF9",
          branch: "infantry",
          mobility: "airmobile",
          echelon: "II",
          taskForce: true
        },
        hqAttachment: {
          id: "hq",
          title: "战斗群参谋部",
          desc: "联合指挥组",
          color: "#5B8FF9",
          branch: "hq",
          echelon: "I",
          side: "left"
        },
        columns: [
          {
            id: "col_maneuver",
            title: "突击步兵连",
            type: "commander",
            units: [
              { id: "aa_1", title: "第1空中突击连", desc: "轻型突击步兵", color: "#5B8FF9", branch: "infantry", mobility: "airmobile", echelon: "I" },
              { id: "aa_2", title: "第2空中突击连", desc: "轻型突击步兵", color: "#5B8FF9", branch: "infantry", mobility: "airmobile", echelon: "I" },
              { id: "aa_3", title: "反坦克导弹排", desc: "便携式反坦克导弹", color: "#5B8FF9", branch: "antitank-missile", echelon: "···" }
            ]
          },
          {
            id: "col_aviation",
            title: "航空支援",
            type: "commander",
            units: [
              { id: "aa_4", title: "通用直升机分队", desc: "机降输送", color: "#5B8FF9", branch: "utility-helo", echelon: "I" },
              { id: "aa_5", title: "武装直升机分队", desc: "近距火力支援", color: "#5B8FF9", branch: "attack-helo", echelon: "···" }
            ]
          },
          {
            id: "col_support",
            title: "直属保障",
            type: "direct",
            units: [
              { id: "aa_6", title: "迫击炮连", desc: "81mm / 120mm 迫击炮", color: "#5B8FF9", branch: "mortar", mobility: "towed", echelon: "I" },
              { id: "aa_7", title: "战术空管组", desc: "对空引导", color: "#5B8FF9", branch: "tacp", echelon: "·" },
              { id: "aa_8", title: "后勤补给排", desc: "弹药与油料补给", color: "#5B8FF9", branch: "supply", echelon: "···" }
            ]
          }
        ]
      }
    },
    empty: {
      label: "空白编制",
      data: {
        root: {
          id: "root",
          title: "新部队指挥部",
          desc: "",
          color: "#5B8FF9",
          branch: "hq",
          echelon: "X"
        },
        hqAttachment: null,
        columns: []
      }
    }
  };

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultOrbat() {
    return cloneData(PRESETS.combinedBrigade.data);
  }

  function createEmptyOrbat() {
    return cloneData(PRESETS.empty.data);
  }

  // 规范化整棵编制树数据，确保缺失字段不会导致渲染异常
  function normalizeOrbatData(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const rootUnit = NatoSymbol.normalizeUnit(
      Object.assign({ id: "root", title: "未命名指挥部", desc: "", branch: "hq", echelon: "X" }, src.root || {})
    );
    delete rootUnit.side;

    let hqAttachment = null;
    if (src.hqAttachment && typeof src.hqAttachment === "object") {
      hqAttachment = NatoSymbol.normalizeUnit(
        Object.assign({ id: "hq", title: "总部 (HQ)", desc: "", branch: "hq", echelon: "II", side: "right" }, src.hqAttachment)
      );
      hqAttachment.side = src.hqAttachment.side === "left" ? "left" : "right";
    }

    const rawCols = Array.isArray(src.columns) ? src.columns : [];
    const columns = rawCols.map((col, cIdx) => {
      const c = col && typeof col === "object" ? col : {};
      const rawUnits = Array.isArray(c.units) ? c.units : [];
      return {
        id: typeof c.id === "string" && c.id.trim() !== "" ? c.id.trim() : `col_${cIdx + 1}`,
        title: typeof c.title === "string" ? c.title : `第 ${cIdx + 1} 列`,
        type: c.type === "direct" ? "direct" : "commander",
        units: rawUnits.map((u, uIdx) => {
          const nu = NatoSymbol.normalizeUnit(
            Object.assign({ id: `u_${cIdx + 1}_${uIdx + 1}`, title: "未命名单位" }, u || {})
          );
          delete nu.side;
          return nu;
        })
      };
    });

    return {
      root: rootUnit,
      hqAttachment,
      columns
    };
  }

  // 核心无碰撞布局求解器：按实际兵牌尺寸和文字宽度动态计算列宽与行高
  function computeLayout(rawData, options) {
    const opts = options && typeof options === "object" ? options : {};
    const colGap = Number.isFinite(opts.colGap) ? Math.max(12, opts.colGap) : 54;
    const rowGap = Number.isFinite(opts.rowGap) ? Math.max(10, opts.rowGap) : 32;
    const padding = Number.isFinite(opts.padding) ? Math.max(16, opts.padding) : 40;

    const data = normalizeOrbatData(rawData);
    const rootMetrics = NatoSymbol.getUnitMetrics(data.root);
    const hqMetrics = data.hqAttachment ? NatoSymbol.getUnitMetrics(data.hqAttachment) : null;

    // 1. 计算每一列的真实宽度与横坐标
    const colLayouts = [];
    let cursorX = 0;

    data.columns.forEach((col, cIdx) => {
      const unitMetrics = col.units.map((u) => NatoSymbol.getUnitMetrics(u));
      let colWidth = MIN_CARD_WIDTH;
      unitMetrics.forEach((m, uIdx) => {
        const isIndented = col.type === "direct" || uIdx > 0;
        const needed = m.contentRightX + (isIndented ? SUB_INDENT : 0);
        if (needed > colWidth) colWidth = needed;
      });
      // 确保空列也有基本宽度但不会影响非空列连线
      const x = cursorX;
      const cx = x + NatoSymbol.CENTER_X;
      const busX = x + NatoSymbol.ORIGIN_X;
      colLayouts.push({
        colIndex: cIdx,
        col,
        type: col.type,
        x,
        cx,
        busX,
        width: colWidth,
        unitMetrics,
        units: []
      });
      cursorX += colWidth + colGap;
    });

    // 2. 计算根节点中轴（对齐所有非空列的外侧锚点中心）
    const activeCols = colLayouts.filter((cl) => cl.col.units.length > 0);
    let trunkX;
    if (activeCols.length > 0) {
      const firstAnchor = activeCols[0].type === "direct" ? activeCols[0].busX : activeCols[0].cx;
      const lastAnchor =
        activeCols[activeCols.length - 1].type === "direct"
          ? activeCols[activeCols.length - 1].busX
          : activeCols[activeCols.length - 1].cx;
      trunkX = (firstAnchor + lastAnchor) / 2;
    } else {
      trunkX = rootMetrics.centerX;
    }

    const rootX = trunkX - NatoSymbol.CENTER_X;
    const rootY = 0;
    const rootBottomY = rootY + Math.max(rootMetrics.connectorBottomY, rootMetrics.visualBottomY);

    // 3. 计算总部侧挂节点 (HQ Attachment)
    let hqPlacement = null;
    if (data.hqAttachment && hqMetrics) {
      const isLeft = data.hqAttachment.side === "left";
      const hqWidth = Math.max(hqMetrics.contentRightX, MIN_CARD_WIDTH * 0.85);
      const hqX = isLeft ? (trunkX - HQ_SIDE_GAP - hqWidth) : (trunkX + HQ_SIDE_GAP);
      const hqAttachJuncY = rootBottomY + 26;
      // 预留呼吸断口，使侧挂连线不碰梯队或任务支队框
      const hqY = hqAttachJuncY + 14 - (hqMetrics.visualTopY - BREATHING_GAP);
      hqPlacement = {
        type: "hqAttachment",
        colIndex: null,
        unitIndex: null,
        unit: data.hqAttachment,
        metrics: hqMetrics,
        x: hqX,
        y: hqY,
        cx: hqX + NatoSymbol.CENTER_X,
        isLeft,
        attachJuncY: hqAttachJuncY,
        visualTopY: hqY + hqMetrics.visualTopY,
        visualBottomY: hqY + hqMetrics.visualBottomY
      };
    }

    // 4. 计算主横向大梁 Y 与列起点 Y
    const busY = hqPlacement
      ? Math.max(hqPlacement.visualBottomY, rootBottomY + TRUNK_GAP) + TRUNK_GAP
      : rootBottomY + TRUNK_GAP;
    const colStartY = busY + BUS_DROP;

    // 5. 生成连线与节点原始坐标（未平移前可能包含负坐标，下一步统一平移至正象限）
    const lines = [];
    const nodes = [];

    const rootPlacement = {
      type: "root",
      colIndex: null,
      unitIndex: null,
      unit: data.root,
      metrics: rootMetrics,
      x: rootX,
      y: rootY,
      cx: trunkX,
      visualTopY: rootY + rootMetrics.visualTopY,
      visualBottomY: rootY + rootMetrics.visualBottomY
    };
    nodes.push(rootPlacement);

    // 主干垂线（仅当存在侧挂总部或非空列时绘制）
    if (hqPlacement || activeCols.length > 0) {
      const trunkEndY = activeCols.length > 0 ? busY : hqPlacement.attachJuncY;
      lines.push({ x1: trunkX, y1: rootY + rootMetrics.frameBottomY, x2: trunkX, y2: trunkEndY });
    }

    if (hqPlacement) {
      nodes.push(hqPlacement);
      lines.push({ x1: trunkX, y1: hqPlacement.attachJuncY, x2: hqPlacement.cx, y2: hqPlacement.attachJuncY });
      lines.push({
        x1: hqPlacement.cx,
        y1: hqPlacement.attachJuncY,
        x2: hqPlacement.cx,
        y2: hqPlacement.visualTopY - BREATHING_GAP
      });
    }

    let minBusX = trunkX;
    let maxBusX = trunkX;

    activeCols.forEach((cl) => {
      const units = cl.col.units;
      const uMetrics = cl.unitMetrics;
      const isCommander = cl.type === "commander";

      if (isCommander) {
        minBusX = Math.min(minBusX, cl.cx);
        maxBusX = Math.max(maxBusX, cl.cx);

        // 主官卡片（无缩进）
        const m0 = uMetrics[0];
        const u0TopAbs = colStartY;
        const u0Y = u0TopAbs - (m0.visualTopY - BREATHING_GAP);
        lines.push({ x1: cl.cx, y1: busY, x2: cl.cx, y2: u0Y + m0.visualTopY - BREATHING_GAP });

        const u0Placement = {
          type: "column",
          colIndex: cl.colIndex,
          unitIndex: 0,
          unit: units[0],
          metrics: m0,
          x: cl.x,
          y: u0Y,
          cx: cl.cx,
          visualTopY: u0Y + m0.visualTopY,
          visualBottomY: u0Y + m0.visualBottomY
        };
        cl.units.push(u0Placement);
        nodes.push(u0Placement);

        // 下属分队：左侧直垂母线从主官卡片左下角笔直向下，每张卡片向右缩进 SUB_INDENT
        if (units.length > 1) {
          let prevBottomY = u0Placement.visualBottomY;
          let lastCenterY = u0Y + m0.centerY;

          for (let uIdx = 1; uIdx < units.length; uIdx++) {
            const m = uMetrics[uIdx];
            const minNextY = cl.units[uIdx - 1].y + MIN_ROW_STEP + rowGap;
            const uy = Math.max(prevBottomY + rowGap - m.visualTopY, minNextY);
            const subX = cl.x + SUB_INDENT;
            const subBoxLeft = subX + m.frameLeftX;
            const centerY = uy + m.centerY;

            lines.push({ x1: cl.busX, y1: centerY, x2: subBoxLeft, y2: centerY });

            const placement = {
              type: "column",
              colIndex: cl.colIndex,
              unitIndex: uIdx,
              unit: units[uIdx],
              metrics: m,
              x: subX,
              y: uy,
              cx: subX + NatoSymbol.CENTER_X,
              visualTopY: uy + m.visualTopY,
              visualBottomY: uy + m.visualBottomY
            };
            cl.units.push(placement);
            nodes.push(placement);

            prevBottomY = placement.visualBottomY;
            lastCenterY = centerY;
          }

          lines.push({
            x1: cl.busX,
            y1: u0Y + m0.frameBottomY,
            x2: cl.busX,
            y2: lastCenterY
          });
        }
      } else {
        // 直属平级列：垂直母线直接从上方主大梁垂下，全员向右缩进 SUB_INDENT
        minBusX = Math.min(minBusX, cl.busX);
        maxBusX = Math.max(maxBusX, cl.busX);

        let prevBottomY = null;
        let lastCenterY = busY;

        for (let uIdx = 0; uIdx < units.length; uIdx++) {
          const m = uMetrics[uIdx];
          let uy;
          if (uIdx === 0) {
            uy = colStartY - (m.visualTopY - BREATHING_GAP);
          } else {
            const minNextY = cl.units[uIdx - 1].y + MIN_ROW_STEP + rowGap;
            uy = Math.max(prevBottomY + rowGap - m.visualTopY, minNextY);
          }

          const subX = cl.x + SUB_INDENT;
          const subBoxLeft = subX + m.frameLeftX;
          const centerY = uy + m.centerY;

          lines.push({ x1: cl.busX, y1: centerY, x2: subBoxLeft, y2: centerY });

          const placement = {
            type: "column",
            colIndex: cl.colIndex,
            unitIndex: uIdx,
            unit: units[uIdx],
            metrics: m,
            x: subX,
            y: uy,
            cx: subX + NatoSymbol.CENTER_X,
            visualTopY: uy + m.visualTopY,
            visualBottomY: uy + m.visualBottomY
          };
          cl.units.push(placement);
          nodes.push(placement);

          prevBottomY = placement.visualBottomY;
          lastCenterY = centerY;
        }

        lines.push({ x1: cl.busX, y1: busY, x2: cl.busX, y2: lastCenterY });
      }
    });

    if (activeCols.length > 0 && maxBusX > minBusX) {
      lines.push({ x1: minBusX, y1: busY, x2: maxBusX, y2: busY });
    }

    // 6. 计算真实包围盒并统一平移到正坐标区间（彻底防止左侧 HQ 或单列裁切）
    let rawMinX = Infinity;
    let rawMinY = Infinity;
    let rawMaxX = -Infinity;
    let rawMaxY = -Infinity;

    nodes.forEach((n) => {
      rawMinX = Math.min(rawMinX, n.x + n.metrics.contentLeftX);
      rawMaxX = Math.max(rawMaxX, n.x + n.metrics.contentRightX);
      rawMinY = Math.min(rawMinY, n.visualTopY);
      rawMaxY = Math.max(rawMaxY, n.visualBottomY);
    });
    lines.forEach((l) => {
      rawMinX = Math.min(rawMinX, l.x1, l.x2);
      rawMaxX = Math.max(rawMaxX, l.x1, l.x2);
      rawMinY = Math.min(rawMinY, l.y1, l.y2);
      rawMaxY = Math.max(rawMaxY, l.y1, l.y2);
    });

    if (!Number.isFinite(rawMinX)) {
      rawMinX = 0;
      rawMinY = 0;
      rawMaxX = 300;
      rawMaxY = 160;
    }

    const shiftX = Math.round(padding - rawMinX);
    const shiftY = Math.round(padding - rawMinY);

    nodes.forEach((n) => {
      n.x += shiftX;
      n.y += shiftY;
      n.cx += shiftX;
      n.visualTopY += shiftY;
      n.visualBottomY += shiftY;
    });
    lines.forEach((l) => {
      l.x1 += shiftX;
      l.y1 += shiftY;
      l.x2 += shiftX;
      l.y2 += shiftY;
    });

    const width = Math.ceil(rawMaxX - rawMinX + padding * 2);
    const height = Math.ceil(rawMaxY - rawMinY + padding * 2);

    return {
      width,
      height,
      padding,
      nodes,
      lines,
      columns: colLayouts,
      bounds: {
        minX: padding,
        minY: padding,
        maxX: width - padding,
        maxY: height - padding
      }
    };
  }

  function isSameSelection(node, selectedRef) {
    if (!selectedRef || !node) return false;
    if (selectedRef.type !== node.type) return false;
    if (node.type === "column") {
      return selectedRef.colIdx === node.colIndex && selectedRef.unitIdx === node.unitIndex;
    }
    return true;
  }

  // 生成完整编制图 SVG
  function renderOrbatSVG(rawData, options) {
    const opts = options && typeof options === "object" ? options : {};
    const theme = opts.theme === "dark" ? "dark" : "light";
    const isDark = theme === "dark";
    const forExport = !!opts.forExport;
    const includeBackground = !!opts.includeBackground;
    const strokeColor = isDark ? "#FFFFFF" : "#000000";
    const activeColor = isDark ? "#38bdf8" : "#2563eb";
    const bgColor = isDark ? "#090d16" : "#f8fafc";

    const layout = computeLayout(rawData, opts);

    const linesMarkup = layout.lines
      .map(
        (l) =>
          `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="${strokeColor}" stroke-width="2" stroke-linecap="square" />`
      )
      .join("");

    let unitsMarkup = "";
    let selectionMarkup = "";

    layout.nodes.forEach((node) => {
      const symbolMarkup = NatoSymbol.renderSymbolMarkup(node.unit, { theme, includeText: true });
      const label = NatoSymbol.escapeXml(node.unit.title || node.unit.id || "单位");
      const colAttr = node.colIndex !== null ? ` data-col-idx="${node.colIndex}"` : "";
      const unitAttr = node.unitIndex !== null ? ` data-unit-idx="${node.unitIndex}"` : "";

      unitsMarkup +=
        `<g class="orbat-node clickable-node" transform="translate(${node.x}, ${node.y})" ` +
        `data-node-id="${NatoSymbol.escapeXml(node.unit.id)}" data-node-type="${node.type}"${colAttr}${unitAttr} ` +
        `role="button" tabindex="0" aria-label="${label}">${symbolMarkup}</g>`;

      if (!forExport && isSameSelection(node, opts.selectedRef)) {
        const m = node.metrics;
        const bx = m.contentLeftX - 5;
        const by = m.visualTopY - 4;
        const bw = Math.max(m.contentRightX - m.contentLeftX, 80) + 10;
        const bh = (m.visualBottomY - m.visualTopY) + 8;
        selectionMarkup +=
          `<g transform="translate(${node.x}, ${node.y})" pointer-events="none">` +
          `<rect class="node-hover-box" x="${bx}" y="${by}" width="${bw}" height="${bh}" ` +
          `fill="none" stroke="${activeColor}" stroke-width="2" stroke-dasharray="5,4" rx="4" /></g>`;
      }
    });

    const bgRect = includeBackground
      ? `<rect x="0" y="0" width="${layout.width}" height="${layout.height}" fill="${bgColor}" />`
      : "";

    const selectionLayer = !forExport
      ? `<g id="layer-ui-selection">${selectionMarkup}</g>`
      : "";

    const innerMarkup =
      `${bgRect}<g id="scene-root">` +
      `<g id="layer-content">` +
      `<g id="layer-connections">${linesMarkup}</g>` +
      `<g id="layer-units">${unitsMarkup}</g>` +
      `</g>${selectionLayer}</g>`;

    const viewBox = `0 0 ${layout.width} ${layout.height}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="${viewBox}">${innerMarkup}</svg>`;

    return {
      svg,
      innerMarkup,
      width: layout.width,
      height: layout.height,
      viewBox,
      bounds: layout.bounds,
      layout
    };
  }

  return {
    PRESETS,
    SUB_INDENT,
    createDefaultOrbat,
    createEmptyOrbat,
    normalizeOrbatData,
    computeLayout,
    renderOrbatSVG
  };
});

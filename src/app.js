/**
 * NATO ORBAT 编辑器页面控制器
 * 负责状态管理、界面交互、导出与 window.OrbatApp 编程接口。
 */
(function () {
  "use strict";

  const { NatoSymbol, OrbatTopology } = window;
  if (!NatoSymbol || !OrbatTopology) {
    throw new Error("缺少 NatoSymbol 或 OrbatTopology 模块，请检查 script 加载顺序。");
  }

  const state = {
    theme: "light",
    colGap: 54,
    rowGap: 32,
    panX: 30,
    panY: 30,
    zoomScale: 1,
    orbatData: OrbatTopology.createDefaultOrbat(),
    selectedRef: { type: "root", colIdx: null, unitIdx: null }
  };

  let isPanning = false;
  let startMouseX = 0;
  let startMouseY = 0;
  let clearArmedTimer = null;
  let toastTimer = null;
  let idCounter = 100;

  function nextId(prefix) {
    idCounter += 1;
    return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2200);
  }

  function fillSelect(selectEl, options) {
    selectEl.innerHTML = options
      .map((opt) => `<option value="${NatoSymbol.escapeXml(opt.id)}">${NatoSymbol.escapeXml(opt.name)}</option>`)
      .join("");
  }

  function initStaticControls() {
    fillSelect($("node-affiliation"), NatoSymbol.AFFILIATION_OPTIONS);
    fillSelect($("node-status"), NatoSymbol.STATUS_OPTIONS);
    fillSelect($("node-echelon"), NatoSymbol.ECHELON_OPTIONS);
    fillSelect($("node-mobility"), NatoSymbol.MOBILITY_OPTIONS);
    fillSelect($("node-badge"), NatoSymbol.BADGE_OPTIONS);

    const catOptions = Object.keys(NatoSymbol.BRANCH_CATALOG).map((key) => ({
      id: key,
      name: NatoSymbol.BRANCH_CATALOG[key].name
    }));
    fillSelect($("node-cat"), catOptions);

    // 50 色预设色板
    const paletteGrid = $("tactical-palette-grid");
    paletteGrid.innerHTML = NatoSymbol.TACTICAL_PALETTE.map(
      (color) =>
        `<button type="button" class="matrix-color-cell" data-color="${color}" style="background:${color};" aria-label="填充色 ${color}" title="${color}"></button>`
    ).join("");
  }

  function populateBranchOptions(cat, selectedBranch) {
    const branchSelect = $("node-branch");
    const group = NatoSymbol.BRANCH_CATALOG[cat];
    const items = group ? group.items : [];
    fillSelect(branchSelect, items);
    if (selectedBranch && items.some((i) => i.id === selectedBranch)) {
      branchSelect.value = selectedBranch;
    }
  }

  function getSelectedUnit() {
    const ref = state.selectedRef;
    if (ref.type === "root") return state.orbatData.root;
    if (ref.type === "hqAttachment") return state.orbatData.hqAttachment;
    if (ref.type === "column" && ref.colIdx !== null && ref.unitIdx !== null) {
      const col = state.orbatData.columns[ref.colIdx];
      return col && col.units[ref.unitIdx] ? col.units[ref.unitIdx] : null;
    }
    return null;
  }

  function normalizeSelection() {
    if (!getSelectedUnit()) {
      state.selectedRef = { type: "root", colIdx: null, unitIdx: null };
    }
  }

  // 仅重绘 SVG 画布
  function renderCanvas() {
    const svg = $("orbat-svg");
    const result = OrbatTopology.renderOrbatSVG(state.orbatData, {
      colGap: state.colGap,
      rowGap: state.rowGap,
      theme: state.theme,
      selectedRef: state.selectedRef,
      forExport: false
    });
    svg.setAttribute("width", String(result.width));
    svg.setAttribute("height", String(result.height));
    svg.setAttribute("viewBox", result.viewBox);
    svg.innerHTML = result.innerMarkup;
    applyTransform();
    return result;
  }

  // 仅重绘左侧大纲树
  function renderOutlineTree() {
    const container = $("outline-tree");
    const ref = state.selectedRef;
    const esc = NatoSymbol.escapeXml;
    let html = "";

    const rootSelected = ref.type === "root" ? " selected" : "";
    html += `
      <div class="tree-node-item${rootSelected}" data-action="select" data-node-type="root" role="button" tabindex="0">
        <span class="tree-node-title">${esc(state.orbatData.root.title || "未命名指挥部")}</span>
        <span class="tree-node-meta">${esc(state.orbatData.root.echelon || "无")}</span>
      </div>
    `;

    html += `<div class="outline-section-label">总部侧挂</div>`;
    if (state.orbatData.hqAttachment) {
      const hqSel = ref.type === "hqAttachment" ? " selected" : "";
      const sideText = state.orbatData.hqAttachment.side === "left" ? "左" : "右";
      html += `
        <div class="tree-node-item${hqSel}" data-action="select" data-node-type="hqAttachment" role="button" tabindex="0">
          <span class="tree-node-title">${esc(state.orbatData.hqAttachment.title || "总部")}</span>
          <span class="tree-node-meta">${sideText}</span>
          <button type="button" class="sm danger" data-action="remove-hq" aria-label="移除总部侧挂">移除</button>
        </div>
      `;
    } else {
      html += `<button type="button" class="sm full-width" data-action="add-hq">添加总部侧挂</button>`;
    }

    html += `<div class="outline-section-label">下辖编制列</div>`;
    if (state.orbatData.columns.length === 0) {
      html += `<div class="col-empty-hint">暂无下辖列，点击右上角“新增列”添加</div>`;
    } else {
      state.orbatData.columns.forEach((col, cIdx) => {
        const isCmd = col.type !== "direct";
        const layoutLabel = isCmd ? "主官" : "直属";
        const colTitle = col.title || `第 ${cIdx + 1} 列`;
        html += `
          <div class="col-group" data-col-idx="${cIdx}">
            <div class="col-header">
              <span class="col-header-title">${esc(colTitle)}</span>
              <div class="col-header-actions">
                <button type="button" class="sm" data-action="toggle-col-type" data-col-idx="${cIdx}" title="切换主官领队/直属平级">${layoutLabel}</button>
                <button type="button" class="sm" data-action="add-unit" data-col-idx="${cIdx}" aria-label="在${esc(colTitle)}新增单位">+单位</button>
                <button type="button" class="sm danger" data-action="remove-col" data-col-idx="${cIdx}" aria-label="删除${esc(colTitle)}">删</button>
              </div>
            </div>
        `;

        if (col.units.length === 0) {
          html += `<div class="col-empty-hint">空列，点击“+单位”添加</div>`;
        } else {
          col.units.forEach((u, uIdx) => {
            const isSel = ref.type === "column" && ref.colIdx === cIdx && ref.unitIdx === uIdx;
            html += `
              <div class="tree-node-item${isSel ? " selected" : ""}" data-action="select" data-node-type="column" data-col-idx="${cIdx}" data-unit-idx="${uIdx}" role="button" tabindex="0">
                <span class="tree-node-title">${esc(u.title || "未命名单位")}</span>
                <span class="tree-node-meta">${esc(u.echelon || "")}</span>
              </div>
            `;
          });
        }
        html += `</div>`;
      });
    }

    container.innerHTML = html;
  }

  // 更新右侧属性面板（跳过当前聚焦中的文本输入框，防止输入时跳光标）
  function updateInspector(skipFocusedInput) {
    const unit = getSelectedUnit();
    const fields = $("inspector-fields");
    const placeholder = $("inspector-placeholder");
    const badge = $("selected-type-badge");
    const colBox = $("col-settings-box");
    const sideBox = $("side-select-box");
    const actionsBox = $("node-actions-box");

    if (!unit) {
      fields.hidden = true;
      placeholder.hidden = false;
      badge.textContent = "未选择";
      return;
    }

    fields.hidden = false;
    placeholder.hidden = true;

    const ref = state.selectedRef;
    const activeEl = skipFocusedInput ? document.activeElement : null;

    if (ref.type === "root") {
      badge.textContent = "顶层指挥部";
      colBox.hidden = true;
      sideBox.hidden = true;
      actionsBox.innerHTML = "";
    } else if (ref.type === "hqAttachment") {
      badge.textContent = "总部侧挂";
      colBox.hidden = true;
      sideBox.hidden = false;
      $("node-side").value = unit.side === "left" ? "left" : "right";
      actionsBox.innerHTML = `
        <div class="node-actions-row">
          <button type="button" class="sm danger" data-action="remove-hq">移除总部侧挂</button>
        </div>
      `;
    } else {
      const col = state.orbatData.columns[ref.colIdx];
      badge.textContent = `${col.title || `第 ${ref.colIdx + 1} 列`} #${ref.unitIdx + 1}`;
      sideBox.hidden = true;
      colBox.hidden = false;

      if (activeEl !== $("col-title-input")) {
        $("col-title-input").value = col.title || "";
      }
      const isCmd = col.type !== "direct";
      $("btn-layout-commander").className = isCmd ? "sm primary" : "sm";
      $("btn-layout-direct").className = !isCmd ? "sm primary" : "sm";

      actionsBox.innerHTML = `
        <div class="node-actions-row">
          <button type="button" class="sm" data-action="move-up" ${ref.unitIdx === 0 ? "disabled" : ""}>上移</button>
          <button type="button" class="sm" data-action="move-down" ${ref.unitIdx >= col.units.length - 1 ? "disabled" : ""}>下移</button>
          <button type="button" class="sm danger" data-action="delete-unit">删除</button>
        </div>
      `;
    }

    if (activeEl !== $("node-title")) $("node-title").value = unit.title || "";
    if (activeEl !== $("node-desc")) $("node-desc").value = unit.desc || "";

    $("node-affiliation").value = unit.affiliation || "friendly";
    $("node-status").value = unit.status || "present";

    const cat = NatoSymbol.findCategoryByBranch(unit.branch || "infantry");
    $("node-cat").value = cat;
    populateBranchOptions(cat, unit.branch);

    const colorVal = unit.color || "#5B8FF9";
    if (activeEl !== $("node-color-text")) {
      $("node-color-text").value = colorVal;
    }
    if (/^#[0-9a-fA-F]{6}$/.test(colorVal)) {
      $("node-color").value = colorVal;
    }

    $("node-echelon").value = unit.echelon || "";
    $("node-mobility").value = unit.mobility || "none";
    $("node-badge").value = unit.badge || "none";
    $("node-stacks").value = String(unit.stacks || 1);
    $("node-taskforce").checked = !!unit.taskForce;
    $("node-hqstaff").checked = unit.hqStaff !== undefined ? !!unit.hqStaff : unit.branch === "hq-staff";
  }

  function renderAll(options) {
    const opts = options || {};
    normalizeSelection();
    renderCanvas();
    renderOutlineTree();
    updateInspector(!!opts.skipFocusedInput);
  }

  function applyTransform() {
    $("orbat-svg").style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoomScale})`;
  }

  function zoomCanvas(delta) {
    state.zoomScale = Math.max(0.2, Math.min(3.0, Math.round((state.zoomScale + delta) * 100) / 100));
    applyTransform();
  }

  function resetZoom() {
    state.zoomScale = 1.0;
    state.panX = 30;
    state.panY = 30;
    applyTransform();
  }

  function fitToScreen() {
    const svg = $("orbat-svg");
    const container = $("canvas-container");
    const w = parseFloat(svg.getAttribute("width")) || 800;
    const h = parseFloat(svg.getAttribute("height")) || 600;
    const availW = Math.max(100, container.clientWidth - 28);
    const availH = Math.max(100, container.clientHeight - 28);

    const scale = Math.min(availW / w, availH / h, 1.0);
    state.zoomScale = Math.max(0.2, scale);
    state.panX = (container.clientWidth - w * state.zoomScale) / 2;
    state.panY = Math.max(12, (container.clientHeight - h * state.zoomScale) / 2);
    applyTransform();
  }

  function switchMobileTab(tab) {
    document.body.classList.remove("mobile-tab-outline", "mobile-tab-inspector");
    document.body.classList.add(`mobile-tab-${tab}`);
    const outBtn = $("btn-tab-outline");
    const insBtn = $("btn-tab-inspector");
    outBtn.classList.toggle("active", tab === "outline");
    insBtn.classList.toggle("active", tab === "inspector");
    outBtn.setAttribute("aria-selected", String(tab === "outline"));
    insBtn.setAttribute("aria-selected", String(tab === "inspector"));
  }

  function selectNode(type, colIdx, unitIdx) {
    state.selectedRef = {
      type,
      colIdx: type === "column" ? Number(colIdx) : null,
      unitIdx: type === "column" ? Number(unitIdx) : null
    };
    renderAll();
    if (window.innerWidth <= 900) {
      switchMobileTab("inspector");
    }
  }

  function updateSelectedUnit(prop, value, skipFocusedInput) {
    const unit = getSelectedUnit();
    if (!unit) return;
    unit[prop] = value;
    renderAll({ skipFocusedInput: !!skipFocusedInput });
  }

  function setTheme(theme) {
    state.theme = theme === "dark" ? "dark" : "light";
    document.body.classList.toggle("dark-mode", state.theme === "dark");
    $("btn-theme").textContent = state.theme === "dark" ? "浅色" : "深色";
    renderCanvas();
  }

  function loadPreset(presetKey, shouldFit) {
    const preset = OrbatTopology.PRESETS[presetKey];
    if (!preset) return false;
    state.orbatData = OrbatTopology.normalizeOrbatData(JSON.parse(JSON.stringify(preset.data)));
    state.selectedRef = { type: "root", colIdx: null, unitIdx: null };
    renderAll();
    if (shouldFit !== false) fitToScreen();
    return true;
  }

  function resetToDefault() {
    state.orbatData = OrbatTopology.createDefaultOrbat();
    state.selectedRef = { type: "root", colIdx: null, unitIdx: null };
    renderAll();
    fitToScreen();
    showToast("已重置为默认示例");
  }

  function clearOrbat() {
    state.orbatData = OrbatTopology.createEmptyOrbat();
    state.selectedRef = { type: "root", colIdx: null, unitIdx: null };
    renderAll();
    fitToScreen();
    showToast("已清空编制");
  }

  function disarmClearButton() {
    const btn = $("btn-clear");
    if (!btn) return;
    btn.classList.remove("armed");
    btn.textContent = "清空";
    clearTimeout(clearArmedTimer);
    clearArmedTimer = null;
  }

  function addColumn(title, type) {
    const colIdx = state.orbatData.columns.length;
    const newCol = {
      id: nextId("col"),
      title: typeof title === "string" ? title : `第 ${colIdx + 1} 列`,
      type: type === "direct" ? "direct" : "commander",
      units: [
        NatoSymbol.normalizeUnit({
          id: nextId("u"),
          title: "新建单位",
          desc: "",
          color: "#5B8FF9",
          branch: "infantry",
          echelon: "II"
        })
      ]
    };
    state.orbatData.columns.push(newCol);
    state.selectedRef = { type: "column", colIdx, unitIdx: 0 };
    renderAll();
    return colIdx;
  }

  function removeColumn(colIdx) {
    if (colIdx < 0 || colIdx >= state.orbatData.columns.length) return false;
    state.orbatData.columns.splice(colIdx, 1);
    state.selectedRef = { type: "root", colIdx: null, unitIdx: null };
    renderAll();
    return true;
  }

  function addUnit(colIdx, unitData) {
    const col = state.orbatData.columns[colIdx];
    if (!col) return -1;
    const unit = NatoSymbol.normalizeUnit(
      Object.assign(
        {
          id: nextId("u"),
          title: "新建分队",
          desc: "",
          color: "#5B8FF9",
          branch: "infantry",
          echelon: "I"
        },
        unitData || {}
      )
    );
    col.units.push(unit);
    const unitIdx = col.units.length - 1;
    state.selectedRef = { type: "column", colIdx, unitIdx };
    renderAll();
    return unitIdx;
  }

  function removeUnit(colIdx, unitIdx) {
    const col = state.orbatData.columns[colIdx];
    if (!col || !col.units[unitIdx]) return false;
    col.units.splice(unitIdx, 1);
    state.selectedRef = { type: "root", colIdx: null, unitIdx: null };
    renderAll();
    return true;
  }

  function moveUnit(colIdx, unitIdx, direction) {
    const col = state.orbatData.columns[colIdx];
    if (!col) return false;
    const newIdx = unitIdx + direction;
    if (newIdx < 0 || newIdx >= col.units.length) return false;
    const temp = col.units[unitIdx];
    col.units[unitIdx] = col.units[newIdx];
    col.units[newIdx] = temp;
    state.selectedRef = { type: "column", colIdx, unitIdx: newIdx };
    renderAll();
    return true;
  }

  function setColumnType(colIdx, type) {
    const col = state.orbatData.columns[colIdx];
    if (!col) return false;
    col.type = type === "direct" ? "direct" : "commander";
    renderAll();
    return true;
  }

  function setColumnTitle(colIdx, title) {
    const col = state.orbatData.columns[colIdx];
    if (!col) return false;
    col.title = String(title || "");
    renderOutlineTree();
    updateInspector(true);
    return true;
  }

  function addHqAttachment(hqData) {
    state.orbatData.hqAttachment = NatoSymbol.normalizeUnit(
      Object.assign(
        {
          id: "hq",
          title: "总部 (HQ)",
          desc: "参谋组",
          color: "#5B8FF9",
          branch: "hq",
          echelon: "II",
          side: "right"
        },
        hqData || {}
      )
    );
    state.orbatData.hqAttachment.side =
      hqData && hqData.side === "left" ? "left" : "right";
    state.selectedRef = { type: "hqAttachment", colIdx: null, unitIdx: null };
    renderAll();
    return true;
  }

  function removeHqAttachment() {
    state.orbatData.hqAttachment = null;
    if (state.selectedRef.type === "hqAttachment") {
      state.selectedRef = { type: "root", colIdx: null, unitIdx: null };
    }
    renderAll();
    return true;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportOrbatSVGString(includeBackground) {
    return OrbatTopology.renderOrbatSVG(state.orbatData, {
      colGap: state.colGap,
      rowGap: state.rowGap,
      theme: state.theme,
      forExport: true,
      includeBackground: !!includeBackground
    }).svg;
  }

  function exportSelectedUnitSVGString(includeText) {
    const unit = getSelectedUnit();
    if (!unit) return "";
    return NatoSymbol.renderStandaloneSVG(unit, {
      theme: state.theme,
      includeText: !!includeText,
      padding: 14
    });
  }

  function exportSVG() {
    const svgStr = exportOrbatSVGString(false);
    downloadBlob(new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" }), "nato_orbat.svg");
    showToast("已导出 SVG");
  }

  function exportUnitSVG() {
    const unit = getSelectedUnit();
    if (!unit) return;
    const svgStr = exportSelectedUnitSVGString(false);
    const safeName = (unit.title || unit.id || "symbol").replace(/[\\/:*?"<>|]/g, "_");
    downloadBlob(new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" }), `${safeName}.svg`);
    showToast("已导出当前兵牌 SVG");
  }

  function exportPNG(isTransparent) {
    const rendered = OrbatTopology.renderOrbatSVG(state.orbatData, {
      colGap: state.colGap,
      rowGap: state.rowGap,
      theme: state.theme,
      forExport: true,
      includeBackground: false
    });

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = rendered.width * scale;
    canvas.height = rendered.height * scale;
    const ctx = canvas.getContext("2d");

    const img = new Image();
    const svgBlob = new Blob([rendered.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    img.onload = function () {
      try {
        if (!isTransparent) {
          ctx.fillStyle = state.theme === "dark" ? "#090d16" : "#f8fafc";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) {
            downloadBlob(blob, isTransparent ? "nato_orbat_transparent_2x.png" : "nato_orbat_2x.png");
            showToast(isTransparent ? "已导出透明 PNG" : "已导出 PNG");
          } else {
            showToast("PNG 导出失败");
          }
        }, "image/png");
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    img.onerror = function () {
      URL.revokeObjectURL(url);
      showToast("PNG 渲染失败，请尝试导出 SVG");
    };

    img.src = url;
  }

  function openJsonModal() {
    closeHelpModal();
    $("json-editor").value = JSON.stringify(state.orbatData, null, 2);
    $("json-error").hidden = true;
    $("json-modal").hidden = false;
    $("json-editor").focus();
  }

  function closeJsonModal() {
    $("json-modal").hidden = true;
    $("json-error").hidden = true;
  }

  function openHelpModal() {
    closeJsonModal();
    $("help-modal").hidden = false;
  }

  function closeHelpModal() {
    $("help-modal").hidden = true;
  }

  function applyJsonFromModal() {
    const errEl = $("json-error");
    try {
      const parsed = JSON.parse($("json-editor").value);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("根节点必须是 JSON 对象，包含 root / hqAttachment / columns 字段。");
      }
      state.orbatData = OrbatTopology.normalizeOrbatData(parsed);
      state.selectedRef = { type: "root", colIdx: null, unitIdx: null };
      renderAll();
      fitToScreen();
      closeJsonModal();
      showToast("已应用 JSON 数据");
    } catch (err) {
      errEl.textContent = `JSON 无效: ${err.message}`;
      errEl.hidden = false;
    }
  }

  function bindEvents() {
    // 顶栏
    $("btn-reset").addEventListener("click", resetToDefault);

    // 二次点击确认清空，避免阻塞弹窗
    $("btn-clear").addEventListener("click", (e) => {
      const btn = e.currentTarget;
      if (btn.classList.contains("armed")) {
        disarmClearButton();
        clearOrbat();
      } else {
        btn.classList.add("armed");
        btn.textContent = "确认清空";
        clearArmedTimer = setTimeout(disarmClearButton, 3000);
      }
    });

    $("btn-json").addEventListener("click", openJsonModal);
    $("btn-theme").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));
    $("btn-help").addEventListener("click", openHelpModal);
    $("btn-export-svg").addEventListener("click", exportSVG);
    $("btn-export-png").addEventListener("click", () => exportPNG(false));
    $("btn-export-png-alpha").addEventListener("click", () => exportPNG(true));

    // 移动端切换
    $("btn-tab-outline").addEventListener("click", () => switchMobileTab("outline"));
    $("btn-tab-inspector").addEventListener("click", () => switchMobileTab("inspector"));
    $("btn-mobile-back").addEventListener("click", () => switchMobileTab("outline"));

    // 左侧大纲控制
    $("btn-add-col").addEventListener("click", () => addColumn());

    $("slider-col-gap").addEventListener("input", (e) => {
      state.colGap = parseInt(e.target.value, 10) || 54;
      $("label-col-gap").textContent = `${state.colGap}px`;
      renderCanvas();
    });

    $("slider-row-gap").addEventListener("input", (e) => {
      state.rowGap = parseInt(e.target.value, 10) || 32;
      $("label-row-gap").textContent = `${state.rowGap}px`;
      renderCanvas();
    });

    // 大纲树事件委托
    $("outline-tree").addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      const action = actionEl.dataset.action;
      const colIdx = actionEl.dataset.colIdx !== undefined ? Number(actionEl.dataset.colIdx) : null;
      const unitIdx = actionEl.dataset.unitIdx !== undefined ? Number(actionEl.dataset.unitIdx) : null;

      if (action === "select") {
        selectNode(actionEl.dataset.nodeType, colIdx, unitIdx);
      } else if (action === "add-hq") {
        addHqAttachment();
      } else if (action === "remove-hq") {
        removeHqAttachment();
      } else if (action === "toggle-col-type" && colIdx !== null) {
        const col = state.orbatData.columns[colIdx];
        if (col) setColumnType(colIdx, col.type === "direct" ? "commander" : "direct");
      } else if (action === "add-unit" && colIdx !== null) {
        addUnit(colIdx);
      } else if (action === "remove-col" && colIdx !== null) {
        removeColumn(colIdx);
      }
    });

    $("outline-tree").addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const item = e.target.closest('[data-action="select"]');
      if (!item) return;
      e.preventDefault();
      selectNode(item.dataset.nodeType, item.dataset.colIdx, item.dataset.unitIdx);
    });

    // 画布工具栏
    $("btn-zoom-in").addEventListener("click", () => zoomCanvas(0.15));
    $("btn-zoom-out").addEventListener("click", () => zoomCanvas(-0.15));
    $("btn-fit").addEventListener("click", fitToScreen);
    $("btn-zoom-reset").addEventListener("click", resetZoom);

    // 画布节点点击与键盘选择（事件委托）
    const svgEl = $("orbat-svg");
    svgEl.addEventListener("click", (e) => {
      const nodeEl = e.target.closest(".orbat-node");
      if (!nodeEl) return;
      selectNode(nodeEl.dataset.nodeType, nodeEl.dataset.colIdx, nodeEl.dataset.unitIdx);
    });
    svgEl.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const nodeEl = e.target.closest(".orbat-node");
      if (!nodeEl) return;
      e.preventDefault();
      selectNode(nodeEl.dataset.nodeType, nodeEl.dataset.colIdx, nodeEl.dataset.unitIdx);
    });

    // 画布拖拽平移与滚轮缩放
    const canvasContainer = $("canvas-container");
    const onPointerStart = (x, y, target) => {
      if (target.closest(".orbat-node") || target.closest("button") || target.closest("input")) return;
      isPanning = true;
      startMouseX = x - state.panX;
      startMouseY = y - state.panY;
    };
    const onPointerMove = (x, y) => {
      if (!isPanning) return;
      state.panX = x - startMouseX;
      state.panY = y - startMouseY;
      applyTransform();
    };
    const onPointerEnd = () => {
      isPanning = false;
    };

    canvasContainer.addEventListener("mousedown", (e) => onPointerStart(e.clientX, e.clientY, e.target));
    window.addEventListener("mousemove", (e) => onPointerMove(e.clientX, e.clientY));
    window.addEventListener("mouseup", onPointerEnd);

    canvasContainer.addEventListener("touchstart", (e) => {
      if (e.touches.length === 1) onPointerStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
    }, { passive: true });
    window.addEventListener("touchmove", (e) => {
      if (e.touches.length === 1) onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener("touchend", onPointerEnd);

    canvasContainer.addEventListener("wheel", (e) => {
      e.preventDefault();
      zoomCanvas(e.deltaY < 0 ? 0.08 : -0.08);
    }, { passive: false });

    // 右侧属性面板
    $("node-title").addEventListener("input", (e) => updateSelectedUnit("title", e.target.value, true));
    $("node-desc").addEventListener("input", (e) => updateSelectedUnit("desc", e.target.value, true));
    $("col-title-input").addEventListener("input", (e) => {
      if (state.selectedRef.type === "column") {
        setColumnTitle(state.selectedRef.colIdx, e.target.value);
      }
    });
    $("btn-layout-commander").addEventListener("click", () => {
      if (state.selectedRef.type === "column") setColumnType(state.selectedRef.colIdx, "commander");
    });
    $("btn-layout-direct").addEventListener("click", () => {
      if (state.selectedRef.type === "column") setColumnType(state.selectedRef.colIdx, "direct");
    });
    $("node-side").addEventListener("change", (e) => updateSelectedUnit("side", e.target.value));
    $("node-affiliation").addEventListener("change", (e) => updateSelectedUnit("affiliation", e.target.value));
    $("node-status").addEventListener("change", (e) => updateSelectedUnit("status", e.target.value));
    $("node-cat").addEventListener("change", (e) => {
      const cat = e.target.value;
      populateBranchOptions(cat);
      const branch = $("node-branch").value;
      const unit = getSelectedUnit();
      if (unit && branch) {
        unit.branch = branch;
        if (branch === "hq-staff") unit.hqStaff = true;
        renderAll();
      }
    });
    $("node-branch").addEventListener("change", (e) => {
      const branch = e.target.value;
      const unit = getSelectedUnit();
      if (unit) {
        unit.branch = branch;
        if (branch === "hq-staff") unit.hqStaff = true;
        renderAll();
      }
    });
    $("node-color").addEventListener("input", (e) => updateSelectedUnit("color", e.target.value, true));
    $("node-color-text").addEventListener("input", (e) => updateSelectedUnit("color", e.target.value, true));
    $("tactical-palette-grid").addEventListener("click", (e) => {
      const cell = e.target.closest(".matrix-color-cell");
      if (!cell) return;
      updateSelectedUnit("color", cell.dataset.color);
    });
    $("node-echelon").addEventListener("change", (e) => updateSelectedUnit("echelon", e.target.value));
    $("node-stacks").addEventListener("change", (e) => updateSelectedUnit("stacks", parseInt(e.target.value, 10) || 1));
    $("node-mobility").addEventListener("change", (e) => updateSelectedUnit("mobility", e.target.value));
    $("node-badge").addEventListener("change", (e) => updateSelectedUnit("badge", e.target.value));
    $("node-taskforce").addEventListener("change", (e) => updateSelectedUnit("taskForce", e.target.checked));
    $("node-hqstaff").addEventListener("change", (e) => updateSelectedUnit("hqStaff", e.target.checked));
    $("btn-export-unit-svg").addEventListener("click", exportUnitSVG);

    $("node-actions-box").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === "move-up" && state.selectedRef.type === "column") {
        moveUnit(state.selectedRef.colIdx, state.selectedRef.unitIdx, -1);
      } else if (action === "move-down" && state.selectedRef.type === "column") {
        moveUnit(state.selectedRef.colIdx, state.selectedRef.unitIdx, 1);
      } else if (action === "delete-unit" && state.selectedRef.type === "column") {
        removeUnit(state.selectedRef.colIdx, state.selectedRef.unitIdx);
      } else if (action === "remove-hq") {
        removeHqAttachment();
      }
    });

    // JSON 对话框
    $("btn-json-close").addEventListener("click", closeJsonModal);
    $("btn-json-apply").addEventListener("click", applyJsonFromModal);
    $("btn-json-download").addEventListener("click", () => {
      const str = JSON.stringify(state.orbatData, null, 2);
      downloadBlob(new Blob([str], { type: "application/json;charset=utf-8" }), "nato_orbat.json");
    });
    $("btn-json-copy").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText($("json-editor").value);
        showToast("已复制到剪贴板");
      } catch (err) {
        $("json-editor").select();
        showToast("请按 Ctrl+C 复制");
      }
    });
    $("json-file-input").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        $("json-editor").value = String(reader.result || "");
        $("json-error").hidden = true;
      };
      reader.readAsText(file, "utf-8");
      e.target.value = "";
    });
    $("json-modal").addEventListener("click", (e) => {
      if (e.target === $("json-modal")) closeJsonModal();
    });

    // 帮助教程对话框
    $("btn-help-close").addEventListener("click", closeHelpModal);
    $("help-modal").addEventListener("click", (e) => {
      if (e.target === $("help-modal")) closeHelpModal();
    });

    // 窗口快捷键与自适应
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!$("json-modal").hidden) closeJsonModal();
        if (!$("help-modal").hidden) closeHelpModal();
      }
    });

    window.addEventListener("resize", () => {
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      fitToScreen();
    });
  }

  // 暴露给自动化测试与 computer-use Agent 的编程接口
  window.OrbatApp = {
    getState: () => JSON.parse(JSON.stringify(state)),
    setData: (data, shouldFit) => {
      state.orbatData = OrbatTopology.normalizeOrbatData(data);
      state.selectedRef = { type: "root", colIdx: null, unitIdx: null };
      renderAll();
      if (shouldFit !== false) fitToScreen();
    },
    loadPreset,
    reset: resetToDefault,
    clear: clearOrbat,
    selectNode,
    updateSelectedUnit: (prop, value) => updateSelectedUnit(prop, value, false),
    addColumn,
    removeColumn,
    addUnit,
    removeUnit,
    moveUnit,
    setColumnType,
    setColumnTitle,
    addHqAttachment,
    removeHqAttachment,
    setLayoutOptions: ({ colGap, rowGap }) => {
      if (Number.isFinite(colGap)) {
        state.colGap = colGap;
        $("slider-col-gap").value = String(colGap);
        $("label-col-gap").textContent = `${colGap}px`;
      }
      if (Number.isFinite(rowGap)) {
        state.rowGap = rowGap;
        $("slider-row-gap").value = String(rowGap);
        $("label-row-gap").textContent = `${rowGap}px`;
      }
      renderCanvas();
    },
    setTheme,
    exportOrbatSVGString,
    exportSelectedUnitSVGString,
    exportJSONString: () => JSON.stringify(state.orbatData, null, 2),
    fitToScreen,
    openJsonModal,
    closeJsonModal,
    openHelpModal,
    closeHelpModal
  };

  function init() {
    initStaticControls();
    bindEvents();
    renderAll();
    setTimeout(fitToScreen, 40);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

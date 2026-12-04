#!/usr/bin/env node
/**
 * build-plate-edge.mjs — 生成圆角名牌的静态页面、SVG 和车间核对报告。
 *
 * 几何真值来自 plate-edge/geometry.mjs。脚本在写出文件前断言题面给出的
 * 四位小数台账、点位关系和 SVG path，因此生成的页面不是手画的近似图。
 *
 * 运行：node scripts/build-plate-edge.mjs
 * 复核：node --test test/plate-edge.test.mjs
 */

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  CORNER_ARCS,
  SHARP_CORNERS,
  SAMPLE_POINTS,
  STRAIGHT_EDGES,
  buildPlateReport,
  buildScreenOutlinePath,
  createScreenMapper,
} from "../plate-edge/geometry.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const VIEW = Object.freeze({ left: 96, bottom: 520, scale: 84 });
const SVG_WIDTH = 720;
const SVG_HEIGHT = 650;
const FONT =
  "Arial, 'Helvetica Neue', Helvetica, 'DejaVu Sans', 'Noto Sans CJK SC', 'Microsoft YaHei', sans-serif";
const INK = "#0f172a";
const THIN_INK = "#7c8aa0";
const GRID_INK = "#e6edf5";
const BLUE = "#1d4ed8";
const RED = "#dc2626";
const ORANGE = "#ea580c";
const GREEN = "#16a34a";

const map = createScreenMapper(VIEW);
const X = map.x;
const Y = map.y;
const f2 = (value) => String(Number(value.toFixed(2)));
const outlineD = buildScreenOutlinePath(map, 4);
const report = buildPlateReport();

// ------------------------------------------------------------ 题面台账断言
assert.equal(report.originalRectangle.area, 24);
assert.equal(report.originalRectangle.perimeter, 20);
assert.equal(report.lengths.straightTotal, 16);
assert.equal(report.lengths.arcTotalFixed4, "3.1416");
assert.equal(report.lengths.perimeterFixed4, "19.1416");
assert.equal(report.area.roundedFixed4, "23.7854");
assert.deepEqual(report.centroid, [3, 2]);

const expectedPathD =
  "M 138 520 L 558 520 A 42 42 0 0 0 600 478 " +
  "L 600 226 A 42 42 0 0 0 558 184 " +
  "L 138 184 A 42 42 0 0 0 96 226 " +
  "L 96 478 A 42 42 0 0 0 138 520 Z";
assert.equal(
  outlineD,
  expectedPathD,
  "rounded outline path must match the specified quarters",
);

const pointById = Object.fromEntries(
  report.pointChecks.map((item) => [item.id, item]),
);
assert.equal(pointById["sharp-br-6-0"].centerDistanceFixed4, "0.7071");
assert.equal(pointById["near-br-5-9-0-1"].centerDistanceFixed4, "0.5657");
assert.equal(pointById["br-arc-start-5-5-0"].centerDistanceFixed4, "0.5000");
assert.equal(pointById["sharp-br-6-0"].classification.outside, true);
assert.equal(pointById["near-br-5-9-0-1"].classification.outside, true);
assert.equal(pointById["bottom-mid-3-0-1"].classification.inside, true);
assert.equal(pointById["center-3-2"].classification.inside, true);
assert.equal(pointById["br-arc-start-5-5-0"].classification.boundary, true);

// ------------------------------------------------------------ SVG 图元
const gridLines = [];
for (let x = 0; x <= 6; x += 1) {
  gridLines.push(
    `<line x1="${f2(X(x))}" y1="${f2(Y(4))}" x2="${f2(X(x))}" y2="${f2(Y(0))}"/>`,
  );
}
for (let y = 0; y <= 4; y += 1) {
  gridLines.push(
    `<line x1="${f2(X(0))}" y1="${f2(Y(y))}" x2="${f2(X(6))}" y2="${f2(Y(y))}"/>`,
  );
}

const tickLabels = [];
for (let x = 0; x <= 6; x += 1) {
  tickLabels.push(
    `<text class="tick" x="${f2(X(x))}" y="544" text-anchor="middle">${x}</text>`,
  );
}
for (let y = 0; y <= 4; y += 1) {
  tickLabels.push(
    `<text class="tick" x="82" y="${f2(Y(y) + 4)}" text-anchor="end">${y}</text>`,
  );
}

const endpointSpecs = [
  { id: "endpoint-bottom-left", p: STRAIGHT_EDGES[0].start, label: "(0.5, 0)" },
  { id: "endpoint-bottom-right", p: STRAIGHT_EDGES[0].end, label: "(5.5, 0)" },
  {
    id: "endpoint-right-bottom",
    p: STRAIGHT_EDGES[1].start,
    label: "(6, 0.5)",
  },
  { id: "endpoint-right-top", p: STRAIGHT_EDGES[1].end, label: "(6, 3.5)" },
  { id: "endpoint-top-right", p: STRAIGHT_EDGES[2].start, label: "(5.5, 4)" },
  { id: "endpoint-top-left", p: STRAIGHT_EDGES[2].end, label: "(0.5, 4)" },
  { id: "endpoint-left-top", p: STRAIGHT_EDGES[3].start, label: "(0, 3.5)" },
  { id: "endpoint-left-bottom", p: STRAIGHT_EDGES[3].end, label: "(0, 0.5)" },
];

const endpointMarkers = endpointSpecs
  .map(({ id, p, label }) => {
    const cx = f2(X(p[0]));
    const cy = f2(Y(p[1]));
    return `      <circle id="${id}" class="endpoint-marker" cx="${cx}" cy="${cy}" r="5.2">
        <title>${label}：直线与圆弧的切点，位于粗轮廓上</title>
      </circle>`;
  })
  .join("\n");

const centerLayout = {
  br: { x: -18, y: -19, anchor: "end" },
  tr: { x: -18, y: -19, anchor: "end" },
  tl: { x: 18, y: -19, anchor: "start" },
  bl: { x: 18, y: -19, anchor: "start" },
};

const centerMarkers = CORNER_ARCS.map((arc) => {
  const cx = X(arc.center[0]);
  const cy = Y(arc.center[1]);
  const layout = centerLayout[arc.id];
  const labelX = cx + layout.x;
  const labelY = cy + layout.y;
  const coordinate = `(${arc.center[0]}, ${arc.center[1]})`;
  return `    <g id="center-${arc.id}" class="center-marker">
      <line x1="${f2(cx - 10)}" y1="${f2(cy)}" x2="${f2(cx + 10)}" y2="${f2(cy)}"/>
      <line x1="${f2(cx)}" y1="${f2(cy - 10)}" x2="${f2(cx)}" y2="${f2(cy + 10)}"/>
      <circle cx="${f2(cx)}" cy="${f2(cy)}" r="3.4"/>
      <text class="center-label" x="${f2(labelX)}" y="${f2(labelY)}" text-anchor="${layout.anchor}">圆心 ${coordinate}</text>
    </g>`;
}).join("\n");

function diamondPoints(cx, cy, radius) {
  return [
    [cx, cy - radius],
    [cx + radius, cy],
    [cx, cy + radius],
    [cx - radius, cy],
  ]
    .map(([x, y]) => `${f2(x)},${f2(y)}`)
    .join(" ");
}

const sharpLayout = {
  bl: { x: -12, y: -13, anchor: "end", text: "(0, 0)" },
  br: { x: 12, y: -13, anchor: "start", text: "(6, 0)" },
  tr: { x: 12, y: -10, anchor: "start", text: "(6, 4)" },
  tl: { x: -12, y: -10, anchor: "end", text: "(0, 4)" },
};

const sharpMarkers = SHARP_CORNERS.map((corner) => {
  const cx = X(corner.point[0]);
  const cy = Y(corner.point[1]);
  const layout = sharpLayout[corner.id];
  return `    <g id="sharp-corner-${corner.id}">
      <polygon class="sharp-tip" points="${diamondPoints(cx, cy, 7.5)}">
        <title>${corner.name} ${layout.text}：直角原板尖角，留在粗圆角轮廓外面作对位</title>
      </polygon>
      <text class="sharp-label" x="${f2(cx + layout.x)}" y="${f2(cy + layout.y)}" text-anchor="${layout.anchor}">${layout.text}</text>
    </g>`;
}).join("\n");

const nearTip = SAMPLE_POINTS.find(
  (item) => item.id === "near-br-5-9-0-1",
).point;
const bottomMid = SAMPLE_POINTS.find(
  (item) => item.id === "bottom-mid-3-0-1",
).point;
const centerPoint = SAMPLE_POINTS.find(
  (item) => item.id === "center-3-2",
).point;
const nearX = X(nearTip[0]);
const nearY = Y(nearTip[1]);
const bottomX = X(bottomMid[0]);
const bottomY = Y(bottomMid[1]);
const centerX = X(centerPoint[0]);
const centerY = Y(centerPoint[1]);

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg id="plate-edge-diagram" xmlns="http://www.w3.org/2000/svg" width="${SVG_WIDTH}" height="${SVG_HEIGHT}" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}" role="img" aria-labelledby="plate-edge-title plate-edge-desc">
  <title id="plate-edge-title">横 6 竖 4 名牌的 R=0.5 圆角轮廓</title>
  <desc id="plate-edge-desc">直角矩形 (0,0)、(6,0)、(6,4)、(0,4) 画细线，面积 24、周长 20。圆角轮廓保留四条直线：底边 (0.5,0) 到 (5.5,0) 长 5，右边 (6,0.5) 到 (6,3.5) 长 3，顶边 (5.5,4) 到 (0.5,4) 长 5，左边 (0,3.5) 到 (0,0.5) 长 3；四个圆心分别为 (5.5,0.5)、(5.5,3.5)、(0.5,3.5)、(0.5,0.5)，每段半径 0.5 的四分之一圆弧。直边总长 16，弧长合计 3.1416，轮廓总长 19.1416，圆角面积 23.7854，即 23 加四分之一个圆周率。尖角 (6,0) 距右下圆心 0.7071，点 (5.9,0.1) 距离 0.5657，均在轮廓外；(3,0.1) 与中心 (3,2) 在轮廓内；(5.5,0) 在粗线上。</desc>

  <style>
    .svg-text { font-family: ${FONT}; }
    .grid-line { stroke: ${GRID_INK}; stroke-width: 1; }
    .dimension-line { stroke: #aab6c5; stroke-width: 1.2; fill: none; }
    .dimension-extension { stroke: #cbd5e1; stroke-width: 1; }
    .dimension-text { font-family: ${FONT}; font-size: 13px; fill: #64748b; font-weight: 600; }
    .tick { font-family: ${FONT}; font-size: 12px; fill: #94a3b8; }
    .sharp-rectangle { fill: none; stroke: ${THIN_INK}; stroke-width: 1.8; stroke-linejoin: miter; }
    .rounded-fill { fill: #eaf2ff; fill-opacity: 0.92; }
    .rounded-outline { fill: none; stroke: ${INK}; stroke-width: 5.5; stroke-linecap: round; stroke-linejoin: round; }
    .endpoint-marker { fill: #ffffff; stroke: ${INK}; stroke-width: 2.2; }
    .center-marker line { stroke: ${BLUE}; stroke-width: 2; stroke-linecap: round; }
    .center-marker circle { fill: ${BLUE}; }
    .center-label { font-family: ${FONT}; font-size: 13px; font-weight: 700; fill: ${BLUE}; stroke: #ffffff; stroke-width: 3.2px; paint-order: stroke; stroke-linejoin: round; }
    .sharp-tip { fill: #ffffff; stroke: ${RED}; stroke-width: 2.4; }
    .sharp-label { font-family: ${FONT}; font-size: 14px; font-weight: 800; fill: #b91c1c; stroke: #ffffff; stroke-width: 3px; paint-order: stroke; stroke-linejoin: round; }
    .sample-orange { fill: ${ORANGE}; stroke: #ffffff; stroke-width: 1.8; }
    .sample-green { fill: ${GREEN}; stroke: #ffffff; stroke-width: 2; }
    .sample-center { fill: #2563eb; stroke: #ffffff; stroke-width: 2.4; }
    .sample-label { font-family: ${FONT}; font-size: 13px; font-weight: 700; stroke: #ffffff; stroke-width: 3.2px; paint-order: stroke; stroke-linejoin: round; }
    .callout-line { stroke: ${ORANGE}; stroke-width: 1.3; stroke-dasharray: 3 3; fill: none; }
    .legend-text { font-family: ${FONT}; font-size: 13px; fill: #334155; font-weight: 600; }
  </style>

  <rect x="0" y="0" width="${SVG_WIDTH}" height="${SVG_HEIGHT}" fill="#ffffff"/>

  <g id="coordinate-grid">
    ${gridLines.map((line) => `    ${line.replace("<line", '<line class="grid-line"')}`).join("\n")}
  </g>

  <g id="dimensions">
    <line class="dimension-extension" x1="${f2(X(0))}" y1="${f2(Y(0))}" x2="${f2(X(0))}" y2="592"/>
    <line class="dimension-extension" x1="${f2(X(6))}" y1="${f2(Y(0))}" x2="${f2(X(6))}" y2="592"/>
    <line class="dimension-line" x1="${f2(X(0))}" y1="585" x2="${f2(X(6))}" y2="585"/>
    <line class="dimension-line" x1="${f2(X(0) - 6)}" y1="580" x2="${f2(X(0) - 6)}" y2="590"/>
    <line class="dimension-line" x1="${f2(X(6) + 6)}" y1="580" x2="${f2(X(6) + 6)}" y2="590"/>
    <text class="dimension-text" x="${f2((X(0) + X(6)) / 2)}" y="610" text-anchor="middle">横 6 · 直角原板宽度</text>

    <line class="dimension-extension" x1="${f2(X(0))}" y1="${f2(Y(4))}" x2="45" y2="${f2(Y(4))}"/>
    <line class="dimension-extension" x1="${f2(X(0))}" y1="${f2(Y(0))}" x2="45" y2="${f2(Y(0))}"/>
    <line class="dimension-line" x1="52" y1="${f2(Y(4))}" x2="52" y2="${f2(Y(0))}"/>
    <line class="dimension-line" x1="47" y1="${f2(Y(4))}" x2="57" y2="${f2(Y(4))}"/>
    <line class="dimension-line" x1="47" y1="${f2(Y(0))}" x2="57" y2="${f2(Y(0))}"/>
    <text class="dimension-text" transform="translate(28 ${f2((Y(0) + Y(4)) / 2)}) rotate(-90)" text-anchor="middle">竖 4 · 直角原板高度</text>
  </g>

  <g id="axis-ticks">
    ${tickLabels.join("\n    ")}
  </g>

  <!-- 圆角后围起来的板面 -->
  <path id="rounded-plate-fill" class="rounded-fill" d="${outlineD}"/>

  <!-- 直角原板：细线，完整保留四个 90° 尖角和角部直边延长段 -->
  <path id="sharp-rectangle" class="sharp-rectangle" d="M ${f2(X(0))} ${f2(Y(0))} L ${f2(X(6))} ${f2(Y(0))} L ${f2(X(6))} ${f2(Y(4))} L ${f2(X(0))} ${f2(Y(4))} Z"/>

  <!-- 最终铣削轮廓：四段直线 + 四段四分之一圆弧 -->
  <path id="rounded-outline" class="rounded-outline" d="${outlineD}"/>

  <g id="arc-centers">
${centerMarkers}
  </g>

  <g id="arc-line-endpoints">
${endpointMarkers}
  </g>

  <g id="original-sharp-corners">
${sharpMarkers}
  </g>

  <g id="workshop-sample-points">
    <line class="callout-line" x1="566" y1="500" x2="${f2(nearX - 5)}" y2="${f2(nearY - 1)}"/>
    <text class="sample-label" x="558" y="486" text-anchor="end" fill="${ORANGE}">
      <tspan x="558" dy="0">(5.9, 0.1) · 轮廓外</tspan>
      <tspan x="558" dy="17">距右下圆心 0.5657</tspan>
    </text>
    <circle id="sample-near-tip-5-9-0-1" class="sample-orange" cx="${f2(nearX)}" cy="${f2(nearY)}" r="4.6"/>

    <circle id="sample-bottom-mid-3-0-1" class="sample-green" cx="${f2(bottomX)}" cy="${f2(bottomY)}" r="5.2"/>
    <text class="sample-label" x="${f2(bottomX)}" y="490" text-anchor="middle" fill="${GREEN}">(3, 0.1) · 板内</text>

    <circle id="plate-center-3-2" class="sample-center" cx="${f2(centerX)}" cy="${f2(centerY)}" r="7.2"/>
    <text class="sample-label" x="${f2(centerX + 16)}" y="${f2(centerY - 12)}" fill="#1d4ed8">牌子中心 (3, 2)</text>

    <text id="label-br-arc-start" class="sample-label" x="558" y="566" text-anchor="middle" fill="${INK}">(5.5, 0) · 粗线弧端</text>
    <text id="label-right-br-endpoint" class="sample-label" x="612" y="470" text-anchor="start" fill="${INK}">(6, 0.5)</text>
  </g>

  <g id="legend">
    <line x1="96" y1="632" x2="128" y2="632" stroke="${THIN_INK}" stroke-width="1.8"/>
    <text class="legend-text" x="136" y="637">直角矩形细线</text>

    <line x1="260" y1="632" x2="294" y2="632" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/>
    <text class="legend-text" x="302" y="637">圆角轮廓粗线</text>

    <polygon points="${diamondPoints(455, 632, 7)}" fill="#ffffff" stroke="${RED}" stroke-width="2.2"/>
    <text class="legend-text" x="470" y="637">红色菱形：四个露在粗线外的原尖角</text>
  </g>
</svg>
`;

const svgInline = svg.replace(
  /^<\?xml version="1\.0" encoding="UTF-8\?>\n/,
  "",
);

const edgeList = STRAIGHT_EDGES.map(
  (edge) =>
    `<li><span>${edge.name} · 长 ${edge.length}</span><code>(${edge.start[0]}, ${edge.start[1]}) → (${edge.end[0]}, ${edge.end[1]})</code></li>`,
).join("\n          ");

const centerList = CORNER_ARCS.map(
  (arc) =>
    `<li><code>(${arc.center[0]}, ${arc.center[1]})</code><span>${arc.name} · R=${arc.radius}</span></li>`,
).join("\n          ");

const pointRows = report.pointChecks
  .map((check) => {
    const status = check.classification.boundary
      ? '<span class="status boundary">轮廓上</span>'
      : check.classification.inside
        ? '<span class="status inside">牌子内</span>'
        : '<span class="status outside">轮廓外</span>';
    const distance = check.centerDistanceFixed4 ?? "—";
    return `<tr>
        <td><code>${check.label}</code></td>
        <td>${distance}</td>
        <td>${status}</td>
      </tr>`;
  })
  .join("\n        ");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>圆角名牌车间核对页 · 19.1416 / 23.7854</title>
  <style>
    :root { color-scheme: light; --ink:#0f172a; --muted:#64748b; --line:#e2e8f0; --blue:#1d4ed8; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      padding: 28px 18px;
      background: linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%);
      font-family: ${FONT};
      color: var(--ink);
    }
    .page {
      max-width: 1180px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid var(--line);
      border-radius: 20px;
      box-shadow: 0 18px 50px rgba(15, 23, 42, 0.10);
      overflow: hidden;
    }
    header { padding: 30px 38px 18px; border-bottom: 1px solid var(--line); }
    h1 { margin: 0 0 8px; font-size: clamp(24px, 3vw, 34px); line-height: 1.2; letter-spacing: -0.02em; }
    .subtitle { margin: 0; color: var(--muted); font-size: 15px; line-height: 1.7; }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 350px;
      gap: 0;
    }
    .diagram { padding: 18px 10px 8px 18px; min-width: 0; }
    .diagram svg { display: block; width: 100%; height: auto; }
    aside {
      padding: 24px 26px 28px;
      border-left: 1px solid var(--line);
      background: #f8fafc;
    }
    aside h2 { margin: 0 0 14px; font-size: 21px; }
    aside h3 { margin: 22px 0 10px; font-size: 14px; color: #334155; text-transform: none; }
    .metric-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .metric {
      padding: 12px 13px;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: #ffffff;
    }
    .metric span { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; }
    .metric strong { font-size: 21px; font-variant-numeric: tabular-nums; }
    .metric.primary { grid-column: 1 / -1; background: #0f172a; border-color: #0f172a; color: #fff; }
    .metric.primary span { color: #cbd5e1; }
    .metric.primary strong { color: #ffffff; font-size: 28px; }
    ul.coords { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
    ul.coords li { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; flex-wrap: wrap; font-size: 13px; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: #eef2ff; color: #3730a3; padding: 2px 6px; border-radius: 6px; white-space: nowrap; }
    ul.coords code { font-size: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; background: #fff; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
    th, td { padding: 8px 9px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
    th { background: #f1f5f9; color: #475569; font-weight: 700; }
    tr:last-child td { border-bottom: 0; }
    td:nth-child(2) { white-space: nowrap; font-variant-numeric: tabular-nums; }
    .status { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 800; white-space: nowrap; }
    .status.inside { background: #dcfce7; color: #166534; }
    .status.boundary { background: #dbeafe; color: #1e40af; }
    .status.outside { background: #fee2e2; color: #991b1b; }
    .formula { margin: 16px 0 0; padding: 12px; border-radius: 12px; background: #eef2ff; color: #3730a3; font-size: 13px; line-height: 1.7; }
    .verification { margin: 14px 0 0; color: var(--muted); font-size: 12px; line-height: 1.7; }
    footer { padding: 14px 38px 26px; color: #94a3b8; font-size: 12px; }
    @media (max-width: 960px) {
      .layout { grid-template-columns: 1fr; }
      aside { border-left: 0; border-top: 1px solid var(--line); }
      .diagram { padding: 10px; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header>
      <h1>圆角名牌 · 车间铣削核对页</h1>
      <p class="subtitle">横 6、竖 4 的直角原板保留为细线；四个角统一收成半径 0.5 的四分之一圆弧，最终轮廓用粗线绘制。四个原尖角仍在木板上作为对位标记，但全部落在粗圆角轮廓之外。</p>
    </header>

    <section class="layout">
      <div class="diagram">
${svgInline}
      </div>

      <aside aria-label="车间核对台账">
        <h2>数值台账</h2>
        <div class="metric-grid">
          <div class="metric"><span>直角面积</span><strong>24</strong></div>
          <div class="metric"><span>直角周长</span><strong>20</strong></div>
          <div class="metric"><span>四条直边</span><strong>16</strong></div>
          <div class="metric"><span>四段圆弧</span><strong>3.1416</strong></div>
          <div class="metric primary"><span>整圈轮廓长度</span><strong>19.1416</strong></div>
          <div class="metric primary"><span>圆角围合面积</span><strong>23.7854</strong></div>
        </div>

        <h3>四段直线（端点与长度）</h3>
        <ul class="coords">
          ${edgeList}
        </ul>

        <h3>四个圆弧圆心（R = 0.5）</h3>
        <ul class="coords">
          ${centerList}
        </ul>

        <h3>关键点位核对</h3>
        <table>
          <thead><tr><th>点</th><th>到相关圆心</th><th>位置</th></tr></thead>
          <tbody>
          ${pointRows}
          </tbody>
        </table>

        <p class="formula">
          面积：24 − 4 × (0.5² − π × 0.5² / 4) = <strong>23 + π/4 = 23.7854</strong><br/>
          周长：5 + 3 + 5 + 3 + 4 × (π × 0.5 / 2) = <strong>16 + π = 19.1416</strong>
        </p>
        <p class="verification">
          生成器会断言上述四位小数和 SVG path；可用 <code>node --test test/plate-edge.test.mjs</code> 复核几何。
          原有多边形面积、重心和圆弧—直线交点逻辑未修改。
        </p>
      </aside>
    </section>

    <footer>坐标单位与题面一致；SVG 仅做等比屏幕映射，y 轴在画面中向上。</footer>
  </main>
</body>
</html>
`;

const reportWithArtifacts = {
  ...report,
  artifacts: {
    svg: "plate-edge.svg",
    html: "plate-edge.html",
    index: "index.html",
  },
  screenView: VIEW,
  svgPathD: outlineD,
};

writeFileSync(join(ROOT, "plate-edge.svg"), svg, "utf8");
writeFileSync(join(ROOT, "plate-edge.html"), html, "utf8");
writeFileSync(join(ROOT, "index.html"), html, "utf8");
writeFileSync(
  join(ROOT, "plate-edge-report.json"),
  `${JSON.stringify(reportWithArtifacts, null, 2)}\n`,
  "utf8",
);

console.log("wrote plate-edge.svg");
console.log("wrote plate-edge.html and index.html");
console.log("wrote plate-edge-report.json");
console.log(`outline path: ${outlineD}`);
console.log(
  `checks: perimeter=${report.lengths.perimeterFixed4}, area=${report.area.roundedFixed4}`,
);

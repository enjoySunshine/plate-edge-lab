/**
 * plate-edge/geometry.mjs
 *
 * Pure geometry for the 6 x 4 nameplate with four R = 0.5 corner fillets.
 *
 * Coordinates are the workshop coordinates from the task: x points right and
 * y points up. The original sharp rectangle is therefore counter-clockwise
 * (0, 0) -> (6, 0) -> (6, 4) -> (0, 4) -> (0, 0). The rounded contour keeps
 * the four straight runs and replaces only the four corner quarters.
 */

export const PLATE = Object.freeze({
  width: 6,
  height: 4,
  radius: 0.5,
  center: Object.freeze([3, 2]),
});

export const SHARP_CORNERS = Object.freeze([
  { id: "bl", name: "左下角尖角", point: [0, 0] },
  { id: "br", name: "右下角尖角", point: [6, 0] },
  { id: "tr", name: "右上角尖角", point: [6, 4] },
  { id: "tl", name: "左上角尖角", point: [0, 4] },
]);

/**
 * Straight runs in the same traversal order as the rounded outline. The first
 * run starts at the end of the bottom-left arc; the last run ends at the
 * start of that arc.
 */
export const STRAIGHT_EDGES = Object.freeze([
  {
    id: "bottom",
    name: "底边直线",
    start: [0.5, 0],
    end: [5.5, 0],
    length: 5,
  },
  {
    id: "right",
    name: "右边直线",
    start: [6, 0.5],
    end: [6, 3.5],
    length: 3,
  },
  {
    id: "top",
    name: "顶边直线",
    start: [5.5, 4],
    end: [0.5, 4],
    length: 5,
  },
  {
    id: "left",
    name: "左边直线",
    start: [0, 3.5],
    end: [0, 0.5],
    length: 3,
  },
]);

/**
 * Each arc is exactly one quarter of a circle. Angles use the usual
 * Cartesian convention (0 points +x and positive angles rotate toward +y).
 */
export const CORNER_ARCS = Object.freeze([
  {
    id: "br",
    name: "右下圆弧",
    center: [5.5, 0.5],
    start: [5.5, 0],
    end: [6, 0.5],
    radius: 0.5,
    startAngle: -Math.PI / 2,
    endAngle: 0,
  },
  {
    id: "tr",
    name: "右上圆弧",
    center: [5.5, 3.5],
    start: [6, 3.5],
    end: [5.5, 4],
    radius: 0.5,
    startAngle: 0,
    endAngle: Math.PI / 2,
  },
  {
    id: "tl",
    name: "左上圆弧",
    center: [0.5, 3.5],
    start: [0.5, 4],
    end: [0, 3.5],
    radius: 0.5,
    startAngle: Math.PI / 2,
    endAngle: Math.PI,
  },
  {
    id: "bl",
    name: "左下圆弧",
    center: [0.5, 0.5],
    start: [0, 0.5],
    end: [0.5, 0],
    radius: 0.5,
    startAngle: Math.PI,
    endAngle: (3 * Math.PI) / 2,
  },
]);

/** Ordered line/arc commands for the complete rounded contour. */
export const CONTOUR_COMMANDS = Object.freeze([
  {
    kind: "line",
    edgeId: "bottom",
    from: STRAIGHT_EDGES[0].start,
    to: STRAIGHT_EDGES[0].end,
  },
  { kind: "arc", arcId: "br", arc: CORNER_ARCS[0] },
  {
    kind: "line",
    edgeId: "right",
    from: STRAIGHT_EDGES[1].start,
    to: STRAIGHT_EDGES[1].end,
  },
  { kind: "arc", arcId: "tr", arc: CORNER_ARCS[1] },
  {
    kind: "line",
    edgeId: "top",
    from: STRAIGHT_EDGES[2].start,
    to: STRAIGHT_EDGES[2].end,
  },
  { kind: "arc", arcId: "tl", arc: CORNER_ARCS[2] },
  {
    kind: "line",
    edgeId: "left",
    from: STRAIGHT_EDGES[3].start,
    to: STRAIGHT_EDGES[3].end,
  },
  { kind: "arc", arcId: "bl", arc: CORNER_ARCS[3] },
]);

/** Points explicitly called out in the workshop handoff. */
export const SAMPLE_POINTS = Object.freeze([
  {
    id: "sharp-br-6-0",
    label: "右下原尖角 (6, 0)",
    point: [6, 0],
    role: "original sharp corner left as alignment mark",
    relatedArcId: "br",
  },
  {
    id: "near-br-5-9-0-1",
    label: "靠近尖角 (5.9, 0.1)",
    point: [5.9, 0.1],
    role: "near-tip point outside the rounded contour",
    relatedArcId: "br",
  },
  {
    id: "bottom-mid-3-0-1",
    label: "底边中段 (3, 0.1)",
    point: [3, 0.1],
    role: "interior point just above the bottom straight edge",
  },
  {
    id: "center-3-2",
    label: "牌子中心 (3, 2)",
    point: [3, 2],
    role: "symmetry center and interior point",
  },
  {
    id: "br-arc-start-5-5-0",
    label: "右下圆弧起点 (5.5, 0)",
    point: [5.5, 0],
    role: "tangent endpoint on the thick rounded outline",
    relatedArcId: "br",
  },
]);

export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export const fixed4 = (value) => value.toFixed(4);

/**
 * Signed distance to an axis-aligned rounded rectangle. Negative values are
 * inside, zero is on the contour, and positive values are outside.
 */
export function roundedRectangleSignedDistance(point, plate = PLATE) {
  const [x, y] = point;
  const halfWidth = plate.width / 2;
  const halfHeight = plate.height / 2;
  const innerHalfWidth = halfWidth - plate.radius;
  const innerHalfHeight = halfHeight - plate.radius;

  const qx = Math.abs(x - plate.center[0]) - innerHalfWidth;
  const qy = Math.abs(y - plate.center[1]) - innerHalfHeight;
  const outsideX = Math.max(qx, 0);
  const outsideY = Math.max(qy, 0);

  return (
    Math.hypot(outsideX, outsideY) +
    Math.min(Math.max(qx, qy), 0) -
    plate.radius
  );
}

export function classifyPoint(point, epsilon = 1e-9) {
  const sdf = roundedRectangleSignedDistance(point);
  return {
    sdf,
    inside: sdf <= epsilon,
    boundary: Math.abs(sdf) <= epsilon,
    outside: sdf > epsilon,
  };
}

export function cornerDistanceReport(point, arc) {
  return distance(point, arc.center);
}

export function buildPlateReport() {
  const straightLength = STRAIGHT_EDGES.reduce(
    (sum, edge) => sum + edge.length,
    0,
  );
  const measuredStraightLength = STRAIGHT_EDGES.reduce(
    (sum, edge) => sum + distance(edge.start, edge.end),
    0,
  );

  const arcLengthEach = (PLATE.radius * Math.PI) / 2;
  const arcLengthTotal = CORNER_ARCS.length * arcLengthEach;
  const perimeter = straightLength + arcLengthTotal;

  const sharpArea = PLATE.width * PLATE.height;
  const sharpPerimeter = 2 * (PLATE.width + PLATE.height);
  const removedPerCorner =
    PLATE.radius ** 2 - (Math.PI * PLATE.radius ** 2) / 4;
  const removedTotal = CORNER_ARCS.length * removedPerCorner;
  const roundedArea = sharpArea - removedTotal;

  const pointChecks = SAMPLE_POINTS.map((sample) => {
    const classification = classifyPoint(sample.point);
    const arc = sample.relatedArcId
      ? CORNER_ARCS.find((item) => item.id === sample.relatedArcId)
      : undefined;
    const centerDistance = arc ? cornerDistanceReport(sample.point, arc) : null;
    return {
      id: sample.id,
      label: sample.label,
      point: sample.point,
      role: sample.role,
      classification: {
        inside: classification.inside,
        boundary: classification.boundary,
        outside: classification.outside,
        signedDistance: classification.sdf,
      },
      relatedCenter: arc ? arc.center : null,
      centerDistance,
      centerDistanceFixed4:
        centerDistance === null ? null : fixed4(centerDistance),
    };
  });

  return {
    plate: { ...PLATE, center: [...PLATE.center] },
    originalRectangle: {
      corners: SHARP_CORNERS.map((corner) => ({
        id: corner.id,
        point: [...corner.point],
      })),
      area: sharpArea,
      perimeter: sharpPerimeter,
      areaFixed4: fixed4(sharpArea),
      perimeterFixed4: fixed4(sharpPerimeter),
    },
    straightEdges: STRAIGHT_EDGES.map((edge) => ({
      id: edge.id,
      start: [...edge.start],
      end: [...edge.end],
      length: edge.length,
    })),
    arcSegments: CORNER_ARCS.map((arc) => ({
      id: arc.id,
      center: [...arc.center],
      start: [...arc.start],
      end: [...arc.end],
      radius: arc.radius,
      arcLength: arcLengthEach,
      arcLengthFixed4: fixed4(arcLengthEach),
    })),
    lengths: {
      straightTotal: straightLength,
      measuredStraightTotal: measuredStraightLength,
      arcEach: arcLengthEach,
      arcTotal: arcLengthTotal,
      arcTotalFixed4: fixed4(arcLengthTotal),
      perimeter: perimeter,
      perimeterFixed4: fixed4(perimeter),
    },
    area: {
      sharp: sharpArea,
      removedPerCorner: removedPerCorner,
      removedTotal: removedTotal,
      rounded: roundedArea,
      roundedFixed4: fixed4(roundedArea),
      expression: "23 + π/4",
    },
    centroid: [...PLATE.center],
    pointChecks,
  };
}

/**
 * Build the SVG path in screen coordinates. `map.x` maps workshop x to SVG x
 * and `map.y` maps workshop y (up) to SVG y (down). The contour is traversed
 * in the task's Cartesian counter-clockwise order; after the y flip every
 * quarter arc uses SVG sweep flag 0 in the direct screen-coordinate path.
 */
export function buildScreenOutlinePath(map, digits = 4) {
  const fmt = (value) => Number(value.toFixed(digits)).toString();
  const point = (p) => `${fmt(map.x(p[0]))} ${fmt(map.y(p[1]))}`;
  const radius = fmt(PLATE.radius * map.scale);

  const commands = [`M ${point(CONTOUR_COMMANDS[0].from)}`];

  for (const command of CONTOUR_COMMANDS) {
    if (command.kind === "line") {
      commands.push(`L ${point(command.to)}`);
    } else {
      const arc = command.arc;
      commands.push(
        `A ${radius} ${radius} 0 0 0 ${fmt(map.x(arc.end[0]))} ${fmt(map.y(arc.end[1]))}`,
      );
    }
  }

  commands.push("Z");
  return commands.join(" ");
}

/** Screen-space mapper used by the generated page. */
export function createScreenMapper({
  left = 110,
  bottom = 520,
  scale = 88,
} = {}) {
  return {
    left,
    bottom,
    scale,
    x: (x) => left + x * scale,
    y: (y) => bottom - y * scale,
  };
}

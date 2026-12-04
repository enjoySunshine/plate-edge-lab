import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CORNER_ARCS,
  PLATE,
  SAMPLE_POINTS,
  STRAIGHT_EDGES,
  buildPlateReport,
  buildScreenOutlinePath,
  classifyPoint,
  createScreenMapper,
  distance,
  fixed4,
  roundedRectangleSignedDistance,
} from "../plate-edge/geometry.mjs";

const report = buildPlateReport();

test("original right-angle plate keeps area 24 and perimeter 20", () => {
  assert.equal(PLATE.width * PLATE.height, 24);
  assert.equal(2 * (PLATE.width + PLATE.height), 20);
  assert.equal(report.originalRectangle.areaFixed4, "24.0000");
  assert.equal(report.originalRectangle.perimeterFixed4, "20.0000");
  assert.deepEqual(
    report.originalRectangle.corners.map((c) => c.point),
    [
      [0, 0],
      [6, 0],
      [6, 4],
      [0, 4],
    ],
  );
});

test("the four retained straight runs have the specified endpoints and lengths", () => {
  assert.deepEqual(
    STRAIGHT_EDGES.map((edge) => [edge.start, edge.end]),
    [
      [
        [0.5, 0],
        [5.5, 0],
      ],
      [
        [6, 0.5],
        [6, 3.5],
      ],
      [
        [5.5, 4],
        [0.5, 4],
      ],
      [
        [0, 3.5],
        [0, 0.5],
      ],
    ],
  );
  assert.deepEqual(
    STRAIGHT_EDGES.map((edge) => edge.length),
    [5, 3, 5, 3],
  );
  assert.equal(report.lengths.straightTotal, 16);
  assert.equal(report.lengths.measuredStraightTotal, 16);
});

test("four quarter arcs have the specified centers, endpoints, and total length", () => {
  assert.deepEqual(
    CORNER_ARCS.map((arc) => arc.center),
    [
      [5.5, 0.5],
      [5.5, 3.5],
      [0.5, 3.5],
      [0.5, 0.5],
    ],
  );
  assert.deepEqual(
    CORNER_ARCS.map((arc) => [arc.start, arc.end]),
    [
      [
        [5.5, 0],
        [6, 0.5],
      ],
      [
        [6, 3.5],
        [5.5, 4],
      ],
      [
        [0.5, 4],
        [0, 3.5],
      ],
      [
        [0, 0.5],
        [0.5, 0],
      ],
    ],
  );

  for (const arc of CORNER_ARCS) {
    assert.ok(Math.abs(distance(arc.start, arc.center) - 0.5) < 1e-12);
    assert.ok(Math.abs(distance(arc.end, arc.center) - 0.5) < 1e-12);
    assert.equal(fixed4((Math.PI * 0.5) / 2), "0.7854");
  }

  assert.equal(report.lengths.arcEach === undefined, false);
  assert.equal(fixed4(report.lengths.arcTotal), "3.1416");
  assert.ok(Math.abs(report.lengths.arcTotal - Math.PI) < 1e-12);
  assert.equal(fixed4(report.lengths.perimeter), "19.1416");
  assert.ok(Math.abs(report.lengths.perimeter - (16 + Math.PI)) < 1e-12);
});

test("rounded area is 23 + pi/4 and rounds to 23.7854", () => {
  const expected = 23 + Math.PI / 4;
  assert.ok(Math.abs(report.area.rounded - expected) < 1e-12);
  assert.equal(report.area.roundedFixed4, "23.7854");
  assert.equal(fixed4(report.area.removedTotal), "0.2146");
  assert.ok(Math.abs(report.area.removedTotal - (1 - Math.PI / 4)) < 1e-12);
});

test("workshop sample points have the stated inside, boundary, and outside status", () => {
  const byId = Object.fromEntries(
    report.pointChecks.map((check) => [check.id, check]),
  );

  assert.equal(byId["sharp-br-6-0"].centerDistanceFixed4, "0.7071");
  assert.equal(byId["sharp-br-6-0"].classification.outside, true);
  assert.ok(byId["sharp-br-6-0"].centerDistance > 0.5);

  assert.equal(byId["near-br-5-9-0-1"].centerDistanceFixed4, "0.5657");
  assert.equal(byId["near-br-5-9-0-1"].classification.outside, true);
  assert.ok(byId["near-br-5-9-0-1"].centerDistance > 0.5);

  assert.equal(byId["bottom-mid-3-0-1"].classification.inside, true);
  assert.equal(byId["bottom-mid-3-0-1"].classification.boundary, false);
  assert.equal(byId["center-3-2"].classification.inside, true);
  assert.deepEqual(report.centroid, [3, 2]);

  assert.equal(byId["br-arc-start-5-5-0"].centerDistanceFixed4, "0.5000");
  assert.equal(byId["br-arc-start-5-5-0"].classification.boundary, true);
  assert.equal(byId["br-arc-start-5-5-0"].classification.inside, true);
});

test("SDF classification agrees with explicit distance checks", () => {
  assert.ok(roundedRectangleSignedDistance([6, 0]) > 0);
  assert.ok(roundedRectangleSignedDistance([5.9, 0.1]) > 0);
  assert.ok(roundedRectangleSignedDistance([3, 0.1]) < 0);
  assert.ok(roundedRectangleSignedDistance([3, 2]) < 0);
  assert.ok(Math.abs(roundedRectangleSignedDistance([5.5, 0])) < 1e-12);
  assert.equal(classifyPoint([5.5, 0]).boundary, true);
  assert.equal(SAMPLE_POINTS.length, 5);
});

test("screen path places every specified endpoint at its mapped coordinate", () => {
  const map = createScreenMapper({ left: 110, bottom: 520, scale: 88 });
  const d = buildScreenOutlinePath(map);

  for (const edge of STRAIGHT_EDGES) {
    for (const p of [edge.start, edge.end]) {
      const expected = `${Number(map.x(p[0]).toFixed(4))} ${Number(map.y(p[1]).toFixed(4))}`;
      assert.ok(
        d.includes(expected),
        `path should contain ${expected}; got ${d}`,
      );
    }
  }
  for (const arc of CORNER_ARCS) {
    for (const p of [arc.start, arc.end]) {
      const expected = `${Number(map.x(p[0]).toFixed(4))} ${Number(map.y(p[1]).toFixed(4))}`;
      assert.ok(
        d.includes(expected),
        `path should contain ${expected}; got ${d}`,
      );
    }
  }

  // The first command is the bottom-left tangent (0.5, 0), mapped to (154, 520).
  assert.ok(d.startsWith("M 154 520"));
  // The final BL arc ends at the same point and the path closes.
  assert.ok(d.endsWith("A 44 44 0 0 0 154 520 Z"));
});

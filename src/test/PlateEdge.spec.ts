import { describe, expect, it } from "vitest";
import { Circle, Polygon } from "../Op";
import { Group } from "../Pt";

const values = (value: ArrayLike<number>) => Array.from(value);
const segment = (a: number[], b: number[]) => Group.fromArray([a, b]);

const sharpRectangle = [
  [0, 0],
  [6, 0],
  [6, 4],
  [0, 4],
];
const sharpGroup = Group.fromArray(sharpRectangle);

const cornerTangencies = [
  {
    id: "bottom-right",
    center: [5.5, 0.5],
    circleEndpoints: [
      { line: segment([0.5, 0], [5.5, 0]), point: [5.5, 0] },
      { line: segment([6, 0.5], [6, 3.5]), point: [6, 0.5] },
    ],
  },
  {
    id: "top-right",
    center: [5.5, 3.5],
    circleEndpoints: [
      { line: segment([6, 3.5], [6, 0.5]), point: [6, 3.5] },
      { line: segment([5.5, 4], [0.5, 4]), point: [5.5, 4] },
    ],
  },
  {
    id: "top-left",
    center: [0.5, 3.5],
    circleEndpoints: [
      { line: segment([0.5, 4], [5.5, 4]), point: [0.5, 4] },
      { line: segment([0, 3.5], [0, 0.5]), point: [0, 3.5] },
    ],
  },
  {
    id: "bottom-left",
    center: [0.5, 0.5],
    circleEndpoints: [
      { line: segment([0, 0.5], [0, 3.5]), point: [0, 0.5] },
      { line: segment([0.5, 0], [5.5, 0]), point: [0.5, 0] },
    ],
  },
];

describe("plate edge geometry regression", () => {
  it("keeps the original right-angle polygon area, perimeter, and centroid unchanged", () => {
    expect(Polygon.area(sharpRectangle)).toBe(24);
    expect(Polygon.perimeter(sharpGroup, true).total).toBe(20);
    expect(values(Polygon.centroid(sharpGroup))).toEqual([3, 2]);
  });

  it("finds every radius-0.5 arc/straight-line tangency at the specified endpoint", () => {
    for (const corner of cornerTangencies) {
      const circle = Circle.fromCenter(corner.center, 0.5);
      for (const tangency of corner.circleEndpoints) {
        const intersections = Circle.intersectLine2D(circle, tangency.line);
        expect(intersections, corner.id).toHaveLength(1);
        expect(values(intersections[0]), corner.id).toEqual(tangency.point);
      }
    }
  });

  it("keeps the called-out outside and inside points consistent with the corner circles", () => {
    const bottomRight = Circle.fromCenter([5.5, 0.5], 0.5);
    expect(Circle.withinBound(bottomRight, [6, 0])).toBe(false);
    expect(Circle.withinBound(bottomRight, [5.9, 0.1])).toBe(false);
    expect(Circle.withinBound(bottomRight, [5.5, 0], -1e-12)).toBe(true);

    // The center and bottom midpoint are not corner-circle tests; their
    // rounded-rectangle containment is locked by the standalone geometry tests.
    expect(Math.hypot(6 - 5.5, 0 - 0.5)).toBeCloseTo(Math.SQRT1_2, 12);
    expect(Math.hypot(5.9 - 5.5, 0.1 - 0.5)).toBeCloseTo(Math.sqrt(0.32), 12);
  });
});

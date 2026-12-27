import { describe, expect, it } from "vitest";
import { centeredCrop, moveCrop, resizeCrop, rotateCrop } from "./avatar-crop";

describe("avatar crop", () => {
  const landscape = { width: 1200, height: 800 };
  const portrait = { width: 800, height: 1200 };
  const initial = centeredCrop(landscape);

  it("starts with the largest centered square in either orientation", () => {
    expect(initial).toEqual({ x: 200, y: 0, size: 800 });
    expect(centeredCrop(portrait)).toEqual({ x: 0, y: 200, size: 800 });
  });

  it("keeps a fractional selection inside the source even at extreme offsets", () => {
    const crop = resizeCrop(initial, landscape, 333.5);
    expect(moveCrop(crop, landscape, -9999, 9999)).toEqual({ x: 0, y: 466.5, size: 333.5 });
  });

  it.each([
    ["nw", 600, 400], ["ne", 400, 400], ["sw", 600, 200], ["se", 400, 200],
  ] as const)("anchors the opposite corner when dragging %s", (corner, x, y) => {
    const crop = resizeCrop(initial, landscape, 400);
    const small = resizeCrop(crop, landscape, 0, corner);
    expect(small).toEqual({ x, y, size: 200 });
    expect(resizeCrop(small, landscape, 9999, corner)).toEqual(resizeCrop(crop, landscape, 600, corner));
  });

  it("grows from the center and slides back into bounds near an edge", () => {
    const crop = resizeCrop(initial, landscape, 400);
    expect(crop).toEqual({ x: 400, y: 200, size: 400 });
    expect(resizeCrop({ ...crop, x: 0 }, landscape, 900)).toEqual({ x: 0, y: 0, size: 800 });
  });

  it("retains the selected region through four clockwise turns", () => {
    const start = { x: 796, y: 132, size: 351 };
    let crop = rotateCrop(start, landscape);
    expect(crop).toEqual({ x: 317, y: 796, size: 351 });
    for (const bounds of [portrait, landscape, portrait]) crop = rotateCrop(crop, bounds);
    expect(crop).toEqual(start);
  });
});

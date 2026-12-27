export type ImageSize = { width: number; height: number };
export type Crop = { x: number; y: number; size: number };
export type Corner = "nw" | "ne" | "se" | "sw";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function centeredCrop({ width, height }: ImageSize): Crop {
  const size = Math.min(width, height);
  return { x: (width - size) / 2, y: (height - size) / 2, size };
}

export function moveCrop(crop: Crop, bounds: ImageSize, dx: number, dy: number): Crop {
  return {
    x: clamp(crop.x + dx, 0, bounds.width - crop.size),
    y: clamp(crop.y + dy, 0, bounds.height - crop.size),
    size: crop.size,
  };
}

// Work in oriented source pixels, independent of the displayed image and device scale.
export function resizeCrop(crop: Crop, bounds: ImageSize, size: number, corner?: Corner): Crop {
  const shortSide = Math.min(bounds.width, bounds.height);
  const min = shortSide / 4;
  if (!corner) {
    size = clamp(size, min, shortSide);
    const delta = (crop.size - size) / 2;
    return moveCrop({ ...crop, size }, bounds, delta, delta);
  }

  const west = corner.endsWith("w");
  const north = corner.startsWith("n");
  const maxWidth = west ? crop.x + crop.size : bounds.width - crop.x;
  const maxHeight = north ? crop.y + crop.size : bounds.height - crop.y;
  size = clamp(size, min, Math.min(maxWidth, maxHeight));
  return {
    x: west ? crop.x + crop.size - size : crop.x,
    y: north ? crop.y + crop.size - size : crop.y,
    size,
  };
}

export function rotateCrop(crop: Crop, bounds: ImageSize): Crop {
  return { x: bounds.height - crop.y - crop.size, y: crop.x, size: crop.size };
}

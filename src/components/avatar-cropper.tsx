"use client";

import { RotateCw, Undo2 } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { centeredCrop, moveCrop, resizeCrop, rotateCrop, type Corner, type Crop } from "@/lib/avatar-crop";

const corners = { nw: "左上", ne: "右上", se: "右下", sw: "左下" } as const;
const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

function draw(canvas: HTMLCanvasElement, image: ImageBitmap, turns: number, crop?: Crop) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const width = turns % 2 ? image.height : image.width;
  const height = turns % 2 ? image.width : image.height;
  context.resetTransform();
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.scale(canvas.width / (crop?.size ?? width), canvas.height / (crop?.size ?? height));
  context.translate(width / 2 - (crop?.x ?? 0), height / 2 - (crop?.y ?? 0));
  context.rotate(turns * Math.PI / 2);
  context.drawImage(image, -image.width / 2, -image.height / 2);
}

type Drag = { id: number; crop: Crop; x: number; y: number; scale: number; corner?: Corner };

export function AvatarCropper({ image, output, disabled }: {
  image: ImageBitmap;
  output: RefObject<HTMLCanvasElement | null>;
  disabled: boolean;
}) {
  const hintId = useId();
  const source = useRef<HTMLCanvasElement>(null);
  const selection = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [crop, setCrop] = useState(() => centeredCrop(image));
  const [turns, setTurns] = useState(0);
  const bounds = turns % 2 ? { width: image.height, height: image.width } : image;
  const { width, height } = bounds;
  const shortSide = Math.min(width, height);
  const sizePercent = Math.round(crop.size / shortSide * 100);
  const fullSquare = width === height && crop.size === width;
  const scale = Math.min(1, 1440 / Math.max(width, height));

  useLayoutEffect(() => {
    selection.current?.focus();
  }, [image]);
  useLayoutEffect(() => {
    if (source.current) draw(source.current, image, turns);
  }, [image, turns]);
  useLayoutEffect(() => {
    if (output.current) draw(output.current, image, turns, crop);
  }, [image, turns, crop, output]);

  function adjust(start: Crop, dx: number, dy: number, corner?: Corner) {
    if (!corner) return moveCrop(start, bounds, dx, dy);
    const horizontal = corner.endsWith("w") ? -dx : dx;
    const vertical = corner.startsWith("n") ? -dy : dy;
    // Project off-axis drags onto the diagonal without jumping when the dominant axis changes.
    const delta = horizontal * vertical < 0 ? horizontal + vertical :
      Math.abs(horizontal) >= Math.abs(vertical) ? horizontal : vertical;
    return resizeCrop(start, bounds, start.size + delta, corner);
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (disabled || event.button !== 0 || !event.isPrimary) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const target = event.target as HTMLElement;
    const ratio = width / rect.width;
    const dx = (event.clientX - rect.left) * ratio - crop.x - crop.size / 2;
    const dy = (event.clientY - rect.top) * ratio - crop.y - crop.size / 2;
    // Touch hit testing can snap a center press to a nearby focusable handle.
    const inCenter = Math.abs(dx) < crop.size / 4 && Math.abs(dy) < crop.size / 4;
    const corner = inCenter ? undefined : target.dataset.corner as Corner | undefined;
    const start = target === source.current ? moveCrop(crop, bounds, dx, dy) : crop;
    if (!corner) {
      event.preventDefault();
      selection.current?.focus({ preventScroll: true });
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, crop: start, x: event.clientX, y: event.clientY, scale: ratio, corner };
    setCrop(start);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (disabled || !start || start.id !== event.pointerId) return;
    setCrop(adjust(start.crop, (event.clientX - start.x) * start.scale, (event.clientY - start.y) * start.scale, start.corner));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const direction = arrows[event.key];
    if (!direction || disabled) return;
    event.preventDefault();
    const step = Math.max(1, Math.round(shortSide / 300)) * (event.shiftKey ? 10 : 1);
    const corner = (event.target as HTMLElement).dataset.corner as Corner | undefined;
    setCrop(adjust(crop, direction[0] * step, direction[1] * step, corner));
  }

  return <>
    <div className="crop-stage">
      <div
        className="crop-source"
        style={{ width: `min(100%, calc(var(--crop-height) * ${width / height}))`, aspectRatio: `${width} / ${height}` }}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onLostPointerCapture={(event) => {
          if (event.pointerId === drag.current?.id) drag.current = null;
        }}
      >
        <canvas ref={source} width={Math.max(1, Math.round(width * scale))} height={Math.max(1, Math.round(height * scale))} aria-hidden="true" />
        <div
          className="crop-selection"
          ref={selection}
          role="group"
          tabIndex={disabled ? -1 : 0}
          aria-label="头像裁切框，方向键移动，按住 Shift 加速"
          aria-describedby={hintId}
          data-profile-dialog-focus
          onKeyDown={onKeyDown}
          style={{
            left: `${crop.x / width * 100}%`, top: `${crop.y / height * 100}%`,
            width: `${crop.size / width * 100}%`, height: `${crop.size / height * 100}%`,
          }}
        >
          {Object.entries(corners).map(([corner, label]) =>
            <span key={corner} data-corner={corner} tabIndex={disabled ? -1 : 0} role="group" aria-label={`${label}角，方向键调整选框大小`} />
          )}
        </div>
      </div>
    </div>
    <p className="crop-hint" id={hintId}>
      {fullSquare ? "先拉动四角缩小选框，再拖动选框。" : "拖动选框调整位置，拉动四角缩放。"}
      <span>也可用方向键微调。</span>
    </p>
    <label className="crop-size">
      选框大小
      <input type="range" min={25} max={100} disabled={disabled} value={sizePercent} aria-valuetext={`${sizePercent}%`}
        onChange={(event) => setCrop(resizeCrop(crop, bounds, shortSide * event.target.valueAsNumber / 100))} />
      <span aria-hidden="true">{sizePercent}%</span>
    </label>
    <div className="crop-tools">
      <canvas ref={output} width={512} height={512} role="img" aria-label="圆形头像预览" />
      <span aria-hidden="true">圆形预览</span>
      <Button variant="ghost" type="button" disabled={disabled} onClick={() => {
        setCrop(rotateCrop(crop, bounds));
        setTurns((turns + 1) % 4);
      }}><RotateCw aria-hidden="true" />旋转</Button>
      <Button variant="ghost" type="button" disabled={disabled} onClick={() => {
        setTurns(0);
        setCrop(centeredCrop(image));
      }}><Undo2 aria-hidden="true" />重置</Button>
    </div>
  </>;
}

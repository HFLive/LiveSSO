"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

function drawSeal(c: CanvasRenderingContext2D, stamp: Path2D, time: number, reduced: boolean) {
  c.translate(240, 240);
  c.strokeStyle = "#f45016";
  c.lineWidth = 0.9;
  const turn = Math.min(1, time / 1.08);
  const shown = reduced ? 1 : 1 - (1 - turn) ** 3;
  // Opposing lathe cuts leave the central letter upright and legible.
  for (const side of [-1, 1]) {
    c.save();
    c.rotate(side * (time * 0.058 + (shown - 1) * 0.83));
    for (let k = 0; k < Math.ceil(120 * shown); k++) {
      const angle = (k * Math.PI) / 60;
      const radius = 129 + Math.sin(angle * 9 + side * time * 0.84) * Math.sin(time * 0.66) * 5;
      c.rotate((side * Math.PI) / 60);
      c.beginPath();
      c.ellipse(radius, 0, 87, 38, (side * Math.PI) / 5, 0, 2 * Math.PI);
      c.stroke();
    }
    c.restore();
  }
  const press = reduced ? 1 : Math.max(0, Math.min(1, (time - 0.48) / 0.29));
  c.globalAlpha = press;
  const scale = 1 + 0.55 * (1 - press) ** 2 - 0.06 * Math.sin(press * Math.PI);
  c.scale(scale, scale);
  c.fillStyle = "#191918";
  c.fill(stamp);
}

export function IdentityArt() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const elapsed = useRef(0);

  useEffect(() => {
    const node = canvas.current;
    const c = node?.getContext("2d");
    if (!c || !node) return;
    const stamp = new Path2D("M-34 -37h23v26h22v-26h23v74H11V11h-22v26h-23z");
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let previous = 0;
    let visible = true;
    let disposed = false;

    function draw() {
      if (!c) return;
      c.save();
      c.clearRect(0, 0, 960, 960);
      c.scale(2, 2);
      drawSeal(c, stamp, media.matches ? 0 : elapsed.current, media.matches);
      c.restore();
    }
    function tick(now: number) {
      const dt = now - previous;
      if (dt >= 32) {
        elapsed.current += Math.min(dt, 80) / 1000;
        previous = now;
        draw();
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      if (disposed) return;
      cancelAnimationFrame(frame);
      draw();
      if (paused || media.matches || !visible || document.hidden) return;
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(node);
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused]);

  const label = paused ? "继续票根动效" : "暂停票根动效";
  return (
    <div className="ticket-seal">
      <canvas aria-hidden="true" width={960} height={960} ref={canvas} />
      <Button
        type="button"
        className="motion-toggle"
        aria-pressed={paused}
        size="icon"
        variant="ghost"
        aria-label={label}
        title={label}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </Button>
    </div>
  );
}

// Decorative only. Never encode user or session information here.
export function PassSerial() {
  return (
    <div className="ticket-serial" aria-hidden="true">
      <div />
      HF &nbsp; 26 &nbsp; 0018
    </div>
  );
}

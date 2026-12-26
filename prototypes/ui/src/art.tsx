import { Motion } from "./motion";
import { useContext, useEffect, useRef } from "react";

type Pen = CanvasRenderingContext2D;
function randomSequence() {
  let n = 73;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

function orbit(c: Pen, time: number) {
  const random = randomSequence();
  const sky = c.createRadialGradient(740, 440, 30, 740, 480, 790);
  sky.addColorStop(0, "#102553");
  sky.addColorStop(0.62, "#080f21");
  sky.addColorStop(1, "#050810");
  c.fillStyle = sky;
  c.fillRect(0, 0, 1440, 900);
  c.fillStyle = "#b0d3ff";
  for (let i = 0; i < 1150; i++) {
    const pulse = 0.5 + 0.5 * Math.sin(time * (0.7 + random()) + i);
    c.globalAlpha = random() ** 3 * (0.27 + 0.62 * pulse);
    const s = random() * 1.9;
    c.fillRect(random() * 1440, random() * 900, s, s);
  }

  const blue = c.createLinearGradient(0, 0, 1440, 0);
  ["#5581ff", "#5acbff", "#4262ff", "#576eff", "#92caff", "#466bff"].forEach(
    (v, i) => blue.addColorStop(i / 5, v),
  );
  c.globalCompositeOperation = "lighter";
  for (let layer = 0; layer < 2; layer++) {
    const drift = Math.sin(time * 0.43 + layer) * 0.52;
    const phase = Math.sin(time * 0.69) * 0.67;
    // The tracers and filaments share the same moving curve.
    const wave = (x: number, t: number) =>
      layer
        ? 610 +
          115 * Math.sin(x * 0.005 + 4.8 + t * 2.3 - drift) +
          140 * t -
          95 * Math.sin(x * 0.0027 + phase * 0.45)
        : 375 +
          210 * Math.sin(x * 0.0042 - 1.5 + t * 1.55 + drift) +
          145 * t +
          58 * Math.cos(x * 0.009 + t - phase);

    c.strokeStyle = blue;
    c.fillStyle = "#96bfff";
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      c.beginPath();
      for (let x = -24; x <= 1464; x += 8) c.lineTo(x, wave(x, t));
      c.lineWidth = i % 8 === 0 ? 1.15 : 0.65;
      c.globalAlpha = (0.1 + 0.7 * (1 - t) ** 2) * (layer ? 0.49 : 0.88);
      c.stroke();
      if (i % 3 === 0) {
        c.globalAlpha *= 0.23;
        c.lineWidth = 22;
        c.stroke();
      }
      for (let k = 0; k < 7; k++) {
        const x = (random() * 1440 + time * (18 + random() * 44)) % 1440;
        c.globalAlpha = 0.18 + random() * 0.62;
        c.beginPath();
        c.arc(x, wave(x, t), random() * 1.6, 0, 2 * Math.PI);
        c.fill();
      }
    }
    // Bright leading points leave a short taper that follows each bend.
    for (let i = 0; i < 3; i++) {
      const x =
        ((time * (layer ? 180 : 235) + i * 590 + layer * 320 + 170) % 1770) -
        80;
      const t = [0.03, 0.28, 0.58][i];
      const tail = c.createLinearGradient(x - 145, 0, x, 0);
      tail.addColorStop(0, "#4a98ff00");
      tail.addColorStop(1, "#9edcff");
      c.strokeStyle = tail;
      c.beginPath();
      for (let a = x - 145; a <= x; a += 5) c.lineTo(a, wave(a, t));
      c.globalAlpha = 0.85;
      c.lineWidth = 1.5;
      c.stroke();
      c.globalAlpha = 0.12;
      c.lineWidth = 6;
      c.stroke();
      const y = wave(x, t);
      const halo = c.createRadialGradient(x, y, 0, x, y, 16);
      halo.addColorStop(0, "#e7faff");
      halo.addColorStop(0.18, "#579aff99");
      halo.addColorStop(1, "#3168ff00");
      c.fillStyle = halo;
      c.globalAlpha = 1;
      c.fillRect(x - 16, y - 16, 32, 32);
    }
  }
}

function isle(c: Pen) {
  const random = randomSequence();
  const sky = c.createLinearGradient(0, 0, 0, 1000);
  ["#b6d6ce", "#e0e7d8", "#f9eacc", "#bdd6c7", "#578e88"].forEach((v, i) =>
    sky.addColorStop(i / 4, v),
  );
  c.fillStyle = sky;
  c.fillRect(0, 0, 800, 1000);
  c.fillStyle = "#fff8dc";
  c.beginPath();
  c.arc(572, 345, 70, 0, Math.PI * 2);
  c.fill();
  function pine(x: number, y: number, h: number) {
    c.beginPath();
    c.moveTo(x, y - h);
    for (let i = 1; i <= 14; i++) {
      const w = (0.04 + i * 0.011) * h * (0.6 + random() * 0.6);
      c.lineTo(x - w, y - h + (i * h) / 13);
      c.lineTo(x, y - h + ((i - 1) * h) / 13);
      c.lineTo(x + w, y - h + (i * h) / 13);
    }
    c.lineTo(x, y + 3);
    c.fill();
  }
  const layers: [number[], string, number][] = [
    [[385, 450, 392, 431, 361, 404, 452, 386, 336], "#afc7b8", 0],
    [[408, 369, 430, 470, 419, 481, 440, 513, 409], "#87ada4", 0],
    [[456, 519, 498, 551, 515, 482, 443, 413, 445], "#61948f", 7],
    [[442, 487, 565, 590, 645, 640, 609, 593, 500], "#407977", 13],
    [[747, 749, 740, 690, 636, 593, 560, 502, 466], "#235c5c", 21],
    [[532, 570, 628, 659, 720, 770, 814, 834, 878], "#12494c", 34],
    [[902, 956, 996, 1020, 1055, 1014, 994, 923, 860], "#245b59", 26],
    [[788, 854, 913, 952, 1013, 1060, 1018, 960, 936], "#103d40", 58],
  ];
  layers.forEach(([ys, tint, trees], idx) => {
    const base = [535, 580, 610, 674, 712, 757, 1030, 1050][idx];
    const fog = c.createLinearGradient(0, base - 154, 0, base);
    fog.addColorStop(0, tint);
    fog.addColorStop(1, idx < 5 ? "#dee3cd" : tint);
    c.fillStyle = fog;
    const noise = Array.from({ length: 1601 }, () => random() - 0.5);
    c.beginPath();
    const ridge = [];
    for (let i = 0; i < 1600; i++) {
      const x = i / 2,
        k = Math.floor(x / 100),
        f = x / 100 - k;
      let y = ys[k] * (1 - f) + ys[k + 1] * f;
      for (let step = 128; step >= 1; step /= 2) {
        const j = Math.floor(i / step),
          q = (i % step) / step;
        y +=
          (noise[j] * (1 - q) + noise[j + 1] * q) *
          Math.pow(step, 0.72) *
          (idx < 5 ? 1.28 : 0.65);
      }
      y = Math.min(base, y);
      ridge.push(y);
      c.lineTo(x, y);
    }
    c.lineTo(800, base);
    c.lineTo(0, base);
    c.fill();
    if (trees)
      ridge.forEach((y, i) => {
        if (y < base - 6 && random() < 0.36)
          pine(i / 2, y + 4, trees * (0.23 + random() ** 3));
      });
    if (idx === 5) {
      // Ripples and a lone boat in the negative space between the slopes.
      for (let i = 0; i < 1600; i++) {
        const x = random() * 800,
          y = 758 + random() * 230;
        c.fillStyle = `rgba(255,251,220,${random() * (Math.abs(x - 575) < random() * 75 ? 0.72 : 0.23)})`;
        c.fillRect(x, y, random() * 28, 0.45 + random() * 0.9);
      }
      c.fillStyle = "#183d40";
      c.fill(new Path2D("M484 842h69l-11 6h-48z M515 840v-61h2v61z"));
      c.fillStyle = "#fcf2ca";
      c.fill(new Path2D("M512 783q-8 32-26 53h26z M520 799v36h20z"));
      c.fillStyle = "#245b5955";
      c.fillRect(489, 851, 61, 2);
    }
  });
  c.strokeStyle = "#214844";
  c.lineWidth = 2;
  for (const [x, y, s] of [
    [515, 212, 1],
    [547, 204, 0.62],
    [566, 225, 0.49],
    [480, 231, 0.45],
  ]) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.stroke(new Path2D("M-13 -4Q-4 -4 0 3 Q4 -4 12 -6"));
    c.restore();
  }
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (random() - 0.5) * 19;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += grain;
  }
  c.putImageData(pixels, 0, 0);
}

const stamp = new Path2D("M-34 -37h23v26h22v-26h23v74H11V11h-22v26h-23z");

function pass(c: Pen, time: number, reduced: boolean) {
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
      const radius =
        129 +
        Math.sin(angle * 9 + side * time * 0.84) * Math.sin(time * 0.66) * 5;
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

const scenes = { orbit, isle, pass };
export type Design = keyof typeof scenes;
const sizes = { orbit: [1440, 900], isle: [800, 1000], pass: [480, 480] };
export function Art({ design }: { design: Design }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { playing, replay, reduced } = useContext(Motion);
  const [w, h] = sizes[design];
  const density = design === "orbit" ? 1 : 2;
  const clock = useRef({ time: 0, design, replay });
  useEffect(() => {
    const c = ref.current?.getContext("2d");
    if (!c) return;
    if (design === "isle") {
      c.save();
      c.scale(2, 2);
      isle(c);
      c.restore();
      return;
    }
    if (
      clock.current.design !== design ||
      clock.current.replay !== replay ||
      reduced
    ) {
      clock.current = { time: 0, design, replay };
    }
    const timer = clock.current;
    const draw = () => {
      c.save();
      c.scale(density, density);
      if (design === "pass") c.clearRect(0, 0, w, h);
      scenes[design](c, timer.time, reduced || (!playing && !timer.time));
      c.restore();
    };
    draw();
    if (reduced || !playing) return;
    let frame: number,
      previous = performance.now();
    function tick(now: number) {
      const dt = now - previous;
      if (dt >= 32) {
        // A background tab should resume at the same phase.
        timer.time += Math.min(dt, 80) / 1000;
        previous = now;
        draw();
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [design, density, w, h, replay, playing, reduced]);
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      width={w * density}
      height={h * density}
      className="art"
    />
  );
}

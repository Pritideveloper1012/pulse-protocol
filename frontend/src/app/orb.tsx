"use client";
import { useEffect, useRef } from "react";
export function Orb() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.scale(2, 2);
    ctx.translate(320, 276);
    let seed = 43;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 1600; i++) {
      const x = rand() * 640 - 320,
        y = rand() * 540 - 270;
      ctx.fillStyle = "rgba(87,239,216," + rand() * 0.45 + ")";
      ctx.fillRect(x, y, rand() * 1.5, 1);
    }
    for (let j = 0; j < 144; j++) {
      const t = Math.PI * (j / 144 - 0.5);
      for (let i = 0; i < 330; i++) {
        const a = (Math.PI * 2 * i) / 330;
        const r =
          185 +
          8 * Math.sin(4 * a + 9 * t) +
          6 * Math.cos(13 * t - 2 * a) +
          rand() * 2;
        const x = r * Math.cos(t) * Math.sin(a),
          y = r * Math.sin(t),
          z = r * Math.cos(t) * Math.cos(a);
        const depth = (z / 190 + 1) * 0.5;
        const shine = Math.pow(Math.abs(Math.sin(t * 5 + 2 * a)), 4);
        const k = 0.4 + rand() * 0.9 + shine * 0.65;
        ctx.fillStyle =
          "rgba(" +
          (50 + shine * 92) +
          ",246," +
          (198 + 50 * depth) +
          "," +
          (0.08 + shine * 0.39 + rand() * 0.29) * (0.32 + depth) * Math.cos(t) +
          ")";
        ctx.fillRect(x * 0.93 - y * 0.37, y * 0.93 + x * 0.37, k, k);
      }
    }
  }, []);
  return (
    <div className="orb" aria-hidden>
      <canvas ref={ref} width="1280" height="1104" />
      <svg viewBox="0 0 640 552">
        <g fill="none" stroke="#68ebd2" strokeOpacity=".34" strokeWidth=".9">
          <circle cx="320" cy="276" r="219" />
          <circle
            cx="320"
            cy="276"
            r="238"
            strokeDasharray="1 8"
            strokeWidth="5"
          />
          <circle cx="320" cy="276" r="208" strokeDasharray="3 6" />
          <ellipse
            cx="320"
            cy="276"
            rx="292"
            ry="109"
            transform="rotate(-31 320 276)"
          />
          <path d="M320 17v34m0 450v34M60 276h38m444 0h38" />
        </g>
        <g fill="#83ffdf" className="shine">
          {[
            [165, 121],
            [495, 144],
            [373, 488],
            [82, 399],
            [555, 150],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3.6" />
          ))}
        </g>
        <defs>
          <linearGradient id="line">
            <stop stopColor="#32e9c5" stopOpacity="0" />
            <stop offset=".25" stopColor="#40ffcb" />
            <stop offset=".5" stopColor="white" />
            <stop offset=".75" stopColor="#40ffcb" />
            <stop offset="1" stopColor="#32e9c5" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          className="shine"
          d="M4 276H209l14 -14 14 14h22l13 24 24 -120 38 183 23 -120 15 33h25l10 -11 11 11h218"
          stroke="url(#line)"
          strokeWidth="4"
          fill="none"
          strokeLinejoin="round"
        />
      </svg>
      <div className="orbtag micro">
        <i /> Pulse monitor
      </div>
    </div>
  );
}

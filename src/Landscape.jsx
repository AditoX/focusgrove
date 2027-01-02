import React, { useEffect, useRef } from "react";

export function paint(canvas) {
  const ctx = canvas.getContext("2d");
  let seed = 28;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.scale(2, 2);
  const sky = ctx.createLinearGradient(0, 0, 0, 420);
  sky.addColorStop(0, "#ebcebb");
  sky.addColorStop(0.6, "#fee8cd");
  sky.addColorStop(1, "#ecc2a6");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 800, 420);
  ctx.fillStyle = "#ef8059";
  ctx.beginPath();
  ctx.arc(590, 144, 73, 0, Math.PI * 2);
  ctx.fill();
  function pine(x, y, h) {
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    for (let i = 1; i < 34; i++) {
      const w = ((h * i) / 220) * (0.35 + rand());
      ctx.lineTo(x - w, y - h + (i * h) / 34);
      ctx.lineTo(x - w * 0.25, y - h + ((i - 1) * h) / 34);
    }
    ctx.lineTo(x, y);
    for (let i = 33; i > 0; i--) {
      const w = ((h * i) / 220) * (0.35 + rand());
      ctx.lineTo(x + w, y - h + (i * h) / 34);
      ctx.lineTo(x + w * 0.25, y - h + ((i - 1) * h) / 34);
    }
    ctx.fill();
  }
  const layers = [
    ["#dca78b", [320, 305, 257, 241, 162, 213, 170, 115, 151]],
    ["#c18b76", [360, 300, 278, 252, 232, 178, 226, 184, 132]],
    ["#a06d60", [364, 342, 308, 297, 264, 236, 260, 212, 185]],
    ["#77554e", [422, 380, 360, 317, 294, 315, 269, 248, 206]],
    ["#493e3c", [440, 425, 416, 376, 357, 335, 328, 285, 256]],
    ["#28292b", [475, 461, 438, 430, 415, 392, 363, 345, 302]],
  ];
  layers.forEach(([color, points], level) => {
    ctx.fillStyle = color;
    let noise = 0;
    for (let x = 0; x < 800; x++) {
      const n = Math.floor(x / 100);
      noise = noise * 0.97 + (rand() - 0.5) * 3;
      const y =
        points[n] +
        ((points[n + 1] - points[n]) * (x % 100)) / 100 +
        noise +
        4 * Math.sin(x / 14 + level);
      ctx.fillRect(x, y, 1.2, 430);
      if (level >= 2 && rand() < 0.44)
        pine(x, y + 3, 4 + rand() ** 3 * (level - 1) * 7);
    }
  });
  for (const [x, y, h] of [
    [730, 389, 169],
    [767, 380, 223],
    [693, 397, 116],
    [640, 420, 92],
    [566, 432, 75],
    [791, 400, 165],
  ])
    pine(x, y, h);
  const mist = ctx.createLinearGradient(0, 0, 560, 100);
  mist.addColorStop(0, "#f6e5d6");
  mist.addColorStop(0.44, "#f6e5d6f5");
  mist.addColorStop(1, "#f6e5d600");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, 800, 420);
  ctx.strokeStyle = "#493e3c";
  ctx.lineWidth = 1.6;
  for (const [x, y, w] of [
    [457, 130, 11],
    [491, 111, 8],
    [517, 134, 6],
    [430, 110, 5],
    [475, 150, 5],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x - w, y - 4);
    ctx.quadraticCurveTo(x - 3, y - 4, x, y + 2);
    ctx.quadraticCurveTo(x + 3, y - 5, x + w, y - 6);
    ctx.stroke();
  }
  const pixels = ctx.getImageData(0, 0, 1600, 840);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (rand() - 0.5) * 15;
    for (let k = 0; k < 3; k++) pixels.data[i + k] += grain;
  }
  ctx.putImageData(pixels, 0, 0);
}
export default function Landscape() {
  const ref = useRef(null);
  useEffect(() => {
    paint(ref.current);
  }, []);
  return (
    <canvas
      ref={ref}
      className="landscape"
      width="1600"
      height="840"
      aria-hidden="true"
    />
  );
}

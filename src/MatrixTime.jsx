import React from "react";

// Seven columns per digit. Each row uses the low seven bits, left to right.
const rows = [
  [62, 127, 99, 99, 99, 99, 99, 99, 99, 127, 62],
  [12, 28, 60, 108, 12, 12, 12, 12, 12, 127, 127],
  [62, 127, 99, 3, 7, 14, 28, 56, 112, 127, 127],
  [62, 127, 99, 3, 30, 30, 3, 3, 99, 127, 62],
  [6, 14, 30, 54, 102, 102, 127, 127, 6, 6, 6],
  [127, 127, 96, 96, 126, 127, 3, 3, 99, 127, 62],
  [30, 62, 96, 96, 126, 127, 99, 99, 99, 127, 62],
  [127, 127, 3, 6, 6, 12, 12, 24, 24, 48, 48],
  [62, 127, 99, 99, 62, 62, 99, 99, 99, 127, 62],
  [62, 127, 99, 99, 99, 127, 63, 3, 3, 62, 60],
];
function dots(bits, width) {
  return bits.flatMap((mask, y) =>
    Array.from({ length: width }, (_, x) =>
      mask & (1 << (width - x - 1)) ? (
        <circle key={y * width + x} cx={x + 0.5} cy={y + 0.5} r=".422" />
      ) : null,
    ),
  );
}
const glyphs = rows.map((row) => dots(row, 7));
const separator = dots([0, 0, 3, 3, 0, 0, 0, 3, 3, 0, 0], 2);

export default function MatrixTime({ value }) {
  let x = 0;
  const digits = Array.from(value, (char, i) => {
    const colon = char === ":";
    const offset = x;
    x += colon ? 4 : 9;
    return (
      <g
        key={i}
        transform={`translate(${offset})`}
        fill={colon ? "var(--accent)" : "currentColor"}
      >
        {colon ? separator : glyphs[char]}
      </g>
    );
  });
  return (
    <div className={"time" + (value.length > 5 ? " hours" : "")} role="timer">
      <span>{value}</span>
      <svg viewBox={`0 0 ${x - 2} 11`} aria-hidden="true">
        {digits}
      </svg>
    </div>
  );
}

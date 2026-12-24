// The stamp is not a font. Each character is a 5 by 7 grid of ink-jet dots, so it can print column by column and split apart.
const G: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  "/": ["00001", "00001", "00010", "00100", "01000", "10000", "10000"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
};

/** Splits a stamp into the lines printed on the item: the words on one line, the digits on the next. */
export function stampLines(stamp: string): string[] {
  const m = /^([A-Z ]+?) (\d.*)$/.exec(stamp);
  return m ? [m[1], m[2]] : [stamp];
}

export function stampCols(lines: string[]): number {
  return lines.reduce((n, l) => n + l.length * 6, 0);
}

/**
 * Draws the stamp centred on (0, 0). `printed` is how many dot columns have come out of the printer so far.
 * `shift(line, charIndex)` moves one character sideways, in dot pitches, for the split.
 */
export function drawStamp(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  pitch: number,
  printed: number,
  shift: (line: number, ch: number) => number,
) {
  const lineH = 9 * pitch;
  const top = -((lines.length - 1) * lineH) / 2 - 3 * pitch;
  let col = 0;
  ctx.beginPath();
  lines.forEach((line, li) => {
    const w = (line.length * 6 - 1) * pitch;
    for (let ci = 0; ci < line.length; ci++) {
      const g = G[line[ci]];
      const dx = shift(li, ci) * pitch;
      for (let c = 0; c < 5; c++, col++) {
        if (col >= printed || !g) continue;
        for (let r = 0; r < 7; r++) {
          if (g[r][c] !== "1") continue;
          const x = -w / 2 + (ci * 6 + c) * pitch + dx;
          const y = top + r * pitch + li * lineH;
          ctx.moveTo(x + pitch * 0.43, y);
          ctx.arc(x, y, pitch * 0.43, 0, Math.PI * 2);
        }
      }
      col++;
    }
  });
  ctx.fill();
}

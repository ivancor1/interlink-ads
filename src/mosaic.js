// Convert a pixel grid into terminal rows using upper-half-block (▀): each
// character cell stacks two pixels — foreground = top pixel, background =
// bottom pixel — so N text rows render 2N pixels tall in truecolor. This is the
// same technique chafa uses (`--symbols vhalf`); the logo→mosaic tool feeds
// decoded image pixels into this. Graphics protocols (sixel/kitty) would be
// higher fidelity but get stripped inside Claude Code's TUI, so we stay in
// Unicode mosaics for anything rendered through the status line.

const ESC = '\x1b[';
const RESET = `${ESC}0m`;

// grid: array of rows; each row is an array of [r,g,b] or null (transparent).
export function gridToRows(grid) {
  const h = grid.length;
  const w = grid.reduce((m, r) => Math.max(m, r.length), 0);
  const rows = [];
  for (let y = 0; y < h; y += 2) {
    let line = '';
    for (let x = 0; x < w; x++) {
      const top = grid[y] && grid[y][x];
      const bot = grid[y + 1] && grid[y + 1][x];
      if (!top && !bot) line += ' ';
      else if (top && bot) line += `${ESC}38;2;${top.join(';')};48;2;${bot.join(';')}m▀${RESET}`;
      else if (top) line += `${ESC}38;2;${top.join(';')}m▀${RESET}`;
      else line += `${ESC}38;2;${bot.join(';')}m▄${RESET}`;
    }
    rows.push(line);
  }
  return rows;
}

// Build a grid from ASCII art + a palette: each non-space char maps to a color.
export function gridFromArt(art, palette) {
  return art.map((line) =>
    [...line].map((ch) => (ch === ' ' || ch === '.' ? null : palette[ch] || null)),
  );
}

// A small recognizable shape (heart) to prove multi-row truecolor renders.
export function sampleMosaic(color = [228, 64, 86]) {
  const art = [
    ' XX   XX ',
    'XXXXX XXXXX',
    'XXXXXXXXXXX',
    'XXXXXXXXXXX',
    ' XXXXXXXXX ',
    '  XXXXXXX  ',
    '   XXXXX   ',
    '    XXX    ',
    '     X     ',
  ];
  return gridToRows(gridFromArt(art, { X: color }));
}

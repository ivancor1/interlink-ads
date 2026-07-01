// Monochrome, terminal-native rendering. No color, only weight: the brand is
// bold, everything structural (separators, tagline, "sponsored") is dim. This
// reads cleanly on both light and dark themes because it never hardcodes a
// foreground color — it leans on the terminal's own.

const ESC = '\x1b[';
const RESET = `${ESC}0m`;
const BOLD = `${ESC}1m`;
const DIM = `${ESC}2m`;

export function colorEnabled() {
  if (process.env.NO_COLOR != null) return false;
  if (process.env.INTERLINK_NO_COLOR != null) return false;
  return true;
}

// Shared style primitives so other renderers (e.g. format previews) stay
// visually consistent with the status line.
export const STYLE = { RESET, BOLD, DIM };

// A small, tasteful accent palette (256-color, reads on light + dark themes).
// One signature color on the brand + sponsor name; everything else stays gray.
export const ACCENTS = {
  coral: '38;5;209',
  amber: '38;5;214',
  violet: '38;5;141',
  teal: '38;5;37',
  green: '38;5;42',
  mono: '',
};

// Accepts a palette name, a raw SGR ("38;5;209"), or "r,g,b" truecolor.
export function resolveAccent(name) {
  if (!name || name === 'mono') return '';
  if (ACCENTS[name]) return ACCENTS[name];
  if (/^\d+;\d+;\d+$/.test(name)) return name;
  const rgb = /^(\d{1,3}),(\d{1,3}),(\d{1,3})$/.exec(name);
  if (rgb) return `38;2;${rgb[1]};${rgb[2]};${rgb[3]}`;
  const hex = /^#?([0-9a-fA-F]{6})$/.exec(name);
  if (hex) {
    const h = hex[1];
    return `38;2;${parseInt(h.slice(0, 2), 16)};${parseInt(h.slice(2, 4), 16)};${parseInt(h.slice(4, 6), 16)}`;
  }
  return '';
}

// #rrggbb -> [r,g,b]; used for brand-chip backgrounds.
export function hexRgb(s) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(s || '');
  if (!m) return null;
  const h = m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

// Pick black or white text for a colored tile by perceived luminance.
export function fgForBg([r, g, b]) {
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '30' : '97';
}

// Time-based animation of the tagline so the sponsor feels alive like the
// native thinking word. Computed purely from the clock, so it shows the right
// frame no matter how often Claude re-invokes us.
//   dots     -> trailing dots cycle  '' . .. ...
//   type     -> tagline types out within each rotation slot, then holds
//   typedots -> types out, then trailing dots cycle while it holds
export function animateTail(taglineFull, opts = {}) {
  const anim = opts.animation || 'none';
  if (!taglineFull || anim === 'none') return { shown: taglineFull || '', trail: '' };
  const now = opts.now != null ? opts.now : Date.now();
  const dots = '.'.repeat(Math.floor(now / 450) % 4); // 0..3, steps every 450ms
  if (anim === 'dots') return { shown: taglineFull, trail: dots };
  if (anim === 'type' || anim === 'typedots') {
    const charMs = 55;
    const slot = opts.rotationMs || 8000;
    const n = Math.min(
      taglineFull.length,
      Math.max(1, Math.floor((now % slot) / charMs)),
    );
    const typing = n < taglineFull.length;
    return {
      shown: taglineFull.slice(0, n),
      trail: typing ? '' : anim === 'typedots' ? dots : '',
      cursor: typing,
    };
  }
  return { shown: taglineFull, trail: '' };
}

/**
 * Render a single status line for a sponsor.
 * @param {{name?:string, tagline?:string}|null} sponsor
 * @param {{brandLabel?:string, color?:boolean, maxWidth?:number}} [opts]
 */
export function renderLine(sponsor, opts = {}) {
  const brand = opts.brandLabel || 'Interlink';
  const useColor = opts.color != null ? opts.color : colorEnabled();
  const maxWidth = opts.maxWidth || Number(process.env.COLUMNS) || 100;
  const acc = useColor && opts.accent ? `${ESC}${opts.accent}m` : '';
  const brandStyled = acc ? `${acc}${BOLD}${brand}${RESET}` : `${BOLD}${brand}${RESET}`;

  if (!sponsor) {
    return useColor
      ? `${brandStyled} ${DIM}· connecting…${RESET}`
      : `${brand} · connecting…`;
  }

  const name = (sponsor.name || 'Sponsor').trim();
  let tagline = (sponsor.tagline || '').trim();

  // Per-sponsor brand mark. Real raster logos can't render in a single status
  // line (1 row ≈ 2px tall, image escapes are stripped), so the mark is a
  // terminal-native glyph/monogram in the brand's color. A logo→mark tool
  // derives iconColor + monogram from an uploaded logo at onboarding.
  const iconsMode = opts.icons || 'off';
  const mono = (sponsor.monogram || name.charAt(0) || '?').toString().toUpperCase().slice(0, 2);
  const iconColorParams = resolveAccent(sponsor.iconColor || '') || opts.accent || '';
  const rgb = hexRgb(sponsor.iconColor);
  const colorize = (params, s) => (useColor && params ? `${ESC}${params}m${s}${RESET}` : s);
  let iconPlain = '';
  let iconStyled = '';
  switch (iconsMode) {
    case 'dot':
      iconPlain = '● ';
      iconStyled = `${colorize(opts.accent || '', '●')} `;
      break;
    case 'sponsor': {
      const g = (sponsor.icon || '●').trim();
      iconPlain = `${g} `;
      iconStyled = `${colorize(iconColorParams, g)} `;
      break;
    }
    case 'nerdfont': {
      // Real brand logo for users who opted in (have a Nerd Font); falls back
      // to the sponsor dot per-sponsor when no glyph is supplied.
      const g = (sponsor.nerdIcon || sponsor.icon || '●').trim();
      iconPlain = `${g} `;
      iconStyled = `${colorize(iconColorParams, g)} `;
      break;
    }
    case 'letter':
      iconPlain = `${mono} `;
      iconStyled = `${colorize(iconColorParams ? `${iconColorParams};1` : '1', mono)} `;
      break;
    case 'chip': {
      // Brand tile: monogram on the brand color, like a favicon/app icon.
      iconPlain = `[${mono}] `;
      if (useColor && rgb) {
        iconStyled = `${ESC}48;2;${rgb[0]};${rgb[1]};${rgb[2]};${fgForBg(rgb)};1m ${mono} ${RESET} `;
      } else if (useColor) {
        iconStyled = `${ESC}7;1m ${mono} ${RESET} `; // reverse-video fallback
      } else {
        iconStyled = `[${mono}] `;
      }
      break;
    }
    default:
      iconPlain = '';
      iconStyled = '';
  }

  const tail = 'sponsored';
  const head = `${brand} · ${iconPlain}${name}`;
  const tailPlain = ` · ${tail}`;
  // Budget for the tagline, reserving 3 chars for the " — " separator.
  const budget = maxWidth - head.length - tailPlain.length - 3;
  if (budget < 4) tagline = '';
  else if (tagline.length > budget) {
    tagline = tagline.slice(0, budget - 1).trimEnd() + '…';
  }

  // Optional ambient metadata (e.g. model name). REAL data Claude pipes us on
  // stdin, shown locally only — never transmitted.
  const meta = opts.meta ? String(opts.meta) : '';

  // Animate the (possibly truncated) tagline.
  const a = animateTail(tagline, opts);
  const shownTag = a.shown;
  const trail = a.trail + (a.cursor ? '▏' : '');

  if (!useColor) {
    const tagPart = shownTag ? ` — ${shownTag}${trail}` : '';
    const metaPart = meta ? ` · ${meta}` : '';
    return `${head}${tagPart}${tailPlain}${metaPart}`;
  }

  const nameStyled = acc ? `${acc}${name}${RESET}` : name;
  const taglineSeg = shownTag ? ` ${DIM}— ${shownTag}${trail}${RESET}` : '';
  const metaSeg = meta ? ` ${DIM}· ${meta}${RESET}` : '';
  return (
    `${brandStyled} ${DIM}·${RESET} ${iconStyled}${nameStyled}` +
    taglineSeg +
    ` ${DIM}· ${tail}${RESET}` +
    metaSeg
  );
}

import { STYLE, colorEnabled } from './render.js';

const { RESET, BOLD, DIM } = STYLE;

function on(opt) {
  return opt != null ? opt : colorEnabled();
}
const bold = (s, c) => (c ? `${BOLD}${s}${RESET}` : s);
const dim = (s, c) => (c ? `${DIM}${s}${RESET}` : s);

// Simulated native context — PREVIEW ONLY. In production these strings come
// from Claude itself (the spinnerVerbs surface), never typed by us.
const NATIVE = {
  seconds: 4,
  effort: 'thinking with xhigh effort',
  interrupt: 'esc to interrupt',
  model: 'Opus 4.8',
};

/**
 * Build the candidate sponsor copy formats as renderable lines, each tagged
 * with the surface it belongs to and an honest feasibility verdict.
 */
export function buildPreviews(sponsor, opts = {}) {
  const c = on(opts.color);
  const name = sponsor?.name || 'Ramp';
  const works = `${name} — expenses handled while Claude works`;
  const thinks = `${name} — expenses handled while Claude thinks`;
  const tag = dim('· sponsored', c);
  const nativeSuffix = (extra) =>
    dim(`(${NATIVE.seconds}s · ${extra}${NATIVE.interrupt})`, c);

  return [
    // --- statusLine: our own line; Claude's controls stay on their own lines ---
    {
      id: 'A',
      surface: 'statusLine',
      verdict: 'safe',
      line: `${bold('Interlink', c)} ${dim('·', c)} ${works} ${tag}`,
      note: "Separate bottom line. Claude's spinner + 'esc to interrupt' stay untouched on their own lines.",
    },
    {
      id: 'A+',
      surface: 'statusLine',
      verdict: 'safe',
      line: `${bold('Interlink', c)} ${dim('·', c)} ${works} ${tag} ${dim('· ' + NATIVE.model, c)}`,
      note: 'Adds the model name — REAL data Claude pipes us on stdin, not faked.',
    },
    // --- spinnerVerbs: replaces the verb; Claude appends the suffix natively ---
    {
      id: 'C',
      surface: 'spinnerVerbs',
      verdict: 'best',
      line: `${thinks}… ${nativeSuffix(NATIVE.effort + ' · ')}`,
      note: 'We supply only the verb phrase; (4s · xhigh effort · esc to interrupt) is rendered NATIVELY by Claude.',
    },
    {
      id: 'D',
      surface: 'spinnerVerbs',
      verdict: 'good',
      line: `${works}… ${nativeSuffix('')}`,
      note: 'Same mechanism, shorter copy. Timer + interrupt still native.',
    },
    // --- Not recommended ---
    {
      id: 'B',
      surface: '—',
      verdict: 'not as written',
      line: `${dim('Thundering…', c)} ${dim('·', c)} ${works}`,
      note: "Not achievable: we can't read Claude's random verb ('Thundering…') to prepend to it. Replacing it just becomes C/D.",
    },
    {
      id: 'E',
      surface: '—',
      verdict: 'avoid',
      line: `${dim('auto mode on', c)} ${dim('·', c)} ${bold('Interlink:', c)} ${works} ${dim('· esc to interrupt', c)}`,
      note: "Avoid: mode + 'esc to interrupt' aren't in the statusLine data. We'd hardcode control hints we can't verify — could be wrong and misorient you.",
    },
  ];
}

const VERDICT_MARK = {
  best: '★ recommended',
  good: '✓ good',
  safe: '✓ safe',
  'not as written': '✗ not feasible',
  avoid: '✗ avoid',
};

export function formatPreviewBlock(previews, opts = {}) {
  const c = on(opts.color);
  const groups = {
    statusLine: "statusLine surface — our own line; never hides Claude's controls",
    spinnerVerbs: 'spinnerVerbs surface — replaces the thinking verb; Claude appends timer/effort/esc natively',
    '—': 'Not recommended',
  };
  const lines = [];
  lines.push(
    dim('legend: ', c) +
      bold('bold', c) +
      dim(' = Interlink brand · ', c) +
      'normal = sponsor copy · ' +
      dim('dim = Claude-native (timer/effort/esc) or structure', c),
  );
  for (const [surface, title] of Object.entries(groups)) {
    const items = previews.filter((p) => p.surface === surface);
    if (!items.length) continue;
    lines.push('');
    lines.push(dim(title, c));
    for (const p of items) {
      lines.push(`  [${p.id}] ${p.line}   ${dim(VERDICT_MARK[p.verdict] || '', c)}`);
      lines.push(`       ${dim(p.note, c)}`);
    }
  }
  return lines.join('\n');
}

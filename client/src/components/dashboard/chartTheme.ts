/** Chart series colors (validated palette, see index.css --viz-*) and shared axis styling. */
export const OUTCOME_SERIES = {
  pass: { color: 'var(--viz-pass)' },
  warn: { color: 'var(--viz-warn)' },
  fail: { color: 'var(--viz-fail)' },
};

export const axisProps = {
  stroke: 'var(--viz-axis)',
  tick: { fill: 'var(--ef-fg-subtle)', fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: 'var(--viz-axis)' },
} as const;

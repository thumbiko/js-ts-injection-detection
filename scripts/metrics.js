'use strict';
// Per-file metrics. A file counts as predicted-positive for a class if the tool reports that class in it.
// Ground truth: label 1 and class matches. This is file-level, one sample = one decision.
// Rule-to-class mapping (fixed before scoring; report it in the methodology).
// A finding counts as XSS or SQLi only if its rule id or message matches these terms.
const XSS_TERMS = ['xss', 'cross-site', 'cross site', 'no-unsanitized', 'innerhtml', 'outerhtml',
  'document.write', 'dangerouslysetinnerhtml', 'bypasssecuritytrust'];
const SQL_TERMS = ['sql'];
function classify(ruleId, text = '') {
  const s = `${ruleId} ${text}`.toLowerCase();
  if (XSS_TERMS.some((t) => s.includes(t))) return 'xss';
  if (SQL_TERMS.some((t) => s.includes(t))) return 'sqli';
  return null;
}

// Converts a SARIF log (from any tool) into {file, cls, line} records.
function fromSarif(sarif) {
  const out = [];
  for (const run of sarif.runs || []) {
    for (const r of run.results || []) {
      const loc = r.locations?.[0]?.physicalLocation;
      const uri = decodeURIComponent(loc?.artifactLocation?.uri || '').replace(/\\/g, '/');
      const cls = classify(r.ruleId || '', r.message?.text || '');
      if (cls) out.push({ file: uri, cls, line: loc?.region?.startLine });
    }
  }
  return out;
}

function computeMetrics(findings, labels) {
  const result = {};
  for (const cls of ['xss', 'sqli']) {
    let tp = 0, fp = 0, fn = 0, tn = 0;
    for (const L of labels) {
      const truth = L.label === 1 && L.class === cls;
      const predicted = findings.some((f) => f.cls === cls && f.file.endsWith(L.file));
      if (truth && predicted) tp++;
      else if (!truth && predicted) fp++;
      else if (truth && !predicted) fn++;
      else tn++;
    }
    const precision = tp + fp ? tp / (tp + fp) : 0;
    const recall = tp + fn ? tp / (tp + fn) : 0;
    const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
    result[cls] = { tp, fp, fn, tn, precision, recall, f1 };
  }
  return result;
}

function renderMarkdown(toolName, m) {
  const f = (x) => x.toFixed(3);
  const rows = ['xss', 'sqli'].map((c) => {
    const r = m[c];
    return `| ${c} | ${r.tp} | ${r.fp} | ${r.fn} | ${r.tn} | ${f(r.precision)} | ${f(r.recall)} | ${f(r.f1)} |`;
  });
  return [`## ${toolName}`, '', '| class | TP | FP | FN | TN | precision | recall | F1 |',
    '|---|---|---|---|---|---|---|---|', ...rows, ''].join('\n');
}

module.exports = { classify, fromSarif, computeMetrics, renderMarkdown };

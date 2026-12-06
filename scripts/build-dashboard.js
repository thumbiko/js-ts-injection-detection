'use strict';
// Builds a read-only results dashboard: results/dashboard.html
// Reads every results/*.sarif plus corpus/labels.json. No server, no dependencies.
// Usage (from repo root):
//   node scripts/build-dashboard.js                                  (toy corpus, all results/*.sarif not starting with juiceshop-)
//   node scripts/build-dashboard.js --juiceshop                      (Juice Shop labels, results/juiceshop-*.sarif)
const fs = require('fs');
const path = require('path');
const { fromSarif, computeMetrics } = require('./metrics');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const JS = process.argv.includes('--juiceshop');
const labelsPath = JS ? 'corpus/juice-shop-labels.json' : 'corpus/labels.json';
const outName = JS ? 'dashboard-juiceshop.html' : 'dashboard.html';
const title = JS ? 'OWASP Juice Shop (real application)' : 'Pilot corpus (author-written samples)';
const labels = JSON.parse(fs.readFileSync(labelsPath, 'utf8'));
const files = fs.readdirSync('results').filter((f) => f.endsWith('.sarif') && f.startsWith('juiceshop-') === JS).sort();
if (!files.length) { console.error('No SARIF files in results/. Run node scripts/run-all.js first.'); process.exit(1); }

const tools = files.map((f) => {
  const sarif = JSON.parse(fs.readFileSync(path.join('results', f), 'utf8'));
  const findings = fromSarif(sarif);
  const driver = sarif.runs?.[0]?.tool?.driver || {};
  return { name: f.replace(/\.sarif$/, ''), driver: `${driver.name || '?'} ${driver.version || ''}`.trim(),
    findings, metrics: computeMetrics(findings, labels) };
});

const pct = (x) => (x * 100).toFixed(1);
const bar = (v) => `<div class="bar"><span style="width:${pct(v)}%"></span><em>${v.toFixed(3)}</em></div>`;

const metricRows = tools.map((t) => ['xss', 'sqli'].map((c) => {
  const m = t.metrics[c];
  return `<tr><td>${esc(t.name)}</td><td>${c.toUpperCase()}</td><td>${m.tp}</td><td>${m.fp}</td><td>${m.fn}</td><td>${m.tn}</td>
<td>${m.precision.toFixed(3)}</td><td>${m.recall.toFixed(3)}</td><td>${bar(m.f1)}</td></tr>`;
}).join('')).join('');

const header = tools.map((t) => `<th title="${esc(t.driver)}">${esc(t.name)}</th>`).join('');
// For the real app, list positives and any file a tool flagged; the rest are true negatives for every tool.
const shown = labels.filter((L) => !JS || L.label === 1 ||
  tools.some((t) => t.findings.some((f) => f.file.endsWith(L.file))));
const sampleRows = shown.map((L) => {
  const cells = tools.map((t) => {
    // Vulnerable file: needs a finding of its class. Safe file: any XSS/SQLi finding is a false alarm.
    const hit = t.findings.some((f) => f.file.endsWith(L.file) && (L.label === 0 || f.cls === L.class));
    const truth = L.label === 1;
    const cls = hit && truth ? 'tp' : hit ? 'fp' : truth ? 'fn' : 'tn';
    return `<td class="${cls}">${cls.toUpperCase()}</td>`;
  }).join('');
  return `<tr><td>${esc(L.id)}</td><td class="mono">${esc(L.file.replace('corpus/', ''))}</td><td>${L.class.toUpperCase()}</td>
<td>${L.label ? 'vulnerable' : 'safe'}</td><td>${esc(L.gap)}</td>${cells}</tr>`;
}).join('');

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Taint analysis results</title>
<style>
body{font:14px/1.5 system-ui,sans-serif;margin:24px;color:#1d2433;background:#f7f8fa}
h1{font-size:20px;margin:0}h2{font-size:16px;margin:28px 0 8px}.sub{color:#5b6475;margin:4px 0 0}
table{border-collapse:collapse;background:#fff;width:100%;font-size:13px}
th,td{border:1px solid #e1e4ea;padding:5px 8px;text-align:left}th{background:#eef1f6}
.mono{font-family:ui-monospace,monospace;font-size:12px}
.tp{background:#d9f2e3}.tn{color:#8a93a3}.fp{background:#fde2c8}.fn{background:#f8d0d0;font-weight:600}
.bar{position:relative;background:#eef1f6;height:18px;min-width:140px}.bar span{display:block;height:100%;background:#3d6fd8}
.bar em{position:absolute;right:6px;top:0;font-style:normal;font-size:12px}
.note{background:#fff8e1;border:1px solid #f1d98a;padding:8px 12px;margin-top:12px}
.legend span{display:inline-block;padding:1px 8px;margin-right:6px}
</style></head><body>
<h1>Static taint analysis: XSS and SQLi detection results</h1>
<p class="sub"><b>Dataset:</b> ${esc(title)}</p>
<p class="sub">Generated ${esc(new Date().toISOString())} from ${files.length} SARIF file(s) and ${labels.length} labelled samples. Read-only view.</p>
<div class="note">File-level scoring: one sample = one decision per class. Labels were fixed before tools were run.</div>
<h2>1. Metrics per tool</h2>
<table><tr><th>Tool / run</th><th>Class</th><th>TP</th><th>FP</th><th>FN</th><th>TN</th><th>Precision</th><th>Recall</th><th>F1</th></tr>${metricRows}</table>
<h2>2. Per-sample results (use for error analysis)</h2>
${JS ? `<p class="sub">Showing ${shown.length} of ${labels.length} files: all labelled positives plus any file a tool flagged. Every other file is a true negative for every tool.</p>` : ''}
<p class="legend"><span class="tp">TP caught</span><span class="fn">FN missed</span><span class="fp">FP false alarm</span><span class="tn">TN</span></p>
<table><tr><th>ID</th><th>File</th><th>Class</th><th>Label</th><th>Flow type</th>${header}</tr>${sampleRows}</table>
</body></html>`;
fs.writeFileSync(path.join('results', outName), html);
console.log(`Wrote results/${outName} (${tools.length} runs: ${tools.map((t) => t.name).join(', ')})`);

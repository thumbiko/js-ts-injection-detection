'use strict';
// One command for the whole evaluation (run Semgrep first with scripts/run-semgrep.ps1).
// Usage: node scripts/evaluate-all.js [path-to-juice-shop]   (default ../juice-shop)
const fs = require('fs');
const { execFileSync } = require('child_process');
const { fromSarif, computeMetrics } = require('./metrics');
const JS = process.argv[2] || '../juice-shop';
const node = (...a) => execFileSync(process.execPath, a, { stdio: 'inherit' });
const step = (t) => console.log(`\n=== ${t} ===`);

step('Pilot corpus: prototype stages 1-3'); node('scripts/run-all.js');
step('Pilot corpus: ESLint'); node('scripts/run-eslint.js', 'results/eslint.sarif', 'corpus');
if (fs.existsSync(JS)) {
  const t = `${JS}/routes,${JS}/frontend/src/app`;
  step('Juice Shop: prototype'); node('scripts/run-target.js', t, 'juiceshop');
  step('Juice Shop: prototype + Angular model'); node('scripts/run-target.js', t, 'juiceshop', '--angular');
  step('Juice Shop: ESLint'); node('scripts/run-eslint.js', 'results/juiceshop-eslint.sarif', `${JS}/routes`, `${JS}/frontend/src/app`);
} else console.log(`\n(Juice Shop not found at ${JS}; skipping real-app runs)`);
for (const f of ['results/semgrep.sarif', 'results/juiceshop-semgrep.sarif']) {
  if (!fs.existsSync(f)) console.log(`NOTE: ${f} missing. Run scripts\\run-semgrep.ps1 first.`);
}

step('Summary');
const fmt = (x) => x.toFixed(3);
let md = `# Evaluation summary\n\nGenerated ${new Date().toISOString()}. File-level scoring.\n`;
for (const [title, labelsPath, prefix] of [['Pilot corpus (author-written, 26 files)', 'corpus/labels.json', false],
  ['OWASP Juice Shop (real app, official challenges as ground truth)', 'corpus/juice-shop-labels.json', true]]) {
  if (!fs.existsSync(labelsPath)) continue;
  const labels = JSON.parse(fs.readFileSync(labelsPath, 'utf8'));
  const runs = fs.readdirSync('results').filter((f) => f.endsWith('.sarif') && f.startsWith('juiceshop-') === prefix).sort();
  md += `\n## ${title}\n\n| Run | XSS P | XSS R | XSS F1 | SQLi P | SQLi R | SQLi F1 |\n|---|---|---|---|---|---|---|\n`;
  for (const r of runs) {
    const m = computeMetrics(fromSarif(JSON.parse(fs.readFileSync(`results/${r}`, 'utf8'))), labels);
    md += `| ${r.replace('.sarif', '')} | ${fmt(m.xss.precision)} | ${fmt(m.xss.recall)} | ${fmt(m.xss.f1)} | ${fmt(m.sqli.precision)} | ${fmt(m.sqli.recall)} | ${fmt(m.sqli.f1)} |\n`;
  }
}
fs.writeFileSync('results/summary.md', md);
console.log(md);
step('Dashboards'); node('scripts/build-dashboard.js'); node('scripts/build-dashboard.js', '--juiceshop');

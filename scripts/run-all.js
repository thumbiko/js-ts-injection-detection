'use strict';
// Runs the prototype at stages 1-3 against the corpus, writes SARIF and metrics into results/.
// Usage (from repo root): node scripts/run-all.js
const fs = require('fs');
const path = require('path');
const { runAnalysis } = require('../prototype/analyser');
const { toSarif } = require('../prototype/sarif');
const { fromSarif, computeMetrics, renderMarkdown } = require('./metrics');

const labels = JSON.parse(fs.readFileSync('corpus/labels.json', 'utf8'));
fs.mkdirSync('results', { recursive: true });
let report = `# Prototype ablation (generated ${new Date().toISOString()})\n\n`;
report += 'Toy corpus of 26 samples. Results are a sanity check of the code, NOT evidence of performance (see README.md, section "Threats to validity").\n\n';
for (const stage of [1, 2, 3]) {
  const findings = runAnalysis('corpus', stage);
  const sarif = toSarif(findings, stage);
  fs.writeFileSync(path.join('results', `prototype-stage${stage}.sarif`), JSON.stringify(sarif, null, 2));
  const metrics = computeMetrics(fromSarif(sarif), labels);
  report += renderMarkdown(`Prototype stage ${stage}`, metrics) + '\n';
  console.log(`stage ${stage}: ${findings.length} findings`);
}
fs.writeFileSync(path.join('results', 'ablation.md'), report);
console.log(report);

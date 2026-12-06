'use strict';
// Scores any SARIF file (Semgrep, ESLint with a SARIF formatter, CodeQL) against corpus/labels.json.
// Usage: node scripts/evaluate-sarif.js results/semgrep.sarif "Semgrep p/javascript" [--labels corpus/juice-shop-labels.json]
const fs = require('fs');
const { fromSarif, computeMetrics, renderMarkdown } = require('./metrics');
const argv = process.argv.slice(2);
const li = argv.indexOf('--labels');
const labelsPath = li >= 0 ? argv.splice(li, 2)[1] : 'corpus/labels.json';
const [sarifPath, name = sarifPath] = argv;
const labels = JSON.parse(fs.readFileSync(labelsPath, 'utf8'));
const sarif = JSON.parse(fs.readFileSync(sarifPath, 'utf8'));
console.log(renderMarkdown(name, computeMetrics(fromSarif(sarif), labels)));

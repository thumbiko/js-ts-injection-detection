'use strict';
// Scores any SARIF file (Semgrep, ESLint with a SARIF formatter, CodeQL) against corpus/labels.json.
// Usage: node scripts/evaluate-sarif.js results/semgrep.sarif "Semgrep p/javascript"
const fs = require('fs');
const { fromSarif, computeMetrics, renderMarkdown } = require('./metrics');
const [sarifPath, name = sarifPath] = process.argv.slice(2);
const labels = JSON.parse(fs.readFileSync('corpus/labels.json', 'utf8'));
const sarif = JSON.parse(fs.readFileSync(sarifPath, 'utf8'));
console.log(renderMarkdown(name, computeMetrics(fromSarif(sarif), labels)));

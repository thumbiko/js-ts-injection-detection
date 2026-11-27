'use strict';
// Converts findings to SARIF 2.1.0 (the format Semgrep, CodeQL and most SAST tools can emit).
function toSarif(findings, stage) {
  const rules = [
    { id: 'taint/xss', shortDescription: { text: 'Tainted data reaches an HTML sink (XSS)' } },
    { id: 'taint/sqli', shortDescription: { text: 'Tainted data reaches a SQL sink (SQLi)' } },
  ];
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'ts-taint-prototype', version: `0.1.0-stage${stage}`, rules } },
      results: findings.map((f) => ({
        ruleId: f.ruleId,
        level: 'error',
        message: { text: f.message },
        locations: [{ physicalLocation: { artifactLocation: { uri: f.file }, region: { startLine: f.line } } }],
      })),
    }],
  };
}
module.exports = { toSarif };

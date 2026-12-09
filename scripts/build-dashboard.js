'use strict';
// Builds a read-only results dashboard from the SARIF files in results/ and a labels file.
// Output is one self-contained HTML file (no server, no framework, no network).
// Usage (from repo root):
//   node scripts/build-dashboard.js              -> results/dashboard.html            (pilot corpus)
//   node scripts/build-dashboard.js --juiceshop  -> results/dashboard-juiceshop.html  (OWASP Juice Shop)
const fs = require('fs');
const path = require('path');
const { fromSarif, computeMetrics } = require('./metrics');

const JS = process.argv.includes('--juiceshop');
const DS = JS
  ? { key: 'juiceshop', title: 'OWASP Juice Shop', sub: 'Real application. Ground truth from the official challenge list.', labels: 'corpus/juice-shop-labels.json', out: 'dashboard-juiceshop.html' }
  : { key: 'pilot', title: 'Pilot corpus', sub: 'Author-written samples. A sanity check of each stage, not evidence of performance.', labels: 'corpus/labels.json', out: 'dashboard.html' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f2 = (x) => x.toFixed(2);
const f3 = (x) => x.toFixed(3);

const labels = JSON.parse(fs.readFileSync(DS.labels, 'utf8'));
const files = fs.readdirSync('results').filter((f) => f.endsWith('.sarif') && f.startsWith('juiceshop-') === JS).sort();
if (!files.length) { console.error('No SARIF files in results/. Run node scripts/evaluate-all.js first.'); process.exit(1); }

// ---------- runs ----------
function describe(id) {
  if (id === 'eslint') return { name: 'ESLint', short: 'ESLint', group: 'Baselines', order: 0 };
  if (id === 'semgrep') return { name: 'Semgrep', short: 'Semgrep', group: 'Baselines', order: 1 };
  let m = id.match(/^prototype-angular-stage(\d)$/);
  if (m) return { name: `Prototype + Angular, stage ${m[1]}`, short: `S${m[1]}`, group: 'Prototype + Angular', order: 20 + +m[1], cfg: 'angular', stage: +m[1] };
  m = id.match(/^prototype-stage(\d)$/);
  if (m) return { name: `Prototype, stage ${m[1]}`, short: `S${m[1]}`, group: 'Prototype', order: 10 + +m[1], cfg: 'plain', stage: +m[1] };
  return { name: id, short: id, group: 'Other', order: 99 };
}
const runs = files.map((f) => {
  const id = f.replace(/\.sarif$/, '').replace(/^juiceshop-/, '');
  const sarif = JSON.parse(fs.readFileSync(path.join('results', f), 'utf8'));
  const findings = fromSarif(sarif);
  return { id, file: f, ...describe(id), findings, m: computeMetrics(findings, labels) };
}).sort((a, b) => a.order - b.order);

const pos = labels.filter((l) => l.label === 1);
const nX = pos.filter((l) => l.class === 'xss').length;
const nS = pos.filter((l) => l.class === 'sqli').length;
const best = (cls) => runs.reduce((b, r) => (r.m[cls].f1 > b.m[cls].f1 ? r : b), runs[0]);
const bx = best('xss'); const bs = best('sqli');
const tiedS = runs.filter((r) => r.m.sqli.f1 === bs.m.sqli.f1 && bs.m.sqli.f1 > 0).map((r) => r.name);

let commit = '';
try { commit = fs.readFileSync('corpus/juice-shop-commit.txt', 'utf8').trim().slice(0, 8); } catch { /* pilot only */ }

// ---------- chart 1: F1 by tool (horizontal grouped bars) ----------
const headline = runs.filter((r) => ['eslint', 'semgrep', 'prototype-stage3', 'prototype-angular-stage3'].includes(r.id));
function barChart(rs) {
  const W = 640, L = 210, R = 56, T = 8, barH = 14, gap = 2, groupGap = 22;
  const plotW = W - L - R;
  const H = T + rs.length * (2 * barH + gap) + (rs.length - 1) * groupGap + 30;
  const x = (v) => L + v * plotW;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="F1 score by tool for XSS and SQLi" class="chart">`;
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    s += `<line x1="${x(t)}" x2="${x(t)}" y1="${T - 4}" y2="${H - 24}" class="${t === 0 ? 'axis' : 'grid'}"/>`;
    s += `<text x="${x(t)}" y="${H - 8}" class="tick" text-anchor="middle">${t.toFixed(2)}</text>`;
  }
  rs.forEach((r, i) => {
    const y0 = T + i * (2 * barH + gap + groupGap);
    s += `<text x="${L - 12}" y="${y0 + barH + gap / 2 + 4}" class="cat" text-anchor="end">${esc(r.name)}</text>`;
    [['xss', 'var(--s1)', 'XSS'], ['sqli', 'var(--s2)', 'SQLi']].forEach(([c, col, lab], k) => {
      const v = r.m[c].f1, y = y0 + k * (barH + gap), w = v * plotW, mm = r.m[c];
      const tip = `${r.name} | ${lab}: F1 ${f3(v)} | precision ${f3(mm.precision)}, recall ${f3(mm.recall)} | TP ${mm.tp}, FP ${mm.fp}, FN ${mm.fn}`;
      if (w > 0) {
        const rr = Math.min(4, w);
        s += `<path d="M${L},${y} H${L + w - rr} Q${L + w},${y} ${L + w},${y + rr} V${y + barH - rr} Q${L + w},${y + barH} ${L + w - rr},${y + barH} H${L} Z" fill="${col}" data-tip="${esc(tip)}"/>`;
      }
      s += `<rect x="${L}" y="${y - 1}" width="${plotW}" height="${barH + 2}" fill="transparent" data-tip="${esc(tip)}"/>`;
      s += `<text x="${x(v) + 6}" y="${y + barH - 3}" class="val">${f2(v)}</text>`;
    });
  });
  return s + '</svg>';
}

// ---------- chart 2: what each stage adds (lines over stages 1-3) ----------
function stageChart() {
  const series = [];
  for (const cfg of ['plain', 'angular']) {
    const st = runs.filter((r) => r.cfg === cfg).sort((a, b) => a.stage - b.stage);
    if (st.length < 2) continue;
    for (const c of ['xss', 'sqli']) {
      const vals = st.map((r) => r.m[c].f1);
      const constant = vals.every((v) => v === vals[0]);
      const label = `${cfg === 'angular' ? 'Prototype + Angular' : 'Prototype'}, ${c === 'xss' ? 'XSS' : 'SQLi'}`;
      series.push({ label, vals, st, c, constant });
    }
  }
  const shown = series.filter((s) => !s.constant);
  const flat = series.filter((s) => s.constant);
  const W = 520, L = 40, R = 16, T = 12, B = 32, H = 250;
  const px = (i) => L + (i * (W - L - R)) / 2;
  const py = (v) => T + (1 - v) * (H - T - B);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="F1 by analyser stage" class="chart">`;
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    svg += `<line x1="${L}" x2="${W - R}" y1="${py(t)}" y2="${py(t)}" class="${t === 0 ? 'axis' : 'grid'}"/>`;
    svg += `<text x="${L - 8}" y="${py(t) + 4}" class="tick" text-anchor="end">${t.toFixed(2)}</text>`;
  }
  ['Stage 1: sync', 'Stage 2: + await', 'Stage 3: + callbacks'].forEach((t, i) => {
    svg += `<text x="${px(i)}" y="${H - 10}" class="tick" text-anchor="${i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}">${t}</text>`;
  });
  shown.forEach((s) => {
    // colour follows the entity: XSS blue and SQLi orange as in the bar chart; the Angular XSS line is aqua
    const col = s.c === 'sqli' ? 'var(--s2)' : s.label.startsWith('Prototype + Angular') ? 'var(--s3)' : 'var(--s1)';
    svg += `<polyline points="${s.vals.map((v, i) => `${px(i)},${py(v)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>`;
    s.vals.forEach((v, i) => {
      const mm = s.st[i].m[s.c];
      svg += `<circle cx="${px(i)}" cy="${py(v)}" r="4.5" fill="${col}" stroke="var(--surface)" stroke-width="2" data-tip="${esc(`${s.label} | stage ${i + 1}: F1 ${f3(v)} | TP ${mm.tp}, FP ${mm.fp}, FN ${mm.fn}`)}"/>`;
      svg += `<circle cx="${px(i)}" cy="${py(v)}" r="12" fill="transparent" data-tip="${esc(`${s.label} | stage ${i + 1}: F1 ${f3(v)} | TP ${mm.tp}, FP ${mm.fp}, FN ${mm.fn}`)}"/>`;
    });
    s.col = col;
  });
  svg += '</svg>';
  const legend = shown.map((s) => `<span class="key"><i style="background:${s.col}"></i>${esc(s.label)}</span>`).join('');
  const note = flat.length ? `<p class="note">${flat.map((s) => `${esc(s.label)} F1 is ${f2(s.vals[0])} at every stage.`).join(' ')}</p>` : '';
  return { svg, legend, note, any: shown.length > 0 };
}

// ---------- metrics table ----------
const metricRows = runs.map((r) => {
  const c = (k) => { const m = r.m[k]; return `<td class="n${k === 'sqli' ? ' split' : ''}">${m.tp}</td><td class="n">${m.fp}</td><td class="n">${m.fn}</td><td class="n">${f3(m.precision)}</td><td class="n">${f3(m.recall)}</td><td class="n strong">${f3(m.f1)}</td>`; };
  return `<tr><td>${esc(r.name)}</td>${c('xss')}${c('sqli')}</tr>`;
}).join('');

// ---------- per-file grid ----------
const groups = [];
runs.forEach((r) => { const g = groups.find((x) => x.name === r.group); g ? g.runs.push(r) : groups.push({ name: r.group, runs: [r] }); });
const head1 = groups.map((g) => `<th colspan="${g.runs.length}" class="grp">${esc(g.name)}</th>`).join('');
const head2 = groups.flatMap((g) => g.runs.map((r) => `<th class="c" title="${esc(r.name)}">${esc(r.short)}</th>`)).join('');
const ICON = { tp: ['&#10003;', 'Caught'], fn: ['&#10005;', 'Missed'], fp: ['!', 'False alarm'], tn: ['', ''] };
const shownRows = labels.filter((L) => !JS || L.label === 1 || runs.some((r) => r.findings.some((f) => f.file.endsWith(L.file))));
const sampleRows = shownRows.map((L) => {
  let hasFn = false, hasFp = false;
  const cells = groups.flatMap((g) => g.runs).map((r) => {
    const hit = r.findings.some((f) => f.file.endsWith(L.file) && (L.label === 0 || f.cls === L.class));
    const k = hit && L.label ? 'tp' : hit ? 'fp' : L.label ? 'fn' : 'tn';
    if (k === 'fn') hasFn = true; if (k === 'fp') hasFp = true;
    const [ic, word] = ICON[k];
    return k === 'tn' ? '<td class="c tn" title="Correctly not flagged">&middot;</td>'
      : `<td class="c"><span class="st ${k}" title="${r.name}: ${word}"><b>${ic}</b>${k.toUpperCase()}</span></td>`;
  }).join('');
  const shortFile = L.file.replace(/^juice-shop\//, '').replace(/^corpus\//, '');
  return `<tr data-vuln="${L.label}" data-fn="${hasFn ? 1 : 0}" data-fp="${hasFp ? 1 : 0}"><td class="mono file" title="${esc(L.rationale || '')}">${esc(shortFile)}</td>`
    + `<td>${L.class === 'none' ? '<span class="muted">none</span>' : L.class.toUpperCase()}</td><td>${L.label ? 'Vulnerable' : '<span class="muted">Safe</span>'}</td>${cells}</tr>`;
}).join('');

const stages = stageChart();
const navItem = (href, label, active, count) => `<a href="${href}" class="${active ? 'on' : ''}"><span>${label}</span><em>${count}</em></a>`;

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(DS.title)} | Taint analysis results</title>
<style>
:root{
  --page:#f6f7f9; --surface:#ffffff; --ink:#191919; --ink2:#5f6672; --line:#e4e7ec; --grid:#eceef1; --axis:#c2c7cf;
  --s1:#257de0; --s2:#f47230; --s3:#00b894;
  --good:#0aac23; --good-bg:#e7f6ea; --good-ink:#0c6b1c;
  --crit:#dc3c3d; --crit-bg:#fdeaea; --crit-ink:#a42425;
  --warn:#f18a59; --warn-bg:#fff0e6; --warn-ink:#9a4314;
  --side:#ffffff; --accent:#257de0;
}
*{box-sizing:border-box}
body{margin:0;font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--page)}
.app{display:grid;grid-template-columns:232px 1fr;min-height:100vh}
aside{background:var(--side);border-right:1px solid var(--line);padding:20px 14px;display:flex;flex-direction:column;gap:22px;position:sticky;top:0;height:100vh}
.brand{font-weight:650;font-size:15px;padding:0 8px;letter-spacing:-.01em}
.brand small{display:block;font-weight:400;color:var(--ink2);font-size:12px;margin-top:2px}
nav p{margin:0 8px 6px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--ink2)}
nav a{display:flex;justify-content:space-between;align-items:center;padding:7px 8px;border-radius:6px;color:var(--ink);text-decoration:none;font-size:13.5px}
nav a:hover{background:#f1f3f6}
nav a.on{background:#eaf2fc;color:#0f4a96;font-weight:600}
nav a em{font-style:normal;font-size:12px;color:var(--ink2)}
.meta{margin-top:auto;font-size:12px;color:var(--ink2);padding:0 8px;line-height:1.7}
.meta code{font:12px ui-monospace,Consolas,monospace;color:var(--ink)}
main{padding:24px 32px 48px;max-width:1240px}
header{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:20px}
h1{font-size:22px;font-weight:650;letter-spacing:-.015em;margin:0}
header p{margin:4px 0 0;color:var(--ink2)}
.pill{font-size:12px;color:var(--ink2);border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:4px 10px;white-space:nowrap}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}
.tile{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.tile .k{font-size:12px;color:var(--ink2)}
.tile .v{font-size:30px;font-weight:650;letter-spacing:-.02em;margin-top:4px;line-height:1.15}
.tile .d{font-size:12.5px;color:var(--ink2);margin-top:2px}
.row{display:grid;grid-template-columns:1.15fr 1fr;gap:12px;margin-bottom:16px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:16px 18px}
.card h2{font-size:14.5px;font-weight:620;margin:0}
.card .sub{color:var(--ink2);font-size:12.5px;margin:2px 0 12px}
.legend{display:flex;gap:16px;flex-wrap:wrap;margin:0 0 6px;font-size:12.5px;color:var(--ink2)}
.key i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}
.chart{width:100%;height:auto;display:block}
.chart .grid{stroke:var(--grid);stroke-width:1}
.chart .axis{stroke:var(--axis);stroke-width:1}
.chart .tick{fill:var(--ink2);font-size:11px;font-variant-numeric:tabular-nums}
.chart .cat{fill:var(--ink);font-size:12.5px}
.chart .val{fill:var(--ink);font-size:11.5px;font-variant-numeric:tabular-nums}
.note{font-size:12.5px;color:var(--ink2);margin:8px 0 0}
table{border-collapse:collapse;width:100%;font-size:13px}
th{font-weight:600;color:var(--ink2);font-size:12px;text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
td{padding:7px 10px;border-bottom:1px solid var(--grid);vertical-align:middle}
tr:last-child td{border-bottom:0}
tbody tr:hover td{background:#fafbfc}
th.grp{text-align:center;color:var(--ink);border-bottom:1px solid var(--line)}
th.c,td.c{text-align:center}
td.n{text-align:right;font-variant-numeric:tabular-nums}
td.strong{font-weight:620}
.split{border-left:1px solid var(--line)}
.mono{font-family:ui-monospace,Consolas,monospace;font-size:12px}
.file{max-width:360px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.muted{color:var(--ink2)}
.tn{color:#b8bdc5}
.st{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;padding:2px 7px;border-radius:999px;letter-spacing:.02em}
.st b{font-size:11px}
.st.tp{background:var(--good-bg);color:var(--good-ink)}
.st.fn{background:var(--crit-bg);color:var(--crit-ink)}
.st.fp{background:var(--warn-bg);color:var(--warn-ink)}
.toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;flex-wrap:wrap}
.filters{display:flex;gap:6px}
.filters button{font:inherit;font-size:12.5px;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:6px;padding:5px 10px;cursor:pointer}
.filters button[aria-pressed="true"]{background:#eaf2fc;border-color:#b6d5f8;color:#0f4a96;font-weight:600}
.scroll{overflow-x:auto}
#tip{position:fixed;pointer-events:none;background:#191919;color:#fff;font-size:12px;padding:6px 9px;border-radius:6px;max-width:320px;opacity:0;transition:opacity .08s;z-index:10;line-height:1.45}
@media (max-width:980px){.app{grid-template-columns:1fr}aside{position:static;height:auto}.tiles{grid-template-columns:repeat(2,1fr)}.row{grid-template-columns:1fr}}
</style></head>
<body><div class="app">
<aside>
  <div class="brand">Taint Analysis<small>XSS and SQLi detection results</small></div>
  <nav><p>Datasets</p>
    ${navItem('dashboard-juiceshop.html', 'OWASP Juice Shop', JS, JS ? labels.length : '')}
    ${navItem('dashboard.html', 'Pilot corpus', !JS, !JS ? labels.length : '')}
  </nav>
  <nav><p>On this page</p>
    <a href="#overview"><span>Overview</span></a><a href="#metrics"><span>Metrics</span></a><a href="#files"><span>Per-file results</span></a>
  </nav>
  <div class="meta">Generated ${esc(new Date().toISOString().slice(0, 16).replace('T', ' '))} UTC<br>File-level scoring${commit && JS ? `<br>Juice Shop <code>${esc(commit)}</code>` : ''}<br>${runs.length} runs, ${files.length} SARIF files</div>
</aside>
<main>
  <header id="overview"><div><h1>${esc(DS.title)}</h1><p>${esc(DS.sub)}</p></div><span class="pill">Prototype vs Semgrep vs ESLint</span></header>
  <section class="tiles">
    <div class="tile"><div class="k">Files scanned</div><div class="v">${labels.length}</div><div class="d">${labels.length - pos.length} ${JS ? 'with no in-scope vulnerability' : 'safe samples'}</div></div>
    <div class="tile"><div class="k">Vulnerable files</div><div class="v">${pos.length}</div><div class="d">${nX} XSS, ${nS} SQLi</div></div>
    <div class="tile"><div class="k">Best XSS F1</div><div class="v">${f2(bx.m.xss.f1)}</div><div class="d">${esc(bx.name)}</div></div>
    <div class="tile"><div class="k">Best SQLi F1</div><div class="v">${f2(bs.m.sqli.f1)}</div><div class="d">${esc(tiedS.length > 1 ? `${tiedS.length} runs tied` : bs.name)}</div></div>
  </section>
  <section class="row">
    <div class="card"><h2>F1 score by tool</h2><p class="sub">Final configuration of each tool. 1.00 is perfect.</p>
      <div class="legend"><span class="key"><i style="background:var(--s1)"></i>XSS</span><span class="key"><i style="background:var(--s2)"></i>SQLi</span></div>
      ${barChart(headline)}</div>
    <div class="card"><h2>What each analyser stage adds</h2><p class="sub">F1 as await and callback modelling are switched on.</p>
      ${stages.any ? `<div class="legend">${stages.legend}</div>${stages.svg}${stages.note}` : '<p class="note">No staged runs found.</p>'}</div>
  </section>
  <section class="card" id="metrics" style="margin-bottom:16px"><h2>Metrics</h2><p class="sub">Every run against the answer key. TP caught, FP false alarm, FN missed.</p>
    <div class="scroll"><table><thead>
      <tr><th></th><th colspan="6" class="grp">XSS</th><th colspan="6" class="grp split">SQLi</th></tr>
      <tr><th>Run</th><th class="c">TP</th><th class="c">FP</th><th class="c">FN</th><th class="c">Precision</th><th class="c">Recall</th><th class="c">F1</th><th class="c split">TP</th><th class="c">FP</th><th class="c">FN</th><th class="c">Precision</th><th class="c">Recall</th><th class="c">F1</th></tr>
    </thead><tbody>${metricRows}</tbody></table></div>
  </section>
  <section class="card" id="files"><div class="toolbar"><div><h2>Per-file results</h2><p class="sub" style="margin-bottom:0">${JS ? `Showing ${shownRows.length} of ${labels.length} files: every vulnerable file plus any file a tool flagged. All others are correctly not flagged by every tool.` : 'Every pilot sample. Hover a file name for its labelling rationale.'}</p></div>
    <div class="filters" role="group" aria-label="Filter rows">
      <button data-f="all" aria-pressed="true">All</button><button data-f="vuln" aria-pressed="false">Vulnerable</button><button data-f="fn" aria-pressed="false">Has misses</button><button data-f="fp" aria-pressed="false">Has false alarms</button>
    </div></div>
    <div class="scroll"><table id="grid"><thead><tr><th colspan="3"></th>${head1}</tr><tr><th>File</th><th>Class</th><th>Label</th>${head2}</tr></thead><tbody>${sampleRows}</tbody></table></div>
  </section>
</main></div>
<div id="tip" role="tooltip"></div>
<script>
(function(){
  var tip=document.getElementById('tip');
  document.addEventListener('mousemove',function(e){
    var t=e.target.closest&&e.target.closest('[data-tip]');
    if(!t){tip.style.opacity=0;return;}
    tip.textContent=t.getAttribute('data-tip').split(' | ').join('\\n');
    tip.style.whiteSpace='pre-line';
    var x=e.clientX+14,y=e.clientY+14;
    if(x+tip.offsetWidth>innerWidth-8)x=e.clientX-tip.offsetWidth-14;
    tip.style.left=x+'px';tip.style.top=y+'px';tip.style.opacity=1;
  });
  var btns=document.querySelectorAll('.filters button');
  btns.forEach(function(b){b.addEventListener('click',function(){
    btns.forEach(function(x){x.setAttribute('aria-pressed',x===b)});
    var f=b.getAttribute('data-f');
    document.querySelectorAll('#grid tbody tr').forEach(function(r){
      var show=f==='all'||(f==='vuln'&&r.dataset.vuln==='1')||(f==='fn'&&r.dataset.fn==='1')||(f==='fp'&&r.dataset.fp==='1');
      r.style.display=show?'':'none';
    });
  })});
})();
</script>
</body></html>`;

fs.writeFileSync(path.join('results', DS.out), html);
console.log(`Wrote results/${DS.out} (${runs.length} runs: ${runs.map((r) => r.id).join(', ')})`);
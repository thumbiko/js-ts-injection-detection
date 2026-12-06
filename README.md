# Improving Static Detection of Injection Vulnerabilities in JS/TS (CA2 practicum)

Research question: can a taint-flow-aware analyser, modelling async flow and callback/component boundaries, improve precision, recall and F1 for XSS and SQLi in TypeScript, compared with Semgrep and ESLint security plugins?

## Status of this build

| Item | State |
|---|---|
| Pilot corpus (26 author-written files) and labels | Done. Labels committed before any tool run. |
| Juice Shop ground truth (217 files, 9 positive) | Done. From the official challenge list, not from tool output. `corpus/juice-shop-labels.json` |
| Prototype analyser, stages 1-3, optional Angular model | Done. SARIF 2.1.0 output. |
| Semgrep and ESLint baselines | Done and scored on both datasets. |
| Dashboards | `results/dashboard.html` (pilot), `results/dashboard-juiceshop.html` (real app) |
| Error analysis | Draft in `docs/error-analysis.md`. Verify and rewrite. |
| Second labelling pass, kappa | NOT done. |
| Report | NOT done. Skeleton in `docs/report-skeleton.md`. |

## Headline results (file-level F1)

| Tool | Pilot XSS | Pilot SQLi | Juice Shop XSS | Juice Shop SQLi |
|---|---|---|---|---|
| ESLint (security + no-unsanitized) | 0.706 | 0.000 | 0.000 | 0.000 |
| Semgrep (semgrep-rules JS + TS) | 0.750 | 0.000 | **0.769** | 1.000 |
| Prototype stage 3 | **1.000** | **1.000** | 0.222 | 1.000 |
| Prototype stage 3 + Angular model | n/a | n/a | 0.545 | 1.000 |

Answer to the research question, honestly: on the pilot corpus the prototype beats both baselines, but that corpus was written by the same author, so it is weak evidence. On the real app, the prototype ties Semgrep on SQLi and beats ESLint on both classes, but Semgrep is better on XSS. The tools are complementary. Async and callback modelling each caught one real vulnerability the earlier stage missed.

## Run everything (VS Code terminal, PowerShell, repo root)

```powershell
npm install
git clone https://github.com/semgrep/semgrep-rules.git ..\semgrep-rules
git -C ..\semgrep-rules checkout 8eb1ac1eaf0926a8b0434a68552f74edcda40db4
git -C ..\juice-shop fetch --depth 1 origin bbcf269708853b5b0456566e66f812e9104117cc
git -C ..\juice-shop checkout bbcf269708853b5b0456566e66f812e9104117cc
powershell -ExecutionPolicy Bypass -File scripts\run-semgrep.ps1
node scripts/evaluate-all.js
start results\dashboard-juiceshop.html
```

## Threats to validity (put these in your report, do not hide them)

- Pilot corpus is written by the same author as the analyser: optimistic bias, and it uses a generic db.query API that favours the prototype.
- The Angular model was added after seeing the first Juice Shop results: it is tuned on the test set. Report both configurations.
- Juice Shop ground truth only covers intended vulnerabilities; unintended ones would be counted as false positives.
- One real application only; nine positive files.
- Single labeller until the second pass is done.
- Small corpus, two classes, one language: results generalise poorly.
- Analyser is unsound by design (heuristic taint, no alias analysis, coarse callback and component modelling, depth limit 4).
- Source and sink lists are hand-written. Anything not in the list is missed.
- File-level scoring hides multiple findings per file.
- Baseline rule-set versions change over time: record the exact version.

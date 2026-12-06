# Improving Static Detection of Injection Vulnerabilities in JS/TS (CA2 practicum)

Research question: can a taint-flow-aware analyser, modelling async flow and callback/component boundaries, improve precision, recall and F1 for XSS and SQLi in TypeScript, compared with Semgrep and ESLint security plugins?

## Status of this build

| Item | State |
|---|---|
| Labelled toy corpus (26 files) and labels | Done. Committed before any tool run. |
| Prototype analyser, 3 stages, SARIF output | Done, runs. |
| Ablation on toy corpus | Done. Stage 3 is perfect on this corpus, which is expected because the same person wrote the analyser and the samples. Not evidence. |
| Semgrep baseline on the corpus | Script ready (`scripts/run-semgrep.ps1`). You must run it on your machine. |
| ESLint baseline | Config written, UNTESTED. Install and run per step 4. |
| Juice Shop and repo samples | NOT done. This is the real evaluation work. |
| Second labelling pass, kappa | NOT done. You do it. |
| Dashboard | `node scripts/build-dashboard.js` writes results/dashboard.html (read-only). |
| Report | Skeleton only (`docs/report-skeleton.md`). Your words, your analysis. |

## Setup (VS Code, PowerShell)

```powershell
cd "C:\Users\bikon\Documents\Practicum Project Folder Src\js-ts-injection-detection"
npm install
node scripts/run-all.js          # prototype, stages 1-3, writes results\
```

## Steps, start to finish

1. **Open the repo in VS Code** and commit this build: `git add -A; git commit -m "Prototype v0.1 and toy corpus"`.
2. **Record versions** in `docs/versions.md`: `node -v`, `semgrep --version`, Juice Shop commit hash (`git -C ..\juice-shop rev-parse HEAD`).
3. **Semgrep baseline on the toy corpus:**
   `powershell -ExecutionPolicy Bypass -File scripts\run-semgrep.ps1 -Config p/javascript -Target corpus`
   Then score it: `node scripts/evaluate-sarif.js results/semgrep-p-javascript.sarif "Semgrep p/javascript"`
   If `p/typescript` gives the InvalidYaml error again, record that in the report as a finding about the tool, and use `p/javascript` plus `--config auto` only if you note it.
4. **ESLint baseline:** `npm install -D eslint@9 @eslint/js eslint-plugin-security eslint-plugin-no-unsanitized @typescript-eslint/parser @microsoft/eslint-formatter-sarif`, then `npx eslint -c baseline/eslint.config.mjs -f @microsoft/eslint-formatter-sarif -o results/eslint.sarif corpus`. Score with `evaluate-sarif.js`. Note: eslint-plugin-security has little or no SQLi coverage, which is itself a result to report.
5. **Expand the corpus (the real work, days 2-3):** clone or copy samples from Juice Shop (`..\juice-shop\routes`, `frontend`) and your two repos. Pick 40 to 60 files. Label with `docs/labelling-protocol.md`. Commit labels before running tools again. Note: your Semgrep run on Juice Shop routes already happened, so record that it was run before labelling and treat those findings as seen.
6. **Second labelling pass** a few days later, blind to pass 1. Compute kappa (a short script or a spreadsheet is fine).
7. **Re-run everything** on the expanded corpus: `node scripts/run-all.js`, Semgrep, ESLint. Optional: CodeQL as reference if time allows.
8. **Error analysis:** for each FN and FP across all tools, write one row: file, tool, why it failed, which gap (sync, await, callback, component, sanitiser). This is where the top-band marks come from.
9. **Write the report** using `docs/report-skeleton.md`. Put the literature table first and verify each abstract.
10. **Viva prep:** be able to walk through `analyser.js` line by line, explain why stage 1 misses `await`, why the callback rule is coarse (all parameters tainted, so it over-approximates), and what a false positive looks like in your data.

## What to demo to the examiners (and what you do NOT need)

You are NOT building a dashboard. The handoff says an HTML viewer is an optional extra, only after the core work and only if the supervisor agrees. Skip it for this week.

The demo is a terminal and VS Code walkthrough, about 10 minutes:

1. Show `corpus/labels.json` and one vulnerable file and one safe file. Explain the labelling rule and that labels were fixed before running tools.
2. Run `node scripts/run-all.js`. Show the ablation table: stage 1 to stage 3, F1 rising as async and callback modelling is added.
3. Open `results/prototype-stage3.sarif` in VS Code (SARIF Viewer extension, or just the JSON) and show one finding mapped to a line.
4. Run the Semgrep and ESLint scorers on the same corpus and show the three-way table.
5. Show the error analysis: one FN and one FP, and what gap each one shows.
6. Say honestly what the toy corpus does and does not prove.

## Threats to validity (put these in your report, do not hide them)

- Toy corpus is written by the same author as the analyser: optimistic bias. Real evaluation needs independent samples.
- Single labeller until the second pass is done.
- Small corpus, two classes, one language: results generalise poorly.
- Analyser is unsound by design (heuristic taint, no alias analysis, coarse callback and component modelling, depth limit 4).
- Source and sink lists are hand-written. Anything not in the list is missed.
- File-level scoring hides multiple findings per file.
- Baseline rule-set versions change over time: record the exact version.

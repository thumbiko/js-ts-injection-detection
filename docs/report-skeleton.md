# Report skeleton (map to the CA2 rubric)

| Section | Weight | What to write | Source in repo |
|---|---|---|---|
| 1. Introduction and problem | (spec 6%) | Background, RQ, objectives. Reuse proposal text, updated. | `docs/proposal.md` (your CA1) |
| 2. Literature review | 11% | Taint analysis, SAST limits, JS/TS async and callbacks. Critical, not a list. Verify every abstract before citing. | Read the papers. Keep a table: paper, claim, limitation |
| 3. Methodology (artefact) | 33% | Why ts-morph, why staged build, design choices, alternatives you rejected (e.g. CodeQL, Joern, a Semgrep taint mode). | `prototype/analyser.js`, `docs/design.md` |
| 4. Corpus and labelling | (within 28%) | Sources, criteria, two passes, kappa, threats. | `corpus/labels.json`, `docs/labelling-protocol.md` |
| 5. Evaluation and analysis | 28% | Tables per tool, stage ablation, error analysis (each FN and FP explained), statistical caution. | `results/*.md`, `results/*.sarif` |
| 6. Limitations, threats, future work | (within 28%) | Corpus size, single author, TS only, XSS/SQLi only, unsound analysis. | `README.md` |
| 7. Conclusion | (within 11%) | Answer the RQ directly. Yes, partly, or no, with numbers. | |

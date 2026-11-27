# Labelling protocol

1. Labels live in `corpus/labels.json`. They are fixed and committed BEFORE any tool is run on a new sample.
2. Label = 1 only if untrusted input from a source (req.*, location.*, document.URL) reaches a sink (HTML sink for XSS, SQL text for SQLi) with no sanitiser or parameterisation on the path.
3. Label = 0 otherwise, including constant-only flows, parameterised queries, textContent writes and sanitised flows.
4. Pass 1: label by reading the code only. Pass 2: a few days later, relabel blind to pass 1. Record disagreements in `docs/label-disagreements.md` and resolve them with a written reason.
5. Report inter-rater agreement (Cohen's kappa) between the two passes.
6. Known caveat: the 26 toy samples were written by the same person who wrote the analyser. They test that the code works. They are NOT evaluation evidence. The evaluation corpus must add Juice Shop and repo samples labelled under this protocol.

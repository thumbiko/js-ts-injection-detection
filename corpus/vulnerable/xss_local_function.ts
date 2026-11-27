// Vulnerable: tainted argument crosses a local function boundary into innerHTML.
function render(s: string) {
  el.innerHTML = s;
}
render(req.query.name as string);

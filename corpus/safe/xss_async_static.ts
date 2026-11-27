// Safe: awaited value comes from a constant path.
async function f() {
  const t = await fetchText('/static/a.txt');
  el.innerHTML = t;
}

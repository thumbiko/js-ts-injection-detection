// Vulnerable: tainted hash goes into an async helper; the awaited result reaches innerHTML.
async function show() {
  const text = await fetchText(location.hash);
  el.innerHTML = text;
}

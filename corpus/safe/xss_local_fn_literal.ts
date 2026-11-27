// Safe: local function receives only a constant.
function show(s: string) {
  el.innerHTML = s;
}
show('<i>ok</i>');

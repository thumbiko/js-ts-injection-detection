// Safe: promise chain with a constant source; the value is written as text.
fetch('/api/items').then((r) => {
  el.textContent = r;
});

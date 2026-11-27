// Vulnerable: tainted value is the receiver of a promise chain; the callback parameter reaches innerHTML.
fetch(location.hash).then((r) => {
  el.innerHTML = r;
});

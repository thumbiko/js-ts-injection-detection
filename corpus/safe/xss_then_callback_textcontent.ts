// Safe: tainted value reaches a callback but is written as text.
fetchUser(req.query.id).then((u) => {
  el.textContent = u;
});

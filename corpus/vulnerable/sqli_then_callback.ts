// Vulnerable: promise resolves with tainted data; the callback builds SQL from it.
fetchUser(req.query.id).then((u) => {
  db.query("SELECT * FROM profiles WHERE uid = " + u);
});

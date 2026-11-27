// Vulnerable: tainted value is concatenated inside a helper whose result is the SQL.
function buildQuery(v: string) {
  return "SELECT * FROM items WHERE code = '" + v + "'";
}
db.query(buildQuery(req.query.code));

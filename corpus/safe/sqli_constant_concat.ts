// Safe: concatenation of a constant only.
const n = 5;
db.query("SELECT * FROM t LIMIT " + n);

// Safe: request value coerced to an integer before use in SQL.
const id = parseInt(req.query.id, 10);
db.query("SELECT * FROM users WHERE id = " + id);

// Vulnerable: request parameter concatenated into SQL.
const id = req.query.id;
db.query("SELECT * FROM users WHERE id = " + id);

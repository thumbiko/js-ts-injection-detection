// Safe: request value passed as a bound parameter, not concatenated.
const id = req.query.id;
db.query('SELECT * FROM users WHERE id = ?', [id]);

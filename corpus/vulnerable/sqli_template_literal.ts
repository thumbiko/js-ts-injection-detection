// Vulnerable: request body interpolated into a SQL template literal.
db.query(`SELECT * FROM accounts WHERE name = '${req.body.name}'`);

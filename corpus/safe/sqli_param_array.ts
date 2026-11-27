// Safe: tainted value appears only in the parameter array.
db.query('SELECT ? AS v', [req.query.a]);

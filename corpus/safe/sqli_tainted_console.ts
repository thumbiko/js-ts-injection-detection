// Safe: tainted value only logged, never reaches a sink.
const id = req.query.id;
console.log(id);

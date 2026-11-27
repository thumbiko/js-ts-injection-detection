// Safe: a tainted variable exists, but the sink uses a different constant.
const x = req.query.x;
const y = 'static';
el.innerHTML = y;

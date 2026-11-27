// Vulnerable: URL fragment flows straight into innerHTML (synchronous, direct).
const el = document.getElementById('out')!;
el.innerHTML = location.hash;

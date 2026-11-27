// Vulnerable: request query echoed into HTML through a template string.
const msg = req.query.msg;
const html = `<p class="note">${msg}</p>`;
el.innerHTML = html;

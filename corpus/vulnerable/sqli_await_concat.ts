// Vulnerable: tainted value passes through await before reaching the SQL sink.
async function remove() {
  const q = await Promise.resolve(req.params.id);
  await db.execute("DELETE FROM orders WHERE id = " + q);
}

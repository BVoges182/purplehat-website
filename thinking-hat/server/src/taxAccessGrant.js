const DRAKE_TAX_EMAIL = "dgens@thefinteam.com";

// Sets tax_access for the existing Drake row only. Does not insert a user
// and does not write role, password, or any other column.
export function grantDrakeTaxAccess(database) {
  const pending = database.prepare(
    "SELECT id FROM users WHERE lower(trim(email)) = ? AND tax_access = 0",
  ).all(DRAKE_TAX_EMAIL);
  if (!pending.length) return 0;
  database.prepare(
    "UPDATE users SET tax_access = 1 WHERE lower(trim(email)) = ? AND tax_access = 0",
  ).run(DRAKE_TAX_EMAIL);
  console.log(`tax_access granted to ${DRAKE_TAX_EMAIL}`);
  return pending.length;
}

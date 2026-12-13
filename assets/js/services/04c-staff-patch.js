// @ts-check
/** @param {any} ctx @param {string} id @param {any} body */
export async function verifiedStaffPatch(ctx, id, body) {
  const rows = await ctx.supa(
    `/rest/v1/${ctx.CFG.staffTable}?id=eq.${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=representation" } },
    true
  );
  if (!Array.isArray(rows) || rows.length !== 1)
    throw new Error("تعذر حفظ بيانات الحساب أو لم تسمح الصلاحيات بالتعديل");
  return rows[0];
}

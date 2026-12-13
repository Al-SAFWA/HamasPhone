import test from "node:test";
import assert from "node:assert/strict";
import { verifiedStaffPatch } from "../assets/js/services/04c-staff-patch.js";
import { install } from "../assets/js/ui/dashboard/16-team.js";

test("staff update rejects an RLS-denied empty response and does not fake success", async () => {
  const ctx = { CFG: { staffTable: "restore_staff" }, supa: async () => [] };
  await assert.rejects(verifiedStaffPatch(ctx, "id", { name: { ar: "x" } }), /تعذر حفظ/);
});

test("team form waits for the remote save before refreshing or reporting success", async () => {
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  const events = [];
  const nodes = {
    "#manager-email": { value: "owner@example.com" },
    "#manager-role": { value: "owner" },
    "#manager-name-ar": { value: "اسم" },
    "#manager-name-fr": { value: "Nom" },
    "#manager-whatsapp": { value: "22200000000" }
  };
  const ctx = {
    dt: (a) => a,
    $: (q) => nodes[q],
    pendingManagerId: null,
    session: { role: "owner" },
    R: {
      remote: true,
      managers: [{ id: "m1", role: "owner", username: "owner" }],
      updateManagerVerified: async (id, patch) => {
        events.push(["save", id, patch]);
        await pending;
      },
      refreshStaff: async () => events.push(["refresh"]),
      addAudit: () => {}
    },
    closeModal: () => events.push(["close"]),
    renderRoute: () => {},
    toast: (msg) => events.push(["toast", msg])
  };
  install(ctx);
  ctx.pendingManagerId = "m1";
  const save = ctx.saveManager();
  assert.deepEqual(
    events.map((x) => x[0]),
    ["save"]
  );
  release();
  await save;
  assert.deepEqual(
    events.map((x) => x[0]),
    ["save", "refresh", "close", "toast"]
  );
});

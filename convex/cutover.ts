import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

/**
 * One-off step for moving production from the Clerk development instance to
 * the Clerk production instance. Production Clerk issues new user ids, so a
 * member still linked to a development id could never sign in again (the
 * email fallback in findMember skips linked members).
 *
 *   relink  keep all data; unlink every member so each one re-links by email
 *           on their first production sign-in.
 *   fresh   start the team from scratch: delete members, their responder kits,
 *           shortages and activity; keep tags, records and the catalog. The
 *           owner then signs in and claims admin.
 *
 * Without apply:true it only reports what it would change.
 *   npx convex run --prod cutover:prepare '{"mode":"relink"}'
 *   npx convex run --prod cutover:prepare '{"mode":"relink","apply":true}'
 */
export const prepare = internalMutation({
  args: { mode: v.union(v.literal("relink"), v.literal("fresh")), apply: v.optional(v.boolean()) },
  returns: v.string(),
  handler: async (ctx, { mode, apply }) => {
    const members = await ctx.db.query("members").collect();
    if (mode === "relink") {
      const linked = members.filter((m) => m.clerk_user_id);
      if (apply) for (const m of linked) await ctx.db.patch(m._id, { clerk_user_id: undefined });
      return `${apply ? "unlinked" : "would unlink"} ${linked.length} of ${members.length} members`;
    }
    const doomed = {
      activity: await ctx.db.query("activity").collect(),
      shortages: await ctx.db.query("shortages").collect(),
      driver_files: await ctx.db.query("driver_files").collect(),
      members,
    };
    if (apply) {
      for (const rows of Object.values(doomed)) for (const row of rows) await ctx.db.delete(row._id);
    }
    const counts = Object.entries(doomed).map(([t, rows]) => `${t} ${rows.length}`).join(", ");
    return `${apply ? "deleted" : "would delete"}: ${counts}; kept tags, records, catalog_items`;
  },
});

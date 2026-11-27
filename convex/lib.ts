import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

export type Viewer = {
  member: Doc<"members">;
  tags: Doc<"tags">[];
  isAdmin: boolean;
  isDriver: boolean;
};

/** Hebrew error the client can show as-is. */
export function fail(message: string): never {
  throw new ConvexError(message);
}

export function memberIsAdmin(member: Pick<Doc<"members">, "tag_ids">, tags: Doc<"tags">[]) {
  const adminIds = new Set(tags.filter((t) => t.is_admin).map((t) => t._id));
  return member.tag_ids.some((id) => adminIds.has(id));
}

export function memberIsDriver(member: Pick<Doc<"members">, "tag_ids">, tags: Doc<"tags">[]) {
  const driverIds = new Set(tags.filter((t) => t.is_driver).map((t) => t._id));
  return member.tag_ids.some((id) => driverIds.has(id));
}

/** Admins see every record; others see records that share at least one tag with them. */
export function canAccessRecord(viewer: Viewer, record: Pick<Doc<"records">, "tag_ids">) {
  if (viewer.isAdmin) return true;
  const mine = new Set(viewer.member.tag_ids);
  return record.tag_ids.some((id) => mine.has(id));
}

/** Finds the signed-in member: by linked Clerk id first, then by verified email. */
export async function findMember(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return { identity: null, member: null };
  const byClerk = await ctx.db
    .query("members")
    .withIndex("by_clerk_user_id", (q) => q.eq("clerk_user_id", identity.subject))
    .unique();
  if (byClerk) return { identity, member: byClerk };
  const email = identity.email?.toLowerCase();
  if (!email) return { identity, member: null };
  const byEmail = await ctx.db
    .query("members")
    .withIndex("by_email", (q) => q.eq("email", email))
    .first();
  // An email match only counts while that member isn't linked to another account.
  if (byEmail && !byEmail.clerk_user_id) return { identity, member: byEmail };
  return { identity, member: null };
}

export async function getViewer(ctx: QueryCtx): Promise<Viewer | null> {
  const { member } = await findMember(ctx);
  if (!member) return null;
  const tags = await ctx.db.query("tags").collect();
  return {
    member,
    tags,
    isAdmin: memberIsAdmin(member, tags),
    isDriver: memberIsDriver(member, tags),
  };
}

export async function requireViewer(ctx: QueryCtx): Promise<Viewer> {
  const viewer = await getViewer(ctx);
  if (!viewer) fail("אין לך גישה למערכת — פנו למנהל הצוות");
  return viewer;
}

export async function requireAdmin(ctx: QueryCtx): Promise<Viewer> {
  const viewer = await requireViewer(ctx);
  if (!viewer.isAdmin) fail("הפעולה פתוחה למנהלים בלבד");
  return viewer;
}

export async function logActivity(
  ctx: MutationCtx,
  viewer: Viewer,
  entry: {
    action: Doc<"activity">["action"];
    record_kind?: string;
    record_name?: string;
    item_name?: string;
    quantity?: number;
    detail?: string;
  },
): Promise<Id<"activity">> {
  return ctx.db.insert("activity", {
    at: Date.now(),
    member_name: viewer.member.name,
    action: entry.action,
    record_kind: entry.record_kind ?? "",
    record_name: entry.record_name ?? "",
    item_name: entry.item_name ?? "",
    quantity: entry.quantity ?? 0,
    detail: entry.detail ?? "",
  });
}

/** Resolves a shortage target (record or driver kit) and whether the viewer may edit it. */
export async function resolveTarget(
  ctx: QueryCtx,
  viewer: Viewer,
  kind: Doc<"shortages">["record_kind"],
  recordId: string,
) {
  if (kind === "driver") {
    const id = ctx.db.normalizeId("driver_files", recordId);
    const file = id ? await ctx.db.get(id) : null;
    if (!file) fail("התיק לא נמצא");
    return {
      name: `תיק הכונן — ${file.member_name}`,
      category: "bls" as const,
      canView: true,
      canEdit: file.member_id === viewer.member._id,
    };
  }
  const id = ctx.db.normalizeId("records", recordId);
  const record = id ? await ctx.db.get(id) : null;
  if (!record || record.kind !== kind) fail("הרשומה לא נמצאה");
  const allowed = canAccessRecord(viewer, record);
  return {
    name: record.name,
    category: record.kind === "als" ? ("als" as const) : ("bls" as const),
    canView: allowed,
    canEdit: allowed,
  };
}

export function clampQuantity(value: number) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, 999);
}

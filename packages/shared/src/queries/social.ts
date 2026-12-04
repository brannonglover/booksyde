import type { BooksydeClient } from "../client";

export async function getFeed(client: BooksydeClient, opts: { limit?: number; before?: string } = {}) {
  const { data, error } = await client.rpc("get_feed", {
    max_results: opts.limit ?? 30,
    ...(opts.before ? { before: opts.before } : {}),
  });
  if (error) throw error;
  return data ?? [];
}

export async function getProfileByUsername(client: BooksydeClient, username: string) {
  const { data, error } = await client
    .from("profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Follow a user. Following a private profile creates a pending request. */
export async function follow(client: BooksydeClient, userId: string) {
  const { data, error } = await client.from("follows").insert({ following_id: userId }).select().single();
  if (error) throw error;
  return data;
}

export async function unfollow(client: BooksydeClient, userId: string) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error("You need to be signed in.");
  const { error } = await client.from("follows").delete().match({ follower_id: auth.user.id, following_id: userId });
  if (error) throw error;
}

export async function acceptFollowRequest(client: BooksydeClient, followerId: string) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error("You need to be signed in.");
  const { error } = await client
    .from("follows")
    .update({ status: "accepted" })
    .match({ follower_id: followerId, following_id: auth.user.id });
  if (error) throw error;
}

export async function likeReview(client: BooksydeClient, reviewId: string) {
  const { error } = await client.from("review_likes").insert({ review_id: reviewId });
  if (error) throw error;
}

export async function unlikeReview(client: BooksydeClient, reviewId: string) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error("You need to be signed in.");
  const { error } = await client.from("review_likes").delete().match({ review_id: reviewId, user_id: auth.user.id });
  if (error) throw error;
}

/** Turn down a follow request, or stop someone following you. */
export async function removeFollower(client: BooksydeClient, followerId: string) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error("You need to be signed in.");
  const { error } = await client.from("follows").delete().match({ follower_id: followerId, following_id: auth.user.id });
  if (error) throw error;
}

const FOLLOW_PERSON = "id, username, display_name, avatar_url, theme_color, is_private";

export type FollowList = "followers" | "following";
export type FollowPerson = { id: string; username: string; display_name: string | null; avatar_url: string | null; theme_color: string | null; is_private: boolean; since: string };

/**
 * Who follows `userId`, or whom they follow (accepted follows only), newest first.
 * Row-level security hides people the viewer may not see, so a private
 * reader's lists come back empty for anyone who isn't them or an approved follower.
 */
export async function getFollowList(client: BooksydeClient, userId: string, list: FollowList, limit = 200): Promise<FollowPerson[]> {
  const query =
    list === "followers"
      ? client.from("follows").select(`created_at, person:profiles!follows_follower_id_fkey ( ${FOLLOW_PERSON} )`).eq("following_id", userId)
      : client.from("follows").select(`created_at, person:profiles!follows_following_id_fkey ( ${FOLLOW_PERSON} )`).eq("follower_id", userId);
  const { data, error } = await query.eq("status", "accepted").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []).flatMap((row) => (row.person ? [{ ...row.person, since: row.created_at }] : []));
}

/** People asking to follow the signed-in reader (only private profiles get these), newest first. */
export async function getFollowRequests(client: BooksydeClient): Promise<FollowPerson[]> {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return [];
  const { data, error } = await client
    .from("follows")
    .select(`created_at, person:profiles!follows_follower_id_fkey ( ${FOLLOW_PERSON} )`)
    .match({ following_id: auth.user.id, status: "pending" })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).flatMap((row) => (row.person ? [{ ...row.person, since: row.created_at }] : []));
}

/** How many follow requests are waiting on the signed-in reader. */
export async function countFollowRequests(client: BooksydeClient): Promise<number> {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return 0;
  const { count, error } = await client
    .from("follows")
    .select("follower_id", { count: "exact", head: true })
    .match({ following_id: auth.user.id, status: "pending" });
  if (error) throw error;
  return count ?? 0;
}

import type { BooksydeClient } from "../client";
import { usernameSchema } from "../schemas/profile";

/**
 * Whether a username is free. Profiles are public, so anyone can check.
 * (The signup trigger still falls back to a generated name if two people
 * race for the same one.)
 */
export async function isUsernameAvailable(client: BooksydeClient, username: string) {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) return false;
  const { count, error } = await client
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("username", parsed.data);
  if (error) throw error;
  return (count ?? 0) === 0;
}

/** "Margot Okafor" → "margot_okafor" (fits the username rules; may still be too short or taken). */
export function suggestUsername(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
}

/**
 * A free username made from the reader's name: "margot_okafor", else "margot_okafor_42"
 * and so on; undefined if nothing fits (the signup trigger then picks "reader_…").
 */
export async function freeUsernameFor(client: BooksydeClient, name: string) {
  const base = suggestUsername(name).slice(0, 25);
  const stem = base.length >= 3 ? base : `${base || "reader"}_reads`.replace(/^_/, "");
  const tries = [stem, ...Array.from({ length: 4 }, () => `${stem}_${Math.floor(10 + Math.random() * 990)}`)];
  for (const username of tries) {
    if (await isUsernameAvailable(client, username).catch(() => false)) return username;
  }
  return undefined;
}

/** The signed-in reader's profile, or null when signed out. */
export async function getMyProfile(client: BooksydeClient) {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await client
    .from("profiles")
    .select("id, username, display_name, avatar_url, theme_color, role")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

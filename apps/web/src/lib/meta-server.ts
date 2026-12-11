import "server-only";
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { META_PIXEL_ID, MetaEvent } from "@/lib/meta";
import { isProduction, siteUrl } from "@/lib/site";

/** Conversions API access token (Events Manager → the Pixel → Settings → Generate access token). */
const META_CAPI_TOKEN = process.env.META_CAPI_TOKEN ?? "";
const GRAPH_VERSION = "v24.0";

const sha256 = (value: string) => createHash("sha256").update(value.trim().toLowerCase()).digest("hex");

/**
 * Tells Meta a reader who came from one of our ads just made an account, via
 * the Conversions API (sign-up finishes on the server, so the browser Pixel
 * never sees it). Only for a browser the Pixel marked: no `_fbp`/`_fbc`
 * cookie, nothing is sent. Production only, like PostHog.
 *
 * Call it from the request that finishes sign-up: it reads that request's
 * cookies and headers, then sends after the response.
 */
export async function sendMetaSignUp({ userId, email, method }: { userId: string; email?: string | null; method: string }) {
  if (!META_PIXEL_ID || !META_CAPI_TOKEN || !isProduction) return;
  const jar = await cookies();
  const fbp = jar.get("_fbp")?.value;
  const fbc = jar.get("_fbc")?.value;
  if (!fbp && !fbc) return;

  const head = await headers();
  const ip = head.get("x-forwarded-for")?.split(",")[0]?.trim() || head.get("x-real-ip") || undefined;
  const userAgent = head.get("user-agent") ?? undefined;

  const event = {
    event_name: MetaEvent.CompleteRegistration,
    event_time: Math.floor(Date.now() / 1000),
    // One account, one conversion, even if a retry sends it twice.
    event_id: `signup_${userId}`,
    action_source: "website",
    event_source_url: `${siteUrl}/sign-up`,
    user_data: {
      external_id: [sha256(userId)],
      ...(email ? { em: [sha256(email)] } : {}),
      ...(fbp ? { fbp } : {}),
      ...(fbc ? { fbc } : {}),
      ...(ip ? { client_ip_address: ip } : {}),
      ...(userAgent ? { client_user_agent: userAgent } : {}),
    },
    custom_data: { method },
  };

  after(async () => {
    try {
      const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${META_PIXEL_ID}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: [event], access_token: META_CAPI_TOKEN }),
      });
      if (!response.ok) console.error("[meta] sign-up conversion rejected", response.status, await response.text());
    } catch (error) {
      console.error("[meta] couldn't send sign-up conversion", error);
    }
  });
}

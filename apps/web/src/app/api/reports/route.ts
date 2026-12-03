import { canNotifyReports, notifyReport, userIdForAccessToken } from "@/lib/reports";

/*
 * POST { "reportId": "<uuid>" } with `Authorization: Bearer <supabase access token>`
 * → { "notified": true | false }
 *
 * The mobile app files a report straight into the `reports` table, then calls
 * this to have the team emailed about it. Only the reader who filed a report
 * can ask, and each report is emailed once (see lib/reports.ts).
 */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function POST(request: Request) {
  if (!canNotifyReports) {
    return Response.json({ error: "SUPABASE_SECRET_KEY or RESEND_API_KEY is not set" }, { status: 503, headers: cors });
  }
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const userId = await userIdForAccessToken(token);
  if (!userId) return Response.json({ error: "Sign in again, then try once more." }, { status: 401, headers: cors });

  const body = (await request.json().catch(() => null)) as { reportId?: unknown } | null;
  const reportId = typeof body?.reportId === "string" && UUID.test(body.reportId) ? body.reportId : null;
  if (!reportId) return Response.json({ error: "Which report?" }, { status: 400, headers: cors });

  try {
    return Response.json({ notified: await notifyReport(reportId, userId) }, { headers: cors });
  } catch (e) {
    console.error("Report email failed", reportId, e);
    return Response.json({ error: "Couldn’t send the report email" }, { status: 502, headers: cors });
  }
}

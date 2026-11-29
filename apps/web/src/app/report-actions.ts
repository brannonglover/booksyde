"use server";

import { createClient } from "@/lib/supabase/server";
import { canNotifyReports, notifyReport } from "@/lib/reports";

/**
 * After a reader files a report from the website: email the team about it.
 * Who filed it comes from the session, never from the request. A failed email
 * doesn't fail the report, which is already saved and hidden from them.
 */
export async function reportFiled(reportId: string) {
  if (!canNotifyReports) return;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  try {
    await notifyReport(reportId, data.user.id);
  } catch (e) {
    console.error("Report email failed", reportId, e);
  }
}

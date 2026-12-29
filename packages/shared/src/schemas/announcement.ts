import { z } from "zod";
import { optionalText, webAddress } from "./author";

/*
 * What an author types in an update. The database checks the same limits (see
 * the author_announcements migration).
 */

export const ANNOUNCEMENT_KINDS = [
  { value: "update", label: "Update" },
  { value: "new_book", label: "New book" },
  { value: "cover_reveal", label: "Cover reveal" },
  { value: "release_date", label: "Publication date" },
  { value: "writing", label: "Writing update" },
  { value: "event", label: "Signing or event" },
  { value: "promotion", label: "Offer" },
] as const;

export type AnnouncementKind = (typeof ANNOUNCEMENT_KINDS)[number]["value"];

export const announcementLabel = (kind: AnnouncementKind) => ANNOUNCEMENT_KINDS.find((k) => k.value === kind)?.label ?? "Update";

export const MAX_ANNOUNCEMENT = 3000;

export const announcementSchema = z.object({
  kind: z.enum(ANNOUNCEMENT_KINDS.map((k) => k.value)).catch("update"),
  title: optionalText(120),
  body: z
    .string()
    .trim()
    .transform((v) => v.replace(/\r\n?/g, "\n"))
    .pipe(z.string().min(1, "Write something first.").max(MAX_ANNOUNCEMENT, "Keep it under 3,000 characters.")),
  work_id: z
    .union([z.literal(""), z.uuid()])
    .nullish()
    .transform((v) => v || null),
  link_url: webAddress({ httpsOnly: true, max: 500 }),
});

export type Announcement = z.output<typeof announcementSchema>;

export const REPORT_REASONS = [
  { value: "spam", label: "It’s spam" },
  { value: "misleading", label: "It’s misleading" },
  { value: "offensive", label: "It’s offensive or harmful" },
  { value: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

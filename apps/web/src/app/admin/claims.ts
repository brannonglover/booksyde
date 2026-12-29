import type { AuthorClaimStatus } from "@booksyde/shared";

export const claimSelect = "id, status, requested_name, created_at, decided_at, authors ( id, name ), profiles ( username )";

export const STATUS_LABELS: Record<AuthorClaimStatus, string> = {
  pending: "Waiting for us",
  needs_info: "Waiting for them",
  approved: "Approved",
  rejected: "Turned down",
  revoked: "Revoked",
};

export const when = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

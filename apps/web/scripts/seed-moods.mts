/*
 * Runs the mood job by hand (see src/lib/mood-seeding.ts): Claude reads each
 * unchecked book and saves up to three starting moods.
 *
 *   npm run moods:seed -- --limit=40                 # dry run: prints the moods it would save
 *   npm run moods:seed -- --apply                    # the whole backlog, for real
 *   npm run moods:seed -- --work=<id> --apply        # just that book (repeatable; re-reads it even if checked)
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from apps/web/.env.local,
 * and ANTHROPIC_API_KEY from there or the repo's own .env.local.
 */
import { seedMoods } from "../src/lib/mood-seeding";

const arg = (name: string) => process.argv.filter((a) => a.startsWith(`--${name}=`)).map((a) => a.split("=")[1]);
const apply = process.argv.includes("--apply");
const workIds = arg("work").flatMap((ids) => ids.split(",").filter(Boolean));
const limit = Number(arg("limit")[0]) || undefined;

console.log(`${apply ? "Applying" : "Dry run"}: ${workIds.length ? workIds.join(", ") : `up to ${limit ?? "every"} unchecked book(s)`}\n`);
const result = await seedMoods({ apply, limit, workIds, budgetMs: 3 * 60 * 60_000, log: console.log });
// Opus 5.5: $4 / $20 per million tokens.
const cost = (result.usage.input * 4 + result.usage.output * 20) / 1e6;
console.log("\n", { ...result, cost: `$${cost.toFixed(2)}` });
if (!apply) console.log("Dry run: re-run with --apply to save these.");

#!/usr/bin/env node
/*
 * Makes the "Secret Key (for OAuth)" for Sign in with Apple on the website
 * (Supabase → Authentication → Providers → Apple), from the .p8 key Apple let you
 * download once. Runs on your machine, so the key never goes to a website.
 *
 *   node apps/web/scripts/apple-client-secret.mjs <path to .p8> <Key ID> <Team ID> [Services ID]
 *
 * Key ID: Apple Developer → Keys → your Sign in with Apple key.
 * Team ID: top right of the Apple Developer site, next to your name.
 * Services ID: defaults to com.booksyde.web.
 *
 * Apple caps the secret at 6 months, so it stops working on the date printed below.
 * Make a new one before then with the same .p8 and paste it into Supabase again.
 */
import { createPrivateKey, sign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const [keyPath, keyId, teamId, servicesId = "com.booksyde.web"] = process.argv.slice(2);
if (!keyPath || !keyId || !teamId) {
  console.error("Usage: node apps/web/scripts/apple-client-secret.mjs <path to .p8> <Key ID> <Team ID> [Services ID]");
  process.exit(1);
}
// Apple's Key and Team IDs are 10 capital letters and digits; anything else is a typo or a placeholder.
for (const [label, value] of [["Key ID", keyId], ["Team ID", teamId]]) {
  if (!/^[A-Z0-9]{10}$/.test(value)) {
    console.error(`${label} "${value}" doesn't look right: Apple's are 10 capital letters and digits.`);
    if (label === "Team ID") console.error("Find yours at developer.apple.com/account → Membership details.");
    process.exit(1);
  }
}
if (!existsSync(keyPath)) {
  console.error(`No key file at ${keyPath}. Point it at the AuthKey_${keyId}.p8 you downloaded from Apple.`);
  process.exit(1);
}

const now = Math.floor(Date.now() / 1000);
const expires = now + 180 * 24 * 60 * 60; // Apple's limit is 6 months.
const base64url = (value) => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");

const header = base64url({ alg: "ES256", kid: keyId, typ: "JWT" });
const claims = base64url({ iss: teamId, iat: now, exp: expires, aud: "https://appleid.apple.com", sub: servicesId });
const key = createPrivateKey(readFileSync(keyPath, "utf8"));
// ES256 wants the raw 64-byte r‖s signature, not DER.
const signature = sign("sha256", Buffer.from(`${header}.${claims}`), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");

console.log(`${header}.${claims}.${signature}`);
console.error(`\nPaste the line above into Supabase → Authentication → Providers → Apple → Secret Key (for OAuth).`);
console.error(`It stops working on ${new Date(expires * 1000).toDateString()}; make a new one before then.`);

"""Delete the demo reader made for screenshots / App Review, its three club members
and everything tied to them (shelves, progress, club, posts, follows, emails).

From the repo root:

    set -a && . apps/web/.env.local && set +a
    python3 marketing/app-store/demo/cleanup.py <username>          # shows what it would delete
    python3 marketing/app-store/demo/cleanup.py <username> --yes    # deletes

Deleting an auth user cascades through profiles to all their rows, and the
shelved_count trigger recounts each book as its rows go.
"""
import json, os, sys, urllib.parse, urllib.request, urllib.error

URL = os.environ["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SECRET_KEY"]
MEMBERS = ["maya_turns_pages", "theo_reads", "priya_bookish"]

if len(sys.argv) < 2:
    sys.exit("usage: cleanup.py <reader username> [--yes]")
usernames = [sys.argv[1], *MEMBERS]
confirm = "--yes" in sys.argv


def req(method, path):
    r = urllib.request.Request(URL + path, method=method)
    r.add_header("apikey", KEY); r.add_header("Authorization", "Bearer " + KEY)
    try:
        with urllib.request.urlopen(r) as res:
            t = res.read().decode()
            return json.loads(t) if t else None
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path} -> {e.code}: {e.read().decode()}")


names = ",".join(usernames)
profiles = req("GET", f"/rest/v1/profiles?username=in.({names})&select=id,username")
if not profiles:
    sys.exit("Nothing to delete: none of " + ", ".join(usernames) + " exist.")
ids = [p["id"] for p in profiles]
idlist = ",".join(ids)
works = sorted({r["work_id"] for r in req("GET", f"/rest/v1/user_books?user_id=in.({idlist})&select=work_id")})

print("Accounts:", ", ".join("@" + p["username"] for p in profiles))
print(f"Books on their shelves: {len(works)}")
if not confirm:
    sys.exit("Dry run. Add --yes to delete them.")

for p in profiles:
    req("DELETE", f"/auth/v1/admin/users/{p['id']}")
    print("deleted @" + p["username"])

left = {
    "profiles": req("GET", f"/rest/v1/profiles?id=in.({idlist})&select=id"),
    "user_books": req("GET", f"/rest/v1/user_books?user_id=in.({idlist})&select=user_id"),
    "club_posts": req("GET", f"/rest/v1/club_posts?user_id=in.({idlist})&select=id"),
    "activities": req("GET", f"/rest/v1/activities?actor_id=in.({idlist})&select=id"),
    "demo club": req("GET", "/rest/v1/clubs?slug=eq.sunday-night-readers-demo&select=id"),
}
for name, rows in left.items():
    print(f"{name} left: {len(rows)}")
if works:
    counts = req("GET", "/rest/v1/works?id=in.(" + ",".join(works) + ")&select=title,shelved_count")
    print("Shelved counts now:", ", ".join(f"{w['title']} {w['shelved_count']}" for w in counts))
sys.exit(1 if any(left.values()) else 0)

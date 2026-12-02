"""Fill a Booksyde account with demo reading activity, for App Store screenshots
and the App Review sign-in.

Create the reader account yourself first (sign up in the app or on booksyde.co,
so the password stays in your password manager), then run from the repo root:

    set -a && . apps/web/.env.local && set +a
    python3 marketing/app-store/demo/seed.py <username>

It adds, on the live database:
- shelves for that reader: 3 reading (with page progress), 11 read, 7 want to read
- three passwordless club members (nobody can sign in to them): maya_turns_pages,
  theo_reads, priya_bookish
- a private club, "Sunday Night Readers", reading The Night Circus, with
  spoiler-tagged posts
and makes all four profiles private and turns off their emails. No ratings or
reviews, so real books' averages aren't touched. Remove it all with cleanup.py.
"""
import json, os, sys, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

URL = os.environ["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SECRET_KEY"]
if len(sys.argv) != 2:
    sys.exit("usage: seed.py <username of the account to fill>")
now = datetime.now(timezone.utc)


def req(method, path, body=None, prefer="return=representation"):
    r = urllib.request.Request(URL + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    r.add_header("apikey", KEY); r.add_header("Authorization", "Bearer " + KEY)
    r.add_header("Content-Type", "application/json"); r.add_header("Prefer", prefer)
    try:
        with urllib.request.urlopen(r) as res:
            t = res.read().decode()
            return json.loads(t) if t else None
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path} -> {e.code}: {e.read().decode()}")


def ago(days, hours=0):
    return (now - timedelta(days=days, hours=hours)).isoformat()


found = req("GET", f"/rest/v1/profiles?username=eq.{sys.argv[1]}&select=id")
if not found:
    sys.exit(f"No profile with username {sys.argv[1]!r}. Sign up first.")
JUNIPER = found[0]["id"]
if req("GET", "/rest/v1/clubs?slug=eq.sunday-night-readers-demo&select=id"):
    sys.exit("Demo data already exists. Run cleanup.py first.")

W = {  # catalog work ids
    "night_circus": "d1301c59-b0d7-465d-afb8-91e5d2eff2dc", "phm": "8caa9d9b-a2de-4aa0-a215-e4612f23cdf3",
    "lattes": "a9d8603e-e2e3-45da-979d-e28bd5640e75", "circe": "a3a1e287-2d06-4a18-9ae5-8280591cea16",
    "cerulean": "fbf249e1-d56a-4564-968f-6a2c20782180", "bright": "fb8d015c-cbc9-452f-9b7f-7c6f2132a724",
    "tomorrow": "c6b69583-6141-4638-8f53-ad32cf9e5c8b", "secret": "2c120b18-d775-4fe6-8c9b-f4142931c1fe",
    "booklovers": "9350bffa-c0e5-4652-a25c-9b423d58ceb7", "pride": "e43e2cbe-ea06-424e-91cb-83bfa99a6add",
    "klara": "4206fea1-eb22-4adf-85c1-6308712ec8fa", "chemistry": "20545562-44d0-40ee-8ffe-f49fe8aae1d9",
    "piranesi": "46187948-1f63-4d99-b881-73fc493490ac", "rebecca": "c55e2ed5-8bdf-4948-ae60-b34b43492f54",
    "babel": "7d26718a-bf98-470b-8a92-ba15ddf09f0a", "yellowface": "113e31e9-bef6-475e-b97a-adba64892fd5",
    "james": "1ff48c8a-fc70-4500-971b-fda9abf380b0", "copperhead": "62468a41-fd4f-4b5a-8be2-0d585895eb6d",
    "gothic": "1737a6b5-348d-4631-9cbf-3c12e44c89ca", "funny": "cf299f73-85c5-4ea5-a1a9-773aac4c187f",
    "midnight": "b66746f3-5cd2-4669-809c-d7de488798fe", "little_women": "0b084c61-e5d0-422a-9445-a2fe810ad248", "hobbit": "078b4689-419f-45e1-83e2-3c085c3b98b1", "evelyn": "48c95d14-122b-48d8-ad87-db1a5f1adab8",
    "thursday": "d27363ac-6308-487a-90e0-fe27a1684e1f", "pachinko": "d95db628-9a77-40f2-a9da-5d1983687df1",
}


# 1. Three passwordless club members (nobody can sign in to them).
members = [
    ("maya_turns_pages", "Maya Okonkwo", "#8B3A2B"),
    ("theo_reads", "Theo Lindqvist", "#2F4A66"),
    ("priya_bookish", "Priya Raman", "#5B3A5E"),
]
member_ids = {}
for username, name, color in members:
    u = req("POST", "/auth/v1/admin/users", {
        "email": f"demo+{username}@example.com", "email_confirm": True,
        "user_metadata": {"username": username, "display_name": name},
    })
    member_ids[username] = u["id"]
    req("PATCH", f"/rest/v1/profiles?id=eq.{u['id']}", {"theme_color": color})
everyone = [JUNIPER] + list(member_ids.values())

req("PATCH", f"/rest/v1/profiles?id=eq.{JUNIPER}", {
    "theme_color": "#2D4A3E",
    "bio": "Mostly literary fiction, the occasional cozy fantasy, always a cup of tea.",
})

# 2. No emails to demo accounts.
for uid in everyone:
    req("POST", "/rest/v1/email_preferences?on_conflict=user_id",
        {"user_id": uid, "monthly_picks": False}, prefer="resolution=merge-duplicates,return=minimal")

# 3. Juniper's shelves.
def shelve(uid, key, status, started=None, finished=None, page_count=None):
    row = {"user_id": uid, "work_id": W[key], "status": status}
    if started: row["started_at"] = started
    if finished: row["finished_at"] = finished
    if page_count: row["page_count"] = page_count
    req("POST", "/rest/v1/user_books", row, prefer="return=minimal")

def progress(uid, key, page, pages, started):
    req("POST", "/rest/v1/reading_sessions", {"user_id": uid, "work_id": W[key], "current_page": page,
        "percent": round(page * 100 / pages, 2), "started_at": started}, prefer="return=minimal")

reading = [("night_circus", 312, 512, 9), ("phm", 188, 476, 4), ("lattes", 61, 296, 1)]
for key, page, pages, d in reading:
    shelve(JUNIPER, key, "reading", started=ago(d), page_count=pages)
    progress(JUNIPER, key, page, pages, ago(d))
read = ["piranesi", "circe", "cerulean", "evelyn", "tomorrow", "secret", "klara", "chemistry", "rebecca", "little_women", "booklovers"]
for i, key in enumerate(read):
    shelve(JUNIPER, key, "read", started=ago(14 + i * 19), finished=ago(10 + i * 19))
for key in ["hobbit", "yellowface", "james", "copperhead", "gothic", "funny", "midnight"]:
    shelve(JUNIPER, key, "want_to_read")

# 4. Members' shelves (gives Juniper a lively feed and the club real progress).
m = member_ids
plan = {
    m["maya_turns_pages"]: [("night_circus", "reading", 401), ("evelyn", "read", None), ("babel", "want_to_read", None)],
    m["theo_reads"]: [("night_circus", "reading", 236), ("thursday", "read", None), ("phm", "read", None)],
    m["priya_bookish"]: [("night_circus", "read", None), ("pachinko", "reading", 120), ("piranesi", "read", None)],
}
for uid, rows in plan.items():
    for key, status, page in rows:
        shelve(uid, key, status, started=ago(8) if status != "want_to_read" else None,
               finished=ago(1) if status == "read" else None)
        if page:
            progress(uid, key, page, 512 if key == "night_circus" else 490, ago(8))

# 5. Everyone follows each other.
for a in everyone:
    for b in everyone:
        if a != b:
            req("POST", "/rest/v1/follows", {"follower_id": a, "following_id": b}, prefer="return=minimal")

# 6. A private club.
club = req("POST", "/rest/v1/clubs", {
    "owner_id": member_ids["priya_bookish"], "name": "Sunday Night Readers", "slug": "sunday-night-readers-demo",
    "description": "One book a month, talked over on Sunday nights. Snacks encouraged, spoilers tagged.",
    "cover_color": "#2D4A3E", "is_private": True,
})[0]
for uid in [JUNIPER, member_ids["maya_turns_pages"], member_ids["theo_reads"]]:
    req("POST", "/rest/v1/club_members", {"club_id": club["id"], "user_id": uid, "role": "member"}, prefer="return=minimal")
today = now.date()
cur = req("POST", "/rest/v1/club_reads", {"club_id": club["id"], "work_id": W["night_circus"],
    "starts_on": str(today - timedelta(days=10)), "ends_on": str(today + timedelta(days=14))})[0]
req("POST", "/rest/v1/club_reads", {"club_id": club["id"], "work_id": W["gothic"],
    "starts_on": str(today + timedelta(days=15)), "ends_on": str(today + timedelta(days=45))}, prefer="return=minimal")
req("POST", "/rest/v1/club_reads", {"club_id": club["id"], "work_id": W["piranesi"],
    "starts_on": str(today - timedelta(days=45)), "ends_on": str(today - timedelta(days=11))}, prefer="return=minimal")

posts = [  # (author, body, spoiler_page, days ago, hours ago)
    (m["priya_bookish"], "Welcome to November’s pick! I’ll try not to say anything about the ending. Try.", None, 9, 2),
    (JUNIPER, "Started last night with a pot of tea and did not stop until 1am. The black-and-white tents!", 40, 8, 20),
    (m["theo_reads"], "The jumping timeline threw me for the first 50 pages, but once the dates clicked I was all in.", 60, 6, 5),
    (m["maya_turns_pages"], "Is anyone else completely charmed by the Murray twins? Poppet and Widget deserve their own book.", 180, 4, 3),
    (JUNIPER, "Celia’s dresses changing colour as she walks… this book is pure atmosphere.", 260, 2, 7),
    (m["maya_turns_pages"], "THAT chapter at the bonfire. I had to put the book down and stare at the wall for a bit.", 390, 1, 4),
    (m["priya_bookish"], "Finished! Bring your theories about Bailey to Sunday’s call.", 500, 0, 3),
]
for uid, body, page, d, h in posts:
    req("POST", "/rest/v1/club_posts", {"club_id": club["id"], "club_read_id": cur["id"], "user_id": uid,
        "body": body, "spoiler_page": page, "created_at": ago(d, h)}, prefer="return=minimal")

# 7. Private profiles last (a follow of a private profile would start as a request).
for uid in everyone:
    req("PATCH", f"/rest/v1/profiles?id=eq.{uid}", {"is_private": True}, prefer="return=minimal")

print(f"Seeded @{sys.argv[1]} with shelves, three club members and a private club.")

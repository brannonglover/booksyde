/*
 * Builds goodreads-sample.csv: a made-up reader's Goodreads library export,
 * in the exact column layout Goodreads uses, for measuring how many rows the
 * import can match (see goodreads-match-rate.mts). No real reader's data.
 *
 *   node apps/web/scripts/fixtures/make-goodreads-sample.mjs path/to/goodbooks-10k/books.csv
 *
 * Of its 250 rows, 120 are sampled from goodbooks-10k (github.com/zygmuntz/goodbooks-10k,
 * CC BY-SA 4.0): real Goodreads titles with their series suffixes, authors and
 * ISBNs. Goodreads only fills ISBN columns for print editions, so about 40% of
 * them get blank ISBNs, like the Kindle editions that fill most exports. The
 * next 80 are recent, much-shelved books (2020–2025) with no ISBN, which is
 * what readers arriving from social ads mostly have on their to-read shelf.
 * The last 50 are romance and romantasy, much of it self-published, often
 * titled the way Kindle editions are ("Den of Vipers: A Dark Why Choose
 * Romance"): the hardest rows, and common in those readers' exports.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const source = process.argv[2];
if (!source) throw new Error("Pass the path to goodbooks-10k's books.csv");

// Small seeded PRNG so the sample is the same every run.
let seed = 20261201;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(field), (field = "");
    else if (c === "\n") row.push(field), rows.push(row), (row = []), (field = "");
    else if (c !== "\r") field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

function isbn10To13(isbn10) {
  const base = "978" + isbn10.slice(0, 9);
  const sum = [...base].reduce((acc, ch, i) => acc + Number(ch) * (i % 2 === 0 ? 1 : 3), 0);
  return base + ((10 - (sum % 10)) % 10);
}

const goodbooks = parseCsv(readFileSync(source, "utf8")).filter((b) => /^(eng|en-US|en-GB|en-CA|)$/.test(b.language_code));
const pick = (list, n) => {
  const copy = [...list];
  return Array.from({ length: n }, () => copy.splice(Math.floor(rand() * copy.length), 1)[0]);
};
const sampled = [...pick(goodbooks.slice(0, 2000), 60), ...pick(goodbooks.slice(2000), 60)];

// Recent, much-shelved books as Goodreads titles them (series suffix included), no ISBN.
const recent = [
  ["Fourth Wing (The Empyrean, #1)", "Rebecca Yarros", 2023],
  ["Iron Flame (The Empyrean, #2)", "Rebecca Yarros", 2023],
  ["Onyx Storm (The Empyrean, #3)", "Rebecca Yarros", 2025],
  ["Quicksilver (Fae & Alchemy, #1)", "Callie Hart", 2024],
  ["Powerless (The Powerless Trilogy, #1)", "Lauren Roberts", 2023],
  ["The Serpent and the Wings of Night (Crowns of Nyaxia, #1)", "Carissa Broadbent", 2022],
  ["The Ashes and the Star-Cursed King (Crowns of Nyaxia, #2)", "Carissa Broadbent", 2023],
  ["Haunting Adeline (Cat and Mouse Duet, #1)", "H.D. Carlton", 2021],
  ["Icebreaker (Maple Hills, #1)", "Hannah Grace", 2022],
  ["Things We Never Got Over (Knockemout, #1)", "Lucy Score", 2022],
  ["Twisted Love (Twisted, #1)", "Ana Huang", 2021],
  ["King of Wrath (Kings of Sin, #1)", "Ana Huang", 2022],
  ["The Fine Print (Dreamland Billionaires, #1)", "Lauren Asher", 2021],
  ["Butcher & Blackbird (The Ruinous Love Trilogy, #1)", "Brynne Weaver", 2023],
  ["Check & Mate", "Ali Hazelwood", 2023],
  ["Love, Theoretically", "Ali Hazelwood", 2023],
  ["Bride", "Ali Hazelwood", 2024],
  ["Deep End", "Ali Hazelwood", 2025],
  ["Funny Story", "Emily Henry", 2024],
  ["Happy Place", "Emily Henry", 2023],
  ["Great Big Beautiful Life", "Emily Henry", 2025],
  ["Yours Truly (Part of Your World, #2)", "Abby Jimenez", 2023],
  ["Just for the Summer (Part of Your World, #3)", "Abby Jimenez", 2024],
  ["The Housemaid (The Housemaid, #1)", "Freida McFadden", 2022],
  ["Never Lie", "Freida McFadden", 2022],
  ["The Women", "Kristin Hannah", 2024],
  ["James", "Percival Everett", 2024],
  ["Intermezzo", "Sally Rooney", 2024],
  ["The God of the Woods", "Liz Moore", 2024],
  ["Lights Out (Into Darkness, #1)", "Navessa Allen", 2024],
  ["A Fate Inked in Blood (Saga of the Unfated, #1)", "Danielle L. Jensen", 2024],
  ["Divine Rivals (Letters of Enchantment, #1)", "Rebecca Ross", 2023],
  ["Ruthless Vows (Letters of Enchantment, #2)", "Rebecca Ross", 2023],
  ["Heartless Hunter (The Crimson Moth, #1)", "Kristen Ciccarelli", 2024],
  ["When the Moon Hatched (The Moonfall Series, #1)", "Sarah A. Parker", 2024],
  ["Shield of Sparrows", "Devney Perry", 2025],
  ["Atmosphere", "Taylor Jenkins Reid", 2025],
  ["Sunrise on the Reaping (The Hunger Games, #0.5)", "Suzanne Collins", 2025],
  ["The Let Them Theory: A Life-Changing Tool That Millions of People Can't Stop Talking About", "Mel Robbins", 2024],
  ["Wind and Truth (The Stormlight Archive, #5)", "Brandon Sanderson", 2024],
  ["Tomorrow, and Tomorrow, and Tomorrow", "Gabrielle Zevin", 2022],
  ["Lessons in Chemistry", "Bonnie Garmus", 2022],
  ["Demon Copperhead", "Barbara Kingsolver", 2022],
  ["Yellowface", "R.F. Kuang", 2023],
  ["Babel: Or the Necessity of Violence: An Arcane History of the Oxford Translators' Revolution", "R.F. Kuang", 2022],
  ["Katabasis", "R.F. Kuang", 2025],
  ["The Seven Husbands of Evelyn Hugo", "Taylor Jenkins Reid", 2017],
  ["It Ends with Us (It Ends with Us, #1)", "Colleen Hoover", 2016],
  ["It Starts with Us (It Ends with Us, #2)", "Colleen Hoover", 2022],
  ["Verity", "Colleen Hoover", 2018],
  ["Ugly Love", "Colleen Hoover", 2014],
  ["A Court of Thorns and Roses (A Court of Thorns and Roses, #1)", "Sarah J. Maas", 2015],
  ["House of Flame and Shadow (Crescent City, #3)", "Sarah J. Maas", 2024],
  ["Fourth Wing: Special Edition", "Rebecca Yarros", 2023],
  ["The Invisible Life of Addie LaRue", "V.E. Schwab", 2020],
  ["Project Hail Mary", "Andy Weir", 2021],
  ["The Midnight Library", "Matt Haig", 2020],
  ["Remarkably Bright Creatures", "Shelby Van Pelt", 2022],
  ["The Covenant of Water", "Abraham Verghese", 2023],
  ["Iron Widow (Iron Widow, #1)", "Xiran Jay Zhao", 2021],
  ["Legends & Lattes (Legends & Lattes, #1)", "Travis Baldree", 2022],
  ["A Psalm for the Wild-Built (Monk & Robot, #1)", "Becky Chambers", 2021],
  ["The House in the Cerulean Sea (Cerulean Chronicles, #1)", "T.J. Klune", 2020],
  ["Somewhere Beyond the Sea (Cerulean Chronicles, #2)", "T.J. Klune", 2024],
  ["Hello Beautiful", "Ann Napolitano", 2023],
  ["The Heaven & Earth Grocery Store", "James McBride", 2023],
  ["Spare", "Prince Harry", 2023],
  ["I'm Glad My Mom Died", "Jennette McCurdy", 2022],
  ["Atomic Habits: An Easy & Proven Way to Build Good Habits & Break Bad Ones", "James Clear", 2018],
  ["Daisy Jones & The Six", "Taylor Jenkins Reid", 2019],
  ["Book Lovers", "Emily Henry", 2022],
  ["Beach Read", "Emily Henry", 2020],
  ["People We Meet on Vacation", "Emily Henry", 2021],
  ["The Love Hypothesis", "Ali Hazelwood", 2021],
  ["Red, White & Royal Blue", "Casey McQuiston", 2019],
  ["Ninth House (Alex Stern, #1)", "Leigh Bardugo", 2019],
  ["Hell Bent (Alex Stern, #2)", "Leigh Bardugo", 2023],
  ["The Familiar", "Leigh Bardugo", 2024],
  ["Mistborn: The Final Empire (Mistborn, #1)", "Brandon Sanderson", 2006],
  ["Crime and Punishment", "Fyodor Dostoyevsky", 1866],
];

// Self-published and romance-heavy rows, Kindle edition titles, no ISBN.
const indie = [
  ["Den of Vipers: A Dark Why Choose Romance", "K.A. Knight", 2020],
  ["The Ritual: A Dark Romance", "Shantel Tessier", 2021],
  ["God of Malice (Legacy of Gods, #1)", "Rina Kent", 2022],
  ["Pucking Around: A Why Choose Hockey Romance (Jacksonville Rays, #1)", "Emily Rath", 2022],
  ["Pucking Wild (Jacksonville Rays, #2)", "Emily Rath", 2023],
  ["Corrupt (Devil's Night, #1)", "Penelope Douglas", 2015],
  ["Punk 57", "Penelope Douglas", 2016],
  ["Credence", "Penelope Douglas", 2020],
  ["A Touch of Darkness (Hades X Persephone Saga, #1)", "Scarlett St. Clair", 2019],
  ["The Pumpkin Spice Café (Dream Harbor, #1)", "Laurie Gilmore", 2022],
  ["Assistant to the Villain (Assistant to the Villain, #1)", "Hannah Nicole Maehrer", 2023],
  ["The Kiss Curse (The Ravenswood Series, #2)", "Erin Sterling", 2022],
  ["Bound by Honor: A Mafia Romance (Born in Blood Mafia Chronicles, #1)", "Cora Reilly", 2014],
  ["Mile High (Windy City, #1)", "Liz Tomforde", 2022],
  ["Caught Up (Windy City, #3)", "Liz Tomforde", 2023],
  ["Spark of the Everflame (Kingdom of No Tomorrow, #1)", "Penn Cole", 2022],
  ["Zodiac Academy: The Awakening (Zodiac Academy, #1)", "Caroline Peckham", 2019],
  ["Ruthless Fae (Zodiac Academy, #2)", "Caroline Peckham", 2019],
  ["Gild (The Plated Prisoner, #1)", "Raven Kennedy", 2020],
  ["Hooked: A Dark, Contemporary Romance (Never After, #1)", "Emily McIntire", 2021],
  ["Scarred (Never After, #2)", "Emily McIntire", 2021],
  ["Neon Gods (Dark Olympus, #1)", "Katee Robert", 2021],
  ["Silver Elite (Silver Elite, #1)", "Dani Francis", 2025],
  ["The Knight and the Moth (The Stonewater Kingdom, #1)", "Rachel Gillig", 2025],
  ["One Dark Window (The Shepherd King, #1)", "Rachel Gillig", 2022],
  ["Alchemised", "SenLinYu", 2025],
  ["Hunting Adeline (Cat and Mouse Duet, #2)", "H.D. Carlton", 2022],
  ["Does It Hurt?", "H.D. Carlton", 2022],
  ["The Atlas Six (The Atlas, #1)", "Olivie Blake", 2020],
  ["Love Redesigned (Lakefront Billionaires, #1)", "Lauren Asher", 2023],
  ["The Bodyguard", "Katherine Center", 2022],
  ["Not in Love", "Ali Hazelwood", 2024],
  ["Flawless: A Small Town Sports Romance (Chestnut Springs, #1)", "Elsie Silver", 2022],
  ["A Dawn of Onyx (The Sacred Stones, #1)", "Kate Golden", 2022],
  ["The Bridge Kingdom (The Bridge Kingdom, #1)", "Danielle L. Jensen", 2018],
  ["From Blood and Ash (Blood and Ash, #1)", "Jennifer L. Armentrout", 2020],
  ["A Kingdom of Flesh and Fire (Blood and Ash, #2)", "Jennifer L. Armentrout", 2020],
  ["Daughter of No Worlds (The War of Lost Hearts, #1)", "Carissa Broadbent", 2020],
  ["Fearless (The Powerless Trilogy, #3)", "Lauren Roberts", 2025],
  ["The Crash", "Freida McFadden", 2025],
  ["Broken Country", "Clare Leslie Hall", 2025],
  ["Twisted Lies (Twisted, #4)", "Ana Huang", 2022],
  ["King of Pride (Kings of Sin, #2)", "Ana Huang", 2023],
  ["Kingdom of the Wicked (Kingdom of the Wicked, #1)", "Kerri Maniscalco", 2020],
  ["Throne of the Fallen (Prince of Sin, #1)", "Kerri Maniscalco", 2023],
  ["The Stars Are Dying (Nytefall, #1)", "Chloe C. Peñaranda", 2023],
  ["Funny Feelings: A Novel", "Tarah DeWitt", 2023],
  ["Behind the Net: A Spicy Hockey Romance (Vancouver Storm, #1)", "Stephanie Archer", 2023],
  ["Things We Left Behind (Knockemout, #3)", "Lucy Score", 2023],
  ["The Wren in the Holly Library", "K.A. Linde", 2023],
];

const shelfDate = () => {
  const d = new Date(Date.UTC(2018, 0, 1) + Math.floor(rand() * 7 * 365) * 86400000);
  return d.toISOString().slice(0, 10).replace(/-/g, "/");
};
const status = () => {
  const r = rand();
  return r < 0.7 ? "to-read" : r < 0.93 ? "read" : r < 0.97 ? "currently-reading" : "dnf";
};
const q = (s) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
const lastFirst = (name) => {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts.pop()}, ${parts.join(" ")}` : name;
};

const header =
  "Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies";

function row({ id, title, authors, isbn10, year }) {
  const shelf = status();
  const read = shelf === "read";
  const [author, ...more] = authors;
  const kindle = !isbn10;
  const isbn13 = isbn10 ? isbn10To13(isbn10) : "";
  return [
    id,
    q(title),
    q(author),
    q(lastFirst(author)),
    q(more.join(", ")),
    `="${isbn10 ?? ""}"`,
    `="${isbn13}"`,
    read ? 1 + Math.floor(rand() * 5) : 0,
    (3.5 + rand()).toFixed(2),
    "",
    kindle ? "Kindle Edition" : rand() < 0.6 ? "Paperback" : "Hardcover",
    200 + Math.floor(rand() * 400),
    year,
    year,
    read ? shelfDate() : "",
    shelfDate(),
    shelf === "dnf" ? "dnf" : shelf,
    shelf === "dnf" ? "dnf (#1)" : `${shelf} (#${1 + Math.floor(rand() * 900)})`,
    shelf === "dnf" ? "dnf" : shelf,
    "",
    "",
    "",
    read ? 1 : 0,
    0,
  ].join(",");
}

const rows = [
  ...sampled.map((b) => {
    const isbn10 = /^[0-9]{8,9}[0-9X]$/.test(b.isbn) ? b.isbn.padStart(10, "0") : null;
    return row({
      id: b.goodreads_book_id,
      title: b.title,
      authors: b.authors.split(/,\s*/),
      isbn10: rand() < 0.4 ? null : isbn10,
      year: Math.round(Number(b.original_publication_year)) || "",
    });
  }),
  ...recent.map(([title, author, year], i) => row({ id: 90000000 + i, title, authors: [author], isbn10: null, year })),
  ...indie.map(([title, author, year], i) => row({ id: 91000000 + i, title, authors: [author], isbn10: null, year })),
];

const out = join(dirname(fileURLToPath(import.meta.url)), "goodreads-sample.csv");
writeFileSync(out, [header, ...rows].join("\n") + "\n");
console.log(`Wrote ${rows.length} rows to ${out}`);

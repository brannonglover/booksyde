# App Store assets

Upload-ready files for App Store Connect.

| File | What it is | Spec |
| --- | --- | --- |
| `iphone-6.3/01.png` … `05.png` | iPhone screenshots for App Store Connect's "iPhone with Dynamic Island (medium display)" slot, in upload order | 1206 × 2622 PNG, no alpha |
| `iphone-6.9/01.png` … `05.png` | The same screenshots at the 6.9" size they're rendered at (scaled down to make the 6.3" set) | 1320 × 2868 PNG, no alpha |
| `ipad-13/01.png` … `05.png` | iPad screenshots, in upload order | 2064 × 2752 PNG, no alpha |
| `preview/booksyde-preview-iphone-6.9.mp4` | iPhone app preview video | 886 × 1920, 30 fps, H.264 High, 28 s, silent stereo AAC 48 kHz |
| `creative/header-3840x1646.png` | Product page header (iOS 27+ creative asset) | 3840 × 1646 (21:9) PNG, no alpha |
| `creative/search-3840x2560.png` | Search results creative asset (iOS 27+) | 3840 × 2560 (3:2) PNG, no alpha |

## Header and search results images

Layouts are in `creative-assets.html` (`#header`, `#search`; add `-guides`, as in
`#header-guides`, to outline Apple's art safe area). The words sit inside the safe area,
since that's the only part every device is sure to show. The phones are background art and
may be cropped. Render them with macOS's WebKit (no Chrome needed). The script writes
opaque PNGs, ready to upload:

```bash
cd marketing/app-store
swift render.swift "creative-assets.html#header" 3840 1646 creative/header-3840x1646.png
swift render.swift "creative-assets.html#search" 3840 2560 creative/search-3840x2560.png
```

Upload them in App Store Connect's Asset Library, and use the product page preview to
check the crop on iPhone, iPad and Mac. Apple's specs:
https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/

App Store Connect's iPhone slot is "iPhone with Dynamic Island (medium display)", which
takes 1206 × 2622 or 1179 × 2556 screenshots and 886 × 1920 previews, so the preview
video uploads as is. After re-rendering `iphone-6.9/`, regenerate the 6.3" set with:

```bash
for n in 1 2 3 4 5; do
  ffmpeg -loglevel error -y -i marketing/app-store/iphone-6.9/0$n.png \
    -vf "scale=1206:2622:flags=lanczos" -pix_fmt rgb24 marketing/app-store/iphone-6.3/0$n.png
done
``` The app runs on iPad
(`supportsTablet: true`), which is why the iPad set is required. An iPad preview video
is optional and hasn't been made.

The iPad set follows the iPhone set with two differences:
- iPad 1 is captioned "Pick up right where you left off", because the iPad Home
  already says "Settle in with your next favorite book" on screen.
- iPad 3 shows the top of the book page (cover, description and the vibe), since the
  wider layout fits it on one screen.

Its layouts are in `screenshots-ipad.html`, rendered the same way as the iPhone set
(window size 2064,2752; captures in `captures/ipad/`).

## Screenshots

1. **Settle in with your next favorite book.** Home: greeting and Continue reading
2. **Find books by how they feel.** Search, filtered to the Cozy mood
3. **Know how a book feels before you start.** A book's vibe, with the mood vote
4. **Every book you read, in one place.** Shelves
5. **Read along with friends.** A club discussion with spoilers hidden past your page

Layouts live in `screenshots.html` (one section per screenshot, picked by URL hash) and
use the raw simulator captures in `captures/`. To re-render after changing a caption:

```bash
for n in 1 2 3 4 5; do
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --hide-scrollbars \
    --window-size=1320,2868 --virtual-time-budget=8000 --screenshot=/tmp/shot-$n.png \
    "file://$PWD/marketing/app-store/screenshots.html#$n"
  ffmpeg -loglevel error -y -i /tmp/shot-$n.png -pix_fmt rgb24 marketing/app-store/iphone-6.9/0$n.png
done
```

The `ffmpeg` step drops the alpha channel Chrome adds, which App Store Connect rejects.

## Preview video

A Release build was screen-recorded on the iPhone 17 Pro Max simulator with
`xcrun simctl io <device> recordVideo`. The recording was then cut with ffmpeg to the
moving parts of each scene, with the two long scrolls sped up 1.4×. Each scene's
caption card from `preview-captions.html` (rendered with a transparent background) is
overlaid on top. Scene order: Home → Search by mood → a book's vibe → Shelves → a club
discussion.

The first caption is deliberately large and sits over Home's "This week in books" list.
That list changes weekly, so it stays out of a video that will be up for months.

## How these were captured

- Light mode, status bar fixed at 9:41 with full signal and battery
  (`xcrun simctl status_bar … override`).
- Seasonal theming forced off for the build (Thanksgiving/Christmas colours would date
  the images). That was a temporary local change to `apps/mobile/src/hooks/use-season.ts`,
  since reverted.
- Shown with a private demo reader ("Juniper Hale") and three private club members on
  the live database. No ratings or reviews were added. The accounts and all their data
  were deleted after capture.
- Book covers are the catalog's real covers, as they appear in the app.

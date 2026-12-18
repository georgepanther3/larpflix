GATE: OPEN 21 (rounds used up)

# LARPFLIX validation

The design-taste gate ran against `index.html` on December 18, 2026. Its checker is aimed at marketing websites. The open findings below are recorded for review. The app brief calls for a remote-first TV catalog with horizontal poster shelves, a playback picker, and a compact home screen.

## Automated checks

- `npm run check` passed. JavaScript syntax checks passed and all 3 core tests passed.
- The functional browser flow passed with mocked TMDB and provider responses. It covered remote navigation, the left-side Search entry point, the TV coming-soon page, all ten providers' movie and episode routes, player switching and teardown, manual series season and episode selection, My List persistence and removal, credential validation, catalog persistence, season and episode loading, out-of-order search responses, closing Settings during validation, and runtime exception checks.
- The layout checker could not complete. It crashed with `TypeError: r.sections is not iterable` after two isolated-profile runs.
- Final local Chrome performance at 1440px reported 752.6 KiB transferred, 38.2 KiB JavaScript parsed, 12.1 KiB gzip, a 100.7 KiB largest image, 23 requests, no broken requests, no long tasks, and 0.000 CLS. Median FCP was 64 ms and LCP was 80 ms across three runs. These measurements describe the desktop app shell on this computer. Samsung TV and embedded player timings remain unmeasured.
- The final performance checker retained three FAIL rows. Six local series posters load eagerly below the fold at both 1440px and 390px. This keeps bundled starter artwork ready during remote browsing, with the total shell transfer under 753 KiB. At 390px, 15 TV-oriented images exceeded the checker's display-size ratio. The source sizes are kept for the TV layout. Remote catalog artwork uses viewport loading.

## Gate findings retained

The final gate retained these 21 FAIL findings after three rounds.

- `hero-fill`, `hero-screen`, `hero-screen` on the shelves, `flush`, `collide` — the cinematic hero transitions directly into the first horizontal shelf and uses a fixed TV-oriented composition. The phone checker also sees the backdrop crossing the shelf boundary.
- `card-layout` twice and `row-lines` — poster shelves intentionally reuse one card design and scroll horizontally for remote browsing.
- `cta` — the final connection note provides a compact Settings button in the catalog.
- `copy-headline` — the hero names the selected title. The app title and metadata identify the product elsewhere.
- `hero-enter` — no decorative entrance animation was added because startup speed and reduced motion matter on older TVs.
- `moment-none` — no marketing moment section was added to the catalog UI.
- `section-height`, `one-section` twice, `one-heading` — the home page is a continuous catalog with two shelves and a compact hero.
- `container-edges` four times and `container` — the app uses full-width TV rails, an absolute header, and a skip link outside the header. Header padding is 63px at 1440px, below the checker's 64px minimum. The checker expects its `.wrap` page structure.

Four earlier `visual-empty` findings cleared after bundled starter posters began loading eagerly. Poster fallbacks appear when artwork is missing or fails to load.

The checker also reported 14 non-blocking warnings. The retained warnings are listed below with their reasons. No waiver file was created and no checker files were changed.

- `nav` twice and `nav-family` — the compact gear control and responsive TV navigation use different control sizes and spacing.
- `cut-text` twice — long hero titles have a three-line limit, and the first shelf heading overlays the hero's background fade.
- `copy-headings` — “One more episode” labels the series shelf.
- `copy-buttons` — the Play movie button includes a leading play symbol.
- `copy-actions` — the catalog ends with a TMDB connection action.
- `section-gaps` — the first shelf overlaps the hero's background fade by 26px.
- `photo-set` twice — each title retains its own original poster colors.
- `button-contrast` — View details uses a dark secondary button with light text and a visible focus outline.
- `share-meta` — the local TV module has no public sharing domain or social preview artwork.
- `tap-size` — the 390px brand link is 33px tall. TV remote navigation is the target input method.

## Visual review

Reviewed screenshots at 1920×1080, 1440×900, 1280×720, 1024×768, 820×1180, 768×1024, and 390×844. The hero, focus ring, navigation, shelves, poster fallbacks, and narrow layouts render as intended. The partial next card at the right edge is deliberate horizontal shelf behavior.

## Scope limits

- The pasted TMDB bearer value was incomplete and was not saved in the source or package. Settings requires a complete Read Access Token or a 32-character v3 API key.
- Live authenticated TMDB requests were not verified with the incomplete value.
- VidGold, VidMario, Vidy, CineLite, EmbedBandit, VidRift, VidCine, VidBolt, Vidora, and VidLink are embedded on demand. Real provider availability, TV codecs, remote behavior inside each cross-origin player, and startup time on the target Samsung TV still require testing on that TV. Continue watching depends on provider playback events and reopens the saved title, episode, and provider. Exact time seeking remains provider-dependent.
- TizenBrew’s documented module path needs a public GitHub or npm module. No repository was published and no TV installation was performed.

## Design decisions

The name LARPFLIX and the red condensed wordmark follow the user brief. TMDB artwork corresponds to the listed titles. The icon and wordmark are original project assets. The app uses plain ES5 JavaScript, local artwork, a local font, bounded API caching, a six-hour catalog snapshot, viewport image loading, and one iframe at a time.

- Provider expansion checks passed for all ten providers with mocked browser responses. Live requests to VidLink movie and episode endpoints and VidBolt.pro returned HTTP 403 from this computer. Playback on the TV remains unverified.

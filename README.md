# LARPFLIX

A lightweight movie and series app for Samsung TVs running TizenBrew. The home screen uses a black Netflix-inspired layout with a remote-friendly Search button, focused navigation, title artwork from TMDB, horizontal shelves, My List, Continue watching, Movies, Series, and a Live TV page displaying “Coming soon.” Every playback opens a picker offering VidGold, VidMario, Vidy, CineLite, EmbedBandit, VidRift, VidCine, VidBolt, Vidora, and VidLink.

## Preview on your computer

Install Node.js 22 or newer, open a terminal in this folder, and run `npm start`. Open `http://localhost:5173` in your browser. No dependency installation is needed.

Use arrow keys to move focus and Enter to select. Escape or Samsung Back closes a dialog, returns from playback, or returns to Home. At Home, Back offers a return to TizenBrew.

## Connect TMDB

Open the gear button and paste your complete **API Read Access Token** or your v3 API key. The incomplete token supplied in chat has been excluded from the source code. The app checks the credential with TMDB before saving it in this device’s local storage.

TMDB supplies popular titles, search, movie details, seasons, episode names, poster and backdrop artwork, and title logo artwork when available. Without a credential, the included starter catalog works and series accept season and episode numbers manually. Catalog entries identify titles and do not guarantee a provider has a playable copy.

## Install through TizenBrew

This folder contains a TizenBrew app module with `packageType`, `appName`, `appPath`, and remote key declarations in `package.json`.

1. Put the project files in a public GitHub repository and create a release tag, for example `v0.1.0`. The repository root must contain `package.json`, `index.html`, `app/`, and `assets/`.
2. Open TizenBrew’s module manager on the TV and choose **Add GitHub module**.
3. Enter `YOUR_GITHUB_USERNAME/YOUR_REPOSITORY@v0.1.0`, substituting your repository name.
4. Launch LARPFLIX and enter the complete TMDB credential in Settings on the TV.

External publication has not been performed. The archive in `dist/` contains the distributable project files. TizenBrew’s documented module manager installs GitHub or npm modules, so the archive needs to be hosted through one of those routes before TV installation. The archive itself is not a Tizen `.wgt` installer.

Create a fresh archive with `npm run package`. Run `npm run check` for syntax and core behavior checks.

## Playback and performance

The interface uses plain JavaScript, small local artwork, a local font, viewport image loading, bounded API caching, and a catalog snapshot retained for six hours. It creates one embedded player at a time and removes it when you return or switch providers. Continue watching saves a title, episode, provider, and the latest playback time reported by a trusted provider event. Selecting a saved title reopens that episode and provider. Exact time seeking depends on provider support. The application uses TizenBrew’s web runtime.

VidGold and VidMario use `/embed/movie/TMDB_ID` and `/embed/tv/TMDB_ID/SEASON/EPISODE` on their respective player domains. Vidy uses `https://vidy.st/movie/TMDB_ID` and `https://vidy.st/tv/TMDB_ID/SEASON/EPISODE`. Vidy receives a red accent and an autoplay request when you select it. The app's season and episode picker chooses the episode. CineLite uses `/movie/TMDB_ID` and `/tv/TMDB_ID/SEASON/EPISODE` on `embed.cinelite.st`. VidRift and VidCine use the `/embed/movie` and `/embed/tv` formats on `embed.vidrift.net` and `player.vidcine.net`. EmbedBandit uses `/embed/movie?tmdb=TMDB_ID` and `/embed/tv?tmdb=TMDB_ID&season=SEASON&episode=EPISODE`. VidBolt, Vidora, and VidLink use the direct `/movie` and `/tv` formats. VidBolt uses its canonical `vidbolt.xyz` host. Vidy and the seven new providers load without an iframe sandbox attribute for compatibility. Change provider definitions in `app/core.js` if a service changes.

Use **Focus player** to enter a provider’s controls. **Switch player** opens the picker again. Some embedded controls may require a pointer. While a cross-origin player has focus, its document controls the keys it receives. The app handles Back, Stop, and Red when its document receives those events. Actual compatibility depends on the TV’s browser engine, codecs, network, and each provider’s implementation. Third-party players still load their own web code.

Samsung TV playback, provider availability, and remote operation inside the real embeds require testing on the target TV. Desktop flow tests use mocked TMDB and provider responses. An incomplete credential prevented live authenticated TMDB testing.

## Validation

Core checks cover provider movie and episode routes, invalid credential shapes, and player message origin and source validation. Browser checks cover navigation, provider switching and teardown, season and episode selection, saved credentials and catalog, search response ordering, and closing Settings during connection validation. See `VALIDATION.md` for visual checks and current limitations.

## Credits

Movie and series metadata and artwork come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. Barlow Condensed is distributed under the SIL Open Font License included in `assets/`. LARPFLIX uses an original typeset wordmark and app icon.

Implementation references include the TizenBrew module documentation, the providers’ published embed documentation, and the TMDB authentication and attribution documentation.

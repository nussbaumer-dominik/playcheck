<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo.svg">
  <img src="docs/logo-ink.svg" alt="" height="64">
</picture>

# PlayCheck for Jellyfin

A Jellyfin plugin that answers two questions:

1. **Will this item direct play here?** On a movie or episode detail page in the web client, a strip shows **Direct Play**, **Direct Stream** (remux only) or **Transcode**, with a cell each for container, video, audio and subtitles saying what is copied, converted and why. It re-checks as soon as you pick another version, audio track or subtitle track.

   <img src="docs/detail-page.png" alt="detail page" width="100%">

2. **What can each client play?** A dashboard page shows a matrix of every client the server has seen against common codecs, subtitle formats and limits. Click a client for its codec limits in plain language, what it gets when converted, and its raw device profile.

   <img src="docs/clients.png" alt="clients page" width="100%">

Both take their colours from the active Jellyfin theme (tested with dark and light) and follow the display language. Translations: English and German; to add one, copy the `en` block in [`i18n.mjs`](src/Jellyfin.Plugin.PlayCheck/Web/i18n.mjs).

## Install

1. Dashboard → **Plugins** → **Catalog / Repositories** → add a repository:
   - Name: `PlayCheck`
   - URL: `https://raw.githubusercontent.com/nussbaumer-dominik/playcheck/main/manifest.json`
2. Install **PlayCheck** from the catalog and restart Jellyfin.
3. Reload the web client in your browser (hard refresh) so it picks up the PlayCheck script.

Requires Jellyfin **12.4**.

## Where to find it

- **Client capabilities:** Dashboard → **PlayCheck clients** (admins only).
- **Direct play check:** movie and episode detail pages (any video item), under the audio/subtitle selectors.

## How it works

- **Detail page:** the plugin adds a small script to the web client's `index.html` as it is served (no files on disk are changed). The script takes the device profile the web client itself would send when you press play, and asks the server's own `PlaybackInfo` endpoint what it would do. So the answer is the server's real decision, including user policy and bitrate limits.
- **Client list:** the plugin records the device profile that any client (web, Android, Android TV, iOS, desktop…) sends with `PlaybackInfo`, or reports through its session capabilities. It keeps the last one per device in `<data>/playcheck/clients.json`, so the list survives restarts. Opening the clients page also registers the browser you view it in if it isn't listed yet, by running one check against a library item.

## Limitations

- The detail-page strip only appears in the **web client** and apps that embed it (e.g. Jellyfin Media Player). Native apps (Android TV, Swiftfin, Infuse, …) can't show it, but they do appear on the clients page once they open or play something.
- The web client doesn't publish its device profile, so the script finds it inside the web client's bundled code. A future web client update could break that; the strip then says "check failed" instead of guessing.
- Bitrate: the check uses the quality set in the web client's **Settings → Playback** (home network or internet, whichever you're on). In Auto mode (the default) it uses the profile maximum (120 Mbps, also when the profile has none, as in Jellyfin Media Player), because playback measures the connection first and that can't be predicted. A quality you pick in the player during playback is not used.

## Development

- Tests: `dotnet test --project tests/Jellyfin.Plugin.PlayCheck.Tests` (C#, .NET 10 SDK) and `node --test tests/js/*.test.mjs` (detail page, dashboard and translations). CI runs both on every push and pull request.
- Release: merge a PR titled `Release vX.Y.Z` into `main` (`/release` in Claude Code opens one). Its body above `<!-- release-notes-end -->` becomes the release notes. The release workflow tags the merge commit, runs the tests, builds `playcheck_<version>.0.zip`, publishes the GitHub release and adds the version (with its MD5) to `manifest.json` on `main`. Pushing an annotated tag does the same:

  ```bash
  git tag -a v1.1.0 -m "What changed" && git push origin v1.1.0
  ```

- Catalog image: `manifest.json` links to `docs/plugin-image.png` on `main`. Jellyfin loads it from that URL, so don't move or rename the file.

## License

GPL-3.0

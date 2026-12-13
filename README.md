# PlayCheck for Jellyfin

A Jellyfin plugin that answers two questions:

1. **What can each client play?** A dashboard page lists every client the server has seen, with its device profile in readable form: direct-play containers and codecs, codec limits (profile, level, bit depth, HDR), subtitle formats and how it takes them, what it gets transcoded to, and the maximum bitrate.
2. **Will this item direct play here?** On a movie or episode detail page in the web client, a box shows **Direct Play**, **Direct Stream** (remux only) or **Transcode**, with a line each for container, video, audio and subtitles saying what is not supported. It follows the version, audio track and subtitle track you pick.

![detail page](docs/detail-page.png)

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
- **Client list:** the plugin records the device profile that any client (web, Android, Android TV, iOS, desktop…) sends with `PlaybackInfo`, or reports through its session capabilities. It keeps the last one per device in `<data>/playcheck/clients.json`, so the list survives restarts.

## Limitations

- The detail-page box only appears in the **web client** and apps that embed it (e.g. Jellyfin Media Player). Native apps (Android TV, Swiftfin, Infuse, …) can't show it, but they do appear on the clients page once they open or play something.
- The web client doesn't publish its device profile, so the script finds it inside the web client's bundled code. A future web client update could break that; the box then says "check failed" instead of guessing.
- Bitrate: the check uses the client's maximum bitrate from its profile, not a lower quality you pick in the player.

## Development

- Tests: `dotnet test --project tests/Jellyfin.Plugin.PlayCheck.Tests` (C#, .NET 10 SDK) and `node --test tests/js/*.test.js` (detail-page logic). CI runs both on every push and pull request.
- Release: push an annotated tag. The release workflow runs the tests, builds `playcheck_<version>.0.zip`, publishes the GitHub release and adds the version (with its MD5) to `manifest.json` on `main`.

  ```bash
  git tag -a v1.1.0 -m "What changed" && git push origin v1.1.0
  ```

## License

GPL-3.0

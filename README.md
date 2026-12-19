# pgm-pilot-website

The site for [PGM Pilot](https://github.com/Samuel-Roach/pgm-pilot), served at
<https://pgm-pilot.samuel-roach.com> by GitHub Pages.

Plain HTML, CSS and a little JavaScript; there is no build step. Preview it with

```sh
python3 -m http.server 8000
```

## Downloads

`main.js` asks the GitHub API for the latest release of `Samuel-Roach/pgm-pilot`
and fills in a link for each system by matching asset names:

| System  | Matched by                                  |
| ------- | ------------------------------------------- |
| macOS   | `macos`, `mac-`, `darwin`, `apple`, `.dmg`  |
| Windows | `windows`, `win64`, `.exe`, `.msi`          |
| Linux   | `linux`, `.AppImage`, `.deb`                |

Several files for one system (say `aarch64` and `x86_64`) each get a button,
labelled by processor. Without JavaScript, or if the API can't be reached,
every link goes to the releases page.

## Hosting

- `CNAME` holds `pgm-pilot.samuel-roach.com`.
- DNS: a `CNAME` record from `pgm-pilot` to `samuel-roach.github.io`.
- Pages: deploy from the `main` branch, root folder; turn on Enforce HTTPS
  once the certificate is issued.

Fonts are IBM Plex, under the SIL Open Font License (`assets/fonts/OFL-IBM-Plex.txt`).

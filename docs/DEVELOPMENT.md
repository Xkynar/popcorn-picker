# Developing Popcorn Picker

## Run it

You need Node 20 or newer.

```bash
npm install
npx expo start
```

Open the project in **Expo Go** on your phone by scanning the QR code (camera on
iPhone, Expo Go on Android). If your phone isn't on the same Wi-Fi, use
`npx expo start --tunnel`.

```bash
npm test           # unit tests (jest-expo)
npm run typecheck  # tsc --noEmit
```

## How it works

There's no backend: the phone calls the cinemas and Rotten Tomatoes directly.

- **Cinema providers** live in `src/providers/`, one per chain. Each returns the
  films it's showing with a listing for itself, and `merge.ts` joins the same
  film across chains (by original title and year, or by Portuguese title and a
  release date within 21 days). A chain that fails is skipped and reported in
  the list. Adding a chain is a new provider plus one line in
  `providers/index.ts`.
- **NOS** (`nos.ts`) reads the catalog behind cinemas.nos.pt. NOS lists one
  entry per format (2D, IMAX, 4DX…), grouped by the format-free title.
- **UCI** (`uci.ts`) reads today's showtimes for Arrábida, El Corte Inglés and
  UBBO from the Vista service behind ucicinemas.pt. It needs the anonymous
  access token that every ucicinemas.pt page embeds, which the app reads from
  the home page. UCI only gives Portuguese titles.
- **Rotten Tomatoes** (`src/api/rottenTomatoes.ts`) is searched through the
  public Algolia key that rottentomatoes.com itself uses.
- **Title matching** (`src/api/titles.ts`): exact title before partial, release
  year before the year before, whole words only ("Up" never matches "Upgrade").
- **Fetching** (`src/api/movies.ts`) runs at most 4 lookups at a time and keeps
  the last known score when a lookup fails. `src/hooks/useMovies.ts` caches
  results for 6 hours.

The web build (`npx expo start --web`) loads, but can't fetch any data, because
browsers block these calls (CORS).

## Releases

To publish a version, raise both `version` and `android.versionCode` in
`app.json` and push to `main`. The *Release APK* workflow builds the app and
publishes it as the GitHub release `v<version>`. It skips versions that are
already released, and it can also be started from the Actions tab.

Releases are signed with a private key, kept in two repository secrets:

- `ANDROID_KEYSTORE_BASE64`: the keystore file, base64-encoded
- `ANDROID_KEYSTORE_PASSWORD`: its password

Keep a backup of the keystore. Android only installs an update signed with the
same key, so if it's lost, everyone has to uninstall the app before updating.
To create one:

```bash
keytool -genkeypair -keystore release.keystore -storetype PKCS12 \
  -alias popcorn-picker -keyalg RSA -keysize 4096 -validity 10000 \
  -dname "CN=Popcorn Picker"
base64 < release.keystore
```

## README screenshots

The images in `docs/images/` come from the web build, with the cinema and
Rotten Tomatoes requests answered with made-up demo films in Playwright, so
they never show real scores.

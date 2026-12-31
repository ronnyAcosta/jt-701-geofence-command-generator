# JT701 Geofence Command Generator

Draw geofences on a map and get ready-to-send commands for **Jointech JT-701** GPS padlocks. Each command tells the lock it may only be opened inside that zone.

**Live app:** https://jt701-geofence-commands-generator.netlify.app

![Map with three geofences and their commands](docs/screenshots/map-light.jpg)

<details>
<summary>More screenshots</summary>

| Dark mode | Login |
|---|---|
| ![Map in dark mode](docs/screenshots/map-dark.jpg) | ![Login page](docs/screenshots/login-light.jpg) |

</details>

## Features

- Draw, edit and delete up to **10 polygon geofences** on an OpenStreetMap map.
- One **command per geofence**, with a copy-to-clipboard button.
- Geofences are **saved** in Cloud Firestore and restored on every device.
- Choose your own **default map center and zoom**.
- Installable as a **Progressive Web App**.

## How it works

![Drawing a geofence and getting its command](docs/screenshots/draw-geofence.gif)

<sub>Map data in all screenshots © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.</sub>

Draw a polygon and the app writes its command, ready to copy and send to the lock. The lock accepts **up to 10 points** per geofence; the app warns you if a polygon has more.

Deleting a geofence frees its slot without renumbering the others, so the commands already sent to a lock stay valid. A new geofence takes the first free slot.

## Tech stack

- **React 19** (Vite), **React Router 7**, **Redux** + Redux Thunk
- **Leaflet** with react-leaflet and leaflet-draw
- **Firebase** Authentication and Cloud Firestore
- Materialize CSS, Radix UI primitives and Sonner, styled with plain CSS
- **pnpm**, deployed on **Netlify**

## Getting started

### Prerequisites

- Node.js 24 or newer
- pnpm 12 (`corepack enable` picks up the version pinned in `package.json`)
- A Firebase project with Authentication (Email/Password and Google) and Cloud Firestore enabled
- Optional, for the local emulators and the rules tests: JDK 21+ and the Firebase CLI (`npm install -g firebase-tools`)

### Setup

```bash
git clone https://github.com/ronnyAcosta/jt-701-geofence-command-generator.git
cd jt-701-geofence-command-generator
pnpm install
```

Copy `.env.example` to `.env` and fill in the values of your Firebase web app (Firebase console → Project settings → Your apps):

```
REACT_APP_FIREBASE_API_KEY=
REACT_APP_FIREBASE_AUTH_DOMAIN=
REACT_APP_FIREBASE_PROJECT_ID=
REACT_APP_FIREBASE_STORAGE_BUCKET=
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=
REACT_APP_FIREBASE_APP_ID=
REACT_APP_FIREBASE_MEASUREMENT_ID=
```

Then start the app at http://localhost:3000:

```bash
pnpm start
```

### Running against the Firebase emulators

No real Firebase data is touched, and the data is wiped every time the emulators start.

```bash
pnpm emulators         # Auth and Firestore emulators
pnpm start:emulators   # in a second terminal: the app, connected to the emulators
```

If a real session gets restored in emulator mode, log out first or use a private window.

## Scripts

| Command | What it does |
|---|---|
| `pnpm start` | Development server |
| `pnpm build` | Production build in `build/` (no source maps) |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm lint` | ESLint |
| `pnpm start:prod` | Serves the production build locally |
| `pnpm test:rules` | Firestore security rules tests in a throwaway emulator |
| `pnpm emulators` | Firebase Auth and Firestore emulators |
| `pnpm start:emulators` | Development server connected to the emulators |

## Deployment

The app is deployed on Netlify, which builds `main` automatically. `public/_headers` sets the security headers, including a Content Security Policy. Any new external origin (scripts, styles, images, APIs) has to be added to it.

The Firestore security rules live in [`firestore.rules`](firestore.rules) and are published separately:

```bash
firebase deploy --only firestore:rules --project <your-project-id>
```

## Security

- Firestore rules only let each user read and write their own data, and they validate every write: at most 10 geofences per user, the slot used as the document id, and 3–30 well-formed points per geofence.
- Netlify serves a strict Content Security Policy plus `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`.
- Sensitive account actions (changing the password, deleting the account) ask you to sign in again first.

If you find a vulnerability, please report it privately through [GitHub security advisories](https://github.com/ronnyAcosta/jt-701-geofence-command-generator/security/advisories/new) instead of opening a public issue.

## Project structure

```
src/
├── actions/       Redux thunks (auth, geofences, map center)
├── components/    Map, command list, layout and UI components
├── context/       Theme (light/dark)
├── firebase/      Firebase setup and emulator wiring
├── helpers/       Command builder, slot handling, formatters (with tests)
├── pages/         Login, register, map, set map center, edit profile
├── reducers/      Redux reducers
├── routers/       Public and private routes
└── styles/        CSS variables and page styles
tests/rules/       Firestore rules tests
firestore.rules    Firestore security rules
```

## License

[MIT](LICENSE) © 2026 Ronny Acosta

The MIT license covers this project's own code. Third-party software keeps its own license, listed in [THIRD-PARTY-NOTICES.txt](public/THIRD-PARTY-NOTICES.txt). In particular, `react-leaflet` uses the [Hippocratic License 2.1](https://firstdonoharm.dev/version/2/1/license/), which also sets conditions on use.

## Disclaimer

This is an independent project. It is not affiliated with, endorsed by or sponsored by Jointech. Product names and trademarks belong to their respective owners.

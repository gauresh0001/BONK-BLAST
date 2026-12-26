<div align="center">
  <img src="public/pwa-192x192.png" width="128" height="128" alt="BONK BLAST! Official App Icon" />

  # BONK BLAST!

  **THROW. FIGHT. EXPLODE. REPEAT!**

  A 3D multiplayer party-brawler built with **React**, **Three.js**, **Express + WebSockets**, and **Capacitor** for Android and web browsers.

  *By GAURESH GAMES · V1.0 · Package ID: `com.gaureshgames.bonkblast`*
</div>

---

## Features

- **3D Stylized Cartoon Visuals**: Sculpted vinyl-toy characters, layered glossy eyes, clearcoat PBR finishes, procedural 512×512 arena textures (albedo, bump, and roughness maps), custom sky domes, animated hazards, and per-arena 3-point lighting—zero external asset dependencies.
- **Multi-Round Tournament System**: Play **Quick Match (5 Rounds)**, **Standard Match (8 Rounds)**, or **Championship Match (10 Rounds)** with automatic next-round countdowns, cumulative point scoring, animated overall leaderboard, and a 3D trophy podium.
- **Real LAN Multiplayer (2–8 Players)**: Create or join rooms over local Wi-Fi or mobile hotspot using 5-character room codes, backed by a host-authoritative WebSocket server (`/ws`) with live 3D lobbies, player renaming (3–8 characters), ready states, disconnect handling, and host migration.
- **Custom Hazards & Solid Arena Physics**: Every-frame collision against full-length rotating sweepers, swinging wrecking-ball pendulums, sliding walls, full-length scrolling conveyor belts, bounce pads, sticky caramel zones, and solid deck props (poles, cannons, barrels, bulwark posts, and goal posts).
- **Shop, Cosmetics & Progression**: Earn coins and tokens from matches, daily challenges, and achievements to unlock characters, color skins, hats, face accessories, costumes, poses, and emotes.
- **Android Landscape Packaging**: Ready for Capacitor Android packaging (`sensorLandscape`) with the official **BONK BLAST!** regular, round, and adaptive launcher icons (`mdpi`–`xxxhdpi`), Web App Manifest, and automated GitHub Actions APK builds.

---

## Roster, Modes & Arenas

### 8 Playable Characters
| Character | Role |
| --- | --- |
| **Rookie** | All-Round Brawler |
| **Bomber** | Fuse Specialist |
| **Ninja** | Sneaky Sprinter |
| **Astronaut** | Orbit Hopper |
| **Pirate** | Deck Menace |
| **Robot** | Clank Bot |
| **Chef** | Sauce Tosser |
| **Monster** | Goofy Brute |

### 8 Game Modes
- **Bomb Survival** — Dodge raining bombs & stay standing
- **Last Man Standing** — Free-for-all knockout brawl
- **Bomb Tag** — Pass the ticking bomb fast
- **Bomb Hockey** — 2-team explosive ball showdown
- **Team Blast** — Red vs Blue KO brawl
- **King of the Bomb** — Hold the golden center ring
- **Treasure Chaos** — Collect & steal scattered coins
- **Hot Potato** — Shorter fuse every elimination

### 8 Arenas
- **Volcano Arena** — Basalt caldera, magma moat & lava sweeper
- **Sky Islands** — Floating meadows, moving bridge, windmill & gusting wind
- **Toy Factory** — Conveyor belts, giant meshing gears & foam sweeper
- **Pirate Ship** — Galleon deck, cannons, barrels & swinging anchor
- **Ice Kingdom** — Slippery glacier court, crystals & aurora arcs
- **Candy Land** — Swirl lollipops, bouncy gumdrops & sticky caramel
- **Space Station** — Low gravity, ringed planet & laser sweeper
- **Desert Temple** — Sandstone obelisks, braziers & sliding rune wall

### Bombs, Weapons & Gadgets
- **8 Bombs**: Normal, Sticky, Bouncy, Freeze, Gravity, Clone, Swap, and Giant
- **6 Melee Weapons**: Foam Hammer, Boxing Glove, Toy Bat, Rubber Chicken, Spring Mallet, and Cartoon Plunger
- **6 Gadgets**: Mini Shield, Speed Boots, Banana Trap, Spring Trap, Decoy, and Smoke Bomb

---

## Controls

On mobile/Android, use the on-screen landscape touch joystick and action buttons. On desktop keyboards:

| Action | Key |
| --- | --- |
| Move | `W` `A` `S` `D` or Arrow Keys |
| Jump | `Space` |
| Punch / Swing Weapon | `J` |
| Kick | `K` |
| Grab / Pick Up | `E` |
| Throw (hold & release) | `Q` |
| Dodge Roll | `Shift` |
| Use Gadget | `F` |
| Emote | `G` |

---

## Local Development

```bash
npm install
npm run dev
```

The Express + Vite + WebSocket server starts on **port 3000** and prints your local Wi-Fi URL so phones on the same network can join directly.

For a production build and server start:

```bash
npm run build
npm start
```

Type-check the codebase:

```bash
npm run lint
```

---

## Real LAN Multiplayer Setup

1. Connect the host computer and all Android devices (2–8 players) to the **same Wi-Fi network or mobile hotspot**.
2. Run `npm start` (or `npm run dev`) on port `3000`.
3. Open `http://<HOST_LAN_IP>:3000` on each device (or launch the Capacitor Android APK configured for that host).
4. On the host device, open **Local Play → Create Room**, choose mode/arena/round length, and share the **5-character room code**.
5. Other players open **Local Play → Join Room** and enter the room code.

See [`ANDROID_LAN_GUIDE.md`](ANDROID_LAN_GUIDE.md) for full LAN and native Capacitor notes.

---

## Android APK Builds & GitHub Releases

The native **Capacitor 8.7.2** Android Gradle project is integrated directly in `android/` and targets **Android 16+ (API 36)**:

| Component | Configured Version |
| --- | --- |
| **Java (JDK)** | Java 21 (`JavaVersion.VERSION_21`) |
| **Gradle Wrapper** | `8.14.3` (`android/gradlew`, `android/gradlew.bat`) |
| **Android Gradle Plugin (AGP)** | `8.13.0` (`com.android.tools.build:gradle:8.13.0`) |
| **Android SDK** | `minSdk 24` (Android 7.0+) · `compileSdk 36` · `targetSdk 36` (Android 16+) |
| **Capacitor** | `8.7.2` (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`) |
| **App Identity** | `BONK BLAST!` (`com.gaureshgames.bonkblast`, `sensorLandscape`) |

The automated GitHub Actions workflow at [`.github/workflows/android-build.yml`](.github/workflows/android-build.yml):

1. Sets up **Node.js 22**, **Java 21 (Temurin)**, **Android SDK 36** (`platform-tools`, `platforms;android-36`, `build-tools;36.0.0`), and **Gradle caching**.
2. Installs dependencies and builds the production web bundle (`npm run build`).
3. Runs `npx cap sync android` against the integrated `android/` Gradle project (preserving `AndroidManifest.xml`, `strings.xml`, `FileProvider`, landscape lock, LAN cleartext setting, and all official launcher/adaptive icons).
4. Compiles a **signed release APK** via `./gradlew assembleRelease` if signing secrets are configured, or an installable **debug-signed APK** via `./gradlew assembleDebug` otherwise.
5. Uploads the APK as a **30-day GitHub Actions artifact** and publishes a new release under **Releases** using an unused tag (starting at `v1.0.1` and auto-incrementing so existing releases and Git tags are never overwritten).

### Optional Release Signing Secrets

No Personal Access Token secret is required—the workflow uses GitHub's built-in `GITHUB_TOKEN`. Ensure **Workflow permissions** is set to **Read and write permissions** in `Settings → Actions → General`.

To sign APKs with your own release keystore, add these secrets under `Settings → Secrets and variables → Actions`:

| Secret Name | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded `.jks` / `.keystore` file |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias name |
| `ANDROID_KEY_PASSWORD` | Key password |

### How to Download the APK

1. Open the repository's **Actions** tab and wait for **Android APK Build & Release** to finish green.
2. Go to the **Releases** section on the right sidebar of the repository.
3. Open the latest release tag (for example `v1.0.1`) and download the `.apk` file under **Assets**.

### Manual Local Android Packaging

```bash
npm install
npm run android:sync     # Builds dist/ and syncs into android/
npm run android:open     # Opens android/ in Android Studio
# or build directly with Gradle Wrapper (requires local Java 21 + Android SDK 36):
npm run android:build
```

---

## Project Structure

```text
.
├── .github/workflows/android-build.yml   # Automated APK build & GitHub Release workflow
├── android/app/src/main/                 # AndroidManifest.xml, FileProvider, strings & official icons
├── public/                               # Web App Manifest, favicons, PWA icons & official artwork
├── src/
│   ├── components/                       # Menus, HUD, lobby, shop, touch controls & results UI
│   └── game/
│       ├── three/                        # Procedural PBR textures, 3D characters, items & arenas
│       ├── catalog.ts                    # Characters, cosmetics, modes, arenas, bombs & weapons
│       ├── GameEngine.ts                 # Simulation loop, physics, collisions & Three.js rendering
│       └── AudioManager.ts               # Procedural Web Audio sound effects
├── capacitor.config.json                 # Capacitor Android identity (com.gaureshgames.bonkblast)
├── server.ts                             # Express + WebSocket LAN multiplayer server
└── ANDROID_LAN_GUIDE.md                  # Detailed Android & LAN testing guide
```

---

<div align="center">
  <strong>BONK BLAST! V1.0</strong> — Made by <strong>GAURESH GAMES</strong>
</div>

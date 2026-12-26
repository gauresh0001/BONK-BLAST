# BONK BLAST! V1.0 — GAURESH GAMES
**Android Packaging & Real LAN Multiplayer Guide**

## 1. Architecture Overview
- **3D Engine**: Three.js with procedural PBR materials, studio `RoomEnvironment` reflections, warm/cool lighting rigs, and software-WebGL fallback pacing (`afterDraw`).
- **Multiplayer Server**: Express + WebSocket (`ws`) server in `server.ts` serving the app and `/ws` real-time rooms (2–8 real players, room codes, host-authoritative state sync, disconnect detection, and host migration).
- **Android Wrapper**: Configured for Capacitor (`capacitor.config.json`) locked to landscape orientation (`com.gaureshgames.bonkblast`).

## 2. How to Run Locally
```bash
npm install
npm run dev
```
The server prints your real local Wi-Fi IPv4 URL (for example `http://192.168.1.42:3000`).

For production build:
```bash
npm run build
npm start
```

## 3. How to Test Real LAN Multiplayer on Two Android Devices
1. Connect **both Android devices** and the host computer (or Android device running Node/Termux) to the **same Wi-Fi network** or **mobile hotspot**.
2. Start the server (`npm start` or `npm run dev`) on port `3000`.
3. Open `http://<HOST_LAN_IP>:3000` in Chrome (or the installed Capacitor APK pointing to that host address) on **Device A** and **Device B**.
4. On **Device A**: Tap **Local Play → Create Room**, choose a mode/arena, and share the **5-character room code**.
5. On **Device B**: Tap **Local Play → Join Room**, enter the room code (and host IP:port if loaded from a bundled APK).
6. Both real devices appear together in the live 3D lobby with ready rings and the host crown. When the host taps **Start Match**, positions, attacks, scores, timers, and match results synchronize via the host-authoritative WebSocket loop.

> **Honest Technical Limitation**: Standard browser sandboxes and WebViews cannot open raw UDP broadcast sockets or manage Android Wi-Fi Direct / NSD peer discovery without a native Android plugin. In V1.0, LAN multiplayer uses real WebSockets over local Wi-Fi / hotspot via the included Node.js host server. To support zero-server device-to-device offline play directly between two APKs, add a native Kotlin Capacitor plugin exposing Android `NsdManager` + embedded `ServerSocket` / WebSocket host.

## 4. Packaging as an Android APK (Capacitor)
```bash
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
In `android/app/src/main/AndroidManifest.xml`, set on `<activity>`:
```xml
android:screenOrientation="sensorLandscape"
android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"
```
And ensure `android.permission.INTERNET` and `android:usesCleartextTraffic="true"` are enabled for local `http://192.168.x.x:3000` LAN connections. Then build the signed or debug APK from Android Studio (**Build → Build Bundle(s) / APK(s) → Build APK(s)**).

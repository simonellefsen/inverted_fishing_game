# Fishing Inversion · Blood + WebAssembly

Blood runs the fishing simulation in WebAssembly. Look for the **Blood WASM** badge on the title screen.

You’re a fish with a bucket hat, a sunny spot on the dock, and a very sharp hook. Twelve people are swimming in the lake.

Creative credit goes to YouTuber [Bijan Bowen](https://www.youtube.com/@Bijanbowen) for the original idea behind Inverse Fishing.

![A grinning orange angler beside a glass tank on a sunny dock](docs/assets/dock.png)

## 1. Play

[Play Fishing Inversion](https://fishing-inversion.onrender.com/)

If you started on the [Blood preview URL](https://fishing-inversion-blood.onrender.com/), keep using that link to continue your save. Both sites run the same game, but your browser stores progress and gallery unlocks separately for each address.

The main menu opens on a sunny dock. Pick **New game** to start with an empty tank. If you have a catch log, the game asks before clearing it. **Continue** resumes a paused round or loads your last save. **Endings gallery** shows how many endings you’ve discovered.

Catches, releases, new mornings and endings save automatically in this browser when local storage is available. If you close the game mid-cast, you’ll return to the dock with your last catch saved. To take a break without closing the game, choose **Pause** and **Main menu**. The round stays paused while you browse the gallery.

### Add to Home Screen

Open the game online at the address where you play and choose **Add to Home Screen**. You’ll get an install prompt or instructions for your browser.

- **iPhone and iPad** — In Safari, tap **Share**, then **Add to Home Screen**. Turn on **Open as Web App** if shown, then tap **Add**. [Apple’s guide](https://support.apple.com/guide/iphone/iphea86e5236/ios)
- **Android** — In Chrome, tap **Install** when prompted. You can also use Chrome’s menu and look for **Install and create shortcut** or **Add to Home screen**. [Google’s guide](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en)

Launch the game online once from the home screen so it can cache the game for offline play. Progress is local. There’s no account or cloud sync between devices or browser profiles.

### Fishing controls

**On a phone**, tap once to charge a cast and again to release it. When the lure dips, tap again to hook the swimmer. The reel starts automatically. Tap to ease off when the line pulls, then tap to reel again. The pause menu lets you switch to hold controls. The game guards against accidental pinch zoom and fits the controls back into view if the browser restores a magnified page.

**With a mouse or keyboard**, hold the primary mouse button or **Space**. Use the same control for the whole round.

1. **Cast.** Release in green for a perfect cast. You get a heavier catch, more time to hook, a 30% head start and faster reeling. A flop in the red zone starts at zero with a short bite window. Aim just past red for a short cast. Try short, medium, and long casts to find different swimmers.
2. **Wait.** Let the lure sink. Press when **Hook!** appears.
3. **Reel.** Hold to pull the swimmer in. Release when the tension rises or the swimmer fights back. The blue bar tracks your progress. Leave the line slack for too long and the swimmer gets away.

Each profession has its own [fighting style](engine/fights.blood). **Brace** gives you 0.32 seconds of notice before a **Surge**. Follow the tension warning to ease off, then reel during the **Lull**. Milo kicks twice before gliding. Arthur pulls harder against a tight line. Marina saves her strongest sprints for the final 35%. After a catch, open **Collection** to see that swimmer’s difficulty and a tip for next time.

On the first catch and every other catch that day, a second swimmer joins the fight. Each helper brings a different [rescue technique](engine/aid.blood). Pearl’s pulse monitor beats twice and rests. Ray’s winch holds onto rescue progress. Gil’s briefcase is heaviest at first. Watch the gear and the tip above the rescue meter for the right time to counter. If the line goes slack, the rescue meter starts filling. Reel to interrupt the rescue or let the pair swim away. Rescues don’t count as catches.

Tap the **glass tank** on the dock or the tank icon to see the last seven catches. Use the arrows to browse older catches. Choose **Release** beside a name to let that swimmer go. Their entry stays in your log and still counts toward the seventh catch. Each release fills a heart, up to three per in-game day. Swimmers from older pages count toward the three hearts. After that, the tank shows how many of the current round’s seven catches are free.

Starting a new morning resets the hearts and the lake. The catch log and each swimmer’s release status stay in this browser when local storage is available.

Use the buttons at the top right to inspect the tank, open the endings gallery, toggle sound or pause for instructions. The keyboard shortcuts are **L**, **G**, **M** and **Esc**. Sound starts with a player gesture. A short cast gives a light flick and plop. A stronger cast gives a longer swish and a fuller splash. Each effect plays once, with the splash timed to water entry. Waiting at the dock or underwater is quiet.

Each catch changes the lake. The sun sets over the first six catches. Land a seventh in the same day to see the ending. Repeat catches count, and missed bites and broken lines don’t.

You can pause the ending using the pause button or **Esc**. Choose **Replay ending** to try again or **Start a new morning** to return to daylight and keep your catch log. After completing a day, **Continue** opens the most recent end screen.

### Swimmer collection

Open **Collection** on the main menu or **View collection** in the catch tank. Each silhouette turns into a portrait when you land that swimmer. Tap a portrait to see the animated swimmer, their profession, fighting style, rescue technique, a line of dialogue and the measurements of your longest catch. Seeing a helper in the water leaves their portrait locked.

The collection automatically includes existing catches, even released ones. Releasing swimmers and starting a new game keep your discoveries. The collection is saved in this browser alongside the endings gallery when local storage is available.

Short, medium and long casts each reach four swimmers. Land another catch at the same distance to meet the next one. Your catch log tracks all twelve across mornings.

Look for Gil the businessman in his tie, Pearl the nurse with her stethoscope, Finn the firefighter in his helmet, Marina the athlete with her medal, Ray the engineer in his hard hat and Professor Coral in her mortarboard. Watch their cheek fins and split flippers when they swim in to help.

### Benchmark your phone

Tap **Blood WASM Test** on the title screen or **Pause → Performance test** during play. Tap **Run test** and keep the game visible in one orientation for 16 seconds. After a one-second warmup, the [benchmark](src/benchmark.ts) runs five seconds each on the dock, underwater and reeling. It uses separate games, so your catches and unlocks stay intact.

- **FPS** shows how many frames the browser delivered per second overall and in each scene. Higher is smoother, up to your screen or browser limit.
- **95th percentile frame** shows how long 95% of frame intervals took or less. Lower is better. **Frames over 50 ms** counts longer stalls.
- **Update + render** measures average time spent updating the scene and submitting drawing commands per frame. GPU work can finish later.

Run twice in the same orientation and power mode. The game remembers the previous average FPS for that render size on this device when browser storage is available.

### Endings gallery

Choose **Endings gallery** on the main menu, tap the filmstrip while playing, or press **G**. Each ending you’ve seen has a picture and a play button. The other cards stay locked and reveal no details. Pick a card to watch its full scene automatically. Pause, mute or choose **Watch again** during playback. Use **Gallery** or **Esc** to go back, then close the gallery to resume your game.

Gallery replays leave your catches, releases and current ending untouched. To try for a different outcome, use **Replay ending** on the game's normal end screen.

Discoveries survive new games, new mornings and reloads in the same browser when local storage is available. Older saves can import the ending still on their end screen. The previous version kept no history of earlier endings.

## 2. How our game is built

This is the actual architecture of Fishing Inversion. The Blood compiler turns the game rules and scene calculations into WebAssembly (WASM). Vite turns TypeScript into JavaScript and bundles both parts into a single HTML file. The game runs on your device, even when you play offline.

```mermaid
flowchart TD
    A["🩸 Blood source<br/>engine/*.blood"] --> B["Blood compiler"]
    B --> C["WebAssembly<br/>Embedded in the game"]
    D["TypeScript source<br/>src/*.ts"] --> E["Vite"]
    E --> F["JavaScript"]

    C --> P["Your phone's browser"]
    F --> P

    subgraph Browser[" "]
        P --> G
        P --> H
        G["⚙️ WASM engine<br/>Fishing, lake and endings<br/>Physics, motion and scenery"]
        H["🎮 JavaScript<br/>Controls, sound and saves"]
        G <-->|Inputs, state and poses| H
        H --> I["Three.js and WebGL<br/>3D rendering"]
        I --> J["📱 Your screen"]
    end

    style A fill:#a61b32,color:#fff,stroke:#811629
    style C fill:#6347c7,color:#fff,stroke:#463498
    style G fill:#6347c7,color:#fff,stroke:#463498
    style D fill:#2775bf,color:#fff,stroke:#175594
    style F fill:#f1d64f,color:#111,stroke:#b29713
    style H fill:#f1d64f,color:#111,stroke:#b29713
```

**What happens when you cast?** The first tap starts charging. The [browser controls](src/main.ts) send that tap through the [TypeScript bridge](src/simulation.ts) to Blood’s `advance` function. On each frame, JavaScript passes the elapsed time. On the second tap, [Blood](engine/game.blood) uses the current power to select a swimmer, calculate the cast distance and start the lure’s flight.

JavaScript reads the results directly from WebAssembly memory. Three.js draws the cast and Web Audio plays the splash when the lure lands. The [catch log](engine/journal.blood) lives in that same memory during play. The browser [saves a copy](src/save.ts) on your device so you can continue later. Each gallery replay has its own memory, so watching an ending leaves the live game untouched.

**How does the lake move?** Blood computes [cast arcs and the creature’s pull](engine/physics.blood), [swimming, arm reaches and facial animation](engine/motion.blood), and [seeded scenery and spray trajectories](engine/scenery.blood). The bridge reads poses from reusable WASM memory and batches random values and droplet positions. TypeScript applies those poses to Three.js models, builds the [outfits](src/outfits.ts) and handles camera composition, visual blending and water shaders.

## 3. Run locally

Use Node.js 24 and a browser with WebGL 2 and WebAssembly enabled.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. To make a portable copy, run `npm run build` and open **dist/index.html** directly in a browser. The HTML includes the game, fonts, icon, and license notices. For installation and offline testing, serve the whole build with `npm run preview` on localhost or publish `dist` at the root of an HTTPS site. The service worker runs only in production builds.

### Rebuild the Blood engine

The compiled module and its memory layout are checked into [engine.generated.ts](src/engine.generated.ts). Vite embeds them in the portable game. Normal builds verify the source fingerprint. The test suite runs against the embedded WebAssembly. You only need the Blood compiler when changing the engine.

1. Put [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), a wasm32-capable Clang and `wasm-ld` on your PATH.
2. Run `npm run blood` to test, check, lint and compile for `wasm32-unknown-unknown`. The [build script](scripts/blood.mjs) reads the compiler's C header for field offsets and enum values. It leaves the raw module and header in `output/blood/`.
3. Run `npm test`, `npm run check` and `npm run build`. Commit the updated source and generated module together.
4. In a checkout with the original Git history, run `npm run compare` to replay the same casts and decisions through the original engine at `aed9163` and this one. It compares all four outcomes with touch and hold controls at 30, 60 and 120 Hz. The two versions reel independently using the same tension strategy because fight durations now differ. The original had six swimmers, so the comparison checks casting zones and release decisions instead of matching individual swimmers and their measurements.

## 4. Host on Render

The [Blueprint](render.yaml) defines the primary `fishing-inversion` static site on `main`. Render runs the unit tests before building and publishes only `dist`. The existing `fishing-inversion-blood` site also tracks `main` to keep previously installed games working. Automatic redeployment is off for both sites. Deploy the same commit to both when publishing a release.

## 5. Development

The game uses Blood, WebAssembly, TypeScript, Three.js, Web Audio, and Vite. The characters, scenery and water shaders are generated in the browser. [Web Audio](src/audio.ts) mixes synthesized cues with [four short casting and water effects](src/sounds) created with Sound, edited and bundled in the HTML for offline play.

- [The simulation](engine/game.blood) handles input, casting, reeling, rescues and ending transitions. [Shared rules](engine/rules.blood) define measurements, timing and gallery unlocks.
- [The journal](engine/journal.blood) handles landings, releases, returning crews and saved days. [Lake encounters](engine/lake.blood) determine how close the swimmers and creature come.
- [The browser adapter](src/game.ts) maps engine results to names, dialogue, tank pages and the existing save format.
- [The dock scene](src/surface.ts) and [underwater scene](src/depths.ts) share a renderer and use separate cameras.
- [Atmosphere](src/atmosphere.ts) and [lake effects](src/haunting.ts) follow the same catch progression as the angler and sound effects.
- [The ending](src/finale.ts) moves the angler and the creature’s line between scenes. The camera, effects and controls follow the same [game clock](engine/game.blood).
- [The glass tank](src/tank.ts) shares models and a single WebGL context between the dock and the catch log.
- [Ending records](src/endings.ts) keep each discovery separate from the live game. The [gallery](src/gallery.ts) creates its pictures from those records and plays back a copy of the round.
- [Phone viewport handling](src/viewport.ts) keeps the canvas and dialogs aligned as the visible area changes. The tank hit test uses the displayed canvas bounds.
- [Browser controls](src/main.ts) connect the main menu, input and HUD to the game. [Saves](src/save.ts) use the original catch, day and ending keys.
- [Installation](src/install.ts) uses the [web app manifest](public/manifest.json). Vite versions the [offline cache](src/service-worker.js) from the built game and icons. Each launch tries the network first and falls back to the stored copy.
- [Unit tests](tests/unit) exercise the rules, gallery persistence, automatic replays and sound cues without a graphics context.

Run `npm test` for the game tests, `npm run check` for formatting, and `npm run build` for type checking and production packaging.

To check the full loop in a browser, try a short cast and a perfect cast. Miss a bite, snap the line, then land a catch by releasing on each warning. Continue to seven catches and check the sky, water and angler after each one. Pause as the fish goes under, resume, and wait for the end screen. Reload, choose **Continue**, replay the ending, and verify that the log still holds seven catches. Start a new morning, then confirm that the original daylight returns and the log survives. Repeat in portrait orientation and pause during a fight.

<details>
<summary>Testing the alternate endings (spoilers)</summary>

**Restored lake.** Free all seven catches from the same in-game day, including any repeats. Free the first six and the seventh catch waits for your choice. Choose **Release** to see all seven cast a net around the creature. Each swimmer pulls a strand with their own gear. Watch the captions change as the other four join the first three. Check for **The lake is free.**, the sunny lake, and an empty tank. If you have already reached an ending, free the remaining swimmers from the latest seven catches, then choose **Replay ending**.

**Rescue.** Release at least three swimmers since the last morning and keep at least one of the current round's catches. After the seventh catch, the first three qualifying swimmers in catch-log order bring their own tools to cut the line and tow the fish. Bea inflates her lift bag, Ray cranks his ratchet and Pearl pulses her monitor. The crew changes how the fish moves, and the gallery preserves the team from your first rescue. No input is required. Check for **They came back.** and reload to verify the rescue was saved. You can also release swimmers on a completed save, then choose **Replay ending**.

**Solo escape.** Release fewer than three swimmers. After the seventh catch, wait until the line glints underwater. Use **Tap to cut** on touchscreens, click, or press **Space**, **Enter**, or **C** once. The hook should fall away and the fish should surface. Reload to check the escape is saved. Replay and press early underwater, then again during the glint. Only the first underwater press counts, so the original ending should play. Neither replay should add a catch.

</details>

Three.js is distributed under the MIT license. Fredoka and Lilita One are distributed under the SIL Open Font License 1.1.

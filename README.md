# Fishing Inversion

You’re a fish with a bucket hat, a sunny spot on the dock, and a very sharp hook. Six people are swimming in the lake.

![A grinning orange angler fishing for tiny swimmers on a sunny lake](docs/assets/dock.png)

## Play

[Play Fishing Inversion in your browser](https://fishing-inversion.onrender.com/)

Hold the mouse button, touch the screen, or hold **Space**. Use the same control for the whole round.

1. **Cast.** Release in the green zone for a heavier catch and a longer bite window. Try short, medium, and long casts to find different swimmers.
2. **Wait.** Let the lure sink. Press when **Hook!** appears.
3. **Reel.** Hold to pull the swimmer in. Release when the tension rises or the swimmer fights back. The blue bar tracks your progress. Leave the line slack for too long and the swimmer gets away.

Press **Esc** for instructions and pause, **L** for the catch log, and **M** to toggle sound. The log stays in the current browser when local storage is available. Sound starts with a player gesture.

Every catch changes the lake. The sun sets over the first six catches, and the water keeps changing after dark. Lost catches don’t advance the day. The lake remembers previous catches, including those from older saves. Choose **Pause → Start a new morning** to play from daylight again and keep your catch log.

## Run locally

Use Node.js 24 and a browser with WebGL 2 enabled.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. To make a portable copy, run `npm run build` and open **dist/index.html** directly in a browser. The HTML includes the game, fonts, icon, and license notices. You can also serve the build with `npm run preview`.

## Host on Render

[Deploy Fishing Inversion to Render](https://render.com/deploy?repo=https://github.com/simonellefsen/inverted_fishing_game)

The [Blueprint](render.yaml) builds one static site. It runs the unit tests before building and publishes only `dist`. Automatic redeployment is off. Review the proposed service in Render before creating it. See [Render’s deployment guide](https://render.com/docs/deploy-to-render) for details.

## Development

The game uses TypeScript, Three.js, Web Audio, and Vite. The characters, scenery, water shaders, and sound effects are generated in the browser. The [transcribed brief](docs/assets/screenshot-transcript.md) is preserved separately.

- [Game rules](src/game.ts) control cast strength, bite timing, line tension, and catches.
- [The dock scene](src/surface.ts) and [underwater scene](src/depths.ts) share a renderer and use separate cameras.
- [Atmosphere](src/atmosphere.ts) and [lake encounters](src/haunting.ts) follow the same catch progression as the angler and sound effects.
- [Browser controls](src/main.ts) connect input, the HUD, and saved catches to the game.
- [Unit tests](tests/unit/game.test.ts) exercise the rules without a graphics context.

Run `npm test` for the game tests, `npm run check` for formatting, and `npm run build` for type checking and production packaging.

To check the full loop in a browser, try a short cast and a perfect cast. Miss a bite, snap the line, then land a catch by releasing on each warning. Continue to seven catches and check the sky, water and angler after each one. Reload and verify the catch log and the state of the lake. Start a new morning, then confirm that the original daylight returns and the log survives. Repeat in portrait orientation and pause during a fight.

Three.js is distributed under the MIT license. Fredoka and Lilita One are distributed under the SIL Open Font License 1.1.

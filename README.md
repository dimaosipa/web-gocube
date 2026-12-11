# Cube Coach: learn to solve a Rubik's cube with a GoCube

A free web app that teaches you to solve a Rubik's cube using the **GoCube** Bluetooth smart cube. Connect the cube in your browser and it follows every turn you make, shows the cube in 3D, and tells you the next move.

**Try it:** https://dimaosipa.github.io/web-gocube/

## What it does

- **Beginner lessons**, one step at a time: daisy, white cross, first two layers, yellow cross, yellow face, last corners and edges.
- **CFOP coach** for faster solving: cross, F2L, OLL and PLL, with the algorithm picked for the exact case on your cube.
- **Live move tracking**: each move ticks off as you turn, and you get an undo hint if you go wrong.
- **Gyro support**: it knows which way you are holding the cube, so moves are shown from your point of view.
- **No cube? No problem**: type moves (like `R U R' U'`) to try everything without the hardware.

## Requirements

- Chrome or Edge (Web Bluetooth). Safari and Firefox don't support it.
- A GoCube smart cube, or just the "Type moves" box.

## Run it locally

No build step and nothing to install.

```bash
npm start   # serves on http://localhost:8000
npm test    # runs the test suite
```

## How it's built

Plain JavaScript and [three.js](https://threejs.org/). `cube.js` is the cube engine and solver, `algs.js` holds the F2L/OLL/PLL algorithms, and `index.html` is the whole UI.

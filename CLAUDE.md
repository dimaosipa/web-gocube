# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Cube Coach: a single-page Rubik's cube coach for the GoCube (Bluetooth smart cube). No build step, no dependencies to install; three.js comes from a CDN via the import map in `index.html`. Also served as-is from GitHub Pages.

## Commands

- `npm test` (= `node test.mjs`): the whole test suite, plain `node:assert`, prints `all good`. No framework and no way to run a single test; comment out sections or run a snippet with `node -e "import('./cube.js').then(C => …)"`.
- `npm start` (= `python3 serve.py`): serves on http://localhost:8000, uncached, and appends the page's `POST /log` to `cube.log` (truncated on start) so you can `tail -f cube.log` while someone uses the cube. On GitHub Pages the POST fails and the page offers a "save log" download instead.
- Web Bluetooth only works in Chrome/Edge. Without a cube, the "Type moves" box in the page feeds moves through the same path as the cube (`onTurn`).

## Git workflow

- When a piece of work is done and `npm test` passes, commit it on a branch, push, and open a PR against `main` without asking.
- Changes that touch only `.md` files skip the PR: commit and push them straight to `main`.

## Architecture

Three source files, one HTML page:

- `cube.js`: the whole engine, pure and DOM-free, imported by both `index.html` and `test.mjs`. Sticker model, notation, CFOP planner, beginner lessons, alg tracker, GoCube BLE frame parser and gyro calibration.
- `algs.js`: F2L/OLL/PLL case lists (data only, all written for yellow on top). The planner tries every alg with each U pre-turn and picks the shortest that works, so algs can be edited freely; `test.mjs` checks each one solves a distinct case and that the sets cover every reachable case.
- `index.html`: UI, three.js rendering, BLE connection, gyro handling, lessons/solve tabs. Persists progress and settings in `localStorage` via the `store` helper.

Concepts that span files (read the header comment of `cube.js` first):

- **Cube frame vs held frame.** State is 54 stickers in Kociemba order (`face*9 + row*3 + col`, faces `URFDLB`), always in the GoCube's own frame where centres never move: U white, R red, F green, D yellow, L orange, B blue. The cube reports face turns in that frame. A *frame* is a 6-letter string naming the cube face under each of your faces: `'URFDLB'` = white top/green front, `YELLOW_TOP = 'DLFURB'` (CFOP and all lessons). Algs are written in user notation relative to how you hold the cube; `compile(alg, frame)` turns them into cube-frame face turns plus the frame afterwards (wide/slice moves become outer turns + a rotation, since the GoCube only sees outer faces). `view(s, frame)` gives what you see.
- **Planner.** `nextTask(s, opts)` picks the stage (cross → F2L → OLL → PLL, 2-look options) and returns a task `{ stage, title, alg, frame, focus, … }`. `search()` brute-forces case × AUF pre/post and `close()` appends the rotation that undoes an alg's net cube rotation.
- **Lessons.** `LESSONS` is the beginner path (daisy → white cross → F2L → yellow cross → yellow face → corners → edges), each a `goal(s)` plus a `step(s)`; `lessonStep(k, s)` runs the first unmet lesson up to k. `demo`, `practice`, `caseSetup` build sample cubes and scrambles for them. UI text per lesson lives in `TEXT` in `index.html`.
- **Following moves.** `Tracker` holds the exact state after each step of an alg and matches incoming cube states against those checkpoints (`ok` / `part` for half of a double or slice / `off` with an undo).
- **Gyro.** `fitAxes` learns how the sensor sits in the cube from four held poses (`SETUP_POSES`), `calibrate`/`orient`/`nearestFrame` turn quaternions into the frame you're holding. The GoCube's BLE protocol constants and framing are in `GOCUBE` / `parseFrame` (confirmed against real hardware).

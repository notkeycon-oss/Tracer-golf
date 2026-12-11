# Tracer Golf

A 3D golf game that runs in the browser — no install, works on Chromebooks.

Real ball flight (drag, spin lift, wind), bouncing and rolling that change by surface, sloped greens, TV-style shot tracers and animated golfers. Play solo, pass-and-play on one device, or online with friends using a room code. Up to 4 players, including CPU opponents.

## Play

Open `index.html` in a browser, or play it on GitHub Pages once it's turned on for this repo.

## How to play

- **Aim:** drag across the course, or click a spot to target it. Arrow keys or A/D work too.
- **Power:** drag the power bar, scroll, or press W/S. The readout is your stock carry on flat ground with no wind; in Realistic mode you judge slope, wind and roll yourself. Assisted mode sets power for you and shows where the ball lands.
- **Swing:** on the swing pad, drag down, then swing up past where you started. The line you draw is the path the ball flies: straight up goes straight, curve right for a fade or slice, curve left for a draw or hook. Wobbly or rushed swings cost distance and accuracy.
- **Launch:** click the ball for a high, spinning shot or a low punch under the wind.
- **Clubs:** the arrows by the club name, or Q/E.
- **Greens:** the grid and flowing dots show which way the putt breaks.

## Playing online with friends

1. One person clicks **Host a game** and shares the 4-letter code.
2. Friends click **Join with code** and type it in.
3. The host picks the course and clicks **Start game**.

Online play connects the browsers directly through [PeerJS](https://peerjs.com). It works from GitHub Pages; some school or work networks block these connections.

## Courses

- **Pinewood Classic** — 9 holes, par 35
- **Coastal Links** — 9 holes, ocean, dunes and pot bunkers
- **Desert Canyon** — 9 holes, cacti, waste sand and an oasis
- **Autumn Lakes** — 9 holes, lakes, creeks and fall colors
- **Quick Three** — 3 holes
- **Island Challenge** — 1 hole

## Code

`index.html` is the whole game in one file. The source is split up in `src/`; run `sh src/build.sh` to rebuild `index.html` after editing.

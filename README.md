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

## Course records

Players the admin gives the putt line to can switch it on or off from the menu or the ☰ pause menu, and it stays that way.

Every course has a shared leaderboard. Finish a round in Realistic mode and sign in with your Notkeycon Arcade racer name and PIN (the same as Riptide Run and Go Fast Rally) to post it. Open **Course records** on the menu to see the top 20 for each course. Records live in the arcade's Firebase leaderboard (`lb/golf_<course>`), so bans apply and the admin panel can rename or delete entries.

## Cart courses

On the three cart courses you drive your own golf cart, in first person, to your ball after every shot. W/S or ↑/↓ to drive, A/D or ←/→ to steer, Shift to boost, and E (or the GET OUT button) once you're close to your ball. On touch screens use the on-screen pedals and steering buttons. Carts aren't allowed on greens, so park nearby and walk up. If you get stuck, Reset cart (R) puts you back near your ball. In online games everyone sees everyone's cart.

## Levels, club sets and achievements

Every hole earns XP (more for birdies, eagles and aces; extra for Realistic mode, the two hard courses, the daily featured course and admin XP events). Level up and earn achievements to unlock:

- **Club sets**, each with its own distance, spin, forgiveness and putting help: Starter Set, Range Rats, Spin Doctor, Big Stick, Tour Forged, Redwood Heritage, Glacier Titanium and Golden Legend. Equip them in the **Clubhouse** on the menu. Your clubs and golf bag take on the set's colors.
  - Range Rats: finish a round · Spin Doctor: 10 birdies · Big Stick: level 5
  - Tour Forged: level 10 and 5 different 9-hole courses finished
  - Redwood Heritage: level 18, 25 birdies and 2 under par on a 9-hole course (Realistic)
  - Glacier Titanium: level 28, 3 eagles and par or better on both hard courses (Realistic)
  - Golden Legend: level 40, under par on every 9-hole course (Realistic) and 18 achievements
- **Tracer colors** (Ice, Lime, Violet, Gold, Rainbow) that friends see in online games.
- **Locker room colors** at levels 5, 8, 11 and 15.

There are 21 achievements, and the Clubhouse also has your stats and a **Top golfers** board. Progress saves on the device; sign in with your arcade racer name and PIN to keep it on your account (`golf/<uid>` in the arcade database). Admins can give XP, grant or take away sets, run XP events and reset progress from the Riptide Run admin panel (`golfadm/<uid>`, `cfg/golf`).

## Customize your golfer

Click the shirt next to a player's name on the menu to open the locker room: pick a polo, long sleeve or sweater vest, pants or shorts, a cap, visor, bucket hat or beanie, sunglasses, and colors for everything. Friends see your outfit in online games.

## Playing online with friends

1. One person clicks **Host a game** and shares the 4-letter code.
2. Friends click **Join with code** and type it in.
3. The host picks the course and clicks **Start game**.

Online play sends its messages through the Notkeycon Arcade database (the same Firebase database as Riptide Run and Go Fast Rally) over ordinary HTTPS, so it works on home, school and mobile networks alike. Each device signs in with a hidden guest login the first time; there's nothing to set up. Games live under `lobbies/G-XXXX` and are deleted when the host leaves, and they show up in the Riptide Run admin panel's lobby list. If the database can't be reached, the game falls back to a direct browser link through [PeerJS](https://peerjs.com).

## Courses

- **Pinewood Classic** — 9 holes, par 35
- **Coastal Links** — 9 holes, ocean, dunes and pot bunkers
- **Desert Canyon** — 9 holes, cacti, waste sand and an oasis
- **Autumn Lakes** — 9 holes, lakes, creeks and fall colors
- **Redwood Grove** — 9 holes, giant redwoods, a ravine carry, a split fairway around an ancient tree, and a bluff green above the ocean
- **Thornwick Highlands** (hard) — 9 holes of heather, gorse and stone walls, sharp doglegs both ways, a burn across the corner and fast, tiered greens
- **Summit Ridge** (hard) — 9 holes in the mountains: big drops, glacier lakes, crevasse carries, narrow chutes and quick greens
- **Paradise Palms Resort** (cart) — palms, lagoons and white sand
- **Oak Hollow Country Club** (cart) — rolling hills, oaks and pines, mill ponds
- **Red Rock Canyon** (cart) — desert washes, cacti and red mesas
- **Quick Three** — 3 holes
- **Island Challenge** — 1 hole

## Code

`index.html` is the whole game in one file. The source is split up in `src/`; run `sh src/build.sh` to rebuild `index.html` after editing.

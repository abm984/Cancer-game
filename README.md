# Cell Shuttle

A browser-only, space-shuttle science game for ages 7–12. Cadets choose one of three short missions, answer a science question, then take a story journey: the shuttle shrinks at an IV needle, rides the blood through a vein, the heart and the arteries, and reaches the part of the body for that mission. Then they aim and tag matching cell symbols.

## Missions

- **Blood Cell Rescue:** learn that acute lymphoblastic leukemia (ALL) involves immature cells called lymphoblasts and that blood cells are made in bone marrow.
- **Pigment Patrol:** learn that melanocytes make melanin and that melanoma starts in melanocytes.
- **Bone Builder Beacon:** learn that osteosarcoma starts in cells that make bone tissue.

The stories are fictional and the science is simplified for young learners. The cell shapes and colors are game symbols—not realistic microscope images or a way to identify cancer. Real diagnosis is done by medical professionals using specialist tests. This game does not diagnose anyone.

Scores and mission badges are saved in the browser's local storage. No account, server, or external game assets are required.

## Run locally

Open `index.html` in a modern browser, or serve this folder with any static web server.

## The story journey

Each mission has its own route (about 2 minutes, skippable):

1. **IV needle** – shrink and join the blood (hand, forearm or elbow crease).
2. **Vein highway** – grab oxygen bubbles.
3. **Heart pump** – tap in time with the heartbeat.
4. **Road map** – pick the artery that leads to bone marrow, skin or bone.
5. **Destination** – scan three landmarks (marrow factory, skin layers, bone workshop), then play the tagging flight.

The body map strip above the scene shows progress. Space or the action button works for every interaction.

## Controls

- Move the mouse to aim and click a cell symbol to tag it.
- On a touchscreen, tap a cell or use the **TAG CELL** button.
- Press **Space** to fire, or **Escape** to end the flight.
- Choose the symbol named in the mission briefing; avoid other cell symbols.

Sound can be toggled with the speaker button. The game supports reduced-motion preferences.

## Deploy

Pushing to `main` publishes the site with GitHub Pages (Settings → Pages → Source: GitHub Actions).

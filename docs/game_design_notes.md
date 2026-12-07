# Plot No 6: Mirzapur — Game Design & Story Notes

## 1. Overview
- **Title:** Plot No 6: Mirzapur
- **Genre:** Single-Player Thriller / Psychological Horror
- **Perspective:** First-Person ("Real Person's Eye View") with a **Realistic 2D Character** representation for Detective Sneha (HUD portrait, phone-call & cutscene overlays).
- **Setting:** Nighttime rural/semi-urban West Bengal — a long, dense forest road leading to an abandoned mansion at **Plot No 6, Mirzapur, Murshidabad, West Bengal**.
- **Engine / Stack:** WebGL via **Three.js** + **Vite** (playable in any modern desktop or mobile browser).

---

## 2. Phase 1 Storyline
1. **The Anonymous Call (Intro):**
   - **Sneha**, a sharp private detective who has solved several local cases, receives an anonymous late-night phone call.
   - The caller challenges her directly: *"If you're really as good as they say, solve the mystery of Plot No 6, Mirzapur, Murshidabad."*
   - Accepting the challenge, Sneha grabs her flashlight, puts on her helmet/jacket, and heads out into the night on her Vespa (`objects/scooter.glb`).
2. **The Forest Road Ride (~2 Minutes):**
   - Sneha rides her Vespa down a long, pitch-dark forest road flanked by dense trees (`objects/tree.glb`) on both sides.
   - **Atmosphere:** Nighttime fog, moonlight filtering through the canopy, her scooter's warm headlight cone cutting through the darkness, and ambient crickets & cicadas (`sounds/environment.mpeg`) layered with the Vespa engine hum (`sounds/bikesound.mpeg`).
   - **Duration:** ~120 seconds (2 minutes) of continuous driving along the winding/stretching forest road before the silhouettes of the old mansion gates appear.
3. **Arrival Cutscene (Video Sequence):**
   - Upon reaching **Plot No 6**, a cinematic arrival video/cutscene plays:
     - The Vespa slows to a halt outside the rusted iron gates of the old mansion (`objects/building.glb`).
     - A dramatic camera pan reveals the looming colonial-era horror home in the moonlight, accompanied by a distant thunder/eerie sting and Sneha's 2D detective reaction.
     - *(Note: Supports both the built-in cinematic HTML5/Canvas cutscene and an optional custom `.mp4`/`.webm` video drop-in at `public/videos/arrival.mp4`.)*
4. **Entering the Property (On-Foot Exploration):**
   - After the cutscene ends, Sneha dismounts and steps onto the property grounds in **first-person eye view**.
   - **Controls:** Walk and run via **on-screen virtual joystick** (mouse/touch), **physical Gamepad/Joystick** (Gamepad API), or **WASD / Arrow keys + Shift (Run)**.

---

## 3. Existing Assets Inventory
| Asset | Path | Role in Phase 1 |
| :--- | :--- | :--- |
| Horror Mansion | `objects/building.glb` | Destination mansion at Plot No 6, Mirzapur |
| Forest Trees | `objects/tree.glb` | Instanced forest lining both sides of the road and surrounding the mansion |
| Vespa Scooter | `objects/scooter.glb` | Sneha's vehicle; handlebars/front visible in first-person driving view and parked at the gate |
| Night Ambience | `sounds/environment.mpeg` | Continuous nighttime crickets & cicadas soundscape |
| Scooter Engine | `sounds/bikesound.mpeg` | Vespa engine audio modulated by speed/throttle during the 2-minute ride |

---

## 4. Controls & Gameplay Mechanics
### Driving Phase (2-Minute Forest Road)
- **Throttle / Brake:** `W` / `Up Arrow` (accelerate), `S` / `Down Arrow` (brake/slow), or on-screen virtual joystick up/down.
- **Steer:** `A` / `D` or `Left` / `Right Arrow`, or virtual joystick left/right.
- **Headlight:** Toggleable (`F`) with realistic spot-light beam and volumetric-style fog falloff.
- **Camera:** First-person eye view from the rider's seat, with subtle road vibration, speed-based FOV, and lean into turns.

### On-Foot Phase (Plot No 6 Property)
- **Walk / Run:** Virtual joystick (drag inner thumbstick; partial tilt = walk, full tilt = run), physical Gamepad left stick, or `WASD` + `Shift` to sprint.
- **Look:** Mouse drag / pointer lock (`Click` viewport) or right-side touch look.
- **Flashlight:** `F` key or HUD button to toggle Sneha's detective flashlight.
- **Stamina:** Sprinting consumes stamina, which regenerates when walking or standing still.

---

## 5. Future Phases (Roadmap Notes)
- **Phase 2:** Front veranda & foyer entry, locked doors, first clue/newspaper clipping about the 1978 Mirzapur disappearance.
- **Phase 3:** Interior exploration, flickering lights, auditory hallucinations, and puzzle-solving in the mansion's upper floor.

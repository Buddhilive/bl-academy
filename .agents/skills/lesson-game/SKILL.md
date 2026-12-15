---
name: lesson-game
description: Generate a self-contained, playable browser concept game for a BuddhiAI Academy lesson, embedded at the top of the lesson page via LessonGame. Adapted from Game-Anything's mechanics-first design for Astro SSG, DESIGN.md, and WCAG 2.2 AA.
---

# Lesson Game Generator (`lesson-game`)

Create an original, playable micro-game for a BuddhiAI Academy `.mdx` lesson so students learn the lesson's core concept through decisions, physical/visual metaphors, and visible consequences—never through passive quizzes or dry parameter-slider widgets.

## Non-Negotiable Craft & Product Rules

1. **A Real Game, Never a Quiz or Slider Widget:**
   - Build a **coherent world, premise, and physical metaphor** (e.g., a 1957 hardware sorting console, a warehouse conveyor, a circuit board, a dispatch desk) where the lesson's deciding rule drives real gameplay.
   - **Forbidden:** bare `<input type="range">` math graph tuners, multiple-choice quizzes, glossary popups, or lecture walls inside the game.
2. **Game-Anything 4-Part Architecture (`public/games/<track>/<lesson-slug>/`):**
   - `rules.js`: Pure deterministic game state, domain math/logic, level definitions, and win/loss evaluation.
   - `audio.js`: Zero-dependency WebAudio synthesizer (tactile clicks, success chimes, warning buzz, mute toggle).
   - `main.js`: Animated `<canvas>` world (60fps loop with `prefers-reduced-motion` support, crisp pixel/vector art, particles, live HUD updates) + keyboard and pointer/touch controls.
   - `index.html` + `style.css`: **Ready screen** (1-line goal + Start button) → **Active Play** (HUD + Canvas + tactile controls) → **Settlement/Result** (score, accuracy, Retry / Next Level).
3. **Zero-Backend, Same-Origin Safe:**
   - Output to `public/games/<track>/<lesson-slug>/`. No external CDNs or network calls.
   - `<LessonGame />` uses `sandbox="allow-scripts allow-same-origin"` so relative scripts (`rules.js`, `audio.js`, `main.js`) load cleanly on `astro dev` and production.
4. **Academy Design & Accessibility (`DESIGN.md` + `A11Y.md`):**
   - Support Light and Dark modes via `?theme=light|dark` on load and `window.addEventListener('message', ...)` for `{ type: 'bl:theme', theme }`.
   - Palette: Light (`#FFFFFF` / `#F7F5F0` surface, `#1C1917` text, `#A7452A` primary accent); Dark (`#121212` / `#1E1E1E` surface, `#F5F5F4` text, `#E07A5F` primary accent).
   - Maintain WCAG 2.2 AA contrast (4.5:1 text, 3.0:1 UI/borders), `>= 44px` touch targets, full keyboard operability, and `prefers-reduced-motion` support.
5. **Zero CLS & Pathfinder XP Contract:**
   - Fit cleanly inside a fixed-height `460px` container (desktop and `390px` mobile) with `overflow: hidden`.
   - Emit `window.parent.postMessage({ type: 'ga:win', score }, '*')` when the player wins the final level so `<LessonGame />` awards Pathfinder bonus XP.

## Workflow

1. **Ground in the Lesson:** Read `src/content/lessons/<track>/<lesson-slug>.mdx` and extract the deciding rule and two competing player decisions.
2. **Pick Genre & Metaphor:** Consult `.ref/game-anything/harness/kits/genre-templates/` and `.ref/game-anything/harness/kits/art-recipes/` for mechanics and visual craft (never mention `.ref/` in lesson prose).
3. **Build the Game:** Author `index.html`, `style.css`, `rules.js`, `audio.js`, and `main.js` under `public/games/<track>/<lesson-slug>/`.
4. **Wire Frontmatter:** Add `game:` (`title`, `path`, `summary`, `height: 460`) to the `.mdx` frontmatter.
5. **Verify:** Run `pnpm astro check`, `pnpm build`, and test in-browser gameplay (Ready → Play → Win/Retry, theme toggle, zero console errors).

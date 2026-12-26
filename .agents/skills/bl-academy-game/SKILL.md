---
name: bl-academy-game
description: BuddhiAI Academy adapter for building, verifying, and syncing interactive Game-Anything educational lesson games into the Astro GameHub.
---

# BuddhiAI Academy — Lesson Game Adapter

Use this skill alongside `ga-start` and `game-anything` whenever building or upgrading an interactive lesson game for **BuddhiAI Academy**.

## 1. Directory & Naming Contract

- **Authoring Workspace**: `games/<course_folder>/<lesson_slug>/`
  - Example: `games/ai-for-beginners/03-the-perceptron/`
  - Never author source files directly inside `public/games/`.
- **Playable Web Entry**: `games/<course_folder>/<lesson_slug>/game/index.html`
- **Cover Image**: `games/<course_folder>/<lesson_slug>/store/cover.webp` (or `cover-landscape.webp`, target `<= 60 KB`).
- **Sync to Astro**: Run `pnpm games:sync` to publish `game/*` and `cover.webp` into `public/games/<course_folder>/<lesson_slug>/` and rebuild `src/data/games-catalog.json`.

## 2. Manifest Defaults (`ga.json`)

Every BuddhiAI Academy lesson game uses these defaults:

```json
{
  "id": "<course_short>-<lesson_slug>",
  "title": "<Original Game Title>",
  "version": "1.0.0",
  "entry": "game/index.html",
  "platforms": ["desktop", "phone"],
  "orientation": "any",
  "i18n": {
    "default": "en",
    "locales": ["en"]
  },
  "claims": {
    "knowledge": true,
    "agents": false
  }
}
```

- `claims.knowledge: true` is **mandatory**: record the real AI/CS/math deciding rules from the lesson in `design/knowledge.json`. Never cite `.ref/` paths in player-facing copy.
- `claims.agents: false` is the default for velocity across all 192 lessons (opt-in `true` for dedicated RL lessons).

## 3. Host ↔ Game `postMessage` & Theme Bridge

Every game MUST support the BuddhiAI Academy Theater Player contract:

### Incoming (Host → Game)
1. **Initial URL Params**: Read `?theme=dark|light&reducedMotion=0|1` on load.
2. **Live `postMessage` events**:
   - `{ type: 'bl:theme', theme: 'dark' | 'light' }` — switch palette cleanly while preserving WCAG 2.2 AA contrast.
   - `{ type: 'bl:pause' }` / `{ type: 'bl:resume' }` — pause/resume simulation loop.
   - `{ type: 'bl:restart' }` — reset to fresh playable state.

### Outgoing (Game → Host)
Always guard with `window.parent && window.parent !== window`:
- On boot/render ready:
  ```js
  window.parent.postMessage({ type: 'ga:ready', buildId: '1.0.0', version: '1.0.0' }, '*');
  ```
- On state transitions:
  ```js
  window.parent.postMessage({ type: 'ga:state', status: 'playing', level: 1, score: 0 }, '*');
  ```
- On victory (triggers lesson completion, XP award, confetti, star rating, and Victory Overlay):
  ```js
  window.parent.postMessage({
    type: 'ga:win',
    score: finalScore,
    maxScore: maxPossibleScore,
    stars: 3, // 1 | 2 | 3
    durationMs: elapsedMs,
    summary: 'Short 1-sentence insight about what the player proved.'
  }, '*');
  ```
- On loss (recorded in last-5-runs history):
  ```js
  window.parent.postMessage({
    type: 'ga:loss',
    score: finalScore,
    reason: 'Short 1-sentence cause of failure.'
  }, '*');
  ```

## 4. Course Visual Style Packs & Asset Budget

Match the course's assigned visual style pack while honoring Light/Dark mode:

| Course Folder | Style Pack | Visual Motif |
| :--- | :--- | :--- |
| `python-zero-to-hero` | `terminal-workbench` | Craft grid, terracotta (`#A7452A` / `#E07A5F`), tactile code tiles |
| `ai-for-beginners` | `vintage-lab-1957` | Analog oscilloscopes, patch cables, blueprint paper & phosphor glow |
| `data-science-for-beginners` | `editorial-chartroom` | High-contrast newsroom charts, clean ink geometry |
| `ml-for-beginners` | `atelier-workshop` | Isometric routing benches, gradient contours, tactile sliders |
| `generative-ai-for-beginners` | `prism-studio` | Latent constellations, token ribbons, attention arcs |
| `mcp-for-beginners` | `switchboard-nexus` | Plug-and-socket boards, JSON-RPC packet trains |
| `ai-agents-for-beginners` | `mission-control` | Tactical dispatch grids, tool-belt radial menus |
| `harness-engineering` | `blueprint-foundry` | Industrial QA rigs, fault gauges, replay timelines |
| `edge-ai-for-beginners` | `silicon-micro` | PCB traces, quantization bit-meters, thermal budgets |

- **Asset Budget**: Prefer code-drawn Canvas 2D / SVG / lightweight WebGL + procedural Web Audio API. Keep each game's `game/` folder under **250 KB gzipped** (`<= 500 KB` uncompressed) so all 192 games fit comfortably on GitHub Pages.

## 5. Verification & Release Checklist

1. Run `pnpm ga verify games/<course_folder>/<lesson_slug>` (or `pnpm games:verify --game <course_folder>/<lesson_slug>`).
2. Ensure the companion Colab notebook exists at `./notebook/<course_folder>/<lesson_slug>.ipynb`.
3. Update the lesson's `.mdx` frontmatter (`game.status: "playable"`, `game.path`, `game.cover`, `game.pitch`, `game.genre`, `game.stylePack`).
4. Run `pnpm games:sync && pnpm astro check && pnpm build`.

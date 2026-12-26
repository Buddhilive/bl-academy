# AGENTS.md — BuddhiAI Academy

Operational instructions and engineering principles for AI coding agents.

## Quick Reference Commands

- **Install dependencies**: `pnpm install`
- **Start dev server (background)**: `astro dev --background` (manage with `astro dev stop`, `astro dev status`, `astro dev logs`)
- **Build production SSG**: `pnpm build`
- **Preview build**: `pnpm preview`
- **Typecheck & schema check**: `pnpm astro check`

## Agent Harness & Skills

Agent skills and lifecycle hooks reside in `.agents/`:
- **Code Graph & MCP**: Use Buddhi MCP (`buddhi-mcp`) and tools (`buddhi scripts autoharness`, `buddhi scripts contrast`).
- **Design Tokens**: Validate `DESIGN.md` against WCAG 2.2 AA contrast via `uv run --with "buddhi-ai[MCP]" python .agents/skills/design-md/scripts/detect_design_md.py --lint`.
- **Agents Spec**: Check agents reference via `uv run --with "buddhi-ai[MCP]" python .agents/skills/agents-md/scripts/detect_agents_md.py --diff`.

## Non-Negotiable Engineering Principles

1. **9-Course Sequential Learning Path & Grounding**:
   The curriculum forms a single connected learning path starting from Python:
   `00 python` → `01 ai-for-beginners` → `02 data-science-for-beginners` → `03 ml-for-beginners` → `04 generative-ai-for-beginners` → `05 mcp-for-beginners` → `06 ai-agents-for-beginners` → `07 harness-engineering` → `08 edge-ai-for-beginners`.
   - Ground Python lessons in `/docs` and Courses 01–08 in their respective `.ref/` repositories (see `.agents/memory/conventions/ai-engineering-8-course-manifest.md`).
   - Include full, detailed conceptual and technical content from each reference lesson.
   - **Never mention `.ref/` or upstream reference repositories in lesson prose.** All upstream credits and GitHub links belong exclusively in `ACKNOWLEDGEMENTS.md`.
2. **Game-First + Colab Deep-Dive Content Contract**:
   - Every lesson page (`/learn/<track>/<slug>`) is a **full-screen interactive game player** powered by the Game-Anything harness (`.agents/skills/ga-*` + `.agents/skills/bl-academy-game/SKILL.md`).
   - Author and verify games in `games/<course_folder>/<lesson_slug>/` with English-only `i18n`, `claims.knowledge: true`, and `claims.agents: false` (opt-in RL for RL lessons), then sync to `public/games/` via `pnpm games:sync`.
   - Lesson `.mdx` files in `/src/content/lessons/<course_name>/` serve as lightweight game/lesson manifests validated against `src/content.config.ts` (`title`, `track`, `category`, `order`, `difficulty`, `xp`, `description`, `topic`, `prerequisites`, `game`).
   - Long-form conceptual explainers, KaTeX math formulas, runnable Python code, and self-checks live in the companion **Google Colab notebook** at `./notebook/<course_folder>/<lesson_slug>.ipynb`, linked directly from the Theater Player HUD and Victory Overlay.
   - Winning a game (`ga:win` postMessage) marks the lesson complete, awards full lesson XP, and persists best score, star rating (1–3), and last-5-run history in IndexedDB (`bl_academy_db`).
3. **Open-Source Colab Free Tier & Google AI Studio Free Tier Stack**:
   - **No Proprietary Microsoft Foundry / Azure Dependencies**: Where reference material uses Microsoft Foundry, Azure AI, or similar non-Google cloud services, replace them with open-source frameworks runnable on **Google Colab Free Tier** (CPU or T4 GPU).
   - **LLM / Cloud Model Calls**: Use **Google AI Studio Free Tier** (`GEMINI_API_KEY` via `google-genai` SDK) and include a step-by-step guide on obtaining and configuring the free API key.
   - **Google Colab Notebooks**: Place companion notebooks in `./notebook/<course_name>/<lesson_slug>.ipynb` and link them in lessons with `<ColabButton course="<course_name>" notebook="<lesson_slug>.ipynb" runtime="..." />` ("Open with Google Colab" pointing to the GitHub blob URL).
4. **Zero-Backend Browser Execution**:
   Maintain clean separation between static layout (`/src/components/static`) and hydrated islands (`/src/components/islands`). In-browser Python execution runs purely client-side via Pyodide v0.26+ in a Web Worker (`/src/workers/pyodide.worker.ts`) with a hard 5-second timeout. Never introduce Node/server-side execution sandboxes.
5. **Theme & Contrast Integrity**:
   Support Light and Dark mode with `#A7452A` as primary color (using `#E07A5F` in dark mode). Maintain WCAG 2.2 AA contrast compliance across all states.
6. **Layout Stability (AdSense & CLS)**:
   All advertisement slots must use explicit, fixed-height reserved containers to prevent Cumulative Layout Shift (CLS).

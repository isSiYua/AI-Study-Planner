# AI Study Planner / Learning OS

A local-first learning dashboard for reusable study projects. PyTorch is included as the first demo template, but the app is designed for any topic: LLMs, agents, robotics, school courses, exam review, or uploaded learning materials.

## What the MVP Includes

- Create multiple learning projects.
- Start from a built-in 28-day PyTorch study template.
- Create a reusable project for any topic; non-template projects are created quickly, then AI planning runs from the project page.
- Let the app estimate a learning duration when you do not yet know how many days the topic needs.
- View day-by-day tasks, resources, reading tasks, video tasks, code tasks, checklist items, self-test questions, and deliverables.
- Save checklist progress and notes.
- Submit daily feedback: actual time, difficulty rating, completion percentage, and skipped/completed status.
- Rule-based next-day adjustment:
  - Low completion rolls unfinished checklist items into the next day.
  - High difficulty adds a review block.
  - Much higher actual time reduces the next day load.
  - Skipped days add a recovery block.
- SQLite persistence in `data/study-planner.db`.
- Local upload folder in `uploads/`.
- Learning material upload with original-file storage, Markdown transcript generation, optional LaTeX transcript download, and AI planning context from transcript excerpts.
- Server-side OpenAI-compatible AI provider abstraction.

## Tech Stack

- Next.js App Router
- TypeScript
- SQLite with `better-sqlite3`
- Tailwind CSS
- Server-side API routes
- OpenAI-compatible AI provider configured by environment variables

## Setup

```bash
pnpm install
cp .env.example .env.local
pnpm run dev
```

Then open:

```text
http://localhost:3000
```

## Daily Local Launch

On macOS, you can start the app by double-clicking:

```text
scripts/start-dev.command
```

The launcher will:

- enter this project folder,
- try to activate the `mineru` conda environment,
- skip startup if port 3000 is already running,
- open `http://localhost:3000`,
- run `pnpm run dev` when pnpm is available, otherwise fall back to `npm run dev`.

If your conda environment has a different name, set it before launching from a terminal:

```bash
export AI_STUDY_PLANNER_CONDA_ENV=your-env-name
scripts/start-dev.command
```

## AI Provider Configuration

The app expects an OpenAI-compatible chat completions API. DeepSeek, OpenAI, or a compatible local gateway can be used by changing environment variables.

```env
AI_API_BASE_URL=https://api.deepseek.com
AI_API_KEY=your-server-side-key
AI_MODEL_NAME=deepseek-v4-pro
```

Important: `AI_API_KEY` is only used server-side. You can configure it from the Settings page; the key is saved to local `.env.local` and is not displayed back in the browser.

AI-generated plans can be slow when the requested plan is long and detailed. Project creation is intentionally split into two steps: the project and placeholder days are saved immediately, then the project page starts the AI generation request and shows a planning status. If the browser is refreshed during AI generation, it will not resubmit the create-project form.

## Rolling Plan Generation

To avoid extremely long AI requests, the app generates detailed plans in rolling chunks:

- Creating or rewriting a project generates at least the first 7 detailed days.
- Remaining days stay inside the original project duration as "pending rolling generation" placeholders.
- A placeholder day shows a direct button to generate up to 7 detailed days starting from that day.
- This fills existing project days only. It does not automatically extend a 32-day project into more than 32 days.
- Completed days, notes, and feedback are preserved when using the future-plan generation button.

## Material Transcription

Uploaded materials are stored under `uploads/<projectId>/`. The app always tries to create a Markdown transcript that can be downloaded from the Materials page and used as AI planning context.

By default, PDFs use a lightweight text-extraction fallback and TXT/Markdown files are copied into transcript form. For high-quality PDF/PPTX/DOCX transcription with formulas, tables, OCR, and complex layouts, install [MinerU](https://github.com/opendatalab/MinerU) locally and set:

```env
MINERU_COMMAND=mineru -p {input} -o {outputDir}
MINERU_TIMEOUT_MS=600000
```

`{input}` is replaced with the uploaded file path and `{outputDir}` with the transcript output directory. The app will pick up the first `.md` and `.tex`/`.latex` file produced by the command. If MinerU fails or is not configured, the fallback Markdown transcript is still saved.

## Useful Commands

```bash
pnpm run dev
pnpm run lint
pnpm run build
```

## Project Structure

```text
app/                  Next.js pages and API routes
components/           Reusable UI components
lib/db/               SQLite schema and queries
lib/planner/          Templates and adaptive adjustment logic
lib/ai/               AI provider interface and OpenAI-compatible provider
lib/documents/        Document transcription, MinerU command integration, and PDF fallback
data/                 Local SQLite database
uploads/              Local uploaded materials
```

`npm run ...` also works if you prefer npm, but this repository includes a `pnpm-lock.yaml`. `pnpm run build` uses Next.js' webpack build path for stable local verification in sandboxed desktop environments.

## Current Limits

- Single local user; no login or cloud sync.
- PyTorch template is built in; other topics start with a temporary reusable placeholder plan and can be replaced by AI-generated day-by-day plans.
- PPTX/DOCX high-quality parsing requires configuring a local transcription tool such as MinerU.
- No vector database or RAG yet.
- AI can generate plans through the server-side provider interface, but the main MVP flow is template/rule based so it remains usable without paid API calls.

## Design Principle

The app is not a PyTorch-only todo list. It is a reusable learning system: project data, daily tasks, resources, materials, feedback, and AI provider code are all topic-agnostic so future templates can support LLMs, agents, robotics, school PDFs/PPTs, and exam preparation.

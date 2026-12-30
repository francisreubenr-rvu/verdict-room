<p align="center">
  <img src="docs/images/banner.webp" alt="The Verdict Room. Ask what to buy, see who was paid to say so, then read the verdict. Four sources are tagged organic, sponsored, affiliate and organic beside a dark verdict card." width="100%">
</p>

The Verdict Room is a research assistant for buying things. Ask it a question like "best noise-cancelling headphones under $300 for travel", and it reads the videos, threads and reviews for you, marks who was paid, and hands back a ranked verdict with its sources.

<p align="center">
  <img src="docs/images/pipeline.webp" alt="The five steps shown on the site: queued, searching, fetching, extracting and synthesizing." width="100%">
</p>

## What a report gives you

- **Ranked picks** for your budget and your use, with a final verdict.
- **Who got paid.** Every source is marked organic, sponsored or affiliate, with a confidence score.
- **The complaints** that keep coming up.
- **The evidence,** linked, plus a list of every page it tried, including the ones that failed.

## How it works

```mermaid
flowchart LR
    Q[Your question] --> S[Search<br/>YouTube, Reddit, the web]
    S --> F[Fetch<br/>transcripts, threads, pages]
    F --> E[Extract<br/>claims, sentiment, who paid]
    E --> V[Verdict<br/>ranked and sourced]
```

Each step hands over to the next one on the server, so a long search never holds up the page. A free account reads up to 15 sources per report and gets 10 reports a month; Pro reads up to 50.

## Run it

You need [Bun](https://bun.sh), a [Supabase](https://supabase.com) project with Google sign-in turned on, and keys for [Groq](https://console.groq.com) and [Jina](https://jina.ai).

```bash
git clone https://github.com/francisreubenr-rvu/verdict-room.git
cd verdict-room
bun install
cp .env.local.example .env.local   # then fill in your keys
bunx prisma generate
bunx prisma db push                # creates the tables in your Supabase project
bun dev
```

Open `http://localhost:3000`. The example file explains every key, and [docs/deploy.md](docs/deploy.md) lists the setup steps for Supabase, Vercel and Stripe. Reddit pages also need a [Browserbase](https://www.browserbase.com) key.

## Built with

| Part | Choice |
|---|---|
| App | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Data and sign-in | Supabase, through Prisma |
| Language model | Groq by default; Cerebras and NVIDIA also work |
| Search and reading | Jina, Browserbase, YouTube captions |
| Billing | Stripe |

## Files

```text
app/              pages and API routes
components/       interface parts; the shared set is in components/ui
lib/research/     search, fetching, extraction and report writing
lib/llm.ts        language model calls
prisma/           database schema
docs/             architecture plan, deployment steps, reviews and pictures
DESIGN.md         colours, type and the clay shadows
```

Verdicts are written by a language model from public reviews. Open the sources before you spend real money.

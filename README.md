# 5K Rubric Lab

The same 8:45 AM run scores 485 on Monday and 545 on Saturday. This lab shows why, one rule at a time.

I turned an AI-generated checklist for a beginner's 5K plan into 14 rules that two people can apply to the same plan. The lab lets you test those rules, compare them with the draft and score a plan by hand.

![Monday at 8:45 AM scores 485 of 545 because 15 minutes fall inside work hours. The same run on Saturday scores 545.](public/social-preview.png)

## What you can do

- **Test a run.** Drag it along a timeline, change the day or length, or load one of 11 edge cases. The score, the reason and the rule behind it update together.
- **Compare the rubrics.** Read the draft and the revision side by side. Open any rule for the runner's words, the gap in the draft and the evidence to look for.
- **Review a plan.** Decide each rule in slot A or B, note your evidence and step back through every change. The lab reports where two reviews agree and what each disagreement costs.
- **Take it with you.** Copy a link to a run, or download a slide (up to 3840 × 2160), the rubric as CSV or PDF, a review as JSON or a written report.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
```

```bash
npm run dev
```

## Check it

The browser tests need Chromium once:

```bash
npx playwright install chromium
```

Then lint, unit tests, build and browser tests run together:

```bash
npm run verify
```

| Check | Result |
| --- | --- |
| Supplied scoring tests, unchanged | 16 of 16 pass |
| Unit tests | 133 pass |
| Browser tests at 1440, 820 and 390 pixels | 109 pass, 5 skipped on screens they don't apply to |
| Types, lint, production build | Clean |
| Lighthouse, local production build | 98 or higher for performance on mobile and desktop. 100 for accessibility, best practices and SEO |

The browser tests run against the production build with its security headers. They cover keyboard and touch use, deep links, every download, accessibility scans, printing and what happens without JavaScript. They also check that notes never reach the link or browser storage, and that the page contacts no other server.

Not verified: Safari, Firefox, physical phones, a real screen reader and a live Vercel deployment.

## Deploy on Vercel

Import the repository in Vercel and deploy. `vercel.json` already holds the build command, output folder and headers. From a terminal instead:

```bash
npx vercel
```

```bash
npx vercel --prod
```

Link previews need the site's full address. Vercel provides its own; set `SITE_URL` (for example `https://example.com`) if you use another domain.

## Where things are

| Path | Contents |
| --- | --- |
| `kit/` | Supplied rubric, scenarios, scoring engine and tests. Every score comes from here. |
| `src/domain/` | Time, overlap, explanation and agreement logic, with tests |
| `src/state/` | Review history, share links and filters |
| `src/exports/` | Slides, CSV, JSON and reports |
| `src/features/` | The sections of the page |
| `e2e/` | Browser tests |

React is the only runtime dependency. There are no accounts, tracking or outside requests.

## Images

- `references/5K_Rubric_Cover.png` is the supplied cover, unchanged.
- `public/5k-rubric-sheet-2400x1600.png` is the finished rubric, drawn from the live page. After changing the rubric, run `npm run build` and then `npm run capture` to redraw it.

## Limits

The lab does not grade plans by itself. The score in the opening is an illustrative scenario, and the two example reviews are simulated. The 20-minute cap, overnight window and early 5K limit are my scoring choices, not training or medical advice.

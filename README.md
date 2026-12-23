# 5K Rubric Lab

The same 8:45 AM run scores 485 points on Monday and 545 on Saturday. This site shows why, one rule at a time, in words anyone can follow.

**[Open the site](https://rubrics.ericjokl.com)** in English, [中文](https://rubrics.ericjokl.com/zh/), [हिन्दी](https://rubrics.ericjokl.com/hi/) or [Español](https://rubrics.ericjokl.com/es/).

A rubric is a list of rules for giving points. An AI wrote one for a beginner's 5K plan. I rewrote it as 14 clear rules that two people can apply to the same plan.

![Monday at 8:45 AM scores 485 of 545 because 15 minutes fall inside work hours. The same run on Saturday scores 545.](public/social-preview.png)

## The five steps

1. **Try a run.** Drag it along a timeline, change its day or length, or load one of 11 tricky cases. The score, the reason and the rule behind it change together.
2. **Compare rubrics.** Read the AI's draft and my rewrite side by side. Open any rule for the runner's words, the gap in the draft and the evidence to look for.
3. **Review a plan.** Mark each rule for any 5K plan and note your evidence. The score adds itself up, and you can step back through every change.
4. **Check agreement.** See where two reviews agree and what each disagreement costs.
5. **What I learned.** Check the whole run, not just when it starts.

Copy a link to a run, or download a slide (up to 3840 × 2160), the rubric as CSV or PDF, a review as JSON or a written report. Downloads come in the language you are reading.

## Languages

English is the original. Chinese, Hindi and Spanish are translations, and each language has its own page. Changing the language keeps your run, your review and your place on the page.

Every word is in `src/i18n/`. `en.ts` comes first. `zh.ts`, `hi.ts` and `es.ts` follow its shape, so a missing line fails the build, and tests compare the numbers and clock times in every line with the English.

To correct a sentence, change it there. Then rebuild and redraw the images that contain it:

```bash
npm run build
```

```bash
npm run capture
```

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
| Unit tests | 160 of 160 pass |
| Browser tests at 1440, 820 and 390 pixels | 244 pass, 11 skipped on screens they don't apply to |
| Types, lint, production build | Clean |
| Lighthouse, local production build | Performance 100 on desktop, 93 to 100 on a simulated phone. Accessibility, best practices and SEO 100 on both. |

The browser tests run against the production build with its security headers. Layout, touch targets, accessibility scans, printing and downloads are checked in all four languages. Other tests cover the keyboard, shared links, the page without JavaScript and the page after a browser has translated it. They also check that notes never reach the link or browser storage, and that the page contacts no other server.

Not verified: Safari, Firefox, physical phones and a real screen reader. No native speaker has reviewed the translations yet.

## Publish it

Vercel builds the live site from the `main` branch, so every push to `main` goes live. `vercel.json` holds the build command, output folder and headers.

Link previews and search tags need the site's full address. Vercel provides its own. Set `SITE_URL` (for example `https://example.com`) to build for another host.

## Where things are

| Path | Contents |
| --- | --- |
| `kit/` | Supplied rubric, scenarios, scoring engine and tests. Every score comes from here. |
| `src/domain/` | Time, overlap, explanation and agreement logic, with tests |
| `src/i18n/` | Every word on the site, in four languages |
| `src/features/` | The sections of the page, one folder each |
| `src/ui/` | Shared pieces such as buttons, dialogs and step headings |
| `src/state/` | Review history, share links and filters |
| `src/exports/` | Slides, CSV, JSON and reports |
| `e2e/` | Browser tests |

React is the only runtime dependency. There are no accounts, tracking or outside requests.

## Images and fonts

- `references/5K_Rubric_Cover.png` is the supplied cover, unchanged.
- `public/` holds the one-page rubric and the link preview in each language. `npm run capture` draws both from the finished site.
- Space Grotesk, DM Sans, DM Mono and Poppins are open fonts. Their licenses are in `src/assets/fonts/`.

## Limits

The site does not grade plans by itself. The runs in step 1 are made up, and so are the two example reviews. The 20-minute cap, overnight window and early 5K limit are my scoring choices, not training or medical advice.

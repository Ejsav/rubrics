# Build 5K Rubric Lab for Handshake Showcase

Act as a product engineer and AI evaluation specialist. Implement the working portfolio project in this folder. Read this brief once, build the experience, run the tests and return the result. Make routine design choices yourself. Keep the work efficient. Do not stop with a proposal.

## What a recruiter should understand in 15 seconds

The same 8:45 AM run earns different scores on Monday and Saturday. The user can change the day, see the exact overlap on a timeline and trace the score back to the runner’s request. The project shows how I revised an AI-generated checklist, made judgments explicit and turned vague requirements into reproducible checks.

## Use the supplied materials

- Read kit/rubric.json. It contains the original prompt, all 12 original AI-generated criteria, 14 revised rules, categories, weights, rationales and the source of each rule. Preserve wording, order, score semantics and numerical values. Derive counts, tables and totals from this data. A null draft is an added penalty.
- Inspect references/5K_Rubric_Before_and_After.png for design direction and references/5K_Rubric_Cover.png for the finished rubric. Rebuild the content as accessible, selectable HTML. A screenshot may be offered as a download. The working UI must be native components.
- Reuse kit/scoring.ts directly. It contains pure typed functions for evaluate, overlaps, demo and compare. Use kit/scenarios.json for repeatable examples. Its expected field is for tests only. Calculate every score at runtime. Keep the supplied tests green.
- Read and preserve any existing repository instructions and unrelated work. For a fresh folder initialize Vite, React and TypeScript in place without erasing kit or references. If there is already a working React or Next.js app, use it. Use the existing package manager. Keep the core client-side and dependency-light. No accounts, paid APIs, LLM calls, tracking or database.

## Art direction

Aim for an editorial sports publication with the precision of a software test report. Use the supplied deep green #092D2D, warm white, dark ink #112B33, pale sage #EDF5F1, lime #C3F566 on dark backgrounds, and restrained brick red #A52D24 for deductions. Use bold geometric headings, clear sans-serif body type and tabular digits. Draw a fine SVG track curve as the masthead signature. Keep it decorative and out of the reading order.

Use a short masthead, clear typography, quiet dividers, breathing room and one deliberate interactive focal point. Avoid a wall of cards, generic SaaS copy, fake counters, glass effects and unnecessary animation. Keep the title and primary controls visible on the first laptop screen. Design phone layouts intentionally. Use readable stacked rows instead of shrinking tables. Keep touch targets at least 44px, give all interactive elements clear keyboard focus and respect reduced motion.

## The experience

### 1. Open on a working example

Title the app “5K Rubric Lab”. Use “What changes when a run starts at 8:45 AM?” as the opening question. Add a one-sentence explanation of the revised rubric and visible anchor links to Compare rubrics and Review a plan. Reaching the before-and-after comparison should take one click.

Start on the weekday example, with a prominent Monday / Saturday control. Show the training interval on a horizontal time scale with the work window shaded. Zoom into the relevant time range so a 15-minute conflict is obvious. Mark the overlap with a pattern and precise text. Allow changing the day, local start time and duration, with an independent toggle for an early 5K elsewhere in the sample plan. Supply presets for overnight and both penalties. Handle midnight and show the next day when applicable.

Monday 8:45 to 9:15 AM overlaps work by 15 minutes. The score is 485 of 545. Saturday at the same time restores the 60 available points, yielding 545. A missed positive criterion contributes zero. An explicit penalty subtracts points. Show the reason in plain English alongside the active rule ID and a link to the relevant comparison row. Animate only the affected figures, briefly. Do not fabricate a score for the unweighted draft.

Label this “Illustrative scenario”. Make it clear that all unrelated criteria are assumed to pass. Only rules 09, 13 and 14 change automatically. Manual reviews must remain independent. Treat all times as local, with Monday indexed as 0. Prevent invalid input from creating a stale or misleading score. Include buttons to restore the initial demo and copy a shareable URL that recreates only the validated demo settings. Support direct opening of that URL on a static deployment.

### 2. Make the revision inspectable

Show the full original prompt in a disclosure. Provide Original, Side by side and Revised views, defaulting to Side by side. Use a real comparison table on desktop with aligned rows and sticky headings. On mobile pair each original criterion with its revision. Keep all 14 rules discoverable without requiring a filter. Add filters for prompt requirements, reviewer judgments and penalties. Display the number of matches. Filtering changes what is visible only.

Expand any row to reveal its scoring rationale, category, original prompt excerpt and a concise example of evidence a reviewer would need. Only quote text that actually occurs in the supplied prompt. Clearly explain how reviewer-defined thresholds go beyond the prompt. For example, the runner specified a long break from cardio. The 20-minute limit is a judgment used for this exercise. Present the training assumptions as illustrative rubric choices. Do not claim medical authority or official platform endorsement.

### 3. Provide a usable reviewer workspace

Start a fresh manual review with all rows unreviewed. Show the revised criteria and allow one status per criterion. Positive rows use Met, Missed or Unreviewed. Negative rows use Triggered, Clear or Unreviewed. Add an optional short evidence note per row. Render notes as plain text. Use evaluate for earned points, deductions, net, coverage and remaining possible score range. An unfinished review must read “Provisional”. Never label a low-coverage score final.

Provide two independent local review slots A and B with a clear switcher. When both contain reviewed items, compare only the rows both have assessed. Display agreement as a fraction of shared decisions, the IDs of disagreements, each side’s evidence and the point impact. If none overlap, show “No shared decisions yet”. Offer a sample disagreement in a clearly separate demo state without overwriting real edits. Do not represent simulated reviews as real reviewer performance.

Keep notes in memory by default. Provide a clean reset for the selected review, with a confirmation if edits would be lost. Support downloads of the rubric as CSV and a review as JSON, and a clean print stylesheet for saving the comparison as PDF. Never put notes in a share URL. Escape CSV fields correctly. Do not collect names, addresses or contact information.

### 4. Close with one lesson

Include a short visible “What I learned” section in my voice.

“A start time can look right even when the workout runs into work. I learned to check the whole time slot and score that separately from whether the plan listed a start time. That makes it easier to point to the exact reason a plan lost points.”

Include a compact methodology note identifying the original checklist as AI-generated, the revised scoring choices as part of the exercise and the demo scores as deterministic. No invented clients, badges, team members, accuracy claims or personal data. Avoid implying that this tool grades arbitrary model responses automatically.

## Quality and handoff

Run the existing tests with node --experimental-strip-types --test kit/scoring.test.mjs on a compatible Node runtime. Keep all 16 tests. Check the production build, types and lint. Use available browser testing to verify keyboard operation, accessible labels, mobile at 390px, desktop at 1440px, no page-level horizontal overflow, filters, deep links, score transitions, exports and reset. Test that changing 8:30 AM for 30 minutes to 31 minutes costs the weekday work credit. Confirm no duplicate penalties and no note leakage. If a tool is unavailable, state exactly what remains unverified.

Add a distraction-free print or capture view containing the finished 14 rules with weights and basis. If browser capture is available, export an actual 2400 × 1600 PNG of that view. Ensure the last row is visible and legible. Leave the supplied cover unchanged as a fallback. Include title, description, favicon and social preview metadata using local assets. Use the existing cover for social preview if needed. Keep the package suitable for a static deployment.

Finish with a short README, the commands to run locally and deploy on Vercel, the verified test summary and the path to the cover. Do not deploy, change DNS, publish to Handshake, push commits or connect external services without my separate instruction. No placeholder buttons. Keep explanations short and finish the working product.

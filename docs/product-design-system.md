# SkillPath AI product design system

2026-12-04 implementation. The December4 audit research remains the design basis: Apple materials, Linear workflow concepts, Stripe focused task views, Notion contextual guidance, Vercel interaction guidelines, Pluralsight path/assessment purpose, NN/g critique of vague AI prototyping and W3C contrast/target criteria. Public references, not authenticated product inspections, are recorded in `audits/2026-12-04/AUDIT.md`.

## Tokens and action ownership

`client/src/index.css` owns the brand/semantic tokens. Primary #4A70A9; secondary #8FABD4; warm background #EFECE3; surface #FFFFFF; neutral #D5D9DC; accent #FF7849. Orange complements blue and marks the goal-search or next learning action, not every icon or chart. Existing authentic technology and semantic colors remain.

Accent foreground #17202A on default #FF7849 measures6.29:1; hover #F06435 measures5.15:1. Pressed uses accessibility-adjusted #E46335 instead of the suggested shade that failed normal-text contrast. Dark-mode accent text is adapted separately. These are computed token-pair checks, not a claim of complete rendered contrast/accessibility conformance.

`styles/Controls.css` is the single owner of generic primary/accent/secondary/outline/ghost/destructive action foreground and background; `styles/ProductSystem.css` owns educational composition. Low-specificity prose-link styles no longer recolor custom dashboard actions. Focus rings, disabled and pressed states are explicit. Brand shades are not semantic warning/error substitutes.

## Purpose-specific composition

- Public: actual ordered curriculum preview and assess-first explanation; truthful availability, explicit card-free trial and monthly Stripe Test Mode disclosures.
- Student overview: compact goal/evidence context and one next step; no invented streaks or generic metric wall.
- Roadmap: real outcome sequence, prerequisite context, shared Map/List states, reasons and optional/remedial learning.
- Assessment: question, timer, answer state and clear server deadline policy; result explains evidence and next action.
- Lesson: video-first surface and side tutor, optional transcript, safe code blocks, save/retry state.
- Instructor: preserve operational rows, tables, filters and focused editors; show persistent generation failures/retry.
- Admin: required-outcome readiness and explicit responsibility; preserve real analytics rather than decorative totals.
- Idea workspace: explicit prefilled revision and separate human/AI feedback, with honest paused-AI state.

## Restraint and accessibility

Standalone Font Awesome remains the default. No new emoji icons, decorative icon backgrounds, stock illustrations, gradient washes or simulated learning statistics. Authentication decoration is restrained: opaque form surface, no ambient glow, no repeated benefit-icon tile. Functional controls, avatars and grouped task surfaces retain justified structure. Glass stays selective for navigation and overlays rather than long educational text.

Student mobile navigation now uses an explicit menu with aria-controls/expanded and Escape/focus return. Tables scroll inside their container; text, filters and status names convey meaning without color. Responsive rules target narrow layouts and existing reduced-motion behavior remains. An actual keyboard/screen-reader/200%-zoom/device pass is still pending owner UI review; no browser was used in this implementation.

## Global color correction — 2026-12-05

The approved warm background is restored. Independent light/dark values replace the circular primary/secondary references. Surface and text aliases now resolve to the same opaque semantic pairs. Generated `paint-*` aliases were removed from all30 stylesheets. Native form boundaries have a separate control-border token; semantic errors, successes and warnings adapt with the theme. Destructive buttons use a solid danger background and dedicated inverse foreground, so dark-mode error text is not reused as a pale button background under white text.

Public menus, mobile drawers and search panels follow the selected theme while the navy header/footer retain their intended inverse colors. Roadmap map/list share the current theme; media retains a dedicated dark playback surface. Authentication surfaces remain readable and opaque; decorative color bleed is disabled. Feature CSS no longer owns global body styles or generic action variants. The theme applies before React's first committed paint.

`npm run check:theme` checks duplicate/circular/undefined root tokens, all stylesheet references and29 contrast pairs in each theme. The lowest tested text ratio is4.81:1; native control borders pass3:1. This is a source/token check and does not claim every rendered combination passes. Lint and production compilation are checked separately. No browser was opened; visual review remains with the owner as requested.

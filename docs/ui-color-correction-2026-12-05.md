use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Bus\Queueable;
# Shared UI color correction

Correct checkout: `C:/xampp/htdocs/skill_path_ai`. Date: 2026-12-05, Asia/Amman.

## Causes corrected

- A dark-mode primary/secondary reference cycle invalidated both variables.
- Two conflicting surface definitions and divergent legacy aliases produced mixed transparent/opaque colors.
- PHP imports in the global stylesheet prevented CSS compilation; they were removed.
- Generic actions had multiple style owners; page-level colors could override foreground/background pairs.
- Dropdowns and mobile/search dialogs were fixed to light colors while the rest of the app switched themes.
- Error/success/upload states and the roadmap had hardcoded colors that bypassed the selected theme.
- Undefined legacy dashboard text and progress-width tokens had no usable fallback.

## Implementation

`client/src/index.css` owns the approved brand palette, independent light/dark values, semantic surfaces, text, controls and statuses. `styles/Controls.css` owns action variants, explicit text/background pairs and focus/disabled/pressed behavior. Layout and feature files retain their own composition. Brand blue, secondary blue and the selective orange accent are preserved; warm background is#EFECE3. Existing student, instructor, admin, public, authentication and billing screens consume these shared values.

Changes include current-theme public menus and dialogs, readable field borders, opaque auth surfaces, consistent upload/error/success states, themed roadmap branches and dedicated media colors. The legacy color-number indirection has been removed. No business flow was redesigned or replaced with static demo content.

## Verification

Run `npm run check:theme`, `npm run lint` and `npm run build` from client. Theme checks resolve170 tokens in each mode, validate29 foreground/background pairs per mode, inspect all30 CSS files for undefined references, and reject retired paint aliases or PHP imports. The lowest tested text pair is4.81:1; control borders pass3:1. Build/lint results are recorded under `billing/verification/` alongside the remaining implementation checks.

No browser preview or screenshot was made, following the owner's instruction. Token/source checks cannot certify visual layout, real keyboard navigation or every rendered contrast combination. The owner can now review both themes and provide page-specific notes.

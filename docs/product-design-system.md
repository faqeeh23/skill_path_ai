# SkillPath AI product design system

Updated December 5, 2026 (Asia/Amman). The owner approved the supplied black/orange education reference as the site-wide visual direction, retaining light and dark modes.

## Identity and tokens

`client/src/index.css` owns the shared palette. Orange #FF5100 is the main action color, with #111111 foreground; hover #F04B00 and pressed #E04600 preserve readable text. Light surfaces use #F6F5F1, #FFFFFF and #EEEDE8 with #171715 text and #62615D secondary text. Dark surfaces use #101010, #191918 and #252421 with #F5F4EF text and #BDBAB2 secondary text.

Links use dark orange #B73500 in light mode and #FF9469 in dark mode. The public header/footer and instructor/student sidebar use the inverse black palette. Admin surfaces follow the selected theme. Success, error, warning and authentic technology marks retain their meanings. Colored feature accents use orange while neutral surfaces keep the reference's restrained structure.

Shared radii are 2/4/6/8px; panels and controls use compact corners rather than the previous rounded glass treatment. Circles, avatar shapes and status pills retain their functional shapes. `styles/Controls.css` owns generic action variants; features retain responsibility for their layout. Both themes use opaque educational surfaces, visible form boundaries, keyboard focus and existing reduced-motion behavior.

## Logo

`components/ui/BrandLogo` applies a CSS mask to the original transparent logo silhouette: the symbol and AI are orange; the wordmark is dark on light surfaces and white on inverse/dark surfaces. The mark's shape remains unchanged. Navbar, footer, authentication and all workspace roles share this component. The logo responds through CSS without theme observers or duplicate image requests. A matching orange/black vector favicon replaces the broken previous favicon reference.

## Composition

The landing hero follows the reference's divided layout, orange focal panel and oversized name, using the actual catalog and honest loading/error states. Student, instructor and admin workflows keep their existing content, ownership rules and operational layouts. Theme changes do not alter learning evidence, enrollment, content readiness or subscriptions.

## Verification

`npm run check:theme` resolves 177 tokens per theme and checks 38 contrast pairs per theme, with a lowest tested text ratio of 4.54:1. It checks all 40 stylesheets for undefined references and invalid PHP imports. These measurements cover specified token pairs, not every rendered combination or a complete accessibility certification.

Browser review covered the home page and pricing in both modes at desktop size, login in both modes, registration and the mobile navigation in both modes, the path catalog on mobile, and the dark path detail/roadmap. Checked desktop width1440 and mobile width390; inspected pages had no horizontal document overflow. Browser findings fixed: collapsed authentication logo, blue browser-autofill backgrounds, missing input boundaries and dropdown borders. Theme choice persists and the browser theme-color follows it.

The subsequent signed-in admin review covered all 13 sidebar destinations and four curriculum subsections in both modes, the account editor without saving, and the mobile sidebar. The remaining navy admin-specific aliases, blue focus ring and scrollbar were replaced with shared inverse tokens. Admin logos use the inverse wordmark in both modes. Text checks on inspected admin pages found no contrast issues or horizontal document overflow; this is not a certification of every possible modal or data state. No account records were edited.

The reference layout now extends through the entire landing page: connected black grid sections, curriculum tiles, one orange feature panel, process steps and an orange footer invitation. Express's monochrome icon is adapted for inverse surfaces. The landing page retains the divided editorial composition while its hero, technology selector, curriculum, feature grid, journey, public navigation and footer follow the selected light/dark palette. Orange focal panels remain consistent in both themes.

Pricing now has its own scoped stylesheet, live API-backed plan amounts/limits, a divided plan comparison, explicit test-payment messaging, content-readiness guidance and native expandable FAQs. Trial activation, renewal and cancellation policies are unchanged. Staff links return to their role's workspace rather than sending an admin/instructor into student billing. Browser review covered desktop and mobile pricing in both modes, anchor navigation and FAQ expansion; no purchase or billing mutation was performed.

The path-detail header now has balanced columns with a shared facts/action footer. This removes the excessive empty space beside and below the small availability panel. Desktop and mobile layouts were reviewed in both modes. The roadmap terminal uses the primary action foreground/background pair for readability.

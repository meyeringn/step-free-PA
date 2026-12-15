# Accessibility statement

Step-Free PA is built for Disabled people first. Our target is **WCAG 2.2 Level AA**.

## Target

- Works with screen readers, keyboard only, switch access, voice control and zoom up to 400%.
- Body text meets 4.5:1 contrast, and the bar colors meet 3:1. Color is never the only signal: every bar is repeated in text ("Says yes: 9,876 (75%)"), "doesn't say" has a striped pattern, and each check has a written badge.
- Controls are at least 44px tall. Every link meets the 24px target minimum.
- Plain language and short sentences. Spanish throughout.
- The search announces how many agencies match after you pause typing, so screen readers aren't flooded.
- No time limits, no motion that plays on its own, and `prefers-reduced-motion` is respected.
- Works without the fonts loading, and prints cleanly.

## How it's tested

- **Automated, on every change:** axe-core checks the page in English and Spanish, and a linked agency, against WCAG 2.0, 2.1 and 2.2 A and AA rules at phone (375px) and desktop (1280px) widths. Any failure blocks the change. [See the latest results](https://github.com/meyeringn/step-free-PA/actions/workflows/accessibility.yml).
- **Automated, on every change:** tests check the color pairs for contrast, that both languages have every string, and that the page uses no `alert()` or `innerHTML`.
- **By hand, before release:** keyboard-only walkthrough, 200% zoom, 375px and 1280px widths, and the Spanish version.

Automated tools catch only some barriers. Disabled people still need to test, and we'd welcome your help.

## Known issues

| Issue | Who it affects | Plan |
|---|---|---|
| Not yet tested with a full screen reader session (NVDA, JAWS, VoiceOver, TalkBack) | Blind and low-vision users | Recruit testers in early 2027 |
| The list of 33 agency cards is long on a phone | Keyboard, switch and screen reader users | Use the search box or the "Every agency" heading to jump; a shorter view is planned |
| Feed files and agency websites we link to may not be accessible | Everyone | We report barriers we find to those agencies |

## Report a barrier

[Open an access barrier report](https://github.com/meyeringn/step-free-PA/issues/new?template=access-barrier.yml), or email meyeringn@gmail.com with "Access barrier" in the subject. You don't need to know any technical words. Access barriers are fixed first.

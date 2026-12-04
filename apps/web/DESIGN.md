# Design

Follows the workbenches results-dashboard (`results-dashboard/DESIGN.md`). Light only, no dark mode.

- Tokens live in `src/styles.css` under `:root`: ink `#0a0a0c`, body `#2f323a`, mute `#5b606b`, hairline `#e4e5e9`, canvas `#fff`, canvas-soft `#f5f5f7`, violet `#7f56d9` (tint `#f1ecfc`, border `#d9ccf7`, deep `#5b3bb0`), success `#15803d`/`#dcfce7`, error `#b91c1c`/`#fee2e2`.
- Inter for text (600 titles, `-0.04em` tracking), JetBrains Mono for labels, numbers and versions, both through `@fontsource-variable`. Body 16px, nothing under 12px.
- Cards are canvas-soft with a 1px hairline and a 12px radius; chips and buttons use 6px. No shadows. Interactive targets are at least 44px tall; focus shows a 3px violet outline.
- Issue types map to tones: Bug is error (red), Improvement is violet, Proposal is success (green). The tone marks the card edge and the bar fill; counts and labels carry the meaning too, so nothing depends on colour.
- Charts: counts are CSS bars. Only the weekly time series uses Recharts. Opened is a solid violet line and closed a dashed mute line, so the two read apart without colour.
- Errors are shown per panel in the error tone with `role="alert"`.

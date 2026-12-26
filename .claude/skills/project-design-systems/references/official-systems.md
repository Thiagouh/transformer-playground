# Official design system selection

Sources reviewed 2026-12-25. Reference only the selected docs and relevant component pages; values below are starting points, not universal requirements.

| Surface | Primary references | Useful principle |
|---|---|---|
| Apple/native or Apple-centric experience | [Apple HIG: Layout](https://developer.apple.com/design/human-interface-guidelines/layout) | Device-specific safe areas, hierarchy, window resizing and Dynamic Type. Favor native components/behaviors. |
| Android, phone/tablet or adaptive web | [Material Design 3: canonical layouts](https://m3.material.io/foundations/layout/canonical-layouts), [Desktop](https://m3.material.io/foundations/desktop) | Adapt by window size and input modality; single/multi-pane structures and navigation change when space changes. |
| Productivity/desktop | [Microsoft Fluent 2: Layout](https://fluent2.microsoft.design/layout) | Four-pixel base spacing scale, grouping and hierarchy, predictable component sizing; documented icon exceptions. |
| Data-rich enterprise and dashboards | [IBM Carbon: Spacing](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview) | Intentional spacing scale with small detail increments and wider section separation. |
| Multi-screen collaboration/workflow | [Atlassian: Spacing](https://atlassian.design/foundations/spacing) | Semantic spacing tokens on a base eight-pixel unit with documented fractional steps; consistent layouts. |
| Admin/B2B SaaS | [Ant Design: Layout](https://ant.design/docs/spec/layout/), [Grid](https://ant.design/components/grid/) | Stable adaptable panel structure, grid and data-dense controls; use documented 24-column grid when appropriate. |

Design-system selection example: an existing Central IPTV dashboard with its own tokens should keep its identity. Fill gaps in dense table states and admin layouts using Carbon or Ant guidance only; a TV player must additionally prioritize spatial remote focus, contrast, overscan/safe regions and large-distance readability rather than treating it as a mobile dashboard. Use a different system for a consumer mobile application if that is the product goal.

Origin of approach: [Jackmudr's post](https://x.com/Jackmudr/status/2136139188940710142), integrated as original concise workflow from official sources, not a verbatim copy of the post or documentation.

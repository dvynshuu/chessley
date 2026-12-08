# Chessley Design Principles (Chess.com Theme)

These design principles apply across the Chessley codebase to maintain a cohesive Chess.com Game Review and Analysis experience.

## 1. Surface & Color Discipline
1. **Warm Charcoal Surfaces**: Use `#302e2b` for the main board stage, `#262421` for the left navigation rail, right sidebar, and modals, `#21201d` for headers/footers/insets, and `#363431` / `#484541` for interactive controls and active move highlights.
2. **Signature Green Actions**: Primary CTAs use `#81b64c` (hover `#95c65f`) with a tactile 3D bottom lip (`0 4px 0 #45753c`).
3. **Zero Neon Glows or Blur Sprawl**: Rely on crisp solid surfaces, flat shadows, and clean borders (`#1b1a17`, `#3c3a37`).
4. **High-Contrast Text**: `#ffffff` for primary headings and active moves, `#dad8d6` / `#c3c2c0` for notation and descriptions, `#9e9c99` for secondary labels.
5. **Tabular Alignment**: Numeric evaluations, accuracy percentages, depths, nodes, and move numbers use `tabular-nums`.

## 2. Design System Reference
See [`.agents/skills/design-system/SKILL.md`](../skills/design-system/SKILL.md) for the full Chess.com token and layout specification.

---
name: visao-apple-interface
description: Design and refine the Visao Sistemica appointment platform with Apple's interaction principles translated into a calm, accessible web product. Use for page design, navigation, calendar interactions, dialogs, theme behavior, responsive layouts, and motion.
---

# Visao Apple Interface

Use this skill when changing the user-facing experience in this project. The source inspiration is [Apple Design](https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md), especially its synthesis of Apple's fluid-interface talks and design principles. Apply those ideas to this clinic product; do not copy the source skill verbatim.

## Product character

- Make the clinic feel calm, discreet, and dependable. Patients are booking psychological care, so use reassuring clarity instead of urgency, gamification, or sales language.
- Keep the Visao Sistemica logo and name recognizable. Use the supplied asset at `public/branding/visao-sistemica-logo.png` without cropping or recoloring the mark.
- Use PT-BR as the initial language and provide complete EN-US translations for every new control, state, validation message, and empty state.
- Support both light and dark themes. Preserve the user's choice across refreshes and keep text contrast readable in both.

## Interaction principles

- Give immediate feedback on press, focus, save, error, and completion. Never leave a successful action visually ambiguous.
- Keep navigation and common actions visible. Every page should make its title, current location, primary action, and way back obvious.
- Make controls behave alike throughout the application. Event cards open appointment details; destructive actions ask for confirmation; closing a dialog returns focus to its trigger.
- Prefer direct manipulation only when it is complete and predictable. Dragging or resizing an appointment must persist through a server action and visibly recover if it fails.
- Use restrained, interruptible transitions for sheets and dialogs. Motion should clarify direction and hierarchy, not delay a task.
- Respect `prefers-reduced-motion` and keyboard navigation. Use semantic controls, visible focus, labelled inputs, and dialogs with an accessible title and Escape behavior.

## Visual system

- Compose screens around a clear focal area and useful information density. Do not put a full calendar inside a narrow summary column.
- Use spacing and type to establish hierarchy before adding cards, borders, gradients, or blur.
- Keep appointment status, appointment type, and availability visually distinct. Do not rely on color alone to communicate status.
- Calendar event content must fit the event's actual duration and column width. Use compact labels for short appointments and never let content spill over adjacent days.
- On small screens, replace dense multi-column time grids with an agenda or a controlled horizontal scroll that preserves readable touch targets.
- Use translucent materials only for floating chrome. Keep primary reading surfaces sufficiently opaque for legibility.
- Build with the shared tokens and primitives: color utilities (`bg-surface`, `bg-raised`, `text-muted`, `border-line`, `bg-primary`, `text-accent`) map to the variables in `src/app/globals.css`; reuse `PageHeader`, `Card`, `StatStrip`, `StatusBadge`, `Field`, `Notice`, `EmptyState`, `Segmented`, `Dialog` and `Toast` from `src/components/ui`.
- Type: Lexend for headings and figures, Source Sans 3 for interface text, tabular numbers for times and money. Sentence case everywhere; no all-caps eyebrow labels.
- Radii follow hierarchy (panels 12px, controls 8px, pills full). Borders separate surfaces; shadows are only for floating layers (dialogs, menus, toasts).
- The sign-in ring is the one decorative motion moment. Elsewhere, motion only answers an action.

## Before delivery

- Inspect the target page at desktop and mobile widths.
- Exercise the primary path with mouse and keyboard, including dialog close, loading, success, and error states.
- Check both themes, PT-BR and EN-US, reduced motion, and browser console output.
- Do not claim data is saved until the Supabase action succeeds. Never show fabricated appointments as real account data.

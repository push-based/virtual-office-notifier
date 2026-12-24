# design-system

The Console's UI package: standalone Angular components, and the design tokens and CSS that give them their look. It ships TypeScript source, and the Console's Vite build compiles it with the page.

```ts
import { Component, inject } from "@angular/core";
import { PbButton, PbCard, PbEyebrow, PbNoticeRegion } from "design-system";

@Component({
  selector: "app-example",
  imports: [PbButton, PbCard, PbEyebrow, PbNoticeRegion],
  template: `
    <pb-card>
      <p pbEyebrow>Recording</p>
      <button pbButton type="button" variant="ghost" (click)="store.pause()">Pause</button>
      <pb-notice-region [notice]="store.notice()" />
    </pb-card>
  `,
})
export class Example {
  protected readonly store = inject(ExampleStore);
}
```

A component that only styles one native element is an attribute on that element, like `button[pbButton]` or `p[pbEyebrow]`, so the element keeps its own behaviour and attributes. Everything else is an element of its own, like `pb-card`.

## CSS

Each component carries its own styles, which don't reach outside it. The package also exports the stylesheets the whole page shares:

| File            | What it holds                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `tokens.css`    | The design tokens (colours, spacing, radii, shadows, fonts) as custom properties, and the text styles. |
| `base.css`      | The page-wide defaults: border-box sizing, no margin on the page, and the body's font and colours.     |
| `utilities.css` | Layout and text utilities for the page's own elements.                                                 |
| `styles.css`    | The Geist fonts, then the three files above, in that order.                                            |

The page imports `styles.css` once, at the top of [`apps/console/src/styles.css`](../../apps/console/src/styles.css):

```css
@import "design-system/styles.css";
```

The utilities are global class names, so a component mustn't use one of them for something else:

- the text styles, like `text-body`, `text-body-sm`, `text-caption` and `text-section-title`, and `text-tabular` for numbers that line up;
- `sr-only`, for text only screen readers read;
- `stack-2`, a column with a small gap;
- `align-start`, which keeps an item at the start of a flex column instead of stretching it;
- `small-heading`, a bold heading-coloured line, and `muted`, muted text inside one.

## Components

| Component         | Selector            | What it renders                                                                                              |
| ----------------- | ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `PbAvatar`        | `pb-avatar`         | A person's picture, or their initials when there's none.                                                     |
| `PbBadge`         | `pb-badge`          | A small coloured label for a state, like Running or Finished.                                                |
| `PbBarList`       | `pb-bar-list`       | A labelled list of values, each with a bar sized against the largest.                                        |
| `PbButton`        | `button[pbButton]`  | A button in the primary, ghost or tertiary style. `disabled` keeps it focusable and ignores clicks.          |
| `PbCard`          | `pb-card`           | The bordered panel the page's sections sit in.                                                               |
| `PbCheckbox`      | `pb-checkbox`       | A native checkbox with its visible label. What's inside goes under the label.                                |
| `PbConfirmBox`    | `[pbConfirmBox]`    | The bordered box that asks someone to confirm, red with `danger`.                                            |
| `PbDescription`   | `[pbDescription]`   | Muted secondary text.                                                                                        |
| `PbDisclosure`    | `pb-disclosure`     | A button that shows and hides the content under it.                                                          |
| `PbDivider`       | `hr[pbDivider]`     | A horizontal rule.                                                                                           |
| `PbEyebrow`       | `[pbEyebrow]`       | The small heading above a section.                                                                           |
| `PbHeading`       | `[pbHeading]`       | A section title.                                                                                             |
| `PbHeatmap`       | `pb-heatmap`        | A labelled table of cells shaded by value, each described for screen readers.                                |
| `PbInlineSelect`  | `pb-inline-select`  | A compact select that sits in a line of content, named by a label only screen readers see.                   |
| `PbNotice`        | `pb-notice`         | An info or error message.                                                                                    |
| `PbNoticeRegion`  | `pb-notice-region`  | The status region a notice goes in, so screen readers announce it. It stays in the page with nothing to say. |
| `PbPeople`        | `pb-people`         | A labelled row of avatars.                                                                                   |
| `PbSelectField`   | `pb-select-field`   | A labelled select.                                                                                           |
| `PbStat`          | `pb-stat`           | A number with a caption under it.                                                                            |
| `PbStatusHeading` | `pb-status-heading` | A heading with an optional live dot, a subheading when there is one, and a description.                      |
| `PbTabs`          | `pb-tabs`           | A tab list with a two-way `selected`, moved through with the arrow keys, Home and End.                       |
| `PbTabPanel`      | `[pbTabPanel]`      | The panel for one of the tabs. Give it the same `name` as its `pb-tabs`, which ties the two together.        |
| `PbTextField`     | `pb-text-field`     | A labelled text input, or a textarea with `multiline`, with a character count when it has a `maxLength`.     |

Every panel stays in the page, hidden until its tab is selected, so each tab always has something to point at. What's inside a panel is up to the page: wrap it in an `@if` to create it only while its tab is open.

## Adding a component

When the page needs something the components don't offer, add one here with a test in `src/*.spec.ts`, rather than styling around an existing one. The page's own layout, like the recording page, stays with the page's components.

Angular is a peer dependency, from the `angular` catalog in [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml), so the page and the components share one copy. `vp test` here runs the component tests in jsdom.

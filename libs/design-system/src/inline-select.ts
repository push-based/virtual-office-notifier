import { Component, booleanAttribute, input, output } from "@angular/core";

import type { SelectOption } from "./select-field.ts";

@Component({
  selector: "pb-inline-select",
  template: `
    <select
      #control
      class="text-body-sm"
      [attr.aria-label]="label()"
      [disabled]="disabled()"
      (change)="chosen.emit(control.value)"
    >
      @for (option of options(); track option.value) {
        <option [value]="option.value" [selected]="option.value === value()">
          {{ option.label }}
        </option>
      }
    </select>
  `,
  styles: `
    :host {
      display: contents;
    }

    select {
      max-width: 100%;
      padding: var(--space-1) var(--space-2);
      font-family: var(--font-sans);
      color: var(--color-text);
      background: var(--color-surface);
      border: 1px solid var(--color-neutral-300);
      border-radius: var(--radius-lg);
    }

    select:focus-visible {
      outline: none;
      border-color: var(--color-primary-300);
      box-shadow: var(--shadow-focus);
    }

    select:disabled {
      cursor: not-allowed;
      opacity: 0.5;
    }
  `,
})
export class PbInlineSelect {
  readonly label = input.required<string>();

  readonly options = input.required<ReadonlyArray<SelectOption>>();

  readonly value = input.required<string>();

  readonly disabled = input(false, { transform: booleanAttribute });

  readonly chosen = output<string>();
}

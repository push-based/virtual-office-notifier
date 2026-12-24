import { Component, booleanAttribute, inject, input, output } from "@angular/core";

import { ElementIds } from "./element-ids.ts";

@Component({
  selector: "pb-checkbox",
  template: `
    <input
      type="checkbox"
      [id]="controlId"
      [checked]="checked()"
      [disabled]="disabled()"
      (change)="toggled.emit()"
    />
    <div class="body">
      <label class="text-body" [for]="controlId">{{ label() }}</label>
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: flex;
      align-items: flex-start;
      gap: var(--space-3);
    }

    input {
      flex: none;
      width: var(--space-5);
      height: var(--space-5);
      margin: var(--space-0-5) 0 0;
      accent-color: var(--color-primary-600);
      cursor: pointer;
    }

    input:disabled {
      cursor: not-allowed;
      opacity: 0.5;
    }

    .body {
      display: flex;
      flex-direction: column;
      gap: var(--space-1-5);
      min-width: 0;
    }

    label {
      overflow-wrap: anywhere;
      cursor: pointer;
    }

    :host(.struck) label {
      text-decoration: line-through;
      color: var(--color-text-muted);
    }
  `,
  host: { "[class.struck]": "struck()" },
})
export class PbCheckbox {
  readonly label = input.required<string>();

  readonly checked = input.required<boolean>();

  readonly disabled = input(false, { transform: booleanAttribute });

  readonly struck = input(false, { transform: booleanAttribute });

  readonly toggled = output();

  protected readonly controlId = inject(ElementIds).next("checkbox");
}

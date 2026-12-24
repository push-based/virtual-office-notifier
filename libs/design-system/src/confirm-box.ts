import { Component, booleanAttribute, input } from "@angular/core";

@Component({
  selector: "[pbConfirmBox]",
  template: `<ng-content />`,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }

    :host(.danger) {
      border-color: var(--color-error-300);
    }
  `,
  host: { "[class.danger]": "danger()" },
})
export class PbConfirmBox {
  readonly danger = input(false, { transform: booleanAttribute });
}

import { Component } from "@angular/core";

@Component({
  selector: "pb-card",
  template: `<ng-content />`,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
      background: var(--color-neutral-50);
      border: 1px solid var(--color-neutral-100);
      border-radius: var(--radius-lg);
      padding: var(--space-8);
    }
  `,
})
export class PbCard {}

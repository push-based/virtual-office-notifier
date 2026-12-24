import { Component, inject, input, model } from "@angular/core";

import { ElementIds } from "./element-ids.ts";

@Component({
  selector: "pb-disclosure",
  template: `
    <button
      type="button"
      class="text-body-sm"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="panelId"
      (click)="open.set(!open())"
    >
      {{ label() }}
    </button>
    <div [id]="panelId" [hidden]="!open()"><ng-content /></div>
  `,
  styles: `
    :host {
      display: block;
    }

    button {
      appearance: none;
      display: block;
      width: 100%;
      margin: 0;
      padding: 0;
      border: none;
      background: none;
      text-align: left;
      cursor: pointer;
      font-weight: 500;
      color: var(--color-text-muted);
    }

    button::before {
      content: "";
      display: inline list-item;
      list-style: inside disclosure-closed;
    }

    button[aria-expanded="true"] {
      margin-bottom: var(--space-3);
    }

    button[aria-expanded="true"]::before {
      list-style-type: disclosure-open;
    }
  `,
})
export class PbDisclosure {
  readonly label = input.required<string>();

  readonly open = model(false);

  protected readonly panelId = inject(ElementIds).next("disclosure");
}

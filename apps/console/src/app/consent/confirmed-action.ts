import { Component, booleanAttribute, computed, inject, input, output } from "@angular/core";
import { PbButton, PbConfirmBox } from "design-system";

import { type ConsentAction, ConsentStore } from "./consent-store.ts";

@Component({
  selector: "app-confirmed-action",
  imports: [PbButton, PbConfirmBox],
  template: `
    @if (store.confirming() === action()) {
      <div pbConfirmBox role="group" [danger]="danger()" [attr.aria-labelledby]="questionId()">
        <p class="text-body-sm" [id]="questionId()">{{ question() }}</p>
        <div class="controls">
          <button
            pbButton
            type="button"
            [disabled]="store.busy() !== null"
            [busy]="store.busy() === action()"
            (click)="confirmed.emit()"
          >
            {{ store.busy() === action() ? busyLabel() : confirmLabel() }}
          </button>
          <button
            pbButton
            type="button"
            variant="ghost"
            [disabled]="store.busy() !== null"
            (click)="store.keep()"
          >
            {{ keepLabel() }}
          </button>
        </div>
      </div>
    } @else {
      <button
        pbButton
        type="button"
        variant="ghost"
        class="align-start"
        [disabled]="store.busy() !== null"
        (click)="store.confirm(action())"
      >
        {{ label() }}
      </button>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    p {
      margin: 0;
    }
  `,
})
export class ConfirmedAction {
  protected readonly store = inject(ConsentStore);

  readonly action = input.required<ConsentAction>();

  readonly label = input.required<string>();

  readonly question = input.required<string>();

  readonly confirmLabel = input.required<string>();

  readonly busyLabel = input.required<string>();

  readonly keepLabel = input("Keep it");

  readonly danger = input(false, { transform: booleanAttribute });

  readonly confirmed = output();

  protected readonly questionId = computed(() => `confirm-${this.action()}-text`);
}

import { Component, inject } from "@angular/core";
import { PbCard, PbNotice } from "design-system";

import { Session } from "./session.ts";

@Component({
  selector: "app-signed-in-gate",
  imports: [PbCard, PbNotice],
  template: `
    @if (session.failure() === null) {
      <ng-content />
    } @else {
      <pb-card>
        <pb-notice kind="error">
          Couldn't sign in through Discord: {{ session.failure() }}
        </pb-notice>
      </pb-card>
    }
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class SignedInGate {
  protected readonly session = inject(Session);
}

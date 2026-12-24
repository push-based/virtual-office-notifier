import { Component, inject, input } from "@angular/core";

import { PbAvatar } from "./avatar.ts";
import { ElementIds } from "./element-ids.ts";
import { PbEyebrow } from "./eyebrow.ts";

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly avatarUrl: string | null;
  readonly speaking?: boolean;
}

@Component({
  selector: "pb-people",
  imports: [PbAvatar, PbEyebrow],
  template: `
    @if (label(); as label) {
      <p pbEyebrow tone="muted" [id]="labelId">{{ label }}</p>
    }
    <ul [attr.aria-labelledby]="label() === null ? null : labelId">
      @for (person of people(); track person.id) {
        <li>
          <pb-avatar
            [name]="person.name"
            [src]="person.avatarUrl"
            [speaking]="person.speaking ?? false"
          />
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class PbPeople {
  readonly people = input.required<ReadonlyArray<Person>>();

  readonly label = input<string | null>(null);

  protected readonly labelId = inject(ElementIds).next("people");
}

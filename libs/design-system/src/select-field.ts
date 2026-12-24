import { Component, booleanAttribute, inject, input, model } from "@angular/core";

import { ElementIds } from "./element-ids.ts";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: "pb-select-field",
  template: `
    <div class="field">
      <label class="text-body-sm name" [for]="controlId">{{ label() }}</label>
      <select
        #control
        class="text-body control"
        [id]="controlId"
        [disabled]="disabled()"
        (change)="value.set(control.value)"
      >
        @for (option of options(); track option.value) {
          <option [value]="option.value" [selected]="option.value === value()">
            {{ option.label }}
          </option>
        }
      </select>
    </div>
  `,
  styleUrl: "./field.css",
})
export class PbSelectField {
  readonly label = input.required<string>();

  readonly options = input.required<ReadonlyArray<SelectOption>>();

  readonly value = model("");

  readonly disabled = input(false, { transform: booleanAttribute });

  protected readonly controlId = inject(ElementIds).next("select-field");
}

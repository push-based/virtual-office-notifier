import { Component, booleanAttribute, computed, inject, input, model } from "@angular/core";

import { ElementIds } from "./element-ids.ts";

const MULTILINE_ROWS = 3;

@Component({
  selector: "pb-text-field",
  template: `
    <div class="field">
      <label class="text-body-sm name" [class.strong]="strongLabel()" [for]="controlId">{{
        label()
      }}</label>
      @if (multiline()) {
        <textarea
          #control
          class="text-body control"
          [id]="controlId"
          [rows]="rows()"
          [value]="value()"
          [attr.maxlength]="maxLength()"
          [attr.placeholder]="placeholder()"
          [required]="required()"
          [disabled]="disabled()"
          (input)="value.set(control.value)"
        ></textarea>
      } @else {
        <input
          #control
          class="text-body control"
          type="text"
          [id]="controlId"
          [value]="value()"
          [attr.maxlength]="maxLength()"
          [attr.placeholder]="placeholder()"
          [required]="required()"
          [disabled]="disabled()"
          (input)="value.set(control.value)"
        />
      }
      @if (count(); as count) {
        <span class="text-caption count" aria-hidden="true">{{ count }}</span>
      }
    </div>
  `,
  styleUrl: "./field.css",
})
export class PbTextField {
  readonly label = input.required<string>();

  readonly value = model("");

  readonly maxLength = input<number | null>(null);

  readonly placeholder = input<string | null>(null);

  readonly rows = input(MULTILINE_ROWS);

  readonly multiline = input(false, { transform: booleanAttribute });

  readonly required = input(false, { transform: booleanAttribute });

  readonly disabled = input(false, { transform: booleanAttribute });

  readonly hideCount = input(false, { transform: booleanAttribute });

  readonly strongLabel = input(false, { transform: booleanAttribute });

  protected readonly controlId = inject(ElementIds).next("text-field");

  protected readonly count = computed(() => {
    const maxLength = this.maxLength();

    return maxLength === null || this.hideCount() ? null : `${this.value().length}/${maxLength}`;
  });
}

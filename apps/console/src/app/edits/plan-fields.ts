import { Component, booleanAttribute, input, model } from "@angular/core";
import { PbSelectField, PbTextField } from "design-system";
import { AGENDA_MAX_LENGTH, TITLE_MAX_LENGTH } from "office-domain/wire";

import { type Draft, STYLE_OPTIONS, summaryStyleOf } from "./plan.ts";

@Component({
  selector: "app-plan-fields",
  imports: [PbSelectField, PbTextField],
  template: `
    <pb-text-field
      label="Title"
      placeholder="Deploy retro"
      [maxLength]="titleMaxLength"
      [disabled]="disabled()"
      [value]="draft().title"
      (valueChange)="change({ title: $event })"
    />
    <pb-text-field
      label="Agenda"
      placeholder="What it's meant to cover"
      multiline
      [maxLength]="agendaMaxLength"
      [disabled]="disabled()"
      [value]="draft().agenda"
      (valueChange)="change({ agenda: $event })"
    />
    <pb-select-field
      label="Summary"
      [options]="styleOptions"
      [disabled]="disabled()"
      [value]="draft().summaryStyle"
      (valueChange)="change({ summaryStyle: styleOf($event) })"
    />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }
  `,
})
export class PlanFields {
  readonly draft = model.required<Draft>();

  readonly disabled = input(false, { transform: booleanAttribute });

  protected readonly titleMaxLength = TITLE_MAX_LENGTH;

  protected readonly agendaMaxLength = AGENDA_MAX_LENGTH;

  protected readonly styleOptions = STYLE_OPTIONS;

  protected readonly styleOf = summaryStyleOf;

  protected change(changes: Partial<Draft>): void {
    this.draft.update((draft) => ({ ...draft, ...changes }));
  }
}

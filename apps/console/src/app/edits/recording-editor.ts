import { Component, inject, input, output, signal } from "@angular/core";
import { PbButton, PbNoticeRegion } from "design-system";

import { EditSaver } from "./edit-saver.ts";
import { PlanFields } from "./plan-fields.ts";
import { type Draft, type Plan, changesBetween, draftOf } from "./plan.ts";

@Component({
  selector: "app-recording-editor",
  imports: [PbButton, PbNoticeRegion, PlanFields],
  providers: [EditSaver],
  template: `
    @if (draft(); as edited) {
      <app-plan-fields
        [draft]="edited"
        [disabled]="saver.saving()"
        (draftChange)="draft.set($event)"
      />
      <div class="controls">
        <button
          pbButton
          type="button"
          [disabled]="saver.saving()"
          [busy]="saver.saving()"
          (click)="save()"
        >
          {{ saver.saving() ? "Saving…" : "Save" }}
        </button>
        <button
          pbButton
          type="button"
          variant="ghost"
          [disabled]="saver.saving()"
          (click)="draft.set(null)"
        >
          Cancel
        </button>
      </div>
    } @else {
      <button pbButton type="button" variant="ghost" class="align-start" (click)="edit()">
        {{ label() }}
      </button>
    }
    <pb-notice-region [notice]="saver.notice()" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }
  `,
})
export class RecordingEditor {
  protected readonly saver = inject(EditSaver);

  readonly recordingId = input.required<string>();

  readonly current = input.required<Plan>();

  readonly label = input("Edit");

  readonly saved = output();

  protected readonly draft = signal<Draft | null>(null);

  protected edit(): void {
    this.draft.set(draftOf(this.current()));
  }

  protected save(): void {
    const draft = this.draft();

    if (draft === null) return;

    this.saver.save(this.recordingId(), changesBetween(this.current(), draft), () => {
      this.draft.set(null);
      this.saved.emit();
    });
  }
}

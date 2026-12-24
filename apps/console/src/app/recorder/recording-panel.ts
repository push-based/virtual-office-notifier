import { Component, computed, inject } from "@angular/core";
import {
  PbButton,
  PbCard,
  PbDisclosure,
  PbDivider,
  PbEyebrow,
  PbNoticeRegion,
  PbPeople,
  PbStatusHeading,
  type Person,
} from "design-system";

import { PlanFields } from "../edits/plan-fields.ts";
import { RecordingEditor } from "../edits/recording-editor.ts";
import { Clock } from "../time/clock.ts";
import { describePhase } from "./describe-phase.ts";
import { OfficeStore } from "./office-store.ts";
import { RecordButton } from "./record-button.ts";

@Component({
  selector: "app-recording-panel",
  imports: [
    PbButton,
    PbCard,
    PbDisclosure,
    PbDivider,
    PbEyebrow,
    PbNoticeRegion,
    PbPeople,
    PbStatusHeading,
    PlanFields,
    RecordButton,
    RecordingEditor,
  ],
  template: `
    @let description = phase();
    <pb-card>
      <p pbEyebrow>Recording</p>
      <pb-status-heading
        [heading]="description.heading"
        [subheading]="store.running()?.title ?? null"
        [description]="description.description"
        [live]="description.live"
      />
      @for (recording of running(); track recording.id) {
        <app-recording-editor
          label="Edit title and agenda"
          [recordingId]="recording.id"
          [current]="recording"
          (saved)="store.refresh()"
        />
      } @empty {
        <pb-disclosure label="Add a title and agenda">
          <app-plan-fields [(draft)]="store.draft" [disabled]="store.busy()" />
        </pb-disclosure>
      }
      <div class="controls">
        <app-record-button
          [recording]="store.running() !== null"
          [busy]="store.busy()"
          [disabled]="!store.canPress()"
          (pressed)="store.pressRecord()"
        />
        @if (store.running(); as recording) {
          <button
            pbButton
            type="button"
            variant="ghost"
            size="lg"
            [disabled]="!store.canPress()"
            [busy]="store.busy()"
            (click)="store.pressPause()"
          >
            {{ recording.pause === null ? "Pause" : "Resume" }}
          </button>
        }
      </div>
      <pb-notice-region [notice]="store.notice()" />
      @if (people().length > 0) {
        <hr pbDivider />
        <pb-people [people]="people()" label="In the office · {{ people().length }}" />
      }
    </pb-card>
  `,
  styles: `
    :host {
      display: block;
    }

    app-record-button {
      flex: 1;
    }
  `,
})
export class RecordingPanel {
  protected readonly store = inject(OfficeStore);

  private readonly clock = inject(Clock);

  protected readonly phase = computed(() => describePhase(this.store.phase(), this.clock.now()));

  protected readonly running = computed(() => {
    const recording = this.store.running();

    return recording === null ? [] : [recording];
  });

  protected readonly people = computed((): ReadonlyArray<Person> =>
    this.store.occupants().map((occupant) => ({
      id: occupant.userId,
      name: occupant.displayName,
      avatarUrl: occupant.avatarUrl,
      speaking: occupant.speaking,
    })),
  );
}

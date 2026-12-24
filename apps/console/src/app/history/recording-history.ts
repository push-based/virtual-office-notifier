import { Component, computed, inject } from "@angular/core";
import {
  type NoticeContent,
  PbButton,
  PbCard,
  PbDescription,
  PbEyebrow,
  PbNoticeRegion,
} from "design-system";

import { Clock } from "../time/clock.ts";
import { HistoryStore } from "./history-store.ts";
import { RecordingPage } from "./recording-page.ts";
import { RecordingRow } from "./recording-row.ts";

const historyNotice = (failure: string | null): NoticeContent | null =>
  failure === null
    ? null
    : { kind: "error", text: `Couldn't load the recording history: ${failure}` };

@Component({
  selector: "app-recording-history",
  imports: [
    PbButton,
    PbCard,
    PbDescription,
    PbEyebrow,
    PbNoticeRegion,
    RecordingPage,
    RecordingRow,
  ],
  template: `
    @if (store.opened(); as opened) {
      <pb-card>
        @if (opened.recording; as recording) {
          <app-recording-page
            [recording]="recording"
            [now]="now()"
            (back)="store.back()"
            (openInSlack)="store.openInSlack($event)"
            (edited)="store.refresh()"
          />
        } @else {
          <button
            pbButton
            variant="tertiary"
            type="button"
            class="align-start"
            (click)="store.back()"
          >
            ← Back
          </button>
          <p pbDescription>Loading the recording…</p>
        }
        <pb-notice-region [notice]="openedNotice()" />
      </pb-card>
    } @else if (store.loaded() || store.listFailure() !== null) {
      <pb-card>
        <p pbEyebrow tone="muted">Recording history</p>
        <ul>
          @for (recording of store.recordings(); track recording.id) {
            <li>
              <app-recording-row
                [recording]="recording"
                [now]="now()"
                (opened)="store.open(recording.id)"
              />
            </li>
          } @empty {
            @if (store.loaded()) {
              <li pbDescription>Nothing has been recorded yet.</li>
            }
          }
        </ul>
        @if (store.hasOlder()) {
          <button
            pbButton
            variant="ghost"
            type="button"
            fullWidth
            [disabled]="store.loadingOlder()"
            (click)="store.showOlder()"
          >
            Show older
          </button>
        }
        <pb-notice-region [notice]="listNotice()" />
      </pb-card>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }
  `,
})
export class RecordingHistory {
  protected readonly store = inject(HistoryStore);

  protected readonly now = inject(Clock).now;

  protected readonly openedNotice = computed(() =>
    historyNotice(this.store.opened()?.failure ?? null),
  );

  protected readonly listNotice = computed(() => historyNotice(this.store.listFailure()));
}

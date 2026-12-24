import { Component, computed, inject, model } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import {
  PbBarList,
  PbButton,
  PbCard,
  PbDescription,
  PbEyebrow,
  PbHeatmap,
  PbNotice,
  PbStat,
  PbTabPanel,
  PbTabs,
} from "design-system";
import type { StatsRange } from "office-domain/wire";

import { Session } from "../session/session.ts";
import { describeStats, RANGES } from "./describe-stats.ts";
import { StatsApi } from "./stats-api.ts";

@Component({
  selector: "app-office-stats",
  imports: [
    PbBarList,
    PbButton,
    PbCard,
    PbDescription,
    PbEyebrow,
    PbHeatmap,
    PbNotice,
    PbStat,
    PbTabPanel,
    PbTabs,
  ],
  template: `
    <pb-card>
      <p pbEyebrow>Office stats</p>
      <pb-tabs name="range" label="Range" appearance="pills" [tabs]="ranges" [(selected)]="range" />
      @for (tab of ranges; track tab.id) {
        <div
          class="panel"
          name="range"
          [pbTabPanel]="tab.id"
          [selected]="range()"
          [attr.aria-busy]="tab.id === range() ? stats.isLoading() : null"
        >
          @if (tab.id === range()) {
            @if (stats.isLoading()) {
              <p pbDescription>Counting…</p>
            } @else if (stats.error(); as failure) {
              <pb-notice kind="error">Couldn't count the stats: {{ failure.message }}</pb-notice>
              <button
                pbButton
                type="button"
                variant="ghost"
                class="align-start"
                (click)="stats.reload()"
              >
                Try again
              </button>
            } @else if (view(); as view) {
              <div class="pair">
                <pb-stat [value]="view.recordings" label="Recordings" />
                <pb-stat [value]="view.recorded" label="Recorded" />
              </div>
              <pb-bar-list
                label="Time in the office"
                [items]="view.timeInOffice"
                empty="Nobody was in"
              />
              <div class="pair">
                <pb-bar-list label="First in" [items]="view.firstIn" empty="Nobody arrived" />
                <pb-bar-list label="Last out" [items]="view.lastOut" empty="Nobody left" />
              </div>
              <pb-heatmap
                label="Busiest hours · UTC+2"
                [columns]="view.busiest.columns"
                [rows]="view.busiest.rows"
                empty="Nobody was in"
              />
              <div class="pair">
                <pb-bar-list
                  label="Most played sounds"
                  [items]="view.sounds"
                  empty="No sounds played"
                />
                <pb-bar-list
                  label="Who plays the most"
                  [items]="view.players"
                  empty="No sounds played"
                />
              </div>
              <pb-bar-list label="Top emoji" [items]="view.reactions" empty="No emoji" />
            } @else {
              <p pbDescription>Counting…</p>
            }
          }
        </div>
      }
    </pb-card>
  `,
  styles: `
    :host {
      display: block;
    }

    .panel:not([hidden]) {
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
    }

    .pair {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(var(--space-48), 1fr));
      gap: var(--space-4) var(--space-6);
    }
  `,
})
export class OfficeStats {
  private readonly api = inject(StatsApi);

  private readonly session = inject(Session);

  readonly range = model.required<StatsRange>();

  protected readonly ranges = RANGES;

  protected readonly stats = rxResource({
    params: () => (this.session.signedIn() ? this.range() : undefined),
    stream: ({ params }) => this.api.stats(params),
  });

  protected readonly view = computed(() =>
    this.stats.hasValue() ? describeStats(this.stats.value()) : null,
  );
}

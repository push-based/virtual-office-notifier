import { Component, afterNextRender, inject, signal } from "@angular/core";
import { PbTabPanel, PbTabs, type Tab } from "design-system";
import type { StatsRange } from "office-domain/wire";

import { ConsentPanel } from "./consent/consent-panel.ts";
import { RecordingHistory } from "./history/recording-history.ts";
import { RecordingPanel } from "./recorder/recording-panel.ts";
import { Session } from "./session/session.ts";
import { SignedInGate } from "./session/signed-in-gate.ts";
import { OfficeStats } from "./stats/office-stats.ts";
import { Telemetry } from "./telemetry/telemetry.ts";

type View = "now" | "history" | "stats" | "privacy";

@Component({
  selector: "app-root",
  imports: [
    ConsentPanel,
    OfficeStats,
    PbTabPanel,
    PbTabs,
    RecordingHistory,
    RecordingPanel,
    SignedInGate,
  ],
  template: `
    <main>
      <div class="frame">
        <nav>
          <pb-tabs name="view" label="Console" [tabs]="views" [(selected)]="view" />
        </nav>
        <div pbTabPanel="now" name="view" [selected]="view()">
          <app-recording-panel />
        </div>
        <div pbTabPanel="history" name="view" [selected]="view()">
          <app-signed-in-gate><app-recording-history /></app-signed-in-gate>
        </div>
        <div pbTabPanel="stats" name="view" [selected]="view()">
          <app-signed-in-gate>
            @if (view() === "stats") {
              <app-office-stats [(range)]="statsRange" />
            }
          </app-signed-in-gate>
        </div>
        <div pbTabPanel="privacy" name="view" [selected]="view()">
          <app-signed-in-gate>
            @if (view() === "privacy") {
              <app-consent-panel />
            }
          </app-signed-in-gate>
        </div>
      </div>
    </main>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }

    main {
      min-height: 100%;
      display: grid;
      justify-items: center;
      align-content: start;
      padding: 0 var(--space-4) var(--space-8);
      background: var(--color-surface);
    }

    .frame {
      width: 100%;
      max-width: calc(var(--space-72) * 2);
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
    }

    nav {
      position: sticky;
      top: 0;
      z-index: 1;
      padding-top: var(--space-4);
      background: var(--color-surface);
    }
  `,
})
export class App {
  protected readonly views: ReadonlyArray<Tab<View>> = [
    { id: "now", label: "Now" },
    { id: "history", label: "History" },
    { id: "stats", label: "Stats" },
    { id: "privacy", label: "Privacy" },
  ];

  protected readonly view = signal<View>("now");

  protected readonly statsRange = signal<StatsRange>("week");

  constructor() {
    const session = inject(Session);
    const telemetry = inject(Telemetry);

    afterNextRender(() => {
      telemetry.start();
      void session.signIn();
    });
  }
}

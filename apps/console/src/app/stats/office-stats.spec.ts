import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { OfficeStats as Stats, StatsRange } from "office-domain/wire";
import { type Observable, of, Subject, throwError } from "rxjs";
import { describe, expect, it, vi } from "vite-plus/test";

import { buttonNamed, textOf, textsOf } from "../testing/elements.ts";
import { fakeSession, provideFakeSession } from "../testing/fake-session.ts";
import { OfficeStats } from "./office-stats.ts";
import { StatsApi } from "./stats-api.ts";

const empty: Stats = {
  range: "week",
  since: "2026-10-25T22:00:00.000Z",
  until: "2026-10-27T12:00:00.000Z",
  timeInOffice: [],
  firstIn: [],
  lastOut: [],
  busiestHours: [],
  sounds: [],
  players: [],
  reactions: [],
  recordings: { count: 0, seconds: 0 },
};

const busy: Stats = {
  ...empty,
  timeInOffice: [{ userId: "ada", name: "Ada Lovelace", seconds: 19_800, days: 2 }],
  sounds: [{ sound: "airhorn", plays: 3 }],
  recordings: { count: 2, seconds: 5400 },
};

const unavailable = throwError(() => new Error("/api/stats answered 503"));

@Component({
  imports: [OfficeStats],
  template: ` <app-office-stats [(range)]="range" /> `,
})
class Host {
  readonly range = signal<StatsRange>("week");
}

const render = async (first: Observable<Stats>, session = fakeSession()) => {
  const api = { stats: vi.fn<(range: StatsRange) => Observable<Stats>>(() => first) };

  TestBed.configureTestingModule({
    providers: [{ provide: StatsApi, useValue: api }, provideFakeSession(session)],
  });

  const fixture = TestBed.createComponent(Host);
  const element: HTMLElement = fixture.nativeElement;
  const settle = () => fixture.whenStable();

  fixture.detectChanges();
  await vi.waitFor(() => fixture.detectChanges());

  return {
    api,
    element,
    fixture,
    settle,
    panel: () => element.querySelector("[role=tabpanel]:not([hidden])"),
    click: async (name: string) => {
      buttonNamed(element, name)?.click();
      fixture.detectChanges();
      await settle();
    },
  };
};

describe("the office stats", () => {
  it("loads this week's stats once it's opened", async () => {
    const { api, element, panel, settle } = await render(of(busy));

    await settle();

    expect(api.stats).toHaveBeenCalledExactlyOnceWith("week");
    expect(textsOf(element, "pb-stat")).toEqual([
      expect.stringContaining("2"),
      expect.stringContaining("1h 30m"),
    ]);
    expect(panel()?.textContent).toContain("Ada Lovelace");
    expect(panel()?.textContent).toContain("airhorn");
  });

  it("loads the range that's picked, and drops the answer to an earlier one", async () => {
    const slow = new Subject<Stats>();
    const { api, element, fixture, panel, settle } = await render(slow);

    expect(panel()?.textContent).toContain("Counting…");
    expect(panel()?.getAttribute("aria-busy")).toBe("true");

    api.stats.mockReturnValue(of(empty));
    buttonNamed(element, "All time")?.click();
    fixture.detectChanges();
    slow.next(busy);
    await settle();

    expect(api.stats.mock.calls).toEqual([["week"], ["all"]]);
    expect(panel()?.textContent).toContain("Nobody was in");
    expect(panel()?.textContent).not.toContain("Ada Lovelace");
  });

  it("waits for the sign-in before asking", async () => {
    const session = { ...fakeSession(), signedIn: signal(false) };
    const { api, panel, settle } = await render(of(empty), session);

    await settle();
    expect(api.stats).not.toHaveBeenCalled();
    expect(textOf(panel())).toBe("Counting…");

    session.signedIn.set(true);
    await settle();
    expect(api.stats).toHaveBeenCalledExactlyOnceWith("week");
  });

  it("says why when the stats can't be counted, and counts again when asked", async () => {
    const { api, click, panel, settle } = await render(unavailable);

    await settle();
    expect(panel()?.textContent).toContain("Couldn't count the stats: /api/stats answered 503");

    api.stats.mockReturnValue(of(busy));
    await click("Try again");

    expect(api.stats.mock.calls).toEqual([["week"], ["week"]]);
    expect(panel()?.textContent).toContain("Ada Lovelace");
    expect(panel()?.textContent).not.toContain("Couldn't count");
  });
});

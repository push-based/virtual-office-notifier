import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { RecordingPage } from "office-domain/wire";
import { NEVER, type Observable, of, throwError } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { buttonNamed, textOf, textsOf } from "../testing/elements.ts";
import { provideFakeEditApi } from "../testing/fake-edit-api.ts";
import { provideFakeSession } from "../testing/fake-session.ts";
import { Clock } from "../time/clock.ts";
import { listedRecording, recordingDetail } from "./fixtures.ts";
import { HistoryApi } from "./history-api.ts";
import { RecordingHistory } from "./recording-history.ts";

const page: RecordingPage = {
  recordings: [
    listedRecording({ id: "r3", state: "running", stoppedAt: null, speakers: [] }),
    listedRecording({ id: "r2" }),
    listedRecording({ id: "r4", title: "Deploy retro" }),
    listedRecording({ id: "r1", state: "silent", speakers: [] }),
  ],
  older: "2026-10-29T12:05:00.000Z",
};

const render = async (newest: Observable<RecordingPage> = of(page)) => {
  const api = {
    newest: () => newest,
    recording: vi.fn((id: string) => of(recordingDetail({ id }))),
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: HistoryApi, useValue: api },
      { provide: Clock, useValue: { now: signal(Date.parse("2026-10-29T14:00:00Z")) } },
      provideFakeEditApi(),
      provideFakeSession(),
    ],
  });

  const fixture = TestBed.createComponent(RecordingHistory);
  const element: HTMLElement = fixture.nativeElement;

  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  };

  await settle();

  return { api, element, settle };
};

describe("the recording history", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("shows nothing until the first page arrives, then says when nothing was recorded", async () => {
    const waiting = await render(NEVER);

    expect(textOf(waiting.element)).toBe("");

    TestBed.resetTestingModule();

    const { element } = await render(of({ recordings: [], older: null }));

    expect(element.textContent).toContain("Nothing has been recorded yet.");
  });

  it("says why when the first page can't be loaded", async () => {
    const { element } = await render(throwError(() => new Error("/api/recordings answered 503")));

    expect(element.textContent).toContain(
      "Couldn't load the recording history: /api/recordings answered 503",
    );
    expect(element.textContent).not.toContain("Nothing has been recorded yet.");
  });

  it("lists every recording with its state, and only opens those with something to show", async () => {
    const { element } = await render();
    const rows = [...element.querySelectorAll("app-recording-row")];

    expect(textsOf(element, "app-recording-row pb-badge")).toEqual([
      "Running",
      "Finished",
      "Finished",
      "Silent",
    ]);
    expect(rows.map((row) => row.querySelector("button") !== null)).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(textsOf(element, "app-recording-row [pbDescription]")).toEqual([
      "1h 55m · Started by Anna",
      "1h 12m · Started by Anna",
      "Thu 29 Oct, 14:05 · 1h 12m · Started by Anna",
      "1h 12m · Started by Anna",
    ]);
    expect(rows[1]?.textContent).toContain("Thu 29 Oct, 14:05");
    expect(rows[2]?.textContent).toContain("Deploy retro");
    expect(buttonNamed(element, "Show older")).toBeDefined();
  });

  it("replaces the list with a recording's page, and goes back", async () => {
    const { api, element, settle } = await render();

    element.querySelector<HTMLButtonElement>("app-recording-row button")?.click();
    await settle();

    expect(api.recording).toHaveBeenCalledWith("r3");
    expect(textOf(element.querySelector("h2"))).toBe("Thu 29 Oct, 14:05");
    expect(element.querySelector("app-recording-row")).toBeNull();

    buttonNamed(element, "← Back")?.click();
    await settle();

    expect(element.querySelectorAll("app-recording-row")).toHaveLength(4);
    expect(element.querySelector("app-recording-page")).toBeNull();
  });
});

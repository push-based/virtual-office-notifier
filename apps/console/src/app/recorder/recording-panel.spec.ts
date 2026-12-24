import { TestBed } from "@angular/core/testing";
import type { RecordingStatus } from "office-domain/wire";
import { type Observable, of } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { buttonNamed, labelled, textOf, textsOf, type } from "../testing/elements.ts";
import { provideFakeSession } from "../testing/fake-session.ts";
import { chris, idle, paused, recording } from "./fixtures.ts";
import { STATE_POLL_MS } from "./office-store.ts";
import { RecorderApi } from "./recorder-api.ts";
import { RecordingPanel } from "./recording-panel.ts";

const render = async (first: RecordingStatus) => {
  const api = {
    status: vi.fn<() => Observable<RecordingStatus>>(() => of(first)),
    submit: vi.fn(() => of({ id: 7, outcome: null })),
    find: vi.fn(() => of({ id: 7, outcome: null })),
  };

  TestBed.configureTestingModule({
    providers: [{ provide: RecorderApi, useValue: api }, provideFakeSession()],
  });

  const fixture = TestBed.createComponent(RecordingPanel);
  const element: HTMLElement = fixture.nativeElement;

  const wait = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  };

  await wait(0);

  return { api, element, wait };
};

describe("the recording panel", () => {
  beforeEach(() => vi.useFakeTimers({ now: Date.parse("2026-10-27T12:12:34Z") }));

  afterEach(() => vi.useRealTimers());

  it("shows the running recording with its title, who started it and who's in", async () => {
    const { element, wait } = await render(recording);

    expect(textOf(element.querySelector("h1"))).toBe("Recording · 00:12:34");
    expect(textsOf(element, "pb-status-heading p")).toEqual([
      "Deploy retro",
      "Started by Chris · 3h 48m left",
    ]);
    expect(element.textContent).toContain("In the office · 1");
    expect(buttonNamed(element, "Pause")).toBeDefined();

    await wait(1000);
    expect(textOf(element.querySelector("h1"))).toBe("Recording · 00:12:35");
  });

  it("offers to resume a paused recording", async () => {
    const { element } = await render(paused);

    expect(textOf(element.querySelector("h1"))).toBe("Paused by Ben · 0m");
    expect(buttonNamed(element, "Resume")).toBeDefined();
    expect(buttonNamed(element, "Stop recording")).toBeDefined();
  });

  it("holds the buttons while the bot is working on it", async () => {
    const { api, element, wait } = await render(idle);

    type(labelled(element, "Title"), "Retro");
    buttonNamed(element, "Start recording")?.click();
    await wait(0);

    const button = buttonNamed(element, "Start recording");

    expect(button?.getAttribute("aria-busy")).toBe("true");
    expect(button?.getAttribute("aria-disabled")).toBe("true");
    expect(api.submit).toHaveBeenCalledWith({
      action: "start",
      title: "Retro",
      agenda: null,
      summaryStyle: "brief",
    });
  });

  it("closes the editor when the recording it was editing ends or another one starts", async () => {
    const { api, element, wait } = await render(recording);

    buttonNamed(element, "Edit title and agenda")?.click();
    await wait(0);
    expect(buttonNamed(element, "Save")).toBeDefined();

    api.status.mockReturnValue(of({ ...recording, recording: { ...chris, id: "r2" } }));
    await wait(STATE_POLL_MS);
    expect(buttonNamed(element, "Save")).toBeUndefined();

    api.status.mockReturnValue(of(idle));
    await wait(STATE_POLL_MS);
    expect(buttonNamed(element, "Edit title and agenda")).toBeUndefined();
    expect(buttonNamed(element, "Add a title and agenda")?.getAttribute("aria-expanded")).toBe(
      "false",
    );
  });
});

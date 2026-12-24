import { TestBed } from "@angular/core/testing";
import type { RecordingChange, SubmittedEdit } from "office-domain/wire";
import { type Observable, of, throwError } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { REQUEST_ANSWER } from "../api/polling.ts";
import { EditApi } from "./edit-api.ts";
import { EditSaver } from "./edit-saver.ts";

const fakeApi = () => {
  let next = 0;

  return {
    submit: vi.fn<(recordingId: string, change: RecordingChange) => Observable<SubmittedEdit>>(
      () => {
        next += 1;

        return of({ id: next, outcome: null });
      },
    ),
    find: vi.fn<(id: number) => Observable<SubmittedEdit>>((id) => of({ id, outcome: "applied" })),
  };
};

const setup = () => {
  const api = fakeApi();

  TestBed.configureTestingModule({ providers: [EditSaver, { provide: EditApi, useValue: api }] });

  return { api, saver: TestBed.inject(EditSaver), onSent: vi.fn() };
};

const title: RecordingChange = { kind: "title", title: "Deploy retro" };

const agenda: RecordingChange = { kind: "agenda", agenda: "What broke" };

describe("saving edits", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("sends one change after the other, each once the bot applied the last", async () => {
    const { api, onSent, saver } = setup();

    saver.save("r1", [title, agenda], onSent);
    expect(saver.saving()).toBe(true);
    expect(api.submit.mock.calls).toEqual([["r1", title]]);

    await vi.advanceTimersByTimeAsync(REQUEST_ANSWER.everyMs);
    expect(api.submit.mock.calls).toEqual([
      ["r1", title],
      ["r1", agenda],
    ]);
    expect(onSent).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(REQUEST_ANSWER.everyMs);
    expect(saver.saving()).toBe(false);
    expect(saver.notice()).toBeNull();
    expect(onSent).toHaveBeenCalledOnce();
  });

  it("finishes straight away when nothing changed", () => {
    const { api, onSent, saver } = setup();

    saver.save("r1", [], onSent);

    expect(api.submit).not.toHaveBeenCalled();
    expect(onSent).toHaveBeenCalledOnce();
  });

  it("explains a change the bot ignored", async () => {
    const { api, onSent, saver } = setup();

    api.find.mockImplementation((id) =>
      of({
        id,
        outcome: "ignored",
        reason: "unfinished",
        explanation: "That recording is still running.",
      }),
    );
    saver.save("r1", [title], onSent);
    await vi.advanceTimersByTimeAsync(REQUEST_ANSWER.everyMs);

    expect(saver.notice()).toEqual({ kind: "error", text: "That recording is still running." });
    expect(onSent).toHaveBeenCalledOnce();
  });

  it("stops waiting after the answer window and says the bot will catch up", async () => {
    const { api, onSent, saver } = setup();

    api.find.mockImplementation((id) => of({ id, outcome: null }));
    saver.save("r1", [title], onSent);
    await vi.advanceTimersByTimeAsync(REQUEST_ANSWER.everyMs * REQUEST_ANSWER.attempts);

    expect(api.find).toHaveBeenCalledTimes(REQUEST_ANSWER.attempts);
    expect(saver.notice()?.text).toBe("The bot hasn't saved that yet. It will once it's back.");
    expect(onSent).toHaveBeenCalledOnce();
  });

  it("says why when a change couldn't be sent", () => {
    const { api, onSent, saver } = setup();

    api.submit.mockReturnValue(throwError(() => new Error("/api/edits answered 503")));
    saver.save("r1", [title], onSent);

    expect(saver.saving()).toBe(false);
    expect(saver.notice()?.text).toBe("Couldn't reach the bot: /api/edits answered 503");
    expect(onSent).not.toHaveBeenCalled();
  });

  it("still sends every change when whoever asked is gone, without telling them", async () => {
    const { api, onSent, saver } = setup();

    saver.save("r1", [title, agenda], onSent);
    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(REQUEST_ANSWER.everyMs * 2);

    expect(api.submit).toHaveBeenCalledTimes(2);
    expect(onSent).not.toHaveBeenCalled();
  });
});

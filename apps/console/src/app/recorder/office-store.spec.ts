import { TestBed } from "@angular/core/testing";
import type { RecordingStatus, RequestSubmission, SubmittedRequest } from "office-domain/wire";
import { ANSWER_WINDOW_MS } from "office-domain/wire";
import { type Observable, of, Subject, throwError } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { REQUEST_ANSWER } from "../api/polling.ts";
import { EMPTY_DRAFT } from "../edits/plan.ts";
import { fakeSession, provideFakeSession } from "../testing/fake-session.ts";
import { describePresence } from "./describe-presence.ts";
import { chris, idle, paused, recording } from "./fixtures.ts";
import {
  NOTICE_SHOWN_FOR_MS,
  OfficeStore,
  RECORDING_POLL_MS,
  STATE_POLL_MS,
} from "./office-store.ts";
import { RecorderApi } from "./recorder-api.ts";

const fakeApi = (status: RecordingStatus) => ({
  status: vi.fn<() => Observable<RecordingStatus>>(() => of(status)),
  submit: vi.fn<(submission: RequestSubmission) => Observable<SubmittedRequest>>(() =>
    of({ id: 7, outcome: null }),
  ),
  find: vi.fn<(id: number) => Observable<SubmittedRequest>>((id) => of({ id, outcome: null })),
});

const setup = async (status: RecordingStatus = idle, session = fakeSession()) => {
  const api = fakeApi(status);

  TestBed.configureTestingModule({
    providers: [{ provide: RecorderApi, useValue: api }, provideFakeSession(session)],
  });

  const store = TestBed.inject(OfficeStore);

  const wait = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.tick();
  };

  await wait(0);

  return { api, session, store, wait };
};

describe("OfficeStore", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("is connecting until signed in and the first status arrives", async () => {
    const { api, store } = await setup(idle, { ...fakeSession(), onSignedIn: new Subject() });

    expect(store.phase()).toEqual({ kind: "connecting" });
    expect(store.canPress()).toBe(false);
    expect(api.status).not.toHaveBeenCalled();
  });

  it("shows the sign-in error when sign-in fails", async () => {
    const session = { ...fakeSession(), onSignedIn: new Subject<undefined>() };
    const { store } = await setup(idle, session);

    session.failure.set("/api/config answered 502");

    expect(store.phase()).toEqual({ kind: "failed", reason: "/api/config answered 502" });
  });

  it("polls every three seconds, and every second while recording", async () => {
    const { api, store, wait } = await setup();
    const polls = () => api.status.mock.calls.length;

    expect(store.phase()).toEqual({ kind: "idle" });

    api.status.mockReturnValue(of(recording));
    await wait(STATE_POLL_MS - 1);
    expect(polls()).toBe(1);
    await wait(1);
    expect(polls()).toBe(2);
    expect(store.phase()).toEqual({ kind: "recording", recording: chris });

    await wait(3 * RECORDING_POLL_MS);
    expect(polls()).toBe(5);
  });

  it("asks for the status one request at a time, and drops an answer older than a refresh", async () => {
    const { api, store, wait } = await setup();
    const slow = new Subject<RecordingStatus>();

    api.status.mockReturnValue(slow);
    await wait(STATE_POLL_MS * 5);
    expect(api.status).toHaveBeenCalledTimes(2);

    api.status.mockReturnValue(of(recording));
    store.refresh();
    slow.next(idle);

    expect(store.running()).toEqual(chris);
  });

  it("shows the office in the Rich Presence once per phase", async () => {
    const { api, session, wait } = await setup();

    api.status.mockReturnValue(of({ ...idle, occupants: [] }));
    await wait(STATE_POLL_MS);
    expect(session.showPresence.mock.calls).toEqual([[describePresence(idle)]]);

    api.status.mockReturnValue(of(recording));
    await wait(STATE_POLL_MS);
    await wait(STATE_POLL_MS);
    expect(session.showPresence.mock.calls).toEqual([
      [describePresence(idle)],
      [describePresence(recording)],
    ]);
  });

  it("keeps the last status and shows a notice when polling fails", async () => {
    const { api, store, wait } = await setup();

    api.status.mockReturnValue(throwError(() => new Error("/api/status answered 500")));
    await wait(STATE_POLL_MS);

    expect(store.phase()).toEqual({ kind: "idle" });
    expect(store.notice()).toEqual({
      kind: "error",
      text: "Couldn't reach the bot: /api/status answered 500",
    });
  });

  it("starts with the title and agenda tidied up, waits for the bot, confirms and refreshes", async () => {
    const { api, store, wait } = await setup();

    store.draft.set({
      title: "  Deploy   retro ",
      agenda: " What went wrong \n",
      summaryStyle: "detailed",
    });
    api.find.mockReturnValue(of({ id: 7, outcome: "started" }));
    store.pressRecord();

    expect(store.busy()).toBe(true);
    expect(store.canPress()).toBe(false);
    expect(api.submit).toHaveBeenCalledWith({
      action: "start",
      title: "Deploy retro",
      agenda: "What went wrong",
      summaryStyle: "detailed",
    });

    api.status.mockReturnValue(of(recording));
    await wait(REQUEST_ANSWER.everyMs);

    expect(api.find).toHaveBeenCalledWith(7);
    expect(store.busy()).toBe(false);
    expect(store.notice()).toEqual({ kind: "info", text: "Recording started." });
    expect(store.running()).toEqual(chris);
    expect(store.draft()).toEqual(EMPTY_DRAFT);
  });

  it("keeps the title and agenda when the bot didn't start the recording", async () => {
    const { api, store, wait } = await setup();

    api.find.mockReturnValue(
      of({
        id: 7,
        outcome: "ignored",
        reason: "already_recording",
        explanation: "Someone already started a recording.",
      }),
    );
    store.draft.set({ ...EMPTY_DRAFT, title: "Retro" });
    store.pressRecord();
    await wait(REQUEST_ANSWER.everyMs);

    expect(store.draft().title).toBe("Retro");
    expect(store.notice()?.text).toBe("Someone already started a recording.");
  });

  it("asks to stop, pause or resume, whichever fits the running recording", async () => {
    const { api, store, wait } = await setup(recording);

    store.pressPause();
    expect(api.submit).toHaveBeenLastCalledWith({ action: "pause" });

    api.find.mockReturnValue(of({ id: 7, outcome: "paused" }));
    api.status.mockReturnValue(of(paused));
    await wait(REQUEST_ANSWER.everyMs);
    expect(store.phase()).toMatchObject({ kind: "paused", pause: { byName: "Ben" } });

    store.pressPause();
    expect(api.submit).toHaveBeenLastCalledWith({ action: "resume" });

    await wait(REQUEST_ANSWER.everyMs);
    store.pressRecord();
    expect(api.submit).toHaveBeenLastCalledWith({ action: "stop" });
  });

  it("has nothing to pause while idle, and ignores a second press while the first is in flight", async () => {
    const { api, store } = await setup();

    store.pressPause();
    expect(api.submit).not.toHaveBeenCalled();

    store.pressRecord();
    store.pressRecord();
    expect(api.submit).toHaveBeenCalledOnce();
  });

  it("has nothing to press while the bot is away", async () => {
    const { api, store } = await setup({ ...idle, botInOffice: false });

    store.pressRecord();

    expect(store.phase()).toEqual({ kind: "away" });
    expect(api.submit).not.toHaveBeenCalled();
  });

  it("waits for the bot as long as it may take, then says it hasn't answered", async () => {
    const { api, store, wait } = await setup();

    store.pressRecord();
    await wait(ANSWER_WINDOW_MS - 1);
    expect(store.busy()).toBe(true);

    await wait(1);
    expect(api.find).toHaveBeenCalledTimes(REQUEST_ANSWER.attempts);
    expect(store.busy()).toBe(false);
    expect(store.notice()?.text).toBe("The bot hasn't answered yet. Try again in a moment.");
  });

  it("clears a notice after a while, counting from the latest one", async () => {
    const { api, store, wait } = await setup();

    api.submit.mockReturnValue(throwError(() => new Error("/api/requests answered 503")));
    store.pressRecord();
    await wait(NOTICE_SHOWN_FOR_MS - 1);
    store.pressRecord();
    await wait(NOTICE_SHOWN_FOR_MS - 1);
    expect(store.notice()?.text).toBe("Couldn't reach the bot: /api/requests answered 503");

    await wait(1);
    expect(store.notice()).toBeNull();
  });
});

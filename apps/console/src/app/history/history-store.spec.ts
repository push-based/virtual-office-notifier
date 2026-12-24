import { TestBed } from "@angular/core/testing";
import type { RecordingDetail, RecordingPage } from "office-domain/wire";
import { type Observable, of, Subject, throwError } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { fakeSession, provideFakeSession } from "../testing/fake-session.ts";
import { listedRecording, recordingDetail } from "./fixtures.ts";
import { HistoryApi } from "./history-api.ts";
import { HistoryStore, LIST_POLL_MS, RECORDING_POLL_MS } from "./history-store.ts";

const newest: RecordingPage = {
  recordings: [listedRecording({ id: "r2" })],
  older: "2026-10-29T12:05:00.000Z",
};

const oldest: RecordingPage = {
  recordings: [listedRecording({ id: "r1", startedAt: "2026-10-28T09:00:00.000Z" })],
  older: null,
};

const setup = async (session = fakeSession()) => {
  const api = {
    newest: vi.fn<() => Observable<RecordingPage>>(() => of(newest)),
    olderThan: vi.fn<(before: string) => Observable<RecordingPage>>(() => of(oldest)),
    recording: vi.fn<(id: string) => Observable<RecordingDetail>>((id) =>
      of(recordingDetail({ id })),
    ),
  };

  TestBed.configureTestingModule({
    providers: [{ provide: HistoryApi, useValue: api }, provideFakeSession(session)],
  });

  const store = TestBed.inject(HistoryStore);

  await vi.advanceTimersByTimeAsync(0);

  return {
    api,
    session,
    store,
    open: async (id: string) => {
      store.open(id);
      await vi.advanceTimersByTimeAsync(0);
    },
  };
};

const idsOf = ({ recordings }: HistoryStore) => recordings().map(({ id }) => id);

describe("HistoryStore", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("waits for sign-in before loading anything", async () => {
    const { api, store } = await setup({ ...fakeSession(), onSignedIn: new Subject() });

    await vi.advanceTimersByTimeAsync(LIST_POLL_MS * 4);

    expect(api.newest).not.toHaveBeenCalled();
    expect(store.loaded()).toBe(false);
  });

  it("loads the newest recordings after sign-in and refreshes them", async () => {
    const { api, store } = await setup();

    expect(store.loaded()).toBe(true);
    expect(idsOf(store)).toEqual(["r2"]);
    expect(store.hasOlder()).toBe(true);

    const latest = listedRecording({ id: "r3", startedAt: "2026-10-30T09:00:00Z" });

    api.newest.mockReturnValue(of({ ...newest, recordings: [latest, ...newest.recordings] }));
    await vi.advanceTimersByTimeAsync(LIST_POLL_MS);

    expect(idsOf(store)).toEqual(["r3", "r2"]);
    expect(api.newest).toHaveBeenCalledTimes(2);
  });

  it("asks for one list page at a time", async () => {
    const { api } = await setup();

    api.newest.mockReturnValue(new Subject());
    await vi.advanceTimersByTimeAsync(LIST_POLL_MS * 4);

    expect(api.newest).toHaveBeenCalledTimes(2);
  });

  it("shows older recordings from where the list ends", async () => {
    const { api, store } = await setup();

    store.showOlder();

    expect(api.olderThan).toHaveBeenCalledExactlyOnceWith("2026-10-29T12:05:00.000Z");
    expect(idsOf(store)).toEqual(["r2", "r1"]);
    expect(store.hasOlder()).toBe(false);
    expect(store.loadingOlder()).toBe(false);
  });

  it("keeps what it has and says what went wrong until a refresh works again", async () => {
    const { api, store } = await setup();

    api.newest.mockReturnValue(throwError(() => new Error("/api/recordings answered 503")));
    await vi.advanceTimersByTimeAsync(LIST_POLL_MS);

    expect(idsOf(store)).toEqual(["r2"]);
    expect(store.listFailure()).toBe("/api/recordings answered 503");

    api.newest.mockReturnValue(of(newest));
    await vi.advanceTimersByTimeAsync(LIST_POLL_MS);

    expect(store.listFailure()).toBeNull();
  });

  it.each([
    ["it's finished", { state: "transcribing" }, { state: "finished" }],
    ["its summary is rewritten", { rewriting: true }, { rewriting: false }],
  ] as const)("refreshes an open recording until %s", async (_until, before, after) => {
    const { api, open, store } = await setup();

    api.recording.mockReturnValue(of(recordingDetail(before)));
    await open("r1");
    expect(store.opened()?.recording).toMatchObject(before);

    api.recording.mockReturnValue(of(recordingDetail(after)));
    await vi.advanceTimersByTimeAsync(RECORDING_POLL_MS);
    expect(store.opened()?.recording).toMatchObject(after);

    await vi.advanceTimersByTimeAsync(RECORDING_POLL_MS * 4);
    expect(api.recording).toHaveBeenCalledTimes(2);
    expect(api.newest).toHaveBeenCalledOnce();
  });

  it("goes back to the list and refreshes it straight away", async () => {
    const { api, open, store } = await setup();

    await open("r2");
    store.back();
    await vi.advanceTimersByTimeAsync(0);

    expect(store.opened()).toBeNull();
    expect(api.newest).toHaveBeenCalledTimes(2);
  });

  it("ignores the answer to an earlier look, at another recording or the same one", async () => {
    const { api, open, store } = await setup();
    const earlier = new Subject<RecordingDetail>();

    api.recording.mockReturnValue(earlier);
    await open("r1");
    store.back();
    api.recording.mockReturnValue(new Subject());
    await open("r1");
    earlier.next(recordingDetail({ title: "Before" }));

    expect(store.opened()).toEqual({ id: "r1", recording: null, failure: null });

    await open("r2");
    earlier.error(new Error("elsewhere"));

    expect(store.opened()).toEqual({ id: "r2", recording: null, failure: null });
  });

  it("leaves a recording's failure behind when going back", async () => {
    const { api, open, store } = await setup();

    api.recording.mockReturnValue(throwError(() => new Error("/api/recordings/r1 answered 503")));
    await open("r1");
    expect(store.opened()?.failure).toBe("/api/recordings/r1 answered 503");

    store.back();
    expect(store.opened()).toBeNull();
    expect(store.listFailure()).toBeNull();
  });

  it("fetches the open recording again after an edit, even once it's finished", async () => {
    const { api, open, store } = await setup();

    await open("r2");
    api.recording.mockReturnValue(of(recordingDetail({ id: "r2", title: "Deploy retro" })));
    store.refresh();
    await vi.advanceTimersByTimeAsync(0);

    expect(api.recording).toHaveBeenCalledTimes(2);
    expect(store.opened()?.recording?.title).toBe("Deploy retro");
  });

  it("opens the Slack post outside the Activity, and says when it can't", async () => {
    const { open, session, store } = await setup();

    await open("r2");
    await store.openInSlack("https://office.slack.com/archives/C1/p12");
    expect(session.openExternalLink).toHaveBeenCalledWith(
      "https://office.slack.com/archives/C1/p12",
    );
    expect(store.opened()?.failure).toBeNull();

    session.openExternalLink.mockRejectedValue(new Error("Not allowed"));
    await store.openInSlack("https://office.slack.com/archives/C1/p12");
    expect(store.opened()?.failure).toBe("Not allowed");
  });
});

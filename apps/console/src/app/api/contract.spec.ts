import { TestBed } from "@angular/core/testing";
import { firstValueFrom, type Observable } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { appConfig } from "../app.config.ts";
import { ConsentApi } from "../consent/consent-api.ts";
import { ErasureApi } from "../consent/erasure-api.ts";
import { openFakeOffice } from "../dev/fake-office.ts";
import { EditApi } from "../edits/edit-api.ts";
import { HistoryApi } from "../history/history-api.ts";
import { RecorderApi } from "../recorder/recorder-api.ts";
import { Session } from "../session/session.ts";
import { StatsApi } from "../stats/stats-api.ts";

const RECORDING = "0b6e5b0e-1d7a-4c62-9f1e-3c1f8a2d4b51";

const calls = {
  "the office's status": () => TestBed.inject(RecorderApi).status(),
  "a recording request": () => TestBed.inject(RecorderApi).submit({ action: "stop" }),
  "a request's answer": () => TestBed.inject(RecorderApi).find(1),
  "the newest recordings": () => TestBed.inject(HistoryApi).newest(),
  "older recordings": () => TestBed.inject(HistoryApi).olderThan("2026-11-18T14:00:00.000Z"),
  "a title edit": () => TestBed.inject(EditApi).submit(RECORDING, { kind: "title", title: null }),
  "a new owner": () =>
    TestBed.inject(EditApi).submit(RECORDING, { kind: "reassign", item: 4, owner: null }),
  "an edit's answer": () => TestBed.inject(EditApi).find(1),
  "the office stats": () => TestBed.inject(StatsApi).stats("month"),
  "your consent": () => TestBed.inject(ConsentApi).status(),
  "a withdrawal": () => TestBed.inject(ConsentApi).withdraw(),
  "a withdrawal's answer": () => TestBed.inject(ConsentApi).findWithdrawal(1),
  "a deletion request": () => TestBed.inject(ConsentApi).erase(),
  "a cancelled deletion": () => TestBed.inject(ConsentApi).cancelErasure(1),
  "the deletion requests": () => TestBed.inject(ErasureApi).cases(),
  "deleting now": () => TestBed.inject(ErasureApi).expedite(1),
  "letting a deletion run": () => TestBed.inject(ErasureApi).seen(1),
  "refusing a deletion": () =>
    TestBed.inject(ErasureApi).refuse(1, { ground: "legal_claim", reason: "An open dispute." }),
} satisfies Record<string, () => Observable<unknown>>;

describe("every request the page sends", () => {
  beforeEach(async () => {
    vi.stubGlobal("fetch", globalThis.fetch);
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, ...openFakeOffice("admin")],
    });
    await TestBed.inject(Session).signIn();
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each(Object.entries(calls))("is one the Worker's contract accepts: %s", async (_, call) => {
    await expect(firstValueFrom<unknown>(call())).resolves.toBeDefined();
  });
});

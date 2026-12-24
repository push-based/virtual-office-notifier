import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { firstValueFrom, type Observable } from "rxjs";
import { vi } from "vite-plus/test";

import { appConfig } from "../app.config.ts";
import { HistoryApi } from "../history/history-api.ts";
import { RecorderApi } from "../recorder/recorder-api.ts";
import { Session } from "../session/session.ts";
import { openFakeOffice, scenarioOf } from "./fake-office.ts";

const answerTo = <A>(asked: Observable<A>) => Effect.promise(() => firstValueFrom(asked));

const visit = (scenario: Parameters<typeof openFakeOffice>[0]) =>
  Effect.gen(function* () {
    vi.stubGlobal("fetch", globalThis.fetch);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, ...openFakeOffice(scenario)],
    });
    yield* Effect.promise(() => TestBed.inject(Session).signIn());

    return { recorder: TestBed.inject(RecorderApi), history: TestBed.inject(HistoryApi) };
  });

describe("the fake office for vp dev --mode fake", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("picks the scenario from the page's query, and falls back to an idle office", () => {
    expect(scenarioOf("?scenario=recording")).toBe("recording");
    expect(scenarioOf("?scenario=nonsense")).toBe("idle");
    expect(scenarioOf("")).toBe("idle");
  });

  it.live("signs in and answers each scenario through the real contract", () =>
    Effect.gen(function* () {
      const recording = yield* answerTo((yield* visit("recording")).recorder.status());
      const away = yield* answerTo((yield* visit("away")).recorder.status());

      expect(recording.recording?.title).toBe("Deploy retro");
      expect(away.botInOffice).toBe(false);
    }),
  );

  it.live("starts a recording when asked, and says so once the bot has", () =>
    Effect.gen(function* () {
      const { recorder } = yield* visit("idle");

      const { id } = yield* answerTo(
        recorder.submit({
          action: "start",
          title: "Standup",
          agenda: null,
          summaryStyle: "brief",
        }),
      );

      expect(yield* answerTo(recorder.find(id))).toEqual({ id, outcome: "started" });
      expect((yield* answerTo(recorder.status())).recording?.title).toBe("Standup");
    }),
  );

  it.live("opens every recording it lists", () =>
    Effect.gen(function* () {
      const { history } = yield* visit("idle");
      const { recordings } = yield* answerTo(history.newest());

      yield* Effect.forEach(recordings, ({ id, title }) =>
        answerTo(history.recording(id)).pipe(
          Effect.map((detail) => expect(detail).toMatchObject({ id, title })),
        ),
      );
    }),
  );
});

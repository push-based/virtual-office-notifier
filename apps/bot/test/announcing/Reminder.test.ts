import { assert, describe, it } from "@effect/vitest";
import { Array, Clock, DateTime, Effect, Fiber, pipe, Stream, String } from "effect";
import { TestClock } from "effect/testing";

import { OfficeEvent } from "../../src/office/OfficeEvent.ts";
import { reminders } from "../../src/announcing/Reminder.ts";
import { ORDINARY_DAY } from "../fakes.ts";

const office = { guildId: "g1", channelId: "c1" };

describe("reminders", () => {
  it.effect("fires on weekdays at 11:15 UTC+2", () =>
    Effect.gen(function* () {
      // 1970-01-08 is a Thursday.
      yield* TestClock.setTime(DateTime.toEpochMillis(ORDINARY_DAY));

      const fiber = yield* reminders(office).pipe(
        Stream.take(3),
        Stream.mapEffect((event) =>
          Clock.currentTimeMillis.pipe(Effect.map((now) => [event, now] as const)),
        ),
        Stream.runCollect,
        Effect.forkChild,
      );

      yield* TestClock.adjust("7 days");
      const fired = yield* Fiber.join(fiber);

      assert.deepStrictEqual(
        Array.map(fired, ([, now]) => DateTime.formatIso(DateTime.makeUnsafe(now))),
        ["1970-01-08T09:15:00.000Z", "1970-01-09T09:15:00.000Z", "1970-01-12T09:15:00.000Z"],
      );
      assert.deepStrictEqual(
        fired[0]?.[0],
        OfficeEvent.Reminder({ ...office, at: DateTime.makeUnsafe("1970-01-08T09:15:00Z") }),
      );
    }),
  );

  it.effect("stays quiet before the first reminder is due", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(DateTime.toEpochMillis(ORDINARY_DAY));

      const fiber = yield* reminders(office).pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.forkChild,
      );

      yield* TestClock.adjust("9 hours");
      assert.isUndefined(fiber.pollUnsafe());

      yield* TestClock.adjust("15 minutes");
      assert.strictEqual((yield* Fiber.join(fiber)).length, 1);
    }),
  );

  it.effect("skips the days off around Christmas and New Year", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-12-23T00:00:00Z")));

      const fiber = yield* reminders(office).pipe(
        Stream.take(6),
        Stream.map(({ at }) => pipe(DateTime.formatIso(at), String.slice(0, 10))),
        Stream.runCollect,
        Effect.forkChild,
      );

      yield* TestClock.adjust("16 days");

      assert.deepStrictEqual(yield* Fiber.join(fiber), [
        "2026-12-23",
        "2026-12-28",
        "2026-12-29",
        "2026-12-30",
        "2027-01-04",
        "2027-01-05",
      ]);
    }),
  );
});

import { assert, describe, it } from "@effect/vitest";
import { Array, DateTime, Effect, Fiber, Stream } from "effect";
import { TestClock } from "effect/testing";

import { greetings } from "../../src/announcing/Greeting.ts";
import { OfficeEvent } from "../../src/office/OfficeEvent.ts";

const office = { guildId: "g1", channelId: "c1" };

const greetingsFrom = Effect.fnUntraced(function* (start: string, count: number) {
  yield* TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe(start)));

  const fiber = yield* greetings(office).pipe(
    Stream.take(count),
    Stream.runCollect,
    Effect.forkChild,
  );

  yield* TestClock.adjust("20 days");

  return yield* Fiber.join(fiber);
});

describe("greetings", () => {
  it.effect("wishes people well once per festive day at 10:00 UTC+2, weekends included", () =>
    Effect.gen(function* () {
      const greeted = yield* greetingsFrom("2027-12-23T00:00:00Z", 4);

      assert.deepStrictEqual(
        Array.map(greeted, ({ at }) => DateTime.formatIso(at)),
        [
          "2027-12-24T08:00:00.000Z",
          "2027-12-25T08:00:00.000Z",
          "2027-12-31T08:00:00.000Z",
          "2028-01-01T08:00:00.000Z",
        ],
      );
    }),
  );

  it.effect("puts holidays that share a day into one greeting", () =>
    Effect.gen(function* () {
      const [greeted] = yield* greetingsFrom("2027-12-25T00:00:00Z", 1);

      assert.deepStrictEqual(
        greeted,
        OfficeEvent.Greeting({
          ...office,
          at: DateTime.makeUnsafe("2027-12-25T08:00:00Z"),
          text: "🎁 Merry Christmas, everyone! Wishing you good food and good company. 🕎 Happy Hanukkah to everyone celebrating!",
        }),
      );
    }),
  );
});

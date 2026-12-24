import { assert, describe, it } from "@effect/vitest";
import { Array, DateTime, Effect, Option, Schema } from "effect";

import {
  greetingBrief,
  GreetingReply,
  GreetingWriter,
  SolemnGreetingReply,
} from "../../src/announcing/GreetingWriter.ts";
import { captureReports, scriptedModel } from "../fakes.ts";

const tenOn = (date: string) => DateTime.makeUnsafe(`${date}T10:00:00+02:00`);

const writeWith = (reply: string, date: string) =>
  Effect.service(GreetingWriter).pipe(
    Effect.flatMap((writer) => writer.write(tenOn(date))),
    Effect.provide(
      GreetingWriter.layerProviders([
        [scriptedModel("model-1", () => Effect.succeed([{ type: "text", text: reply }]))],
      ]),
    ),
  );

describe("greetingBrief", () => {
  it("tells the model about every holiday of the day", () => {
    const { request } = greetingBrief(tenOn("2027-12-25"));

    assert.include(request, "Today is Christmas Day. ");
    assert.include(request, "Today is Hanukkah. ");
  });

  it.each([
    { date: "2027-07-14", holiday: "Bastille Day", tone: "properly funny" },
    { date: "2027-10-29", holiday: "Diwali", tone: "joyful and warm" },
    { date: "2027-03-26", holiday: "Good Friday", tone: "never call it happy" },
  ])("sets the tone for $holiday", ({ date, holiday, tone }) => {
    const { prompt, request } = greetingBrief(tenOn(date));

    assert.include(request, holiday);
    assert.include(prompt, tone);
    assert.include(prompt, "Never mention the office");
  });

  it("takes the gentler tone when a funny day shares the date with a religious one", () => {
    assert.include(greetingBrief(tenOn("2027-12-25")).prompt, "joyful and warm");
  });
});

describe("GreetingReply", () => {
  const decode = Schema.decodeOption(GreetingReply);

  it("takes one line, without the quotes models like to add", () => {
    assert.deepStrictEqual(
      decode('"🐙 Happy World Octopus Day!"\n'),
      Option.some("🐙 Happy World Octopus Day!"),
    );
  });

  it("rejects anything about the office, more than one line, and Slack link syntax", () => {
    assert.isTrue(Option.isNone(decode("🎄 Merry Christmas! The office is open.")));
    assert.isTrue(Option.isNone(decode("🎄 Merry Christmas!\nHave a cookie.")));
    assert.isTrue(Option.isNone(decode("🎄 Merry Christmas <!channel>!")));
  });
});

describe("SolemnGreetingReply", () => {
  const decode = Schema.decodeOption(SolemnGreetingReply);

  it("accepts a quiet message", () => {
    const text = "🕯️ Today is Yom Kippur. Wishing a meaningful fast to everyone observing.";

    assert.deepStrictEqual(decode(text), Option.some(text));
  });

  it("rejects happy wishes and exclamation marks", () => {
    assert.isTrue(Option.isNone(decode("🎉 Happy Yom Kippur to everyone observing.")));
    assert.isTrue(Option.isNone(decode("🕯️ Today is Good Friday, everyone!")));
  });
});

describe("GreetingWriter", () => {
  it.effect("returns what the model wrote and which model it was", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(
        yield* writeWith("🐙 Three hearts and still single.", "2027-10-08"),
        Option.some({ text: "🐙 Three hearts and still single.", model: "model-1" }),
      );
    }),
  );

  it.effect("writes nothing, and reports it, when a solemn day gets a cheerful message", () => {
    const { reports, layer } = captureReports();

    return Effect.gen(function* () {
      assert.isTrue(
        Option.isNone(yield* writeWith("🎉 Happy Good Friday, everyone!", "2027-03-26")),
      );
      assert.deepStrictEqual(
        Array.map(reports, ({ name }) => name),
        ["NoAiGreeting"],
      );
    }).pipe(Effect.provide(layer));
  });
});

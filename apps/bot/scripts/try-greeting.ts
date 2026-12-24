import { NodeHttpClient, NodeRuntime } from "@effect/platform-node";
import { Array, Config, Console, DateTime, Effect, Option, pipe, String } from "effect";

import { DEFAULT_OPENROUTER_BANTER_MODELS } from "../src/Config.ts";
import { openRouterProvider } from "../src/ai/index.ts";
import { greetingBrief, GreetingWriter } from "../src/announcing/index.ts";

const TryGreetingConfig = Config.all({
  apiKey: Config.Redacted("OPENROUTER_API_KEY"),
  model: Config.NonEmptyString("GREETING_MODEL").pipe(
    Config.withDefault(DEFAULT_OPENROUTER_BANTER_MODELS[0]),
  ),
  dates: Config.NonEmptyString("GREETING_DATES").pipe(
    Config.withDefault("2026-12-25,2027-03-26,2027-07-14,2027-10-29"),
  ),
});

const callAi = process.argv.includes("--call-ai");

const program = Effect.gen(function* () {
  const { apiKey, model, dates } = yield* TryGreetingConfig;

  const days = pipe(
    dates,
    String.split(","),
    Array.map((date) => ({ date, at: DateTime.makeUnsafe(`${date}T10:00:00+02:00`) })),
  );

  if (!callAi)
    return yield* Effect.forEach(days, ({ date, at }) => {
      const { prompt, request } = greetingBrief(at);

      return Console.log(`── ${date} ──\n${prompt}\n\n${request}\n`);
    });

  const provider = yield* openRouterProvider(apiKey, [model]);

  const writer = yield* GreetingWriter.pipe(
    Effect.provide(GreetingWriter.layerProviders([provider])),
  );

  return yield* Effect.forEach(
    days,
    ({ date, at }) =>
      writer
        .write(at)
        .pipe(
          Effect.flatMap((written) =>
            Console.log(
              `── ${date} ──\n${Option.match(written, { onNone: () => "No usable reply", onSome: ({ text, model }) => `${text}  [${model}]` })}\n`,
            ),
          ),
        ),
    { concurrency: 2 },
  );
});

program.pipe(Effect.scoped, Effect.provide(NodeHttpClient.layerUndici), NodeRuntime.runMain);

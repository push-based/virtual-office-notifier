import * as Sentry from "@sentry/effect/server";
import { Effect, Layer, Option, Redacted } from "effect";
import { constTrue } from "effect/Function";
import { HttpClient } from "effect/http";

import { SentryConfig } from "./Config.ts";

// Sends logs, traces and reported errors to Sentry, and flushes them on shutdown.
export const layerSentry = (options: Sentry.EffectServerLayerOptions) =>
  Layer.mergeAll(
    Sentry.layer(options),
    Sentry.layerTracer,
    // Alongside the console logger, so the journal keeps every line too.
    Sentry.layerLogger,
    // HTTP client spans record full request URLs, which carry account IDs. The
    // Slack and Effect AI spans already record each call.
    Layer.succeed(HttpClient.TracerDisabledWhen, constTrue),
    Layer.effectDiscard(Effect.addFinalizer(() => Effect.promise(() => Sentry.close(2000)))),
  );

export const ObservabilityLayer = Layer.unwrap(
  Effect.gen(function* () {
    const { dsn, environment, release } = yield* SentryConfig;

    return Option.match(dsn, {
      onNone: () => Layer.empty,
      onSome: (dsn) =>
        layerSentry({
          dsn: Redacted.value(dsn),
          environment,
          release: Option.getOrUndefined(release),
          // A handful of events a day, so every trace is kept.
          tracesSampleRate: 1,
        }),
    });
  }),
);

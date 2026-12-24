import { Context, type DateTime, Effect, Layer, Option, Random } from "effect";

import { BotPosts, SlackClient, type SlackError, type SlackMessage } from "../slack/index.ts";
import { SlackConfig } from "../Config.ts";
import { GreetingWriter } from "./GreetingWriter.ts";
import { HeadlineWriter } from "./HeadlineWriter.ts";
import { type HeadlinedEvent, OfficeEvent } from "../office/index.ts";
import { formatMessage, greetingMessage } from "./Announcement.ts";

interface Composed {
  readonly message: SlackMessage;
  readonly model: string | null;
}

export class SlackNotifier extends Context.Service<
  SlackNotifier,
  {
    notify(event: OfficeEvent): Effect.Effect<boolean, SlackError>;
  }
>()("bot/announcing/SlackNotifier") {
  static readonly layerNoDeps = Layer.effect(
    SlackNotifier,
    Effect.gen(function* () {
      const { channelId } = yield* SlackConfig;
      const headlines = yield* HeadlineWriter;
      const greetings = yield* GreetingWriter;
      const posts = yield* BotPosts;

      const composeGreeting = Effect.fnUntraced(function* (at: DateTime.Utc) {
        const written = yield* greetings.write(at);

        return Option.map(written, (greeting): Composed => ({
          message: greetingMessage(greeting),
          model: greeting.model,
        }));
      });

      const composeHeadlined = Effect.fnUntraced(function* (event: HeadlinedEvent) {
        const variant = yield* Random.nextInt;
        const generated = yield* headlines.write(event);

        return Option.map(formatMessage(event, variant, generated), (message): Composed => ({
          message,
          model: Option.getOrNull(Option.map(generated, ({ model }) => model)),
        }));
      });

      const notify = Effect.fn("SlackNotifier.notify")(function* (event: OfficeEvent) {
        const composed = yield* OfficeEvent.$is("Greeting")(event)
          ? composeGreeting(event.at)
          : composeHeadlined(event);

        if (Option.isNone(composed)) return false;

        const { message, model } = composed.value;

        yield* posts.post(event._tag, { channel: channelId, ...message }, model);

        return true;
      });

      return SlackNotifier.of({ notify });
    }),
  );

  static readonly layer = SlackNotifier.layerNoDeps.pipe(
    Layer.provideMerge(BotPosts.layer),
    Layer.provideMerge(SlackClient.layer),
    Layer.provide([HeadlineWriter.layer, GreetingWriter.layer]),
  );
}

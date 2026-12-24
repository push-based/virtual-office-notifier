import {
  Array,
  Context,
  type DateTime,
  Effect,
  ErrorReporter,
  Layer,
  type LogLevel,
  Option,
  Schema,
  pipe,
} from "effect";

import {
  type Brief,
  orReportedNone,
  type Providers,
  unquoted,
  writerLayer,
  writeWithProviders,
} from "../ai/index.ts";
import { type Holiday, type HolidayTone, holidayTone, observedAt } from "../office/index.ts";
import { TONE_GUIDANCE } from "./HolidayTone.ts";

const GreetingLine = (pattern: RegExp) =>
  Schema.String.pipe(
    Schema.decodeTo(
      Schema.String.check(
        Schema.isMinLength(10),
        Schema.isMaxLength(300),
        Schema.isPattern(pattern),
      ),
      unquoted,
    ),
  );

export const GreetingReply = GreetingLine(/^(?!.*\boffice\b)[^{}<>\n]+$/i);

export const SolemnGreetingReply = GreetingLine(/^(?!.*\b(?:office|happy|merry)\b)[^{}<>!\n]+$/i);

export class NoAiGreeting extends Schema.TaggedError<
  NoAiGreeting,
  { readonly brand: unique symbol }
>()("NoAiGreeting", {
  reason: Schema.String,
}) {
  override get message(): string {
    return `No AI model could write a holiday greeting, the last failed with ${this.reason}`;
  }

  override get [ErrorReporter.severity](): LogLevel.Severity {
    return "Warn";
  }

  override get [ErrorReporter.attributes]() {
    return { reason: this.reason };
  }
}

export interface WrittenGreeting {
  readonly text: string;
  readonly model: string;
}

const greetingPrompt = (tone: HolidayTone): string =>
  Array.join(
    [
      "You're the bot in a small international team's Slack channel. Once a day, when it's a holiday or an odd day somewhere in the world, you post one short message about it.",
      "You'll get today's holiday and what it's about. If there's more than one, cover them all in the same message.",
      TONE_GUIDANCE[tone],
      "Say which day it is by name, so people who've never heard of it know what you mean. Not everyone celebrates it, so for a religious or national holiday, address the people who do.",
      "Get the facts right: only use what you're told about the day, and don't make up traditions, dates or numbers.",
      "It's only a greeting. Never mention the office or work, and never invite, remind or nudge anyone to do anything.",
      "Write in English, and vary how you open it.",
      "Reply with only the message, on one line, and nothing else: no quotes, no labels, no explanation, no markdown. Start with a single fitting emoji and keep it to one or two sentences, under 250 characters.",
    ],
    "\n",
  );

const aboutHoliday = ({ name, about }: Holiday): string => `Today is ${name}. ${about}`;

export const greetingBrief = (at: DateTime.Utc): Brief<string> => {
  const tone = Option.getOrElse(holidayTone(at), (): HolidayTone => "Warm");

  return {
    prompt: greetingPrompt(tone),
    request: pipe(observedAt(at), Array.map(aboutHoliday), Array.join("\n")),
    reply: tone === "Solemn" ? SolemnGreetingReply : GreetingReply,
  };
};

export class GreetingWriter extends Context.Service<
  GreetingWriter,
  {
    write(at: DateTime.Utc): Effect.Effect<Option.Option<WrittenGreeting>>;
  }
>()("bot/announcing/GreetingWriter") {
  static readonly layerProviders = (providers: Providers) =>
    Layer.succeed(
      GreetingWriter,
      GreetingWriter.of({
        write: Effect.fn("GreetingWriter.write")(
          function* (at: DateTime.Utc) {
            const { value, model } = yield* writeWithProviders(greetingBrief(at), providers);

            return { text: value, model };
          },
          orReportedNone("write a holiday greeting", (reason) => NoAiGreeting.make({ reason })),
        ),
      }),
    );

  static readonly layerNone = Layer.succeed(
    GreetingWriter,
    GreetingWriter.of({ write: () => Effect.succeedNone }),
  );

  static readonly layer = writerLayer({
    withProviders: ({ banter }) => GreetingWriter.layerProviders(banter),
    withoutProviders: GreetingWriter.layerNone,
    withoutProvidersNote: "No AI provider configured, so holidays get no greeting",
  });
}

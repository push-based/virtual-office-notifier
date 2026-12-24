import {
  Array,
  ConfigProvider,
  DateTime,
  Duration,
  Effect,
  ErrorReporter,
  Layer,
  Option,
  Predicate,
  Queue,
  Random,
  Redacted,
  Ref,
  Schedule,
  Schema,
  Stream,
  String,
} from "effect";
import { LanguageModel, Model } from "effect/ai";
import { CurrentRequester, SignedIn, Unauthorized } from "office-domain/RecordingApi";
import {
  HttpClient,
  HttpClientRequest as ClientRequest,
  HttpClientError,
  type HttpClientRequest,
  HttpClientResponse,
} from "effect/http";
import { HttpApiMiddleware } from "effect/http-api";

import { ActivityRecorder } from "../src/activity/ActivityRecorder.ts";
import { BotPosts } from "../src/slack/BotPosts.ts";
import { DiscordGateway, type TestGateway } from "../src/office/DiscordGateway.ts";
import { GreetingWriter } from "../src/announcing/GreetingWriter.ts";
import { HeadlineWriter } from "../src/announcing/HeadlineWriter.ts";
import { HistoryUnavailable } from "../src/activity/OfficeHistory.ts";
import { OfficeSeat } from "../src/office/OfficeSeat.ts";
import type { SlackMessage } from "../src/slack/SlackMessage.ts";
import {
  type Engagement,
  type FileUpload,
  type OutgoingMessage,
  SlackClient,
  SlackError,
  type SlackErrorReason,
  type FetchedMessage,
  type SlackProfile,
  type ThreadMessage,
} from "../src/slack/SlackClient.ts";
import {
  type ConsideredMessage,
  type DecisionRecord,
  type LinkedMember,
  type PostInSlack,
  type ReactionRecord,
  type ResponderSettings,
  SlackHistory,
  type SlackPost,
  TIDIED_KINDS,
} from "../src/slack/SlackHistory.ts";
import { SlackNotifier } from "../src/announcing/SlackNotifier.ts";
import { OfficeEvent } from "../src/office/OfficeEvent.ts";
import type { TimedVoiceEffect } from "../src/office/VoiceEffect.ts";
import type { VoiceObservation } from "../src/office/VoiceObservation.ts";

export const SLACK_ENV = {
  SLACK_BOT_TOKEN: "xoxb-bot-secret",
  SLACK_APP_TOKEN: "xapp-app-secret",
  SLACK_CHANNEL_ID: "C-OFFICE",
};

// The test clock starts on New Year's Day 1970, so tests about any other day
// start a week later, on a Thursday that's no holiday.
export const ORDINARY_DAY = DateTime.makeUnsafe("1970-01-08T00:00:00Z");

export const opened = OfficeEvent.Opened({
  userId: "u1",
  displayName: "Ada",
  avatarUrl: "https://cdn.discordapp.com/avatars/u1/a.png",
  guildId: "g1",
  channelId: "c1",
  at: ORDINARY_DAY,
});

// Always picks the first phrasing, so tests can assert exact text.
export const firstVariant = Effect.provideService(Random.Random, {
  nextIntUnsafe: () => 0,
  nextDoubleUnsafe: () => 0,
});

export type Reply = (
  request: HttpClientRequest.HttpClientRequest,
) => Effect.Effect<HttpClientResponse.HttpClientResponse, HttpClientError.HttpClientError>;

export const respond =
  (status: number, body: string, headers: Record<string, string> = {}): Reply =>
  (request) =>
    Effect.succeed(HttpClientResponse.fromWeb(request, new Response(body, { status, headers })));

export const slackOk = (
  fields: Readonly<Record<string, Schema.Json>> = {},
  headers: Record<string, string> = {},
): Reply => respond(200, JSON.stringify({ ok: true, ...fields }), headers);

export const slackError = (error: string, headers: Record<string, string> = {}): Reply =>
  respond(200, JSON.stringify({ ok: false, error }), headers);

export const ok = slackOk({ channel: SLACK_ENV.SLACK_CHANNEL_ID, ts: "1700000000.000100" });

export const networkDown: Reply = (request) =>
  Effect.fail(
    new HttpClientError.HttpClientError({
      reason: new HttpClientError.TransportError({
        request,
        description: "connect ECONNREFUSED",
      }),
    }),
  );

export const hang: Reply = () => Effect.never;

export const requestText = (request: HttpClientRequest.HttpClientRequest): string =>
  Predicate.isTagged(request.body, "Uint8Array") ? new TextDecoder().decode(request.body.body) : "";

export const requestJson = (request: HttpClientRequest.HttpClientRequest): Schema.Json =>
  JSON.parse(requestText(request));

// A fake Slack Web API: serves the scripted replies in order, repeating the
// last one, and records every request so tests can count attempts.
export const makeFakeSlackHttp = Effect.fnUntraced(function* (replies: ReadonlyArray<Reply>) {
  const requests = yield* Ref.make<ReadonlyArray<HttpClientRequest.HttpClientRequest>>([]);

  const client = HttpClient.make((request) =>
    Ref.modify(requests, (sent) => [sent.length, [...sent, request]]).pipe(
      Effect.flatMap((index) => (replies[index] ?? replies.at(-1) ?? ok)(request)),
    ),
  );

  return { layer: Layer.succeed(HttpClient.HttpClient, client), requests: Ref.get(requests) };
});

const decodeJson = Schema.decodeEffect(Schema.fromJsonString(Schema.Unknown));

const decodePostText = Schema.decodeEffect(
  Schema.fromJsonString(Schema.Struct({ text: Schema.String })),
);

const isPost = (request: HttpClientRequest.HttpClientRequest): boolean =>
  request.url === "https://slack.com/api/chat.postMessage";

export const makeFakeSlack = Effect.fnUntraced(function* (
  replies: ReadonlyArray<Reply>,
  headlines: Layer.Layer<HeadlineWriter> = HeadlineWriter.layerFixed,
  history?: Layer.Layer<SlackHistory>,
  greetings: Layer.Layer<GreetingWriter> = GreetingWriter.layerNone,
) {
  const http = yield* makeFakeSlackHttp(replies);
  const fakeHistory = yield* makeFakeSlackHistory();

  const layer = SlackNotifier.layerNoDeps.pipe(
    Layer.provide(BotPosts.layer),
    Layer.provideMerge(SlackClient.layerNoDeps),
    Layer.provide(http.layer),
    Layer.provide([headlines, greetings]),
    Layer.provide(history ?? fakeHistory.layer),
  );

  const posts = http.requests.pipe(Effect.map((sent) => Array.filter(sent, isPost)));

  return {
    layer,
    requests: http.requests,
    recordedPosts: fakeHistory.posts,
    postedTexts: posts.pipe(
      Effect.flatMap((sent) =>
        Effect.forEach(sent, (request) =>
          request.pipe(
            requestText,
            decodePostText,
            Effect.map(({ text }) => text),
          ),
        ),
      ),
    ),
    postedBodies: posts.pipe(
      Effect.flatMap((sent) =>
        Effect.forEach(sent, (request) => request.pipe(requestText, decodeJson)),
      ),
    ),
  };
});

// Collects what the program would record, without a database.
export const makeFakeRecorder = Effect.fnUntraced(function* () {
  const recorded = yield* Ref.make<ReadonlyArray<VoiceObservation>>([]);
  const effects = yield* Ref.make<ReadonlyArray<TimedVoiceEffect>>([]);
  const observed = yield* Queue.unbounded<VoiceObservation>();

  const layer = Layer.succeed(
    ActivityRecorder,
    ActivityRecorder.of({
      record: (observation) =>
        Ref.update(recorded, (all) => [...all, observation]).pipe(
          Effect.andThen(Queue.offer(observed, observation)),
          Effect.asVoid,
        ),
      recordEffect: (effect) => Ref.update(effects, (all) => [...all, effect]),
    }),
  );

  return {
    layer,
    recorded: Ref.get(recorded),
    recordedEffects: Ref.get(effects),
    awaitRecorded: (count: number) => Queue.takeN(observed, count).pipe(Effect.asVoid),
  };
});

export const greetingWriter = (text: string) =>
  Layer.succeed(
    GreetingWriter,
    GreetingWriter.of({ write: () => Effect.succeedSome({ text, model: "test/model" }) }),
  );

// A language model that answers with whatever `generateText` says, so tests can
// script replies and see what each call was sent.
export const scriptedModel = (
  name: string,
  generateText: Parameters<typeof LanguageModel.make>[0]["generateText"],
) =>
  Model.make(
    "test",
    name,
    Layer.effect(
      LanguageModel.LanguageModel,
      LanguageModel.make({ generateText, streamText: () => Stream.empty }),
    ),
  );

export const gatewayWithSeat = (options: TestGateway) =>
  OfficeSeat.layer.pipe(Layer.provideMerge(DiscordGateway.layerTest(options)));

export const withEnv = (env: Record<string, string>) =>
  Effect.provideService(ConfigProvider.ConfigProvider, ConfigProvider.fromEnv({ env }));

// Gives work running on other fibers, and in-process I/O such as PGlite, a turn
// of the event loop between checks, so tests wait for what they're after
// without sleeping on the wall clock. The bound turns a hang into a failure.
const MAX_POLLS = 10_000;

const everyTurn = Schedule.recurs(MAX_POLLS).pipe(Schedule.tap(() => Effect.yieldNow));

export const pollUntil = <A, E, R>(poll: Effect.Effect<A, E, R>, done: (value: A) => boolean) =>
  Effect.repeat(poll, { until: done, schedule: everyTurn }).pipe(
    Effect.filterOrElse(done, (value) =>
      Effect.die(
        new Error(`Still waiting after ${MAX_POLLS} turns, last saw ${globalThis.String(value)}`),
      ),
    ),
  );

interface Report {
  readonly name: string;
  readonly message: string;
  readonly severity: string;
}

// Collects what would be reported to Sentry.
export const captureReports = () => {
  const reports: Array<Report> = [];

  const layer = ErrorReporter.layer([
    ErrorReporter.make(({ error, severity }) => {
      reports.push({ name: error.name, message: error.message, severity });
    }),
  ]);

  return { reports, layer };
};

export const DEFAULT_SETTINGS: ResponderSettings = {
  enabled: true,
  clefModel: "@cf/cloudflare/clef",
  minConfidence: 0.7,
  maxRepliesPerDay: 20,
  maxReactionsPerDay: 30,
  maxRepliesPerThread: 3,
  staleAfter: Duration.minutes(2),
  clefThreadMessages: 10,
  writerThreadMessages: 50,
  reactionEmoji: ["joy", "eyes", "raised_hands"],
};

interface FakeHistoryOptions {
  readonly settings?: ResponderSettings | undefined;
  readonly members?: ReadonlyMap<string, LinkedMember> | undefined;
  readonly postsUnavailable?: boolean | undefined;
}

// Keeps what would be stored in memory, and counts caps the way the database does.
export const makeFakeSlackHistory = Effect.fnUntraced(function* (options: FakeHistoryOptions = {}) {
  const settings = yield* Ref.make(Option.some(options.settings ?? DEFAULT_SETTINGS));
  const posts = yield* Ref.make<ReadonlyArray<SlackPost>>([]);
  const messages = yield* Ref.make<ReadonlyArray<ConsideredMessage>>([]);
  const decisions = yield* Ref.make<ReadonlyArray<DecisionRecord>>([]);
  const reactions = yield* Ref.make<ReadonlyArray<ReactionRecord>>([]);
  const deleted = yield* Ref.make<ReadonlyArray<PostInSlack>>([]);
  const members = options.members ?? new Map<string, LinkedMember>();

  const isDeleted = (all: ReadonlyArray<PostInSlack>, post: PostInSlack) =>
    Array.some(all, ({ channel, ts }) => channel === post.channel && ts === post.ts);

  const replies = Ref.get(posts).pipe(
    Effect.map((all) => Array.filter(all, (post) => post.kind === "Reply")),
  );

  const layer = Layer.succeed(
    SlackHistory,
    SlackHistory.of({
      settings: Ref.get(settings).pipe(
        Effect.flatMap(
          Option.match({
            onNone: () => Effect.fail(HistoryUnavailable.make({ reason: "No settings" })),
            onSome: Effect.succeed,
          }),
        ),
      ),
      recordPost: (post) =>
        options.postsUnavailable === true
          ? Effect.fail(HistoryUnavailable.make({ reason: "The database is down" }))
          : Ref.update(posts, (all) => [...all, post]),
      recordMessage: (message) =>
        Ref.modify(messages, (all) => [all.length + 1, [...all, message]]),
      recordDecision: (decision) => Ref.update(decisions, (all) => [...all, decision]),
      recordReaction: (reaction) => Ref.update(reactions, (all) => [...all, reaction]),
      repliesSince: (from) =>
        replies.pipe(
          Effect.map(
            (all) =>
              Array.filter(all, (post) => DateTime.isGreaterThanOrEqualTo(post.postedAt, from))
                .length,
          ),
        ),
      reactionsSince: (from) =>
        Ref.get(decisions).pipe(
          Effect.map(
            (all) =>
              Array.filter(
                all,
                (decision) =>
                  decision.outcome === "reacted" &&
                  DateTime.isGreaterThanOrEqualTo(decision.decidedAt, from),
              ).length,
          ),
        ),
      repliesInThread: (channel, threadTs) =>
        replies.pipe(
          Effect.map(
            (all) =>
              Array.filter(all, (post) => post.channel === channel && post.threadTs === threadTs)
                .length,
          ),
        ),
      tidiedPostsInSlackBefore: (until) =>
        Effect.gen(function* () {
          const all = yield* Ref.get(posts);
          const gone = yield* Ref.get(deleted);

          const shown = Array.filter(
            all,
            (post) =>
              Array.contains(TIDIED_KINDS, post.kind) &&
              post.threadTs === null &&
              DateTime.isLessThan(post.postedAt, until) &&
              !isDeleted(gone, post),
          );

          return Array.map(shown, ({ channel, ts }) => ({ channel, ts }));
        }),
      recordDeleted: (post) => Ref.update(deleted, (all) => [...all, post]),
      linkMember: (slackUserId) => Effect.succeed(Option.fromUndefinedOr(members.get(slackUserId))),
    }),
  );

  return {
    layer,
    setSettings: (next: Option.Option<ResponderSettings>) => Ref.set(settings, next),
    posts: Ref.get(posts),
    messages: Ref.get(messages),
    decisions: Ref.get(decisions),
    reactions: Ref.get(reactions),
    deleted: Ref.get(deleted),
  };
});

export const BOT_USER_ID = "UBOT";

export interface FakeSlackClientOptions {
  readonly threads?: ReadonlyMap<string, ReadonlyArray<ThreadMessage>> | undefined;
  readonly profiles?: ReadonlyMap<string, SlackProfile> | undefined;
  readonly postFailure?: SlackErrorReason | undefined;
  readonly permalinkFailure?: SlackErrorReason | undefined;
  readonly updateFailure?: SlackErrorReason | undefined;
  readonly engagement?: ReadonlyMap<string, Engagement> | undefined;
  readonly engagementFailures?: ReadonlyMap<string, SlackErrorReason> | undefined;
  readonly channelPosts?: ReadonlyArray<FetchedMessage> | undefined;
  readonly threadPosts?: ReadonlyMap<string, ReadonlyArray<FetchedMessage>> | undefined;
}

interface RewrittenMessage {
  readonly channel: string;
  readonly ts: string;
  readonly text: string;
  readonly blocks: Option.Option<Schema.JsonArray>;
}

interface UpdatedMessage {
  readonly channel: string;
  readonly ts: string;
  readonly message: SlackMessage;
}

export const permalinkOf = (channel: string, ts: string) =>
  `https://office.slack.com/archives/${channel}/p${String.replace(".", "")(ts)}`;

// Slack in memory: posts land in their thread, so later reads see them.
export const makeFakeSlackClient = Effect.fnUntraced(function* (
  options: FakeSlackClientOptions = {},
) {
  const posts = yield* Ref.make<ReadonlyArray<OutgoingMessage>>([]);
  const reactions = yield* Ref.make<ReadonlyArray<readonly [string, string, string]>>([]);
  const uploads = yield* Ref.make<ReadonlyArray<FileUpload>>([]);
  const updates = yield* Ref.make<ReadonlyArray<UpdatedMessage>>([]);
  const deletions = yield* Ref.make<ReadonlyArray<readonly [string, string]>>([]);
  const rewrites = yield* Ref.make<ReadonlyArray<RewrittenMessage>>([]);
  const deletedFiles = yield* Ref.make<ReadonlyArray<string>>([]);
  const threads = yield* Ref.make(new Map(options.threads ?? []));
  const profiles = options.profiles ?? new Map<string, SlackProfile>();

  const postMessage = (message: OutgoingMessage) =>
    options.postFailure === undefined
      ? Ref.modify(posts, (all) => {
          const ts = `${900 + all.length}.0`;

          return [{ ts, threadTs: message.threadTs ?? ts }, [...all, message]] as const;
        }).pipe(
          Effect.tap(({ ts, threadTs }) =>
            Ref.update(threads, (all) =>
              new Map(all).set(threadTs, [
                ...(all.get(threadTs) ?? []),
                { ts, userId: BOT_USER_ID, text: message.text },
              ]),
            ),
          ),
          Effect.map(({ ts }) => ({ channel: message.channel, ts })),
        )
      : Effect.fail(SlackError.make({ reason: options.postFailure }));

  const layer = Layer.succeed(
    SlackClient,
    SlackClient.of({
      postMessage,
      updateMessage: (channel, ts, message) =>
        options.updateFailure === undefined
          ? Ref.update(updates, (all) => [...all, { channel, ts, message }])
          : Effect.fail(SlackError.make({ reason: options.updateFailure })),
      deleteMessage: (channel, ts) =>
        Ref.update(deletions, (all) => [...all, [channel, ts] as const]),
      engagement: (_channel, ts) =>
        Option.match(Option.fromUndefinedOr(options.engagementFailures?.get(ts)), {
          onNone: () => Effect.succeed(options.engagement?.get(ts) ?? { reactions: 0, replies: 0 }),
          onSome: (reason) => Effect.fail(SlackError.make({ reason })),
        }),
      addReaction: (channel, ts, emoji) =>
        Ref.update(reactions, (all) => [...all, [channel, ts, emoji] as const]),
      uploadFile: (upload) => Ref.update(uploads, (all) => [...all, upload]),
      threadReplies: (_channel, threadTs) =>
        Ref.get(threads).pipe(Effect.map((all) => all.get(threadTs) ?? [])),
      channelPosts: () => Stream.fromIterable(options.channelPosts ?? []),
      threadPosts: (_channel, threadTs) =>
        Stream.fromIterable(options.threadPosts?.get(threadTs) ?? []),
      rewriteMessage: (channel, ts, text, blocks) =>
        Ref.update(rewrites, (all) => [...all, { channel, ts, text, blocks }]),
      deleteFile: (fileId) => Ref.update(deletedFiles, (all) => [...all, fileId]),
      userProfile: (userId) =>
        Effect.succeed(profiles.get(userId) ?? { displayName: userId, realName: "" }),
      permalink: (channel, ts) =>
        options.permalinkFailure === undefined
          ? Effect.succeed(permalinkOf(channel, ts))
          : Effect.fail(SlackError.make({ reason: options.permalinkFailure })),
      openDirectMessage: (userId) => Effect.succeed(`D-${userId}`),
      openView: () => Effect.void,
      botUserId: Effect.succeed(BOT_USER_ID),
      openConnection: Effect.never,
    }),
  );

  return {
    layer,
    posts: Ref.get(posts),
    reactions: Ref.get(reactions),
    uploads: Ref.get(uploads),
    updates: Ref.get(updates),
    deletions: Ref.get(deletions),
    rewrites: Ref.get(rewrites),
    deletedFiles: Ref.get(deletedFiles),
  };
});

export const VALID_SESSION = "valid-session";

export const signedInAs = (requester: CurrentRequester["Service"]) =>
  Layer.succeed(
    SignedIn,
    SignedIn.of({
      session: (httpEffect, { credential }) =>
        Redacted.value(credential) === VALID_SESSION
          ? Effect.provideService(httpEffect, CurrentRequester, requester)
          : Effect.fail(Unauthorized.make()),
    }),
  );

export const withSession = (session: string) =>
  HttpApiMiddleware.layerClient(SignedIn, ({ next, request }) =>
    next(ClientRequest.bearerToken(request, session)),
  );

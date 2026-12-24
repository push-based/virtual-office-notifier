import type { HttpErrorResponse } from "@angular/common/http";

const NOT_THERE = "it isn't there any more";

const REASONS: ReadonlyMap<string, string> = new Map([
  ["BadRequest", "the Worker turned the request down"],
  ["ServiceUnavailable", "the bot's records are out of reach"],
  ["Unauthorized", "the sign-in ran out, so reopen the Activity"],
  ["DiscordRefused", "Discord turned the sign-in down"],
  ["RequestNotFound", NOT_THERE],
  ["RecordingNotFound", NOT_THERE],
  ["EditNotFound", NOT_THERE],
  ["WithdrawalNotFound", NOT_THERE],
  ["ErasureNotFound", NOT_THERE],
  ["NotAnAdmin", "only the office admins can see this"],
]);

export class ApiFailure extends Error {
  override readonly name = "ApiFailure";

  readonly status: number;

  readonly tag: string | null;

  constructor(reason: string, status: number, tag: string | null = null) {
    super(reason);
    this.status = status;
    this.tag = tag;
  }
}

const describeStatus = (path: string, status: number): string => {
  if (status === 0) return `${path} didn't answer`;

  return status >= 200 && status < 300
    ? `${path} answered with something unexpected`
    : `${path} answered ${status}`;
};

export const apiFailureOf = (path: string, response: HttpErrorResponse): ApiFailure => {
  const tag: string | null = response.error?._tag ?? null;

  const reason =
    (tag === null ? undefined : REASONS.get(tag)) ?? describeStatus(path, response.status);

  return new ApiFailure(reason, response.status, tag);
};

export const isUnanswered = (cause: unknown): boolean =>
  cause instanceof ApiFailure && cause.status === 0;

export const reasonOf = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause);

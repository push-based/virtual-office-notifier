import { HttpClient, provideHttpClient, withInterceptors } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from "@angular/common/http/testing";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { Session } from "../session/session.ts";
import { GatewayFailures } from "../telemetry/gateway-failures.ts";
import { ApiFailure, isUnanswered, reasonOf } from "./api-failure.ts";
import {
  ANSWER_TIMEOUT_MS,
  failureInterceptor,
  gatewayInterceptor,
  RETRIES,
  RETRY_DELAY_MS,
  sessionInterceptor,
} from "./interceptors.ts";

const UNAVAILABLE = { status: 503, statusText: "" };

const setup = () => {
  const token = signal<string | null>(null);
  const reported: Array<string> = [];

  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(
        withInterceptors([sessionInterceptor, failureInterceptor, gatewayInterceptor]),
      ),
      provideHttpClientTesting(),
      { provide: Session, useValue: { token } },
      {
        provide: GatewayFailures,
        useValue: {
          retrying: (path: string, { status }: { readonly status: number }) =>
            reported.push(`retrying ${path} ${status}`),
          gaveUp: (path: string, { status }: { readonly status: number }) =>
            reported.push(`gave up ${path} ${status}`),
        },
      },
    ],
  });

  const http = TestBed.inject(HttpClient);
  const server = TestBed.inject(HttpTestingController);

  const failureOf = (sent: Promise<object>): Promise<ApiFailure> =>
    sent.then(
      () => {
        throw new Error("The request went through");
      },
      (cause: ApiFailure) => cause,
    );

  return {
    token,
    reported,
    server,
    get: () => firstValueFrom(http.get("/api/status")),
    failedGet: () => failureOf(firstValueFrom(http.get("/api/status"))),
    failedPost: () => failureOf(firstValueFrom(http.post("/api/requests", { action: "stop" }))),
  };
};

const refuse = (request: TestRequest, tag: string, status: number) =>
  request.flush({ _tag: tag }, { status, statusText: "" });

describe("talking to the Worker", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("sends no credentials before sign-in, and the session as a bearer token after", () => {
    const { get, server, token } = setup();

    void get();
    expect(server.expectOne("/api/status").request.headers.has("authorization")).toBe(false);

    token.set("session-1");
    void get();
    expect(server.expectOne("/api/status").request.headers.get("authorization")).toBe(
      "Bearer session-1",
    );
  });

  it("names the endpoint and the status when the Worker answers one it never declared", async () => {
    const { failedGet, server } = setup();
    const failed = failedGet();

    server.expectOne("/api/status").flush("", { status: 500, statusText: "" });

    expect(reasonOf(await failed)).toBe("/api/status answered 500");
  });

  it("asks again when Discord's proxy briefly answers 503, and reports only the retry", async () => {
    const { get, reported, server } = setup();
    const answer = get();

    server.expectOne("/api/status").flush("", UNAVAILABLE);
    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS - 1);
    server.expectNone("/api/status");
    await vi.advanceTimersByTimeAsync(1);
    server.expectOne("/api/status").flush({ botInOffice: true });

    expect(await answer).toEqual({ botInOffice: true });
    expect(reported).toEqual(["retrying /api/status 503"]);
  });

  it("says the endpoint didn't answer once the retries are used up, and reports it", async () => {
    const { failedGet, reported, server } = setup();
    const failed = failedGet();

    for (let attempt = 0; attempt < RETRIES; attempt += 1) {
      server.expectOne("/api/status").error(new ProgressEvent("error"));
      await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS);
    }

    server.expectOne("/api/status").error(new ProgressEvent("error"));

    const failure = await failed;

    expect(reasonOf(failure)).toBe("/api/status didn't answer");
    expect(isUnanswered(failure)).toBe(true);
    expect(reported).toEqual([
      "retrying /api/status 0",
      "retrying /api/status 0",
      "retrying /api/status 0",
      "gave up /api/status 0",
    ]);
  });

  it("gives up on an attempt that hangs, and asks again", async () => {
    const { get, reported, server } = setup();
    const answer = get();
    const hanging = server.expectOne("/api/status");

    await vi.advanceTimersByTimeAsync(ANSWER_TIMEOUT_MS);
    expect(hanging.cancelled).toBe(true);
    expect(reported).toEqual(["retrying /api/status 0"]);

    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS);
    server.expectOne("/api/status").flush({ botInOffice: true });

    expect(await answer).toEqual({ botInOffice: true });
  });

  it("never sends a request that changes something twice, but reports the proxy's answer", async () => {
    const { failedPost, reported, server } = setup();
    const failed = failedPost();

    server.expectOne("/api/requests").flush("", UNAVAILABLE);
    const failure = await failed;

    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS * RETRIES);
    server.expectNone("/api/requests");

    expect(reasonOf(failure)).toBe("/api/requests answered 503");
    expect(isUnanswered(failure)).toBe(false);
    expect(reported).toEqual(["gave up /api/requests 503"]);
  });

  it("says in words when the Worker itself says the bot's records are out of reach", async () => {
    const { failedPost, server } = setup();
    const failed = failedPost();

    refuse(server.expectOne("/api/requests"), "ServiceUnavailable", 503);

    expect(reasonOf(await failed)).toBe("the bot's records are out of reach");
  });

  it("doesn't ask again or report when the Worker itself refused", async () => {
    const { failedGet, reported, server } = setup();
    const failed = failedGet();

    refuse(server.expectOne("/api/status"), "Unauthorized", 401);

    expect(reasonOf(await failed)).toBe("the sign-in ran out, so reopen the Activity");
    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS);
    server.expectNone("/api/status");
    expect(reported).toEqual([]);
  });
});

import { ApplicationRef, ErrorHandler } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import * as Sentry from "@sentry/browser";
import type { Telemetry as TelemetryConfig } from "office-domain/wire";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { appConfig } from "../app.config.ts";
import { provideFakeSession } from "../testing/fake-session.ts";
import { sentryOptionsFor, Telemetry } from "./telemetry.ts";

const config: TelemetryConfig = {
  dsn: "https://public@o1.ingest.sentry.io/42",
  environment: "production",
  release: "abc123",
};

const starting = (answer: TelemetryConfig | null) => {
  const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(Response.json(answer)));

  vi.stubGlobal("fetch", fetch);
  TestBed.configureTestingModule({
    providers: [...appConfig.providers, provideFakeSession()],
  });
  TestBed.inject(Telemetry).start();

  return fetch;
};

describe("the telemetry", () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    await Sentry.close();
  });

  it("starts nothing and drops what's reported when the Worker has no DSN", async () => {
    const send = vi.fn();
    const fetch = starting(null);

    TestBed.inject(Telemetry).report(send);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fetch).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
    expect(Sentry.getClient()).toBeUndefined();
  });

  it("starts Sentry with what the Worker serves, without console breadcrumbs", async () => {
    starting(config);
    await vi.waitFor(() => expect(Sentry.getClient()).toBeDefined());

    const client = Sentry.getClient();

    expect(client?.getOptions()).toMatchObject({
      dsn: config.dsn,
      environment: "production",
      release: "abc123",
      tunnel: "/api/sentry",
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] },
    });
    expect(client?.getIntegrationByName("BrowserTracing")).toBeDefined();
    expect(client?.getIntegrationByName("Console")).toBeUndefined();
  });

  it("reports what went wrong before Sentry had started", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue(undefined);
    const crash = new Error("The page caught fire");
    const reported: Array<string | undefined> = [];

    starting(config);
    TestBed.inject(ErrorHandler).handleError(crash);
    TestBed.inject(Telemetry).report((sentry) => {
      sentry.addEventProcessor((event) => {
        reported.push(event.message ?? event.exception?.values?.[0]?.value);

        return event;
      });
      sentry.captureException(new Error("Reported later"));
    });

    await vi.waitFor(() => expect(reported).toContain("Reported later"));
    expect(log).toHaveBeenCalled();
  });

  it("leaves the release out when the Worker has none", () => {
    expect(sentryOptionsFor(Sentry, { ...config, release: null }).release).toBeUndefined();
  });
});

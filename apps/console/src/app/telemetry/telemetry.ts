import { HttpClient } from "@angular/common/http";
import { ErrorHandler, Service, inject } from "@angular/core";
import type { BrowserOptions } from "@sentry/browser";
import { type Telemetry as TelemetryConfig, TUNNEL_PATH } from "office-domain/wire";
import { AsyncSubject, catchError, from, map, of, switchMap } from "rxjs";

import { loadSentry, type SentryModule } from "./sentry.ts";

export const sentryOptionsFor = (
  Sentry: SentryModule,
  { dsn, environment, release }: TelemetryConfig,
): BrowserOptions => ({
  dsn,
  environment,
  release: release ?? undefined,
  tunnel: TUNNEL_PATH,
  tracesSampleRate: 1,
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] },
  integrations: (defaults) => [
    ...defaults.filter(({ name }) => name !== "Console"),
    Sentry.breadcrumbsIntegration({ dom: false }),
    Sentry.browserTracingIntegration(),
  ],
});

@Service()
export class Telemetry {
  private readonly http = inject(HttpClient);

  private readonly sentry = new AsyncSubject<SentryModule | null>();

  start(): void {
    this.http
      .get<TelemetryConfig | null>("/api/telemetry")
      .pipe(
        switchMap((config) => (config === null ? of(null) : this.startSentry(config))),
        catchError(() => of(null)),
      )
      .subscribe(this.sentry);
  }

  report(send: (sentry: SentryModule) => void): void {
    this.sentry.subscribe((sentry) => {
      if (sentry !== null) send(sentry);
    });
  }

  private startSentry(config: TelemetryConfig) {
    return from(loadSentry()).pipe(
      map((sentry) => {
        sentry.init(sentryOptionsFor(sentry, config));

        return sentry;
      }),
    );
  }
}

@Service({ autoProvided: false })
export class ReportingErrorHandler extends ErrorHandler {
  private readonly telemetry = inject(Telemetry);

  override handleError(cause: unknown): void {
    super.handleError(cause);
    this.telemetry.report((sentry) => sentry.captureException(cause));
  }
}

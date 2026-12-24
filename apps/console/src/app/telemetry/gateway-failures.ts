import type { HttpErrorResponse } from "@angular/common/http";
import { Service, inject } from "@angular/core";

import { Telemetry } from "./telemetry.ts";

export const BODY_LIMIT = 200;

const SAFE_HEADERS = ["retry-after", "cf-ray", "server", "via", "content-type"] as const;

type FailureDetails = Readonly<Record<string, string>>;

const bodyOf = ({ error, status }: HttpErrorResponse): string | null => {
  if (status === 0 || error === null) return null;

  return error instanceof Object ? JSON.stringify(error) : String(error);
};

export const describeGatewayFailure = (response: HttpErrorResponse): FailureDetails => {
  const headers = SAFE_HEADERS.flatMap((name) => {
    const value = response.headers.get(name);

    return value === null ? [] : [[name, value] as const];
  });

  const body = bodyOf(response);

  return Object.fromEntries([
    ["status", String(response.status)],
    ...headers,
    ...(body === null ? [] : [["body", body.slice(0, BODY_LIMIT)] as const]),
  ]);
};

@Service()
export class GatewayFailures {
  private readonly telemetry = inject(Telemetry);

  retrying(path: string, response: HttpErrorResponse): void {
    this.telemetry.report((sentry) =>
      sentry.addBreadcrumb({
        category: "http.retry",
        level: "warning",
        message: `${path} answered ${response.status}, asking again`,
        data: describeGatewayFailure(response),
      }),
    );
  }

  gaveUp(path: string, response: HttpErrorResponse): void {
    this.telemetry.report((sentry) =>
      sentry.captureMessage(`${path} kept answering ${response.status}`, {
        level: "warning",
        fingerprint: ["gateway-failure", String(response.status)],
        contexts: { response: describeGatewayFailure(response) },
      }),
    );
  }
}

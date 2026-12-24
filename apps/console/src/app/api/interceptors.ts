import { HttpErrorResponse, type HttpInterceptorFn } from "@angular/common/http";
import { inject } from "@angular/core";
import { catchError, retry, tap, throwError, timeout, timer } from "rxjs";

import { Session } from "../session/session.ts";
import { GatewayFailures } from "../telemetry/gateway-failures.ts";
import { apiFailureOf } from "./api-failure.ts";

export const RETRIES = 3;

export const RETRY_DELAY_MS = 2000;

export const ANSWER_TIMEOUT_MS = 15_000;

const GATEWAY_STATUSES: ReadonlySet<number> = new Set([0, 502, 503, 504]);

const isGatewayFailure = (cause: unknown): cause is HttpErrorResponse =>
  cause instanceof HttpErrorResponse && GATEWAY_STATUSES.has(cause.status);

export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(Session).token();

  return next(
    token === null ? request : request.clone({ setHeaders: { authorization: `Bearer ${token}` } }),
  );
};

export const failureInterceptor: HttpInterceptorFn = (request, next) =>
  next(request).pipe(
    catchError((cause: unknown) =>
      throwError(() =>
        cause instanceof HttpErrorResponse ? apiFailureOf(request.url, cause) : cause,
      ),
    ),
  );

export const gatewayInterceptor: HttpInterceptorFn = (request, next) => {
  const failures = inject(GatewayFailures);

  return next(request).pipe(
    timeout({
      each: ANSWER_TIMEOUT_MS,
      with: () => throwError(() => new HttpErrorResponse({ status: 0, url: request.url })),
    }),
    retry({
      count: request.method === "GET" ? RETRIES : 0,
      delay: (cause: unknown) => {
        if (!isGatewayFailure(cause)) return throwError(() => cause);

        failures.retrying(request.url, cause);

        return timer(RETRY_DELAY_MS);
      },
    }),
    tap({
      error: (cause: unknown) => {
        if (isGatewayFailure(cause)) failures.gaveUp(request.url, cause);
      },
    }),
  );
};

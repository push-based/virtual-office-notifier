import { provideHttpClient, withInterceptors } from "@angular/common/http";
import {
  type ApplicationConfig,
  ErrorHandler,
  provideBrowserGlobalErrorListeners,
} from "@angular/core";

import { failureInterceptor, gatewayInterceptor, sessionInterceptor } from "./api/interceptors.ts";
import { ReportingErrorHandler } from "./telemetry/telemetry.ts";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(
      withInterceptors([sessionInterceptor, failureInterceptor, gatewayInterceptor]),
    ),
    { provide: ErrorHandler, useClass: ReportingErrorHandler },
  ],
};

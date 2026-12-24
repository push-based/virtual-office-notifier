import { mergeApplicationConfig } from "@angular/core";
import {
  bootstrapApplication,
  provideClientHydration,
  withNoHttpTransferCache,
} from "@angular/platform-browser";
import { provideServerRendering, renderApplication } from "@angular/platform-server";

import { appConfig } from "./app/app.config.ts";
import { App } from "./app/app.ts";

const serverConfig = mergeApplicationConfig(appConfig, {
  providers: [provideServerRendering(), provideClientHydration(withNoHttpTransferCache())],
});

export const renderFirstScreen = (document: string): Promise<string> =>
  renderApplication((context) => bootstrapApplication(App, serverConfig, context), {
    document,
    url: "http://localhost/",
    allowedHosts: ["localhost"],
  });

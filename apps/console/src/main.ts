import { mergeApplicationConfig, type Provider } from "@angular/core";
import {
  bootstrapApplication,
  provideClientHydration,
  withNoHttpTransferCache,
} from "@angular/platform-browser";

import { appConfig } from "./app/app.config.ts";
import { App } from "./app/app.ts";

const RENDERED_PAGE = "[ng-server-context]";

const fakeOffice = async (): Promise<ReadonlyArray<Provider>> => {
  if (import.meta.env.MODE !== "fake") return [];

  const { openFakeOffice, scenarioOf } = await import("./app/dev/fake-office.ts");

  return openFakeOffice(scenarioOf(location.search));
};

const start = async (): Promise<void> => {
  const isRendered = document.querySelector(RENDERED_PAGE) !== null;

  await bootstrapApplication(
    App,
    mergeApplicationConfig(appConfig, {
      providers: [
        isRendered ? provideClientHydration(withNoHttpTransferCache()) : [],
        ...(await fakeOffice()),
      ],
    }),
  );
};

start().catch(console.error);

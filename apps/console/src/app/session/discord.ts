import { InjectionToken } from "@angular/core";
import { DiscordSDK } from "@discord/embedded-app-sdk";

export type DiscordClient = Pick<DiscordSDK, "ready"> & {
  readonly commands: Pick<
    DiscordSDK["commands"],
    "authorize" | "authenticate" | "setActivity" | "openExternalLink"
  >;
};

export const DISCORD_CLIENT = new InjectionToken<(clientId: string) => DiscordClient>(
  "DiscordClient",
  { factory: () => (clientId) => new DiscordSDK(clientId) },
);

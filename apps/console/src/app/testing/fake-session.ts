import { signal } from "@angular/core";
import { of } from "rxjs";
import { vi } from "vite-plus/test";

import type { Presence } from "../recorder/describe-presence.ts";
import type { DiscordClient } from "../session/discord.ts";
import { Session } from "../session/session.ts";

export const fakeSession = () => ({
  signedIn: signal(true),
  token: signal<string | null>("session-1"),
  failure: signal<string | null>(null),
  onSignedIn: of(undefined),
  showPresence: vi.fn<(presence: Presence) => Promise<void>>().mockResolvedValue(undefined),
  openExternalLink: vi.fn<(url: string) => Promise<void>>().mockResolvedValue(undefined),
});

export const provideFakeSession = (session = fakeSession()) => ({
  provide: Session,
  useValue: session,
});

export const fakeDiscord = () => ({
  ready: vi.fn<DiscordClient["ready"]>().mockResolvedValue(undefined),
  commands: {
    authorize: vi
      .fn<DiscordClient["commands"]["authorize"]>()
      .mockResolvedValue({ code: "discord-code" }),
    authenticate: vi.fn<DiscordClient["commands"]["authenticate"]>(({ access_token }) =>
      Promise.resolve({
        access_token: access_token ?? "",
        user: { id: "u1", username: "ada", discriminator: "0", public_flags: 0, avatar: null },
        scopes: ["identify", "rpc.activities.write"],
        expires: "2026-10-28T12:00:00Z",
        application: { id: "client-1", name: "Console", description: "" },
      }),
    ),
    setActivity: vi.fn<DiscordClient["commands"]["setActivity"]>(({ activity }) =>
      Promise.resolve({ ...activity, type: 0, name: "Console" }),
    ),
    openExternalLink: vi
      .fn<DiscordClient["commands"]["openExternalLink"]>()
      .mockResolvedValue({ opened: true }),
  },
});

import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { appConfig } from "../app.config.ts";
import { fakeWorker } from "../dev/fake-worker.ts";
import { fakeDiscord } from "../testing/fake-session.ts";
import { DISCORD_CLIENT } from "./discord.ts";
import { Session } from "./session.ts";

const presence = { details: "In the office", state: "Not recording", timestamps: null };

const setup = (discord = fakeDiscord(), fetch: typeof globalThis.fetch = fakeWorker().fetch) => {
  vi.stubGlobal("fetch", fetch);
  TestBed.configureTestingModule({
    providers: [...appConfig.providers, { provide: DISCORD_CLIENT, useValue: () => discord }],
  });

  return { discord, session: TestBed.inject(Session) };
};

describe("the session", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("signs in through Discord and keeps the Worker's session", async () => {
    const worker = fakeWorker();
    const { discord, session } = setup(fakeDiscord(), worker.fetch);

    expect(session.signedIn()).toBe(false);

    await session.signIn();

    expect(discord.commands.authorize).toHaveBeenCalledWith({
      client_id: "client-1",
      response_type: "code",
      state: "",
      prompt: "none",
      scope: ["identify", "rpc.activities.write"],
    });
    expect(worker.sent.find(({ path }) => path === "/api/token")?.body).toEqual({
      code: "discord-code",
    });
    expect(discord.commands.authenticate).toHaveBeenCalledWith({ access_token: "access-1" });
    expect(session.signedIn()).toBe(true);
    expect(session.token()).toBe("session-1");
  });

  it("says why the sign-in failed, whether the Worker or Discord refused", async () => {
    const refused = setup(fakeDiscord(), () => Promise.resolve(new Response("", { status: 500 })));

    await refused.session.signIn();
    expect(refused.session.failure()).toBe("/api/config answered 500");

    TestBed.resetTestingModule();

    const discord = fakeDiscord();

    discord.commands.authorize.mockRejectedValue(new Error("The user cancelled"));

    const cancelled = setup(discord);

    await cancelled.session.signIn();
    expect(cancelled.session.failure()).toBe("The user cancelled");
    expect(cancelled.session.signedIn()).toBe(false);
  });

  it("says when the Worker answered with something that isn't JSON", async () => {
    const { session } = setup(fakeDiscord(), () => Promise.resolve(new Response("<html>")));

    await session.signIn();

    expect(session.failure()).toBe("/api/config answered with something unexpected");
  });

  it("shows nothing in the Rich Presence before sign-in, and shrugs off Discord refusing it", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue(undefined);
    const { discord, session } = setup();

    discord.commands.setActivity.mockRejectedValue(new Error("Not now"));

    await session.showPresence(presence);
    expect(discord.commands.setActivity).not.toHaveBeenCalled();

    await session.signIn();
    await session.showPresence(presence);
    expect(discord.commands.setActivity).toHaveBeenCalledWith({ activity: presence });
    expect(warn).toHaveBeenCalledOnce();

    warn.mockRestore();
  });

  it("opens links outside the Activity once signed in", async () => {
    const { discord, session } = setup();

    await session.signIn();
    await session.openExternalLink("https://office.slack.com/archives/C1/p12");

    expect(discord.commands.openExternalLink).toHaveBeenCalledWith({
      url: "https://office.slack.com/archives/C1/p12",
    });
  });
});

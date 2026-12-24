import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { appConfig } from "./app.config.ts";
import { App } from "./app.ts";
import { openFakeOffice, scenarioOf } from "./dev/fake-office.ts";
import { DISCORD_CLIENT } from "./session/discord.ts";
import { buttonNamed, labelled, textOf, type } from "./testing/elements.ts";
import { fakeDiscord } from "./testing/fake-session.ts";

const ANSWERED = { timeout: 4000 };

const requestsIn = (fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>, path: string) =>
  fetch.mock.calls.filter(([input]) => {
    const url = input instanceof Request ? input.url : input.toString();

    return new URL(url, "http://console.test").pathname === path;
  }).length;

const openPage = (scenario: string, discord = fakeDiscord()) => {
  vi.stubGlobal("fetch", globalThis.fetch);

  const office = openFakeOffice(scenarioOf(`?scenario=${scenario}`));
  const fetch = vi.fn<typeof globalThis.fetch>(globalThis.fetch);

  globalThis.fetch = fetch;
  TestBed.configureTestingModule({
    providers: [
      ...appConfig.providers,
      ...office,
      { provide: DISCORD_CLIENT, useValue: () => discord },
    ],
  });

  const fixture = TestBed.createComponent(App);
  const element: HTMLElement = fixture.nativeElement;

  fixture.autoDetectChanges();

  const panel = (): Element => {
    const shown = element.querySelector("[id^=view-panel-]:not([hidden])");

    if (shown === null) throw new Error("No tab is open");

    return shown;
  };

  return {
    discord,
    element,
    fetch,
    panel,
    open: (tab: string) => buttonNamed(element, tab)?.click(),
    sees: (text: string) => vi.waitFor(() => expect(textOf(panel())).toContain(text), ANSWERED),
  };
};

describe("the Console, against the Worker's real contract", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("signs in through Discord, then shows the office and who's in it", async () => {
    const { discord, element, sees } = openPage("idle");

    expect(textOf(element.querySelector("h1"))).toBe("Connecting…");
    await sees("Not recording");
    await sees("In the office · 3");
    await vi.waitFor(() =>
      expect(discord.commands.setActivity).toHaveBeenCalledWith({
        activity: { details: "In the office", state: "Not recording", timestamps: null },
      }),
    );
  });

  it("starts a recording with the plan and says once the bot started it", async () => {
    const { panel, sees } = openPage("idle");

    await sees("Not recording");
    type(labelled(panel(), "Title"), "Standup");
    buttonNamed(panel(), "Start recording")?.click();

    await sees("Recording started.");
    await sees("Standup");
    expect(textOf(panel().querySelector("h1"))).toMatch(/^Recording · 00:00:0\d$/);
  });

  it("opens a recording from the history, with its action items and transcript", async () => {
    const { open, panel, sees } = openPage("idle");

    open("History");
    await sees("Sprint planning");
    [...panel().querySelectorAll("button")]
      .find((button) => button.textContent?.includes("Sprint planning"))
      ?.click();

    await sees("The deploy checklist gets a rollback step");
    await sees("Let's start with the deploy");
    expect(labelled(panel(), "pair on the VPN")).toHaveProperty("checked", true);
  });

  it("counts the stats and checks your consent each time their tab opens", async () => {
    const { fetch, open, sees } = openPage("admin");

    await sees("Not recording");
    expect(requestsIn(fetch, "/api/stats")).toBe(0);
    expect(requestsIn(fetch, "/api/consent")).toBe(0);

    open("Stats");
    await sees("airhorn");
    open("Privacy");
    await sees("You agreed to being recorded");
    await sees("Dana");
    open("Stats");
    await sees("airhorn");
    open("Privacy");
    await vi.waitFor(() => expect(requestsIn(fetch, "/api/consent")).toBe(2), ANSWERED);

    expect(requestsIn(fetch, "/api/stats")).toBe(2);
  });

  it("keeps every panel in the page for its tab to point at", () => {
    const { element } = openPage("idle");
    const tabs = [...element.querySelectorAll("nav [role=tab]")];

    expect(tabs.map(textOf)).toEqual(["Now", "History", "Stats", "Privacy"]);

    for (const tab of tabs)
      expect(
        element.querySelector(`#${tab.getAttribute("aria-controls")}[role=tabpanel]`),
      ).not.toBeNull();
  });

  it("says why on every tab when signing in through Discord failed", async () => {
    const discord = fakeDiscord();

    discord.commands.authorize.mockRejectedValue(new Error("The user cancelled"));

    const { fetch, open, sees } = openPage("idle", discord);

    await sees("The user cancelled");

    for (const tab of ["History", "Stats", "Privacy"]) {
      open(tab);
      await sees("Couldn't sign in through Discord: The user cancelled");
    }

    expect(requestsIn(fetch, "/api/status")).toBe(0);
  });
});

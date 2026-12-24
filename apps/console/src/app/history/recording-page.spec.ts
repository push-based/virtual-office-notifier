import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { RecordingDetail } from "office-domain/wire";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { REQUEST_ANSWER } from "../api/polling.ts";
import { buttonNamed, labelled, textOf, textsOf, type } from "../testing/elements.ts";
import { fakeEditApi, provideFakeEditApi } from "../testing/fake-edit-api.ts";
import { NO_SUMMARY } from "./describe-recording.ts";
import { recordingDetail } from "./fixtures.ts";
import { RecordingPage } from "./recording-page.ts";

@Component({
  imports: [RecordingPage],
  template: `
    <app-recording-page
      [recording]="recording()"
      [now]="0"
      (back)="backs.set(backs() + 1)"
      (openInSlack)="opened.set($event)"
      (edited)="edits.set(edits() + 1)"
    />
  `,
})
class Host {
  readonly recording = signal<RecordingDetail>(recordingDetail());

  readonly backs = signal(0);

  readonly opened = signal<string | null>(null);

  readonly edits = signal(0);
}

const render = (overrides: Partial<RecordingDetail> = {}) => {
  const api = fakeEditApi();

  TestBed.configureTestingModule({ providers: [provideFakeEditApi(api)] });

  const fixture = TestBed.createComponent(Host);
  const element: HTMLElement = fixture.nativeElement;
  const host = fixture.componentInstance;

  const show = (recording: Partial<RecordingDetail>) => {
    host.recording.set(recordingDetail(recording));
    fixture.detectChanges();
  };

  show(overrides);

  return {
    api,
    element,
    host,
    show,
    click: (name: string) => {
      buttonNamed(element, name)?.click();
      fixture.detectChanges();
    },
    afterTheBotAnswered: async () => {
      await vi.advanceTimersByTimeAsync(REQUEST_ANSWER.everyMs);
      fixture.detectChanges();
    },
    section: (name: string) =>
      [...element.querySelectorAll("section")].find(
        (section) =>
          textOf(element.querySelector(`#${section.getAttribute("aria-labelledby")}`)) === name,
      ),
  };
};

describe("a recording's page", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("heads the page with when it ran, who started it, how it stopped and who spoke", () => {
    const { element, section } = render();

    expect(textOf(element.querySelector("h2"))).toBe("Thu 29 Oct, 14:05");
    expect(textOf(element.querySelector("pb-badge"))).toBe("Finished");
    expect(textOf(element.querySelector("header p"))).toBe(
      "1h 12m · Started by Anna · Stopped by Anna",
    );
    expect(
      Array.from(element.querySelectorAll("pb-people pb-avatar"), (avatar) =>
        avatar.getAttribute("title"),
      ),
    ).toEqual(["Anna", "Ben"]);
    expect(section("Agenda")).toBeUndefined();
  });

  it("heads the page with the title when it has one, and shows the agenda", () => {
    const { element, section } = render({
      title: "Deploy retro",
      agenda: "• What broke\n• Who fixes it",
    });

    expect(textOf(element.querySelector("h2"))).toBe("Deploy retro");
    expect(textOf(element.querySelector("header p"))).toBe(
      "Thu 29 Oct, 14:05 · 1h 12m · Started by Anna · Stopped by Anna",
    );
    expect(section("Agenda")?.querySelector(".preserved-lines")?.textContent).toBe(
      "• What broke\n• Who fixes it",
    );
  });

  it("edits the title and agenda behind an Edit button", async () => {
    const { afterTheBotAnswered, api, click, element, host } = render();

    click("Edit");
    type(labelled(element, "Title"), "Retro");
    click("Save");
    await afterTheBotAnswered();

    expect(api.submit.mock.calls).toEqual([["r1", { kind: "title", title: "Retro" }]]);
    expect(host.edits()).toBe(1);
  });

  it("shows the summary as posted in Slack, with the model and the style it's written in", () => {
    const { section } = render({ summaryStyle: "decisions", summaryWrittenStyle: "detailed" });

    expect(section("Summary")?.textContent).toContain("• Anna said hello");
    expect(section("Summary")?.textContent).toContain("✨ Detailed summary by model");
  });

  it("asks the bot to rewrite the summary, and holds the button until it's done", async () => {
    const { afterTheBotAnswered, api, click, element, host, section, show } = render();

    click("Rewrite summary");
    await afterTheBotAnswered();

    expect(api.submit.mock.calls).toEqual([["r1", { kind: "rewrite_summary" }]]);
    expect(host.edits()).toBe(1);

    show({ rewriting: true });
    expect(textOf(section("Summary")?.querySelector("[role=status]"))).toBe("Rewriting…");
    expect(buttonNamed(element, "Rewriting…")?.getAttribute("aria-disabled")).toBe("true");

    show({ summary: "• Rewritten" });
    expect(section("Summary")?.textContent).toContain("• Rewritten");
    expect(buttonNamed(element, "Rewrite summary")).toBeDefined();
  });

  it("says no model wrote a summary when none could, and offers to try again", () => {
    const { element, section } = render({ summary: null, summaryModel: null });

    expect(section("Summary")?.textContent).toContain(NO_SUMMARY);
    expect(section("Summary")?.textContent).not.toContain("✨");
    expect(buttonNamed(element, "Rewrite summary")).toBeDefined();
  });

  it("lists the action items, and says when one was changed", async () => {
    const { afterTheBotAnswered, element, host } = render();

    labelled(element, "write up the deploy checklist")?.click();
    await afterTheBotAnswered();

    expect(host.edits()).toBe(1);
  });

  it("groups the transcript by who spoke, and says nothing more is coming once finished", () => {
    const { element, section } = render();

    expect(textsOf(element, ".turn .name")).toEqual(["Anna", "Ben"]);
    expect(textsOf(element, ".turn .time")).toEqual(["14:06", "14:07"]);
    expect(textsOf(element, ".turn .preserved-lines")).toEqual([
      "Hello",
      "Anyone there?",
      "Morning",
    ]);
    expect(section("Transcript")?.textContent).not.toContain("More on the way…");
  });

  it("shows the transcript so far while transcribing, without a summary", () => {
    const { element, section } = render({
      state: "transcribing",
      summary: null,
      slackPermalink: null,
    });

    expect(section("Summary")).toBeUndefined();
    expect(element.querySelector("app-action-items")).toBeNull();
    expect(buttonNamed(element, "Open in Slack")).toBeUndefined();
    expect(section("Transcript")?.textContent).toContain("Hello");
    expect(section("Transcript")?.textContent).toContain("More on the way…");
  });

  it("opens the Slack post and goes back when asked", () => {
    const { click, host } = render();

    click("Open in Slack");
    click("← Back");

    expect(host.opened()).toBe("https://office.slack.com/archives/C1/p12");
    expect(host.backs()).toBe(1);
  });
});

import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { throwError } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { REQUEST_ANSWER } from "../api/polling.ts";
import { buttonNamed, choose, labelled, type } from "../testing/elements.ts";
import { fakeEditApi, provideFakeEditApi } from "../testing/fake-edit-api.ts";
import type { Plan } from "./plan.ts";
import { RecordingEditor } from "./recording-editor.ts";

@Component({
  imports: [RecordingEditor],
  template: `
    <app-recording-editor recordingId="r1" [current]="current()" (saved)="saves.set(saves() + 1)" />
  `,
})
class Host {
  readonly current = signal<Plan>({ title: "Deploy retro", agenda: null, summaryStyle: "brief" });

  readonly saves = signal(0);
}

const opened = async () => {
  const api = fakeEditApi();

  TestBed.configureTestingModule({ providers: [provideFakeEditApi(api)] });

  const fixture = TestBed.createComponent(Host);
  const element: HTMLElement = fixture.nativeElement;

  const click = (name: string) => {
    buttonNamed(element, name)?.click();
    fixture.detectChanges();
  };

  const wait = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  };

  fixture.detectChanges();
  click("Edit");

  return { api, click, element, saves: fixture.componentInstance.saves, wait };
};

const valueOf = (control: HTMLElement | null) =>
  control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement
    ? control.value
    : undefined;

describe("the recording editor", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("opens on Edit with the current title and agenda filled in", async () => {
    const { element } = await opened();

    expect(valueOf(labelled(element, "Title"))).toBe("Deploy retro");
    expect(valueOf(labelled(element, "Agenda"))).toBe("");
  });

  it("shows Saving… until the bot has applied every change, then closes and says it saved", async () => {
    const { api, click, element, saves, wait } = await opened();

    type(labelled(element, "Title"), "  ");
    choose(labelled(element, "Summary"), "decisions");
    click("Save");

    expect(buttonNamed(element, "Saving…")?.getAttribute("aria-disabled")).toBe("true");

    await wait(REQUEST_ANSWER.everyMs * 2);

    expect(api.submit.mock.calls).toEqual([
      ["r1", { kind: "title", title: null }],
      ["r1", { kind: "summary_style", style: "decisions" }],
    ]);
    expect(buttonNamed(element, "Edit")).toBeDefined();
    expect(saves()).toBe(1);
  });

  it("closes without sending anything on Cancel", async () => {
    const { api, click, element } = await opened();

    type(labelled(element, "Title"), "Something else");
    click("Cancel");

    expect(labelled(element, "Title")).toBeNull();
    expect(api.submit).not.toHaveBeenCalled();
  });

  it("keeps the form open and says why when the change couldn't be sent", async () => {
    const { api, click, element, saves } = await opened();

    api.submit.mockReturnValue(throwError(() => new Error("/api/edits answered 503")));
    type(labelled(element, "Title"), "Retro");
    click("Save");

    expect(element.textContent).toContain("Couldn't reach the bot: /api/edits answered 503");
    expect(valueOf(labelled(element, "Title"))).toBe("Retro");
    expect(saves()).toBe(0);
  });
});

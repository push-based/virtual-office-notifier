import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { ActionItem, SubmittedEdit } from "office-domain/wire";
import { Subject } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { REQUEST_ANSWER } from "../api/polling.ts";
import { anna, ben } from "../history/fixtures.ts";
import { choose, labelled, textsOf } from "../testing/elements.ts";
import { fakeEditApi, provideFakeEditApi } from "../testing/fake-edit-api.ts";
import { ActionItems, NO_ACTION_ITEMS, NONE_TAKEN_ON } from "./action-items.ts";

const checklist: ActionItem = {
  id: 4,
  text: "write up the deploy checklist",
  owner: anna,
  done: false,
};

const vpn: ActionItem = { id: 5, text: "ask IT about the VPN", owner: null, done: false };

const room: ActionItem = { id: 6, text: "book the room for Thursday", owner: ben, done: true };

@Component({
  imports: [ActionItems],
  template: `
    <app-action-items
      recordingId="r1"
      [items]="items()"
      [members]="members"
      (saved)="saves.set(saves() + 1)"
    />
  `,
})
class Host {
  readonly items = signal<ReadonlyArray<ActionItem> | null>([checklist, vpn, room]);

  readonly members = [anna, ben];

  readonly saves = signal(0);
}

const render = (items: ReadonlyArray<ActionItem> | null = [checklist, vpn, room]) => {
  const api = fakeEditApi();

  TestBed.configureTestingModule({ providers: [provideFakeEditApi(api)] });

  const fixture = TestBed.createComponent(Host);
  const element: HTMLElement = fixture.nativeElement;
  const host = fixture.componentInstance;

  host.items.set(items);
  fixture.detectChanges();

  const checkbox = ({ text }: ActionItem): HTMLInputElement => {
    const found = labelled(element, text);

    if (!(found instanceof HTMLInputElement)) throw new Error(`Nothing to tick for ${text}`);

    return found;
  };

  const ownerOf = ({ text }: ActionItem): HTMLSelectElement => {
    const found = element.querySelector<HTMLSelectElement>(`select[aria-label="Owner of ${text}"]`);

    if (found === null) throw new Error(`No owner to choose for ${text}`);

    return found;
  };

  const wait = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  };

  return { api, checkbox, element, fixture, host, ownerOf, wait };
};

describe("the action items", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("lists each item with its owner, and whether it's done", () => {
    const { checkbox, ownerOf } = render();
    const items = [checklist, vpn, room];

    expect(items.map((item) => checkbox(item).checked)).toEqual([false, false, true]);
    expect(items.map((item) => ownerOf(item).value)).toEqual(["u1", "", "u2"]);
  });

  it("offers Unassigned, everyone from the office, and an owner who isn't among them", () => {
    const cleo = { userId: "u9", name: "Cleo", avatarUrl: null };
    const { ownerOf } = render([checklist, { ...vpn, owner: cleo }]);

    expect(textsOf(ownerOf(checklist), "option")).toEqual(["Unassigned", "Anna", "Ben"]);
    expect(textsOf(ownerOf(vpn), "option")).toEqual(["Unassigned", "Cleo", "Anna", "Ben"]);
  });

  it("ticks an item as a recording edit, holds the rest meanwhile, and says so once it's applied", async () => {
    const { api, checkbox, fixture, host, wait } = render();

    checkbox(checklist).click();
    fixture.detectChanges();

    expect(api.submit).toHaveBeenCalledWith("r1", { kind: "tick", item: 4 });
    expect(checkbox(checklist).checked).toBe(true);
    expect(checkbox(vpn).disabled).toBe(true);

    await wait(REQUEST_ANSWER.everyMs);

    expect(host.saves()).toBe(1);
    expect(checkbox(checklist).checked).toBe(true);
    expect(checkbox(vpn).disabled).toBe(false);
  });

  it("unticks a done item, and gives an item to someone else or to nobody", async () => {
    const { api, checkbox, ownerOf, wait } = render();

    checkbox(room).click();
    await wait(REQUEST_ANSWER.everyMs);
    choose(ownerOf(vpn), "u2");
    await wait(REQUEST_ANSWER.everyMs);
    choose(ownerOf(checklist), "");
    await wait(REQUEST_ANSWER.everyMs);

    expect(api.submit.mock.calls).toEqual([
      ["r1", { kind: "untick", item: 6 }],
      ["r1", { kind: "reassign", item: 5, owner: "u2" }],
      ["r1", { kind: "reassign", item: 4, owner: null }],
    ]);
  });

  it("goes back to what's saved when an edit couldn't be sent", () => {
    const { api, checkbox, element, fixture, ownerOf } = render();

    const refusing = () => {
      const answer = new Subject<SubmittedEdit>();

      api.submit.mockReturnValue(answer);

      return () => {
        fixture.detectChanges();
        answer.error(new Error("/api/edits answered 503"));
        fixture.detectChanges();
      };
    };

    const refuseTick = refusing();

    checkbox(checklist).click();
    refuseTick();

    expect(element.textContent).toContain("Couldn't reach the bot: /api/edits answered 503");
    expect(checkbox(checklist).checked).toBe(false);

    const refuseOwner = refusing();

    choose(ownerOf(vpn), "u2");
    refuseOwner();

    expect(ownerOf(vpn).value).toBe("");
  });

  it("says when nobody took anything on, and when no model could pull the items out", () => {
    const { element, fixture, host } = render([]);

    expect(textsOf(element, "li")).toEqual([NONE_TAKEN_ON]);

    host.items.set(null);
    fixture.detectChanges();

    expect(element.textContent).toContain(NO_ACTION_ITEMS);
  });
});

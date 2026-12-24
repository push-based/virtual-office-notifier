import { TestBed } from "@angular/core/testing";
import type { ErasureCase } from "office-domain/wire";
import { of } from "rxjs";
import { describe, expect, it } from "vite-plus/test";

import { buttonNamed, choose, labelled, textOf, textsOf, type } from "../testing/elements.ts";
import { fakeConsentApi, fakeErasureApi, provideFakeConsent } from "../testing/fake-consent-api.ts";
import { ErasureAdmin } from "./erasure-admin.ts";
import { ErasureStore, NOTED_NOW, NOTED_REFUSED, NOTED_SEEN } from "./erasure-store.ts";
import { erasure } from "./fixtures.ts";

const REASON = "Why it has to be kept. This goes to them, word for word.";

const render = (cases: ReadonlyArray<ErasureCase> = [erasure]) => {
  const api = fakeErasureApi(cases);

  TestBed.configureTestingModule({ providers: provideFakeConsent(fakeConsentApi(), api) });
  TestBed.inject(ErasureStore).refresh();

  const fixture = TestBed.createComponent(ErasureAdmin);
  const element: HTMLElement = fixture.nativeElement;

  fixture.detectChanges();

  return {
    api,
    element,
    fixture,
    notice: () => textOf(element.querySelector("pb-notice")),
    click: (name: string) => {
      buttonNamed(element, name)?.click();
      fixture.detectChanges();
    },
  };
};

describe("the deletion requests", () => {
  it("lists each request with exactly what will be deleted", () => {
    const { element } = render();
    const lines = textsOf(element, "li");

    expect(textOf(element.querySelector("h3"))).toContain("Ada");
    expect(element.textContent).toContain("Asked on Sun 8 Nov, 14:00, UTC+2");
    expect(element.textContent).toContain("deleted on Tue 8 Dec, 14:00, UTC+2");
    expect(element.textContent).toContain("Nobody has looked at it yet");
    expect(lines).toHaveLength(8);
    expect(lines[0]).toBe(
      "41 voice activity rows: joins, leaves, mutes, cameras and screen shares",
    );
    expect(lines[3]).toContain("17 spoken lines in 2 recordings, with 17 audio files");
    expect(lines[6]).toContain(
      "Their name (Ada, Ada Lovelace) taken out of 4 other people's lines",
    );
  });

  it("says when nobody has asked", () => {
    const { element } = render([]);

    expect(element.textContent).toContain("Nobody has asked for their data to be deleted.");
  });

  it("asks before deleting now, then does and shows who decided", () => {
    const { api, click, element, notice } = render();

    click("Delete now");
    expect(element.textContent).toContain(
      "This runs the deletion within a minute, and it can't be undone.",
    );
    expect(api.expedite).not.toHaveBeenCalled();

    api.cases.mockReturnValue(
      of([{ ...erasure, decision: "now", decidedBy: "u-grace", decidedByName: "Grace Hopper" }]),
    );
    click("Delete now");

    expect(api.expedite).toHaveBeenCalledWith(12);
    expect(notice()).toBe(NOTED_NOW.text);
    expect(element.textContent).toContain("Grace Hopper asked for it to run now");
    expect(buttonNamed(element, "Delete now")).toBeUndefined();
  });

  it("notes that an admin has seen it", () => {
    const { api, click, element, notice } = render();

    api.cases.mockReturnValue(
      of([
        {
          ...erasure,
          seenBy: ["u-grace", "no-longer-an-admin"],
          seenByNames: ["Grace Hopper", null],
        },
      ]),
    );
    click("Let it run");

    expect(api.seen).toHaveBeenCalledWith(12);
    expect(notice()).toBe(NOTED_SEEN.text);
    expect(element.textContent).toContain("Seen by Grace Hopper and an admin.");
  });

  it("refuses only with a ground and a reason", () => {
    const { api, click, element, fixture, notice } = render();

    click("Refuse…");
    expect(buttonNamed(element, "Refuse the deletion")?.getAttribute("aria-disabled")).toBe("true");

    choose(labelled(element, "Ground"), "legal_claim");
    type(labelled(element, REASON), "  The 3 November recording is evidence in a dispute.  ");
    fixture.detectChanges();
    click("Refuse the deletion");

    expect(api.refuse).toHaveBeenCalledWith(12, {
      ground: "legal_claim",
      reason: "The 3 November recording is evidence in a dispute.",
    });
    expect(notice()).toBe(NOTED_REFUSED.text);
    expect(element.querySelector("form")).toBeNull();
  });
});

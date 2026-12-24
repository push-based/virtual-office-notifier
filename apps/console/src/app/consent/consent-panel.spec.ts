import { TestBed } from "@angular/core/testing";
import type { ConsentStatus } from "office-domain/wire";
import { CHECK_INTERVAL_MS, DATA_PROTECTION_AUTHORITIES_URL } from "office-domain/wire";
import { of, throwError } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { buttonNamed, textOf, textsOf } from "../testing/elements.ts";
import { fakeConsentApi, provideFakeConsent } from "../testing/fake-consent-api.ts";
import { fakeSession, provideFakeSession } from "../testing/fake-session.ts";
import { ConsentPanel } from "./consent-panel.ts";
import { CANCELLED, SCHEDULED, WITHDRAWN } from "./consent-store.ts";
import { agreed, withdrawn } from "./fixtures.ts";

const pendingErasure = {
  id: 9,
  requestedAt: "2026-11-08T12:00:00.000Z",
  dueAt: "2026-12-08T12:00:00.000Z",
  decision: null,
};

const scheduled: ConsentStatus = { ...agreed, pendingErasure };

const cancelling: ConsentStatus = {
  ...agreed,
  pendingErasure: { ...pendingErasure, decision: "cancelled" },
};

const refused: ConsentStatus = {
  ...withdrawn,
  refusedErasure: {
    id: 9,
    refusedAt: "2026-11-09T09:00:00.000Z",
    ground: "legal_claim",
    reason: "The recording of 3 November is evidence in a dispute with a supplier.",
  },
};

const render = (
  status: ConsentStatus,
  prepare = (_api: ReturnType<typeof fakeConsentApi>) => {},
) => {
  const api = fakeConsentApi(status);
  const session = fakeSession();

  prepare(api);
  TestBed.configureTestingModule({
    providers: [...provideFakeConsent(api), provideFakeSession(session)],
  });

  const fixture = TestBed.createComponent(ConsentPanel);
  const element: HTMLElement = fixture.nativeElement;

  fixture.detectChanges();

  return {
    api,
    element,
    fixture,
    session,
    heading: () => textOf(element.querySelector("h2")),
    notice: () => textOf(element.querySelector("pb-notice")),
    click: (name: string) => {
      buttonNamed(element, name)?.click();
      fixture.detectChanges();
    },
  };
};

describe("the privacy panel", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("shows when you agreed and what the office records", () => {
    const { element, heading } = render(agreed);

    expect(heading()).toBe("You agreed to being recorded");
    expect(textsOf(element, "li")).toHaveLength(3);
    expect(buttonNamed(element, "Withdraw consent")).toBeDefined();
    expect(element.textContent).toContain("The deletion runs 30 days later");
    expect(element.querySelector("app-erasure-admin")).toBeNull();
  });

  it("asks you to confirm, then withdraws and says so once the bot has", async () => {
    const { api, click, element, fixture, heading, notice } = render(agreed);

    click("Withdraw consent");
    expect(element.textContent).toContain("Withdrawing shows you out of the office straight away");

    api.status.mockReturnValue(of(withdrawn));
    click("Withdraw my consent");
    expect(buttonNamed(element, "Withdrawing…")?.getAttribute("aria-busy")).toBe("true");

    await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS);
    fixture.detectChanges();

    expect(notice()).toBe(WITHDRAWN.text);
    expect(heading()).toBe("You withdrew your consent");
    expect(buttonNamed(element, "Withdraw consent")).toBeUndefined();
  });

  it("lets you keep your consent", () => {
    const { api, click, element } = render(agreed);

    click("Withdraw consent");
    click("Keep it");

    expect(api.withdraw).not.toHaveBeenCalled();
    expect(buttonNamed(element, "Withdraw consent")).toBeDefined();
  });

  it("asks you to confirm, then schedules the deletion and shows the date", () => {
    const { api, click, element, heading, notice } = render(agreed);

    click("Delete my data");
    expect(element.textContent).toContain("Once it runs, this can't be undone.");

    api.status.mockReturnValue(of(scheduled));
    click("Delete everything");

    expect(api.erase).toHaveBeenCalledOnce();
    expect(notice()).toBe(SCHEDULED.text);
    expect(heading()).toBe("Your data will be deleted on Tue 8 Dec, 14:00, UTC+2");
    expect(buttonNamed(element, "Delete my data")).toBeUndefined();
    expect(buttonNamed(element, "Withdraw consent")).toBeUndefined();
  });

  it("lets you cancel the deletion until it runs", () => {
    const { api, click, element, heading, notice } = render(scheduled);

    click("Cancel the deletion");
    expect(element.textContent).toContain("Cancelling keeps everything as it is");

    api.status.mockReturnValue(of(cancelling));
    click("Cancel the deletion");

    expect(api.cancelErasure).toHaveBeenCalledWith(9);
    expect(notice()).toBe(CANCELLED.text);
    expect(heading()).toBe("Cancelling your deletion request…");
  });

  it("shows why a deletion was refused, with the way to complain", () => {
    const { click, element, session } = render(refused);

    expect(element.textContent).toContain("Why your data wasn't deleted");
    expect(element.textContent).toContain("an ongoing legal claim that needs it");
    expect(textOf(element.querySelector("blockquote"))).toContain("evidence in a dispute");
    expect(buttonNamed(element, "Delete my data")).toBeDefined();

    click("Data protection authorities");
    expect(session.openExternalLink).toHaveBeenCalledWith(DATA_PROTECTION_AUTHORITIES_URL);
  });

  it("says why when it can't check your consent, and checks again when asked", () => {
    const { api, click, heading, notice } = render(agreed, ({ status }) =>
      status.mockReturnValue(throwError(() => new Error("/api/consent answered 503"))),
    );

    expect(notice()).toBe("Couldn't check your consent: /api/consent answered 503");

    api.status.mockReturnValue(of(agreed));
    click("Try again");
    expect(heading()).toBe("You agreed to being recorded");
  });

  it("shows the admins the requests to review", () => {
    const { element } = render({ ...agreed, admin: true });

    expect(element.querySelector("app-erasure-admin")).not.toBeNull();
  });
});

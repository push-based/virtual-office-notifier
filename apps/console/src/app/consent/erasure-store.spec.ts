import { TestBed } from "@angular/core/testing";
import { of, throwError } from "rxjs";
import { describe, expect, it } from "vite-plus/test";

import { ApiFailure } from "../api/api-failure.ts";
import { fakeConsentApi, fakeErasureApi, provideFakeConsent } from "../testing/fake-consent-api.ts";
import {
  ALREADY_DECIDED,
  ErasureStore,
  NOT_SURE,
  NOTED_REFUSED,
  UNREACHABLE,
} from "./erasure-store.ts";
import { erasure } from "./fixtures.ts";

const setup = () => {
  const api = fakeErasureApi([erasure]);

  TestBed.configureTestingModule({ providers: provideFakeConsent(fakeConsentApi(), api) });

  return { api, store: TestBed.inject(ErasureStore) };
};

describe("ErasureStore", () => {
  it("refuses only with a reason, tidied up", () => {
    const { api, store } = setup();

    store.confirm({ id: 12, action: "refuse" });
    store.reason.set("   ");
    store.refuse(12);
    expect(api.refuse).not.toHaveBeenCalled();

    store.reason.set("  An open dispute.  ");
    store.refuse(12);
    expect(api.refuse).toHaveBeenCalledWith(12, {
      ground: "legal_obligation",
      reason: "An open dispute.",
    });
    expect(store.notice()).toEqual(NOTED_REFUSED);
    expect(store.confirming()).toBeNull();
  });

  it("starts each refusal blank, so a reason never carries over to someone else", () => {
    const { store } = setup();

    store.confirm({ id: 12, action: "refuse" });
    store.ground.set("legal_claim");
    store.reason.set("Ada's dispute");
    store.confirm({ id: 13, action: "refuse" });

    expect(store.reason()).toBe("");
    expect(store.ground()).toBe("legal_obligation");
  });

  it("keeps the reason when the refusal couldn't be sent, so it can be sent again", () => {
    const { api, store } = setup();

    api.refuse.mockReturnValue(
      throwError(() => new ApiFailure("out of reach", 503, "ServiceUnavailable")),
    );
    store.confirm({ id: 12, action: "refuse" });
    store.reason.set("An open dispute.");
    store.refuse(12);

    expect(store.notice()).toEqual(UNREACHABLE);
    expect(store.reason()).toBe("An open dispute.");
    expect(store.confirming()).toEqual({ id: 12, action: "refuse" });
  });

  it("says when it was already decided, or may have gone through, and looks again", () => {
    const { api, store } = setup();

    api.seen.mockReturnValue(throwError(() => new ApiFailure("not found", 404, "ErasureNotFound")));
    store.letItRun(12);
    expect(store.notice()).toEqual(ALREADY_DECIDED);

    api.expedite.mockReturnValue(throwError(() => new ApiFailure("didn't answer", 0, null)));
    store.deleteNow(12);
    expect(store.notice()).toEqual(NOT_SURE);
    expect(api.cases).toHaveBeenCalledTimes(2);
  });

  it("says why when the requests can't be loaded", () => {
    const { api, store } = setup();

    api.cases.mockReturnValue(throwError(() => new Error("/api/admin/erasures answered 503")));
    store.refresh();
    expect(store.failure()).toBe("/api/admin/erasures answered 503");

    api.cases.mockReturnValue(of([erasure]));
    store.refresh();
    expect(store.failure()).toBeNull();
    expect(store.cases()).toEqual([erasure]);
  });
});

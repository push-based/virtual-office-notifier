import { TestBed } from "@angular/core/testing";
import type { ConsentStatus } from "office-domain/wire";
import { ANSWER_WINDOW_MS, CHECK_INTERVAL_MS } from "office-domain/wire";
import { of, Subject, throwError } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { ApiFailure } from "../api/api-failure.ts";
import { fakeConsentApi, fakeErasureApi, provideFakeConsent } from "../testing/fake-consent-api.ts";
import {
  CANCELLED,
  ConsentStore,
  NO_ANSWER,
  NOT_CANCELLED,
  NOT_SCHEDULED,
  NOT_SURE,
  NOT_WITHDRAWN,
  NOTHING_TO_WITHDRAW,
  SCHEDULED,
  WITHDRAWN,
} from "./consent-store.ts";
import { agreed, withdrawn } from "./fixtures.ts";

const refusal = throwError(
  () => new ApiFailure("the bot's records are out of reach", 503, "ServiceUnavailable"),
);

const unanswered = throwError(() => new ApiFailure("/api/consent didn't answer", 0, null));

const setup = () => {
  const api = fakeConsentApi();
  const erasures = fakeErasureApi();

  TestBed.configureTestingModule({ providers: provideFakeConsent(api, erasures) });

  const store = TestBed.inject(ConsentStore);

  store.refresh();

  return { api, erasures, store };
};

describe("ConsentStore", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());

  it("waits for the bot to withdraw, says when it did and checks where things stand", async () => {
    const { api, store } = setup();

    store.confirm("withdraw");
    api.status.mockReturnValue(of(withdrawn));
    store.withdraw();
    expect(store.busy()).toBe("withdraw");
    expect(store.confirming()).toBe("withdraw");

    await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS);

    expect(api.findWithdrawal).toHaveBeenCalledExactlyOnceWith(7);
    expect(store.busy()).toBeNull();
    expect(store.confirming()).toBeNull();
    expect(store.notice()).toEqual(WITHDRAWN);
    expect(store.status()).toEqual(withdrawn);
  });

  it("says when there was nothing to withdraw", () => {
    const { api, store } = setup();

    api.withdraw.mockReturnValue(of({ id: 7, outcome: "ignored" }));
    store.withdraw();

    expect(store.notice()).toEqual(NOTHING_TO_WITHDRAW);
  });

  it("says the bot didn't answer in time", async () => {
    const { api, store } = setup();

    api.findWithdrawal.mockImplementation((id) => of({ id, outcome: null }));
    store.withdraw();
    await vi.advanceTimersByTimeAsync(ANSWER_WINDOW_MS);

    expect(store.notice()).toEqual(NO_ANSWER);
    expect(store.busy()).toBeNull();
  });

  it("tells an action the Worker refused apart from one that got no answer", () => {
    const { api, store } = setup();

    api.withdraw.mockReturnValue(refusal);
    store.withdraw();
    expect(store.notice()).toEqual(NOT_WITHDRAWN);

    api.erase.mockReturnValue(refusal);
    store.erase();
    expect(store.notice()).toEqual(NOT_SCHEDULED);

    api.cancelErasure.mockReturnValue(refusal);
    store.cancelErasure(9);
    expect(store.notice()).toEqual(NOT_CANCELLED);

    api.withdraw.mockReturnValue(unanswered);
    store.withdraw();
    expect(store.notice()).toEqual(NOT_SURE);

    api.erase.mockReturnValue(unanswered);
    store.erase();
    expect(store.notice()).toEqual(NOT_SURE);
  });

  it("asks for the deletion, and cancels it", () => {
    const { api, store } = setup();

    store.erase();
    expect(store.notice()).toEqual(SCHEDULED);

    store.cancelErasure(9);
    expect(api.cancelErasure).toHaveBeenCalledWith(9);
    expect(store.notice()).toEqual(CANCELLED);
  });

  it("does one thing at a time", () => {
    const { api, store } = setup();

    api.erase.mockReturnValue(new Subject());
    store.erase();
    store.withdraw();
    store.erase();

    expect(api.erase).toHaveBeenCalledOnce();
    expect(api.withdraw).not.toHaveBeenCalled();
  });

  it("keeps showing where things stood, and an action that's still running, while it checks again", () => {
    const { api, store } = setup();
    const answer = new Subject<ConsentStatus>();

    api.erase.mockReturnValue(new Subject());
    store.erase();
    api.status.mockReturnValue(answer);
    store.refresh();

    expect(store.status()).toEqual(agreed);
    expect(store.busy()).toBe("erase");
  });

  it("loads the deletion requests only for an admin", () => {
    const { api, erasures, store } = setup();

    expect(erasures.cases).not.toHaveBeenCalled();

    api.status.mockReturnValue(of({ ...agreed, admin: true }));
    store.refresh();

    expect(store.isAdmin()).toBe(true);
    expect(erasures.cases).toHaveBeenCalledOnce();
  });
});

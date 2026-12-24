import type {
  ConsentStatus,
  ErasureCase,
  ErasureRefusal,
  SubmittedErasure,
  SubmittedWithdrawal,
} from "office-domain/wire";
import { type Observable, of } from "rxjs";
import { vi } from "vite-plus/test";

import { ConsentApi } from "../consent/consent-api.ts";
import { ErasureApi } from "../consent/erasure-api.ts";
import { agreed, submittedErasure } from "../consent/fixtures.ts";

export const fakeConsentApi = (status: ConsentStatus = agreed) => ({
  status: vi.fn<() => Observable<ConsentStatus>>(() => of(status)),
  withdraw: vi.fn<() => Observable<SubmittedWithdrawal>>(() => of({ id: 7, outcome: null })),
  findWithdrawal: vi.fn<(id: number) => Observable<SubmittedWithdrawal>>((id) =>
    of({ id, outcome: "withdrawn" }),
  ),
  erase: vi.fn<() => Observable<SubmittedErasure>>(() => of(submittedErasure)),
  cancelErasure: vi.fn<(id: number) => Observable<SubmittedErasure>>(() => of(submittedErasure)),
});

export const fakeErasureApi = (cases: ReadonlyArray<ErasureCase> = []) => ({
  cases: vi.fn<() => Observable<ReadonlyArray<ErasureCase>>>(() => of(cases)),
  expedite: vi.fn<(id: number) => Observable<SubmittedErasure>>(() => of(submittedErasure)),
  seen: vi.fn<(id: number) => Observable<SubmittedErasure>>(() => of(submittedErasure)),
  refuse: vi.fn<(id: number, refusal: ErasureRefusal) => Observable<SubmittedErasure>>(() =>
    of(submittedErasure),
  ),
});

export const provideFakeConsent = (api = fakeConsentApi(), erasures = fakeErasureApi()) => [
  { provide: ConsentApi, useValue: api },
  { provide: ErasureApi, useValue: erasures },
];

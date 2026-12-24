import { DestroyRef, Service, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import type { NoticeContent } from "design-system";
import {
  ANSWER_WINDOW_MS,
  CHECK_INTERVAL_MS,
  type ConsentStatus,
  type SubmittedWithdrawal,
} from "office-domain/wire";
import { type Observable, Subject, catchError, map, of, switchMap } from "rxjs";

import { isUnanswered, reasonOf } from "../api/api-failure.ts";
import { type AnswerTiming, awaitAnswer } from "../api/polling.ts";
import { ConsentApi } from "./consent-api.ts";
import { ErasureStore } from "./erasure-store.ts";

export const WITHDRAWN: NoticeContent = {
  kind: "info",
  text: "Your consent is withdrawn. If you were in the office, the bot has shown you out, and it's sent you a DM. We'll miss you.",
};

export const NOTHING_TO_WITHDRAW: NoticeContent = {
  kind: "info",
  text: "There was nothing to withdraw: you hadn't agreed to being recorded.",
};

export const NO_ANSWER: NoticeContent = {
  kind: "error",
  text: "The bot didn't answer in time. It'll still withdraw your consent once it's back.",
};

export const NOT_WITHDRAWN: NoticeContent = {
  kind: "error",
  text: "Couldn't withdraw your consent. Nothing has changed, so try again in a moment.",
};

export const NOT_SURE: NoticeContent = {
  kind: "error",
  text: "The Console's server didn't answer, so this may or may not have gone through. Check where things stand below before you try again.",
};

export const SCHEDULED: NoticeContent = {
  kind: "info",
  text: "Done. Your consent is withdrawn, the bot will show you out if you're in and send you a DM with the date, and the office admins have been told what will be deleted.",
};

export const NOT_SCHEDULED: NoticeContent = {
  kind: "error",
  text: "Couldn't ask for your data to be deleted. Nothing has changed, so try again in a moment.",
};

export const CANCELLED: NoticeContent = {
  kind: "info",
  text: "Your deletion request is cancelled. Nothing was deleted, and the bot will send you a DM.",
};

export const NOT_CANCELLED: NoticeContent = {
  kind: "error",
  text: "Couldn't cancel the request. It may already have run, or the bot's records are out of reach. Check again in a moment.",
};

export type ConsentAction = "withdraw" | "erase" | "cancel";

const WITHDRAWAL_ANSWER: AnswerTiming = {
  everyMs: CHECK_INTERVAL_MS,
  attempts: Math.floor(ANSWER_WINDOW_MS / CHECK_INTERVAL_MS),
};

type AnsweredWithdrawal = SubmittedWithdrawal & {
  readonly outcome: NonNullable<SubmittedWithdrawal["outcome"]>;
};

const isAnswered = (withdrawal: SubmittedWithdrawal): withdrawal is AnsweredWithdrawal =>
  withdrawal.outcome !== null;

const withdrawalNotice = (withdrawal: AnsweredWithdrawal | null): NoticeContent => {
  if (withdrawal === null) return NO_ANSWER;

  return withdrawal.outcome === "ignored" ? NOTHING_TO_WITHDRAW : WITHDRAWN;
};

@Service()
export class ConsentStore {
  private readonly api = inject(ConsentApi);

  private readonly erasures = inject(ErasureStore);

  private readonly destroyRef = inject(DestroyRef);

  private readonly checks = new Subject<void>();

  private readonly latest = signal<ConsentStatus | null>(null);

  private readonly problem = signal<string | null>(null);

  private readonly asked = signal<ConsentAction | null>(null);

  private readonly acting = signal<ConsentAction | null>(null);

  private readonly shownNotice = signal<NoticeContent | null>(null);

  readonly status = this.latest.asReadonly();

  readonly failure = this.problem.asReadonly();

  readonly confirming = this.asked.asReadonly();

  readonly busy = this.acting.asReadonly();

  readonly notice = this.shownNotice.asReadonly();

  readonly isAdmin = computed(() => this.status()?.admin === true);

  constructor() {
    this.checks
      .pipe(
        switchMap(() =>
          this.api.status().pipe(
            map((status) => ({ status, failure: null })),
            catchError((cause: unknown) => of({ status: null, failure: reasonOf(cause) })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ failure, status }) => {
        this.latest.set(status);
        this.problem.set(failure);

        if (status?.admin === true) this.erasures.refresh();
      });
  }

  refresh(): void {
    this.problem.set(null);
    this.checks.next();
  }

  confirm(action: ConsentAction): void {
    this.asked.set(action);
  }

  keep(): void {
    this.asked.set(null);
  }

  withdraw(): void {
    this.act("withdraw", NOT_WITHDRAWN, () =>
      this.api.withdraw().pipe(
        switchMap((submitted) =>
          isAnswered(submitted) ? of(submitted) : this.awaitWithdrawal(submitted.id),
        ),
        map(withdrawalNotice),
      ),
    );
  }

  erase(): void {
    this.act("erase", NOT_SCHEDULED, () => this.api.erase().pipe(map(() => SCHEDULED)));
  }

  cancelErasure(id: number): void {
    this.act("cancel", NOT_CANCELLED, () => this.api.cancelErasure(id).pipe(map(() => CANCELLED)));
  }

  private act(
    action: ConsentAction,
    refused: NoticeContent,
    send: () => Observable<NoticeContent>,
  ): void {
    if (this.busy() !== null) return;

    this.acting.set(action);
    this.shownNotice.set(null);

    send()
      .pipe(
        catchError((cause: unknown) => of(isUnanswered(cause) ? NOT_SURE : refused)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((notice) => {
        this.acting.set(null);
        this.asked.set(null);
        this.shownNotice.set(notice);
        this.refresh();
      });
  }

  private awaitWithdrawal(id: number): Observable<AnsweredWithdrawal | null> {
    return awaitAnswer(() => this.api.findWithdrawal(id), isAnswered, WITHDRAWAL_ANSWER).pipe(
      catchError(() => of(null)),
    );
  }
}

import { DestroyRef, Service, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import type { NoticeContent } from "design-system";
import type { ErasureCase, RefusalGround, SubmittedErasure } from "office-domain/wire";
import { type Observable, Subject, catchError, map, of, switchMap } from "rxjs";

import { ApiFailure, isUnanswered, reasonOf } from "../api/api-failure.ts";
import { ErasureApi } from "./erasure-api.ts";

export const NOTED_NOW: NoticeContent = {
  kind: "info",
  text: "Noted. The bot deletes it within a minute, then tells them.",
};

export const NOTED_SEEN: NoticeContent = {
  kind: "info",
  text: "Noted as seen. It still runs on the due date unless someone acts.",
};

export const NOTED_REFUSED: NoticeContent = {
  kind: "info",
  text: "Refused. They'll be told why, and that they can complain.",
};

export const ALREADY_DECIDED: NoticeContent = {
  kind: "error",
  text: "That request was already decided, or the deletion has already run.",
};

export const NOT_SURE: NoticeContent = {
  kind: "error",
  text: "The Console's server didn't answer, so this may or may not have gone through. The list below shows where it stands now.",
};

export const UNREACHABLE: NoticeContent = {
  kind: "error",
  text: "Couldn't reach the bot's records. Nothing changed, so try again in a moment.",
};

const DEFAULT_GROUND: RefusalGround = "legal_obligation";

interface Confirming {
  readonly id: number;
  readonly action: "now" | "refuse";
}

const failureNotice = (cause: unknown): NoticeContent => {
  if (cause instanceof ApiFailure && cause.tag === "ErasureNotFound") return ALREADY_DECIDED;

  return isUnanswered(cause) ? NOT_SURE : UNREACHABLE;
};

@Service()
export class ErasureStore {
  private readonly api = inject(ErasureApi);

  private readonly destroyRef = inject(DestroyRef);

  private readonly loads = new Subject<void>();

  private readonly latest = signal<ReadonlyArray<ErasureCase> | null>(null);

  private readonly problem = signal<string | null>(null);

  private readonly asked = signal<Confirming | null>(null);

  private readonly deciding = signal<number | null>(null);

  private readonly shownNotice = signal<NoticeContent | null>(null);

  readonly cases = this.latest.asReadonly();

  readonly failure = this.problem.asReadonly();

  readonly confirming = this.asked.asReadonly();

  readonly busy = this.deciding.asReadonly();

  readonly notice = this.shownNotice.asReadonly();

  readonly ground = signal(DEFAULT_GROUND);

  readonly reason = signal("");

  constructor() {
    this.loads
      .pipe(
        switchMap(() =>
          this.api.cases().pipe(
            map((cases) => ({ cases, failure: null })),
            catchError((cause: unknown) => of({ cases: null, failure: reasonOf(cause) })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ cases, failure }) => {
        this.latest.set(cases);
        this.problem.set(failure);
      });
  }

  refresh(): void {
    this.problem.set(null);
    this.loads.next();
  }

  confirm(confirming: Confirming): void {
    this.back();
    this.asked.set(confirming);
  }

  back(): void {
    this.asked.set(null);
    this.ground.set(DEFAULT_GROUND);
    this.reason.set("");
  }

  deleteNow(id: number): void {
    this.decide(id, NOTED_NOW, () => this.api.expedite(id));
  }

  letItRun(id: number): void {
    this.decide(id, NOTED_SEEN, () => this.api.seen(id));
  }

  refuse(id: number): void {
    const reason = this.reason().trim();

    if (reason === "") return;

    this.decide(id, NOTED_REFUSED, () => this.api.refuse(id, { ground: this.ground(), reason }));
  }

  private decide(id: number, noted: NoticeContent, send: () => Observable<SubmittedErasure>): void {
    if (this.busy() !== null) return;

    this.deciding.set(id);
    this.shownNotice.set(null);

    send()
      .pipe(
        map(() => noted),
        catchError((cause: unknown) => of(failureNotice(cause))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((notice) => {
        if (notice !== UNREACHABLE) this.back();

        this.deciding.set(null);
        this.shownNotice.set(notice);
        this.refresh();
      });
  }
}

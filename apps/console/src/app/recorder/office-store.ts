import { DestroyRef, Service, computed, effect, inject, signal } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import type { NoticeContent } from "design-system";
import type {
  HandledRequest,
  RecordingStatus,
  RequestSubmission,
  SubmittedRequest,
} from "office-domain/wire";
import {
  EMPTY,
  type Observable,
  Subject,
  catchError,
  finalize,
  map,
  of,
  startWith,
  switchMap,
  tap,
  timer,
} from "rxjs";

import { reasonOf } from "../api/api-failure.ts";
import { awaitAnswer, poll } from "../api/polling.ts";
import { type Draft, EMPTY_DRAFT, planOf } from "../edits/plan.ts";
import { Session } from "../session/session.ts";
import type { OfficePhase } from "./describe-phase.ts";
import { describePresence, samePresence } from "./describe-presence.ts";
import { outcomeNotice, unreachableNotice } from "./notices.ts";
import { RecorderApi } from "./recorder-api.ts";

export const STATE_POLL_MS = 3000;

export const RECORDING_POLL_MS = 1000;

export const NOTICE_SHOWN_FOR_MS = 6000;

const isHandled = (request: SubmittedRequest): request is HandledRequest =>
  request.outcome !== null;

const phaseOf = (status: RecordingStatus): OfficePhase => {
  const { botInOffice, recording } = status;

  if (recording === null) return botInOffice ? { kind: "idle" } : { kind: "away" };

  return recording.pause === null
    ? { kind: "recording", recording }
    : { kind: "paused", recording, pause: recording.pause };
};

@Service()
export class OfficeStore {
  private readonly api = inject(RecorderApi);

  private readonly session = inject(Session);

  private readonly destroyRef = inject(DestroyRef);

  private readonly refreshes = new Subject<void>();

  private readonly notices = new Subject<NoticeContent>();

  private readonly status = signal<RecordingStatus | null>(null);

  private readonly submitting = signal(false);

  readonly draft = signal<Draft>(EMPTY_DRAFT);

  readonly busy = this.submitting.asReadonly();

  readonly running = computed(() => this.status()?.recording ?? null);

  readonly occupants = computed(() => this.status()?.occupants ?? []);

  readonly canPress = computed(() => !this.busy() && this.status()?.botInOffice === true);

  readonly phase = computed((): OfficePhase => {
    const failure = this.session.failure();

    if (failure !== null) return { kind: "failed", reason: failure };

    const status = this.status();

    return status === null ? { kind: "connecting" } : phaseOf(status);
  });

  readonly notice = toSignal(
    this.notices.pipe(
      switchMap((notice) =>
        timer(NOTICE_SHOWN_FOR_MS).pipe(
          map(() => null),
          startWith(notice),
        ),
      ),
    ),
    { initialValue: null },
  );

  private readonly presence = computed(
    () => {
      const status = this.status();

      return status === null ? null : describePresence(status);
    },
    {
      equal: (left, right) =>
        left === right || (left !== null && right !== null && samePresence(left, right)),
    },
  );

  constructor() {
    this.session.onSignedIn
      .pipe(
        switchMap(() => this.refreshes.pipe(startWith(undefined))),
        switchMap(() =>
          poll(
            () => this.fetchStatus(),
            () => (this.running() === null ? STATE_POLL_MS : RECORDING_POLL_MS),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((status) => this.status.set(status));

    effect(() => {
      const presence = this.presence();

      if (presence !== null) void this.session.showPresence(presence);
    });
  }

  refresh(): void {
    this.refreshes.next();
  }

  pressRecord(): void {
    this.submit(
      this.running() === null ? { action: "start", ...planOf(this.draft()) } : { action: "stop" },
    );
  }

  pressPause(): void {
    const running = this.running();

    if (running !== null) this.submit({ action: running.pause === null ? "pause" : "resume" });
  }

  private submit(submission: RequestSubmission): void {
    if (!this.canPress()) return;

    this.submitting.set(true);

    this.api
      .submit(submission)
      .pipe(
        switchMap(({ id }) => awaitAnswer(() => this.api.find(id), isHandled)),
        tap((handled) => {
          if (handled?.outcome === "started") this.draft.set(EMPTY_DRAFT);
        }),
        map(outcomeNotice),
        catchError((cause: unknown) => of(unreachableNotice(reasonOf(cause)))),
        finalize(() => {
          this.submitting.set(false);
          this.refresh();
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((notice) => this.notices.next(notice));
  }

  private fetchStatus(): Observable<RecordingStatus> {
    return this.api.status().pipe(
      catchError((cause: unknown) => {
        this.notices.next(unreachableNotice(reasonOf(cause)));

        return EMPTY;
      }),
    );
  }
}

import { DestroyRef, Service, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import type { RecordingDetail } from "office-domain/wire";
import {
  BehaviorSubject,
  EMPTY,
  type Observable,
  catchError,
  finalize,
  map,
  switchMap,
  takeWhile,
  tap,
} from "rxjs";

import { reasonOf } from "../api/api-failure.ts";
import { poll } from "../api/polling.ts";
import { Session } from "../session/session.ts";
import { isChanging } from "./describe-recording.ts";
import { HistoryApi } from "./history-api.ts";
import { EMPTY_HISTORY, type HistoryList, withNewest, withOlder } from "./history-list.ts";

export const LIST_POLL_MS = 15_000;

export const RECORDING_POLL_MS = 5000;

interface OpenedRecording {
  readonly id: string;
  readonly recording: RecordingDetail | null;
  readonly failure: string | null;
}

@Service()
export class HistoryStore {
  private readonly api = inject(HistoryApi);

  private readonly session = inject(Session);

  private readonly destroyRef = inject(DestroyRef);

  private readonly looks = new BehaviorSubject<string | null>(null);

  private readonly list = signal<HistoryList | null>(null);

  private readonly listProblem = signal<string | null>(null);

  private readonly fetchingOlder = signal(false);

  private readonly openedRecording = signal<OpenedRecording | null>(null);

  readonly loaded = computed(() => this.list() !== null);

  readonly recordings = computed(() => this.list()?.recordings ?? []);

  readonly hasOlder = computed(() => (this.list()?.older ?? null) !== null);

  readonly loadingOlder = this.fetchingOlder.asReadonly();

  readonly listFailure = this.listProblem.asReadonly();

  readonly opened = this.openedRecording.asReadonly();

  constructor() {
    this.session.onSignedIn
      .pipe(
        switchMap(() => this.looks),
        switchMap((id) => (id === null ? this.pollList() : this.pollRecording(id))),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  showOlder(): void {
    const before = this.list()?.older ?? null;

    if (before === null || this.loadingOlder()) return;

    this.fetchingOlder.set(true);

    this.api
      .olderThan(before)
      .pipe(
        finalize(() => this.fetchingOlder.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (page) => {
          this.list.update((list) => withOlder(list ?? EMPTY_HISTORY, page));
          this.listProblem.set(null);
        },
        error: (cause: unknown) => this.listProblem.set(reasonOf(cause)),
      });
  }

  open(id: string): void {
    this.openedRecording.set({ id, recording: null, failure: null });
    this.looks.next(id);
  }

  back(): void {
    this.openedRecording.set(null);
    this.listProblem.set(null);
    this.looks.next(null);
  }

  refresh(): void {
    this.looks.next(this.opened()?.id ?? null);
  }

  async openInSlack(url: string): Promise<void> {
    try {
      await this.session.openExternalLink(url);
    } catch (cause) {
      this.updateOpened({ failure: reasonOf(cause) });
    }
  }

  private pollList(): Observable<void> {
    return poll(
      () =>
        this.api.newest().pipe(
          map((page) => {
            this.list.update((list) => withNewest(list ?? EMPTY_HISTORY, page));
            this.listProblem.set(null);
          }),
          catchError((cause: unknown) => {
            this.listProblem.set(reasonOf(cause));

            return EMPTY;
          }),
        ),
      () => LIST_POLL_MS,
    );
  }

  private pollRecording(id: string): Observable<RecordingDetail> {
    return poll(
      () =>
        this.api.recording(id).pipe(
          tap((recording) => this.updateOpened({ recording, failure: null })),
          catchError((cause: unknown) => {
            this.updateOpened({ failure: reasonOf(cause) });

            return EMPTY;
          }),
        ),
      () => RECORDING_POLL_MS,
    ).pipe(takeWhile(isChanging));
  }

  private updateOpened(changes: Partial<OpenedRecording>): void {
    this.openedRecording.update((opened) => (opened === null ? null : { ...opened, ...changes }));
  }
}

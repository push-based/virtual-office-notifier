import { DestroyRef, Service, inject, signal } from "@angular/core";
import type { NoticeContent } from "design-system";
import type { HandledEdit, RecordingChange, SubmittedEdit } from "office-domain/wire";
import {
  type Observable,
  catchError,
  concatMap,
  finalize,
  from,
  map,
  of,
  switchMap,
  toArray,
} from "rxjs";

import { reasonOf } from "../api/api-failure.ts";
import { awaitAnswer } from "../api/polling.ts";
import { unreachableNotice } from "../recorder/notices.ts";
import { EditApi } from "./edit-api.ts";
import { editNotice } from "./plan.ts";

const isHandled = (edit: SubmittedEdit): edit is HandledEdit => edit.outcome !== null;

interface Saved {
  readonly sent: boolean;
  readonly notice: NoticeContent | null;
}

@Service({ autoProvided: false })
export class EditSaver {
  private readonly api = inject(EditApi);

  private readonly destroyRef = inject(DestroyRef);

  private readonly busy = signal(false);

  private readonly latest = signal<NoticeContent | null>(null);

  readonly saving = this.busy.asReadonly();

  readonly notice = this.latest.asReadonly();

  save(recordingId: string, changes: ReadonlyArray<RecordingChange>, onSent: () => void): void {
    if (this.busy()) return;

    this.latest.set(null);

    if (changes.length === 0) {
      onSent();

      return;
    }

    this.busy.set(true);

    from(changes)
      .pipe(
        concatMap((change) => this.submit(recordingId, change)),
        toArray(),
        map((results): Saved => ({ sent: true, notice: editNotice(results) })),
        catchError((cause: unknown) =>
          of<Saved>({ sent: false, notice: unreachableNotice(reasonOf(cause)) }),
        ),
        finalize(() => this.busy.set(false)),
      )
      .subscribe(({ sent, notice }) => {
        this.latest.set(notice);

        if (sent && !this.destroyRef.destroyed) onSent();
      });
  }

  private submit(recordingId: string, change: RecordingChange): Observable<HandledEdit | null> {
    return this.api
      .submit(recordingId, change)
      .pipe(switchMap(({ id }) => awaitAnswer(() => this.api.find(id), isHandled)));
  }
}

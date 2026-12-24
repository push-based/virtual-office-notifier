import type { RecordingChange, SubmittedEdit } from "office-domain/wire";
import { type Observable, of } from "rxjs";
import { vi } from "vite-plus/test";

import { EditApi } from "../edits/edit-api.ts";

export const fakeEditApi = () => ({
  submit: vi.fn<(recordingId: string, change: RecordingChange) => Observable<SubmittedEdit>>(() =>
    of({ id: 1, outcome: null }),
  ),
  find: vi.fn<(id: number) => Observable<SubmittedEdit>>((id) => of({ id, outcome: "applied" })),
});

export const provideFakeEditApi = (api = fakeEditApi()) => ({ provide: EditApi, useValue: api });

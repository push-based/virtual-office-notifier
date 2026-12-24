import { HttpClient } from "@angular/common/http";
import { Service, inject } from "@angular/core";
import type { RecordingDetail, RecordingPage } from "office-domain/wire";
import type { Observable } from "rxjs";

@Service()
export class HistoryApi {
  private readonly http = inject(HttpClient);

  newest(): Observable<RecordingPage> {
    return this.http.get<RecordingPage>("/api/recordings");
  }

  olderThan(before: string): Observable<RecordingPage> {
    return this.http.get<RecordingPage>("/api/recordings", { params: { before } });
  }

  recording(id: string): Observable<RecordingDetail> {
    return this.http.get<RecordingDetail>(`/api/recordings/${encodeURIComponent(id)}`);
  }
}

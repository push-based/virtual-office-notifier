import { HttpClient } from "@angular/common/http";
import { Service, inject } from "@angular/core";
import type { RecordingStatus, RequestSubmission, SubmittedRequest } from "office-domain/wire";
import type { Observable } from "rxjs";

@Service()
export class RecorderApi {
  private readonly http = inject(HttpClient);

  status(): Observable<RecordingStatus> {
    return this.http.get<RecordingStatus>("/api/status");
  }

  submit(submission: RequestSubmission): Observable<SubmittedRequest> {
    return this.http.post<SubmittedRequest>("/api/requests", submission);
  }

  find(id: number): Observable<SubmittedRequest> {
    return this.http.get<SubmittedRequest>(`/api/requests/${id}`);
  }
}

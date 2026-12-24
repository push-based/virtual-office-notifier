import { HttpClient } from "@angular/common/http";
import { Service, inject } from "@angular/core";
import type { ErasureCase, ErasureRefusal, SubmittedErasure } from "office-domain/wire";
import type { Observable } from "rxjs";

@Service()
export class ErasureApi {
  private readonly http = inject(HttpClient);

  cases(): Observable<ReadonlyArray<ErasureCase>> {
    return this.http.get<ReadonlyArray<ErasureCase>>("/api/admin/erasures");
  }

  expedite(id: number): Observable<SubmittedErasure> {
    return this.http.post<SubmittedErasure>(`/api/admin/erasures/${id}/now`, null);
  }

  seen(id: number): Observable<SubmittedErasure> {
    return this.http.post<SubmittedErasure>(`/api/admin/erasures/${id}/seen`, null);
  }

  refuse(id: number, refusal: ErasureRefusal): Observable<SubmittedErasure> {
    return this.http.post<SubmittedErasure>(`/api/admin/erasures/${id}/refuse`, refusal);
  }
}

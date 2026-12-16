import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { Poll } from '../model/poll';
import type { PollSummary } from '../model/poll-summary';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class PollService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/surveys`;

  getPolls() {
    return this.http.get<PollSummary[]>(this.baseUrl);
  }

  getPoll(id: string) {
    return this.http.get<Poll>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }

  createPoll(question: string, options: string[]) {
    return this.http.post<unknown>(this.baseUrl, { question, options });
  }

  updatePoll(id: string, question: string, options: { id?: string; text: string }[]) {
    return this.http.put<unknown>(`${this.baseUrl}/${encodeURIComponent(id)}`, { question, options });
  }

  deletePoll(id: string) {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }
}

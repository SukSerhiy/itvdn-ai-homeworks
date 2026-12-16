import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type { PollSummary } from '../../model/poll-summary';
import { PollService } from '../poll.service';

@Component({
  selector: 'app-admin-poll-list',
  imports: [RouterLink],
  templateUrl: './admin-poll-list.component.html',
  styleUrls: ['./admin-poll-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPollListComponent implements OnInit {
  private readonly pollService = inject(PollService);
  private readonly destroyRef = inject(DestroyRef);

  readonly polls = signal<PollSummary[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly deleteError = signal<string | null>(null);
  readonly deletingIds = signal<ReadonlySet<string>>(new Set());

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.pollService.getPolls().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (polls) => { this.polls.set(polls); this.loading.set(false); },
      error: () => { this.loadError.set('Не вдалося завантажити опитування'); this.loading.set(false); },
    });
  }

  deletePoll(poll: PollSummary): void {
    if (!confirm(`Видалити опитування «${poll.question}»? Усі його голоси також буде видалено.`)) return;
    this.deleteError.set(null);
    this.setDeleting(poll.id, true);
    this.pollService.deletePoll(poll.id).subscribe({
      next: () => {
        this.polls.update((polls) => polls.filter((p) => p.id !== poll.id));
        this.setDeleting(poll.id, false);
      },
      error: () => {
        this.deleteError.set(`Не вдалося видалити опитування «${poll.question}»`);
        this.setDeleting(poll.id, false);
      },
    });
  }

  private setDeleting(id: string, deleting: boolean): void {
    this.deletingIds.update((ids) => {
      const next = new Set(ids);
      if (deleting) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}

import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { Poll } from '../../model/poll';
import { PollService } from '../poll.service';

// Обмеження збігаються з Zod-схемами бекенду
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 10;

function trimmedLength(min: number, max: number): ValidatorFn {
  return (control: AbstractControl<string>) => {
    const length = control.value.trim().length;
    return length >= min && length <= max ? null : { trimmedLength: true };
  };
}

function createOption(id = '', text = '') {
  return new FormGroup({
    id: new FormControl(id, { nonNullable: true }),
    text: new FormControl(text, { nonNullable: true, validators: trimmedLength(1, 100) }),
  });
}

@Component({
  selector: 'app-poll-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './poll-form.component.html',
  styleUrls: ['./poll-form.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PollFormComponent implements OnInit {
  private readonly pollService = inject(PollService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** null на сторінці створення */
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  readonly minOptions = MIN_OPTIONS;
  readonly maxOptions = MAX_OPTIONS;

  readonly form = new FormGroup({
    question: new FormControl('', { nonNullable: true, validators: trimmedLength(5, 300) }),
    options: new FormArray([createOption(), createOption()]),
  });

  readonly poll = signal<Poll | null>(null);
  readonly loading = signal(this.id !== null);
  readonly loadError = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly errorMsg = signal<string | null>(null);

  get options() {
    return this.form.controls.options;
  }

  get locked(): boolean {
    return (this.poll()?.totalVotes ?? 0) > 0;
  }

  ngOnInit(): void {
    if (this.id !== null) this.load();
  }

  load(): void {
    if (this.id === null) return;
    this.loading.set(true);
    this.loadError.set(null);
    this.pollService.getPoll(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (poll) => { this.fill(poll); this.loading.set(false); },
      error: (error: HttpErrorResponse) => {
        this.loadError.set(error.status === 404 ? 'Опитування не знайдено' : 'Не вдалося завантажити опитування');
        this.loading.set(false);
      },
    });
  }

  addOption(): void {
    if (this.options.length < MAX_OPTIONS) this.options.push(createOption());
  }

  removeOption(index: number): void {
    if (this.options.length > MIN_OPTIONS) this.options.removeAt(index);
  }

  onSubmit(): void {
    if (this.form.invalid || this.locked || this.submitting()) return;
    this.submitting.set(true);
    this.errorMsg.set(null);

    const value = this.form.getRawValue();
    const question = value.question.trim();
    const options = value.options.map(({ id, text }) => ({ id, text: text.trim() }));

    const request = this.id === null
      ? this.pollService.createPoll(question, options.map((o) => o.text))
      : this.pollService.updatePoll(this.id, question, options.map(({ id, text }) => (id ? { id, text } : { text })));

    request.subscribe({
      next: () => this.router.navigate(['/admin/polls']),
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        this.errorMsg.set(
          error.status === 409
            ? 'Неможливо змінити опитування, в якому вже є голоси'
            : 'Не вдалося зберегти опитування'
        );
      },
    });
  }

  private fill(poll: Poll): void {
    this.options.clear();
    for (const option of poll.options) this.options.push(createOption(option.id, option.text));
    this.form.controls.question.setValue(poll.question);
    if (poll.totalVotes > 0) this.form.disable();
    this.poll.set(poll);
  }
}

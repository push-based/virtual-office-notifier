import { ANSWER_WINDOW_MS } from "office-domain/wire";
import { type Observable, defer, first, repeat, switchMap, timer } from "rxjs";

export interface AnswerTiming {
  readonly everyMs: number;
  readonly attempts: number;
}

const REQUEST_POLL_MS = 1000;

export const REQUEST_ANSWER: AnswerTiming = {
  everyMs: REQUEST_POLL_MS,
  attempts: Math.ceil(ANSWER_WINDOW_MS / REQUEST_POLL_MS),
};

export const poll = <A>(ask: () => Observable<A>, everyMs: () => number): Observable<A> =>
  defer(ask).pipe(repeat({ delay: () => timer(everyMs()) }));

export const awaitAnswer = <A, Answered extends A>(
  ask: () => Observable<A>,
  isAnswered: (found: A) => found is Answered,
  timing: AnswerTiming = REQUEST_ANSWER,
): Observable<Answered | null> =>
  timer(timing.everyMs).pipe(
    switchMap(ask),
    repeat(timing.attempts),
    first((found): found is Answered => isAnswered(found), null),
  );

import { Service } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { map, timer } from "rxjs";

export const CLOCK_TICK_MS = 1000;

@Service()
export class Clock {
  readonly now = toSignal(timer(0, CLOCK_TICK_MS).pipe(map(() => Date.now())), { initialValue: 0 });
}

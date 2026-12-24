import { Service } from "@angular/core";

@Service()
export class ElementIds {
  private readonly given = new Map<string, number>();

  next(prefix: string): string {
    const count = (this.given.get(prefix) ?? 0) + 1;

    this.given.set(prefix, count);

    return `pb-${prefix}-${count}`;
  }
}

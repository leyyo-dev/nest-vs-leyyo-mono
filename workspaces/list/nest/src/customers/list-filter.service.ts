import { Injectable } from '@nestjs/common';

/** A filter body as the service reads it: the search, the conditions and the sort. */
export interface FilterBody {
  readonly query?: string;
  readonly where?: readonly { name: string; op: string; values?: unknown[] }[];
  readonly orderBy?: readonly { name: string; direction: string }[];
}

/** Filters, sorts and pages a list kept in memory by a filter body; the checks are the caller's. */
@Injectable()
export class ListFilterService {
  /** The records that match the search and every condition, sorted as asked. */
  apply<T extends object>(
    records: readonly T[],
    filter: FilterBody,
    searched: readonly string[],
  ): T[] {
    const query = filter.query?.trim().toLowerCase() ?? '';
    const matched = records.filter(
      (r) =>
        (query === '' ||
          searched.some((name) => {
            const value = this.read(r, name);
            return typeof value === 'string' && value.toLowerCase().includes(query);
          })) &&
        (filter.where ?? []).every((c) => this.matches(this.read(r, c.name), c.op, c.values ?? [])),
    );
    const orders = filter.orderBy ?? [];
    return matched.sort((a, b) => {
      for (const { name, direction } of orders) {
        const order = this.compare(this.read(a, name), this.read(b, name));
        if (order !== 0) {
          return direction === 'desc' ? -order : order;
        }
      }
      return 0;
    });
  }

  /** The value of a record at a dotted path. */
  read(record: object, path: string): unknown {
    return path
      .split('.')
      .reduce<unknown>(
        (value, key) =>
          typeof value === 'object' && value !== null
            ? (value as Record<string, unknown>)[key]
            : undefined,
        record,
      );
  }

  private matches(value: unknown, op: string, values: readonly unknown[]): boolean {
    const [a, b] = values;
    switch (op) {
      case 'null':
        return value === null;
      case 'true':
        return value === true;
      case 'false':
        return value === false;
      case 'eq':
        return value === a;
      case 'gt':
        return this.compare(value, a) > 0;
      case 'gte':
        return this.compare(value, a) >= 0;
      case 'lt':
        return this.compare(value, a) < 0;
      case 'lte':
        return this.compare(value, a) <= 0;
      case 'between':
        return this.compare(value, a) >= 0 && this.compare(value, b) <= 0;
      case 'in':
        return values.includes(value);
      case 'starts':
        return String(value).startsWith(String(a));
      case 'ends':
        return String(value).endsWith(String(a));
      case 'contains':
        return String(value).includes(String(a));
      default:
        return op.startsWith('not-') && !this.matches(value, op.slice('not-'.length), values);
    }
  }

  private compare(a: unknown, b: unknown): number {
    if (typeof a === 'number' && typeof b === 'number') {
      return a - b;
    }
    return String(a).localeCompare(String(b));
  }
}

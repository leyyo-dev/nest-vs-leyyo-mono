import { BadRequestException, Injectable } from '@nestjs/common';
import { FILTER_FIELDS, OPS_OF } from './filter-fields.ts';
import type { FilterDto } from './filter.dto.ts';

const VALUE_COUNT: Readonly<Record<string, number | undefined>> = {
  null: 0,
  'not-null': 0,
  true: 0,
  false: 0,
  between: 2,
  'not-between': 2,
  in: undefined,
  'not-in': undefined,
};
const JS_TYPE_OF = { text: 'string', number: 'number', boolean: 'boolean' };

/** Checks what the validators of the DTO cannot: each operator and its values against the field's type. */
@Injectable()
export class FilterCheckService {
  /** Throws a 400 for an operator a field does not take, or values of the wrong number or type. */
  check(filter: FilterDto): void {
    for (const [index, c] of (filter.where ?? []).entries()) {
      const type = FILTER_FIELDS[c.name] ?? 'text';
      if (!OPS_OF[type].includes(c.op)) {
        throw new BadRequestException(`where.${String(index)}: ${c.name} takes no ${c.op}`);
      }
      const values = c.values ?? [];
      const count = c.op in VALUE_COUNT ? VALUE_COUNT[c.op] : 1;
      const isCountRight = count === undefined ? values.length > 0 : values.length === count;
      if (!isCountRight || values.some((v) => typeof v !== JS_TYPE_OF[type])) {
        throw new BadRequestException(
          `where.${String(index)}: ${c.op} of ${c.name} takes ${count === undefined ? 'one or more' : String(count)} values of type ${type}`,
        );
      }
    }
  }
}

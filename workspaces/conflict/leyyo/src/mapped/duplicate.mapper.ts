// One mapper for every route, as an exception filter of NestJS: a duplicate of any write answers
// as the error of the field of its key.
import { pipeline } from '@leyyo/core';
import { SqlDuplicateError } from '@leyyo/sql';
import { FieldTakenError } from '../named/field-taken.error.ts';
import { TAKEN_FIELDS } from '../named/taken-fields.ts';

pipeline.mapError(SqlDuplicateError, (e) => {
  const column = e.fields.find((i) => i in TAKEN_FIELDS);
  return column === undefined
    ? e
    : new FieldTakenError({ entity: 'customer', field: TAKEN_FIELDS[column] ?? column });
});

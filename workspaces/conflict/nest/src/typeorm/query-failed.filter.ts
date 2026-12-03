import { Catch, ConflictException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';
import { TAKEN_FIELDS } from './taken-fields.ts';

/** PostgreSQL's code of a unique violation. */
const UNIQUE_VIOLATION = '23505';

/** A unique violation of TypeORM as 409 with the field of its key; any other query error as before. */
@Catch(QueryFailedError)
export class QueryFailedFilter extends BaseExceptionFilter {
  /** Answers 409 for a unique violation of a known column; hands anything else to the default filter. */
  override catch(exception: QueryFailedError, host: ArgumentsHost): void {
    const driver = exception.driverError as { code?: string; detail?: string };
    const columns = /^Key \((.+)\)=/.exec(driver.detail ?? '')?.[1]?.split(', ') ?? [];
    const column = columns.find((i) => i in TAKEN_FIELDS);
    if (driver.code !== UNIQUE_VIOLATION || column === undefined) {
      super.catch(exception, host);
      return;
    }
    super.catch(
      new ConflictException({ statusCode: 409, error: 'Conflict', field: TAKEN_FIELDS[column] }),
      host,
    );
  }
}

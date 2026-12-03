import { Catch, ConflictException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from './dist/client.ts';

/** Prisma's code of a failed unique constraint. */
const UNIQUE_CONSTRAINT_FAILED = 'P2002';

/**
 * The property of the DTO behind each unique constraint: the driver adapter of Prisma 7 reports
 * the name of the constraint, not its columns.
 */
const TAKEN_FIELDS: Readonly<Record<string, string>> = {
  uq_customers_email: 'email',
  uq_customers_phone: 'phone',
  uq_customers_shop_card: 'cardNo',
};

/** What the driver adapter puts into `meta` of the error. */
interface AdapterMeta {
  readonly driverAdapterError?: {
    readonly cause?: { readonly constraint?: { readonly index?: string } };
  };
}

/** A failed unique constraint of Prisma as 409 with the field of its key; any other error as before. */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaClientExceptionFilter extends BaseExceptionFilter {
  /** Answers 409 for a known unique constraint; hands anything else to the default filter. */
  override catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost): void {
    const meta = exception.meta as AdapterMeta | undefined;
    const field = TAKEN_FIELDS[meta?.driverAdapterError?.cause?.constraint?.index ?? ''];
    if (exception.code !== UNIQUE_CONSTRAINT_FAILED || field === undefined) {
      super.catch(exception, host);
      return;
    }
    super.catch(new ConflictException({ statusCode: 409, error: 'Conflict', field }), host);
  }
}

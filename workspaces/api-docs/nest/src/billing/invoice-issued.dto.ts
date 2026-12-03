import { Type } from 'class-transformer';
import { IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { Address } from './address.dto.ts';

/** The event of an issued invoice, with the address it is sent to. */
export class InvoiceIssued {
  @IsString() @IsNotEmpty() invoiceId: string;
  @ValidateNested() @Type(() => Address) address: Address;
}

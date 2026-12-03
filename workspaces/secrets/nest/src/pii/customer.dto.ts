import { Type } from 'class-transformer';
import { IsArray, IsEmail, IsString, ValidateNested } from 'class-validator';

/** A customer of the web shop; `email`, `phone` and `taxNo` are personal data. */
export class CustomerDto {
  @IsString()
  id: string;

  @IsString()
  city: string;

  @IsEmail()
  email: string;

  @IsString()
  phone: string;

  @IsString()
  taxNo: string;
}

/** Customers that come in together. */
export class CustomerBatchDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomerDto)
  customers: CustomerDto[];
}

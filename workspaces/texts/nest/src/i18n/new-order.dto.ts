import { IsEmail, IsInt, IsString, Min } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

/** The body of `POST /orders`: a bike, how many of it, and where the receipt goes. */
export class NewOrderDto {
  @IsString()
  sku: string;

  @IsInt()
  @Min(1, { message: i18nValidationMessage('validation.MIN') })
  quantity: number;

  @IsEmail({}, { message: i18nValidationMessage('validation.EMAIL') })
  email: string;
}

import { IsInt, Min } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

/** The body of `PATCH /orders/:orderId`: the new quantity of the order's line. */
export class OrderChangeDto {
  @IsInt()
  @Min(1, { message: i18nValidationMessage('validation.MIN') })
  quantity: number;
}

import { IsString } from 'class-validator';

/** The body of `POST /orders/:id/confirm`. */
export class ConfirmOrderDto {
  @IsString()
  note: string;
}

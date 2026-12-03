import { IsString } from 'class-validator';

/** The JSON body of `POST /quotes/:run/steps`. */
export class CountBodyDto {
  @IsString()
  sku: string;
}

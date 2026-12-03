import { IsString } from 'class-validator';

/** How the payment provider answers the next charge. */
export class ProviderModeDto {
  @IsString()
  mode: string;
}

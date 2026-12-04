import { IsString } from 'class-validator';

/** `GET /feed/shared`: the name the record of the reader is kept under. */
export class RunQueryDto {
  @IsString()
  run: string;
}

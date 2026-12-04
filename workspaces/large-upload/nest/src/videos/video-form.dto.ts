import { IsString, Length } from 'class-validator';

/** The text field of the form of a ride video: its title. */
export class VideoFormDto {
  @IsString()
  @Length(1, 80)
  title: string;
}

import { IsInt } from 'class-validator';
import { BikeDto } from './bike.dto.ts';

/** `PUT /bikes/:id` of the rows with a version: the whole bike and the version the client read. */
export class VersionedBikeDto extends BikeDto {
  @IsInt()
  version: number;
}

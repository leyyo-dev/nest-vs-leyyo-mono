import { PartialType } from '@nestjs/mapped-types';
import { NewBikeDto } from '../bikes/bike.dto.ts';

/** A `PATCH` body: the fields of a new bike, each optional. */
export class BikePatchDto extends PartialType(NewBikeDto) {}

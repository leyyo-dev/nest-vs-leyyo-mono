import { PartialType } from '@nestjs/mapped-types';
import { CreateRentalDto } from './create-rental.dto.js';

/** The changed fields of a rental. */
export class UpdateRentalDto extends PartialType(CreateRentalDto) {}

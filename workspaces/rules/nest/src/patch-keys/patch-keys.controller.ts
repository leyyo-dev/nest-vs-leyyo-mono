import { Body, Controller, Param, Patch } from '@nestjs/common';
import { BikePatchDto } from './bike-patch.dto.ts';

/** Shows what a handler gets for a partial body. */
@Controller('patch-keys')
export class PatchKeysController {
  /** The own keys of the validated body. */
  @Patch('dto/:id')
  keys(@Param('id') _id: string, @Body() body: BikePatchDto): string[] {
    return Object.keys(body).sort();
  }
}

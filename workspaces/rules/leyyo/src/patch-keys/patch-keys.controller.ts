import { generic, Input, intersectionType, Output, toNode } from '@leyyo/core';
import { Patch } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikePatchDto } from './bike-patch.dto.ts';
import { NewBikeDto } from '../bikes/bike.dto.ts';
import { IdDto } from '../crud/id.dto.ts';

/** Shows what a handler gets for a partial body. */
@Controller({ path: '/patch-keys' })
@Public()
export class PatchKeysController {
  /** The own keys of an input typed by a DTO class. */
  @Patch('/dto/:id')
  @Input(BikePatchDto)
  @Output('string[]')
  ofDto(input: BikePatchDto): string[] {
    return Object.keys(input).sort();
  }

  /** The own keys of an input typed as the rule types it: `Partial<NewBike> & Id`. */
  @Patch('/partial/:id')
  @Input(intersectionType(generic('Partial', NewBikeDto), toNode(IdDto)))
  @Output('string[]')
  ofPartial(input: object): string[] {
    return Object.keys(input).sort();
  }
}

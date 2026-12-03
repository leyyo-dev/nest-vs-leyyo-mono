import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { constructions } from '../shop/constructions.ts';

/** What everybody may read: the catalogue, and the construction counters of the sample. */
@Controller()
@Public()
export class BikesController {
  /** The bikes of the shop. */
  @Get('/bikes')
  @NoInput()
  @Output('string[]')
  list(): string[] {
    return ['Rondine', 'Birk', 'Reiger'];
  }

  /** How often each counted class was constructed. */
  @Get('/counts')
  @NoInput()
  @Output('unknown')
  counts(): Record<string, number> {
    return { ...constructions };
  }
}

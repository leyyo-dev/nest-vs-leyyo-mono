import { Controller, Get } from '@nestjs/common';
import { constructions } from './constructions.ts';
import { Public } from './public.decorator.ts';

/** What everybody may read: the catalogue, and the construction counters of the sample. */
@Controller()
@Public()
export class BikesController {
  /** The bikes of the shop. */
  @Get('bikes')
  list(): string[] {
    return ['Rondine', 'Birk', 'Reiger'];
  }

  /** How often each counted class was constructed. */
  @Get('counts')
  counts(): Record<string, number> {
    return { ...constructions };
  }
}

import { Controller, Get, Module } from '@nestjs/common';

/** The catalogue of another team, open to everybody: it knows nothing of the staff's guards. */
@Controller('catalog')
class CatalogController {
  /** The bikes of the shop. */
  @Get()
  list(): string[] {
    return ['Rondine', 'Birk', 'Reiger'];
  }
}

/** The catalogue area, with no guard of its own. */
@Module({ controllers: [CatalogController] })
export class CatalogModule {}

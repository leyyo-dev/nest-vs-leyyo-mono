import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateBasketDto } from './dto/create-basket.dto.ts';
import { UpdateBasketDto } from './dto/update-basket.dto.ts';
import { Basket } from './entities/basket.entity.ts';
import { BasketsService } from './baskets.service.ts';

/** The HTTP API of the baskets: `/baskets`. */
@Controller('baskets')
export class BasketsController {
  constructor(private readonly basketsService: BasketsService) {}

  /** Adds a basket. */
  @Post()
  create(@Body() createBasketDto: CreateBasketDto): Basket {
    return this.basketsService.create(createBasketDto);
  }

  /** Every basket. */
  @Get()
  findAll(): Basket[] {
    return this.basketsService.findAll();
  }

  /** One basket. */
  @Get(':id')
  findOne(@Param('id') id: string): Basket {
    return this.basketsService.findOne(id);
  }

  /** Changes the given fields of a basket. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBasketDto: UpdateBasketDto): Basket {
    return this.basketsService.update(id, updateBasketDto);
  }

  /** Removes a basket. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.basketsService.remove(id);
  }
}

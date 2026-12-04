import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateChainDto } from './dto/create-chain.dto.ts';
import { UpdateChainDto } from './dto/update-chain.dto.ts';
import { Chain } from './entities/chain.entity.ts';
import { ChainsService } from './chains.service.ts';

/** The HTTP API of the chains: `/chains`. */
@Controller('chains')
export class ChainsController {
  constructor(private readonly chainsService: ChainsService) {}

  /** Adds a chain. */
  @Post()
  create(@Body() createChainDto: CreateChainDto): Chain {
    return this.chainsService.create(createChainDto);
  }

  /** Every chain. */
  @Get()
  findAll(): Chain[] {
    return this.chainsService.findAll();
  }

  /** One chain. */
  @Get(':id')
  findOne(@Param('id') id: string): Chain {
    return this.chainsService.findOne(id);
  }

  /** Changes the given fields of a chain. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateChainDto: UpdateChainDto): Chain {
    return this.chainsService.update(id, updateChainDto);
  }

  /** Removes a chain. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.chainsService.remove(id);
  }
}

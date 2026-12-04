import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateHubDto } from './dto/create-hub.dto.ts';
import { UpdateHubDto } from './dto/update-hub.dto.ts';
import { Hub } from './entities/hub.entity.ts';
import { HubsService } from './hubs.service.ts';

/** The HTTP API of the hubs: `/hubs`. */
@Controller('hubs')
export class HubsController {
  constructor(private readonly hubsService: HubsService) {}

  /** Adds a hub. */
  @Post()
  create(@Body() createHubDto: CreateHubDto): Hub {
    return this.hubsService.create(createHubDto);
  }

  /** Every hub. */
  @Get()
  findAll(): Hub[] {
    return this.hubsService.findAll();
  }

  /** One hub. */
  @Get(':id')
  findOne(@Param('id') id: string): Hub {
    return this.hubsService.findOne(id);
  }

  /** Changes the given fields of a hub. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateHubDto: UpdateHubDto): Hub {
    return this.hubsService.update(id, updateHubDto);
  }

  /** Removes a hub. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.hubsService.remove(id);
  }
}

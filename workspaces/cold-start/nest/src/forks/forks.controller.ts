import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateForkDto } from './dto/create-fork.dto.ts';
import { UpdateForkDto } from './dto/update-fork.dto.ts';
import { Fork } from './entities/fork.entity.ts';
import { ForksService } from './forks.service.ts';

/** The HTTP API of the forks: `/forks`. */
@Controller('forks')
export class ForksController {
  constructor(private readonly forksService: ForksService) {}

  /** Adds a fork. */
  @Post()
  create(@Body() createForkDto: CreateForkDto): Fork {
    return this.forksService.create(createForkDto);
  }

  /** Every fork. */
  @Get()
  findAll(): Fork[] {
    return this.forksService.findAll();
  }

  /** One fork. */
  @Get(':id')
  findOne(@Param('id') id: string): Fork {
    return this.forksService.findOne(id);
  }

  /** Changes the given fields of a fork. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateForkDto: UpdateForkDto): Fork {
    return this.forksService.update(id, updateForkDto);
  }

  /** Removes a fork. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.forksService.remove(id);
  }
}

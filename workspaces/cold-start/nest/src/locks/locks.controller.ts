import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateLockDto } from './dto/create-lock.dto.ts';
import { UpdateLockDto } from './dto/update-lock.dto.ts';
import { Lock } from './entities/lock.entity.ts';
import { LocksService } from './locks.service.ts';

/** The HTTP API of the locks: `/locks`. */
@Controller('locks')
export class LocksController {
  constructor(private readonly locksService: LocksService) {}

  /** Adds a lock. */
  @Post()
  create(@Body() createLockDto: CreateLockDto): Lock {
    return this.locksService.create(createLockDto);
  }

  /** Every lock. */
  @Get()
  findAll(): Lock[] {
    return this.locksService.findAll();
  }

  /** One lock. */
  @Get(':id')
  findOne(@Param('id') id: string): Lock {
    return this.locksService.findOne(id);
  }

  /** Changes the given fields of a lock. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateLockDto: UpdateLockDto): Lock {
    return this.locksService.update(id, updateLockDto);
  }

  /** Removes a lock. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.locksService.remove(id);
  }
}

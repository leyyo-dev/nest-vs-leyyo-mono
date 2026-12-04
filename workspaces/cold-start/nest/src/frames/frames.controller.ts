import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateFrameDto } from './dto/create-frame.dto.ts';
import { UpdateFrameDto } from './dto/update-frame.dto.ts';
import { Frame } from './entities/frame.entity.ts';
import { FramesService } from './frames.service.ts';

/** The HTTP API of the frames: `/frames`. */
@Controller('frames')
export class FramesController {
  constructor(private readonly framesService: FramesService) {}

  /** Adds a frame. */
  @Post()
  create(@Body() createFrameDto: CreateFrameDto): Frame {
    return this.framesService.create(createFrameDto);
  }

  /** Every frame. */
  @Get()
  findAll(): Frame[] {
    return this.framesService.findAll();
  }

  /** One frame. */
  @Get(':id')
  findOne(@Param('id') id: string): Frame {
    return this.framesService.findOne(id);
  }

  /** Changes the given fields of a frame. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateFrameDto: UpdateFrameDto): Frame {
    return this.framesService.update(id, updateFrameDto);
  }

  /** Removes a frame. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.framesService.remove(id);
  }
}

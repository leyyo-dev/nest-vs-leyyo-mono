import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateToolDto } from './dto/create-tool.dto.ts';
import { UpdateToolDto } from './dto/update-tool.dto.ts';
import { Tool } from './entities/tool.entity.ts';
import { ToolsService } from './tools.service.ts';

/** The HTTP API of the tools: `/tools`. */
@Controller('tools')
export class ToolsController {
  constructor(private readonly toolsService: ToolsService) {}

  /** Adds a tool. */
  @Post()
  create(@Body() createToolDto: CreateToolDto): Tool {
    return this.toolsService.create(createToolDto);
  }

  /** Every tool. */
  @Get()
  findAll(): Tool[] {
    return this.toolsService.findAll();
  }

  /** One tool. */
  @Get(':id')
  findOne(@Param('id') id: string): Tool {
    return this.toolsService.findOne(id);
  }

  /** Changes the given fields of a tool. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateToolDto: UpdateToolDto): Tool {
    return this.toolsService.update(id, updateToolDto);
  }

  /** Removes a tool. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.toolsService.remove(id);
  }
}

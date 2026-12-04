import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { ToolIdDto } from './tool-id.dto.ts';
import { ToolPatchDto } from './tool-patch.dto.ts';
import { ToolDto } from './tool.dto.ts';
import type { ToolRecord } from './tool.record.ts';
import { ToolService } from './tool.service.ts';
import { NewToolDto } from './new-tool.dto.ts';

/** The HTTP API of the tools: `/tools`. */
@Controller({ path: '/tools' })
@Fqn(FQN)
@Public()
export class ToolController {
  private readonly _tools = inject(ToolService);

  /** The tools, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(ToolDto))
  list(input: PageQuery): HttpList<ToolRecord> {
    const rows = this._tools.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One tool. */
  @Get('/:toolId')
  @Input(ToolIdDto)
  @Output(ToolDto)
  @Throws(NotFoundError)
  one(input: ToolIdDto): ToolRecord {
    return this._tools.one(input.toolId);
  }

  /** Adds a tool. */
  @Post()
  @Input(NewToolDto)
  @Output(ToolDto)
  create(input: NewToolDto): ToolRecord {
    return this._tools.create(input);
  }

  /** Changes the given fields of a tool. */
  @Patch('/:toolId')
  @Input(ToolPatchDto)
  @Output(ToolDto)
  @Throws(NotFoundError)
  update(input: ToolPatchDto): ToolRecord {
    return this._tools.update(input);
  }

  /** Removes a tool. */
  @Delete('/:toolId')
  @Input(ToolIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: ToolIdDto): void {
    this._tools.remove(input.toolId);
  }
}

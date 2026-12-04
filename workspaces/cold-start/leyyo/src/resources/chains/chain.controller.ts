import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { ChainIdDto } from './chain-id.dto.ts';
import { ChainPatchDto } from './chain-patch.dto.ts';
import { ChainDto } from './chain.dto.ts';
import type { ChainRecord } from './chain.record.ts';
import { ChainService } from './chain.service.ts';
import { NewChainDto } from './new-chain.dto.ts';

/** The HTTP API of the chains: `/chains`. */
@Controller({ path: '/chains' })
@Fqn(FQN)
@Public()
export class ChainController {
  private readonly _chains = inject(ChainService);

  /** The chains, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(ChainDto))
  list(input: PageQuery): HttpList<ChainRecord> {
    const rows = this._chains.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One chain. */
  @Get('/:chainId')
  @Input(ChainIdDto)
  @Output(ChainDto)
  @Throws(NotFoundError)
  one(input: ChainIdDto): ChainRecord {
    return this._chains.one(input.chainId);
  }

  /** Adds a chain. */
  @Post()
  @Input(NewChainDto)
  @Output(ChainDto)
  create(input: NewChainDto): ChainRecord {
    return this._chains.create(input);
  }

  /** Changes the given fields of a chain. */
  @Patch('/:chainId')
  @Input(ChainPatchDto)
  @Output(ChainDto)
  @Throws(NotFoundError)
  update(input: ChainPatchDto): ChainRecord {
    return this._chains.update(input);
  }

  /** Removes a chain. */
  @Delete('/:chainId')
  @Input(ChainIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: ChainIdDto): void {
    this._chains.remove(input.chainId);
  }
}

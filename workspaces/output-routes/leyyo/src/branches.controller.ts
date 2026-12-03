import { Inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { BranchRecord } from '@leyyo/nest-vs-leyyo-shared';
import { BranchDto, BranchIdDto } from './branch.dto.ts';
import { ShopStore } from './shop-store.ts';

/** The branches of Velo; the store gives each bike a link back to its branch. */
@Controller({ path: '/branches' })
@Public()
export class BranchesController {
  @Inject(ShopStore)
  private accessor _store!: ShopStore;

  /** One branch through its DTO. */
  @Get('/:id')
  @Input(BranchIdDto)
  @Output(BranchDto)
  one(input: BranchIdDto): BranchRecord {
    return this._branchOf(input.id);
  }

  /** The same branch with an answer of any shape: the cycle reaches the serializer. */
  @Get('/:id/raw')
  @Input(BranchIdDto)
  @Output('unknown')
  raw(input: BranchIdDto): BranchRecord {
    return this._branchOf(input.id);
  }

  private _branchOf(id: string): BranchRecord {
    const branch = this._store.findBranch(id);
    if (branch === undefined) {
      throw new NotFoundError({ entity: 'branch', id });
    }
    return branch;
  }
}

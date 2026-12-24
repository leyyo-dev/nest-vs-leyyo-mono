import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import type { BranchRecord } from '@leyyo/nest-vs-leyyo-shared';
import { ShopStore } from './shop-store.ts';

/** The branches of Velo; the store gives each bike a link back to its branch. */
@Controller('branches')
export class BranchesController {
  constructor(private readonly _store: ShopStore) {}

  /** One branch, returned as the store keeps it. */
  @Get(':id')
  one(@Param('id') id: string): BranchRecord {
    return this._branchOf(id);
  }

  /** The same branch; as first written no route has an answer type, so both routes answer alike. */
  @Get(':id/raw')
  raw(@Param('id') id: string): BranchRecord {
    return this._branchOf(id);
  }

  private _branchOf(id: string): BranchRecord {
    const branch = this._store.findBranch(id);
    if (branch === undefined) {
      throw new NotFoundException(`Branch ${id} not found`);
    }
    return branch;
  }
}

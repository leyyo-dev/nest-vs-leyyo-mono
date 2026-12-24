import { Controller, Get, NotFoundException, Param, SerializeOptions } from '@nestjs/common';
import type { BranchRecord } from '@leyyo/nest-vs-leyyo-shared';
import { ShopStore } from '../shop-store.ts';
import { branchSchema } from './schemas.ts';

/** The branches of Velo; `:id` answers through a schema, `:id/raw` without one. */
@Controller('branches')
export class BranchesController {
  constructor(private readonly _store: ShopStore) {}

  /** One branch through the schema: a bike of it has no `branch`, so the cycle never reaches JSON. */
  @Get(':id')
  @SerializeOptions({ schema: branchSchema })
  one(@Param('id') id: string): BranchRecord {
    return this._branchOf(id);
  }

  /** The same branch with no schema, as `@Output('unknown')` on Leyyo. */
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

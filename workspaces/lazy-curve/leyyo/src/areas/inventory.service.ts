import { Fqn, Injectable } from '@leyyo/core';
import DataLoader from 'dataloader';
import { FQN } from '../leyyo/namespace.ts';

/** The stock of the branches, batched with DataLoader. */
@Fqn(FQN)
@Injectable()
export class InventoryService {
  /** The stock of three branches, asked in one batch. */
  async stock(): Promise<string> {
    const loader = new DataLoader<string, number>((ids) =>
      Promise.resolve(ids.map((i) => i.length)),
    );
    const counts = await Promise.all(['izmir', 'bornova', 'karsiyaka'].map((i) => loader.load(i)));
    return `stock ${counts.join(', ')}`;
  }
}

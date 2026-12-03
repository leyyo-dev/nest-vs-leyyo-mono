import { Repo } from '@leyyo/entity';
import { Bike } from './bike.ts';

/** The bikes of the entity row, in the table `nvl_lost_update.entity_bikes` of the entity store. */
class EntityBikeRepo extends Repo<Bike> {
  constructor() {
    super(Bike, { collection: 'entity_bikes' });
  }
}

/** The repository, made when the entry point imports this module: `EntityController` finds it. */
export const entityBikes = new EntityBikeRepo();

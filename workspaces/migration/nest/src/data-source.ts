// The data source of the TypeORM CLI (`typeorm -d dist/data-source.js migration:run`), as the
// TypeORM documentation sets it up: the entities of the release and the migrations next to it.
import { fileURLToPath } from 'node:url';
import { DataSource } from 'typeorm';
import { Bike } from './bikes/bike.entity.ts';
import { DATABASE } from './database.ts';

export default new DataSource({
  ...DATABASE,
  entities: [Bike],
  migrations: [fileURLToPath(new URL('migrations/*.js', import.meta.url))],
});

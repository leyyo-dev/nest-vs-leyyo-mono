// The entry point with a repository that is `@Injectable()` without `eager`: its module is
// imported here and nothing injects it. Every start makes the declared repositories before the
// entity controllers are checked, and so does `leyyo run entity.schema` (nvl-t641). Up to
// `@leyyo/entity` 2.0.91 no start found a repository of the entity; up to 2.0.94 a start as
// production did not.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/store.ts';
import './lazy/bike.repo.ts';
import './bikes/bike.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();

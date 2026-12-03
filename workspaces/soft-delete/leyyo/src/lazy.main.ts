// The entry point with a repository that is `@Injectable()` without `eager`: its module is
// imported here, and the start still finds no repository of the entity.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/user-security.ts';
import './shop/store.ts';
import './lazy/bike.repo.ts';
import './bikes/bike.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();

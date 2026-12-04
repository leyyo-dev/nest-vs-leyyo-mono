// The entry point with a security provider: the same application as `main.ts`, and a caller the
// provider knows as `staff` holds the permission of the trash list.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './staff/staff-security.ts';
import './shop/store.ts';
import './bikes/bike.repo.ts';
import './bikes/bike.controller.ts';
import './rentals/rental.repo.ts';
import './rentals/rental.controller.ts';
import './later/later.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();

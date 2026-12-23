import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from '../shop/auth.guard.ts';
import { RolesGuard } from '../shop/roles.guard.ts';
import { StaffController } from '../shop/staff.controller.ts';

/**
 * The staff area, written by its own team: the guards are listed as `APP_GUARD` in this module,
 * meant for its routes. The guards chapter says such a guard is global "regardless of the module
 * where this construction is employed".
 */
@Module({
  controllers: [StaffController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class StaffModule {}

import {
  Controller,
  Get,
  Injectable,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { TokenGuard, type TokenRequest } from './token.guard.ts';
import { AuditTrail, type AuditEntry } from './audit.interceptor.ts';

/** The roles guard of the documentation: `false` for a caller who is not staff, which is 403. */
@Injectable()
class StaffGuard implements CanActivate {
  /** Lets only the staff through. */
  canActivate(context: ExecutionContext): boolean {
    return context.switchToHttp().getRequest<TokenRequest>().sub === 'staff';
  }
}

/** The staff pages of the web shop: the orders for any signed-in caller, reports for the staff. */
@Controller('staff')
@UseGuards(TokenGuard)
export class StaffController {
  /** The orders of the day; 401 without a token. */
  @Get('orders')
  orders(): string[] {
    return ['order-000001'];
  }

  /** The reports; 403 for a customer. */
  @Get('reports')
  @UseGuards(StaffGuard)
  reports(): string[] {
    return ['sales-2026-11'];
  }
}

/** What the audit interceptor saw, for the scenario suite. */
@Controller('audit')
export class AuditController {
  constructor(private readonly _trail: AuditTrail) {}

  /** The audit trail so far. */
  @Get()
  trail(): AuditEntry[] {
    return this._trail.entries;
  }
}

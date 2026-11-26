import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Authenticate, Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { auditTrail, type AuditEntry } from './audit.ts';
import { StaffOnly } from './staff-only.ts';

/** The staff pages of the web shop: the orders for any signed-in caller, reports for the staff. */
@Controller({ path: '/staff' })
@Authenticate()
export class StaffController {
  /** The orders of the day; 401 without a token. */
  @Get('/orders')
  @NoInput()
  @Output('string[]')
  orders(): string[] {
    return ['order-000001'];
  }

  /** The reports; 403 for a customer. */
  @Get('/reports')
  @StaffOnly()
  @NoInput()
  @Output('string[]')
  reports(): string[] {
    return ['sales-2026-11'];
  }
}

/** What the audit interceptors saw, for the scenario suite. */
@Controller({ path: '/audit' })
@Public()
export class AuditController {
  /** The audit trail so far. */
  @Get()
  @NoInput()
  @Output('unknown')
  trail(): AuditEntry[] {
    return auditTrail;
  }
}

import { AuditLogService, type AuditLog } from '@nest-toolbox/typeorm-audit-log';
import { Controller, Get, Param } from '@nestjs/common';

/** Who changed a bike, when, and what, from the audit log of the package. */
@Controller('bikes')
export class HistoryController {
  constructor(private readonly auditLog: AuditLogService) {}

  /** The audit entries of a bike, newest first as the package answers them. */
  @Get(':id/history')
  list(@Param('id') id: string): Promise<AuditLog[]> {
    return this.auditLog.findByEntity('AuditedBike', id);
  }
}

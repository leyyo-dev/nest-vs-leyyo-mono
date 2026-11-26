import { Controller, Get, Module } from '@nestjs/common';
import { AdminService } from '../areas/admin.service.ts';

/** `GET /admin`: the bikes as a spreadsheet. */
@Controller('admin')
class AdminController {
  constructor(private readonly admin: AdminService) {}

  /** Asks the service of the area. */
  @Get()
  bikes(): string | Promise<string> {
    return this.admin.bikes();
  }
}

/** The admin area, imported by the application module. */
@Module({ controllers: [AdminController], providers: [AdminService] })
export class AdminModule {}

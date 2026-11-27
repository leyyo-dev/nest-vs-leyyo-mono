import { Controller, Get, Module } from '@nestjs/common';
import { AdminService } from '../areas/admin.service.ts';

/** `GET /admin`: the admin area (exceljs). */
@Controller('admin')
class AdminController {
  constructor(private readonly admin: AdminService) {}

  /** Asks the service of the area. */
  @Get()
  bikes(): Promise<string> {
    return this.admin.bikes();
  }
}

/** The admin area, imported by the application module. */
@Module({ controllers: [AdminController], providers: [AdminService] })
export class AdminModule {}

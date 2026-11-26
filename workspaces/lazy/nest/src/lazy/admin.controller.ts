import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /admin`: the bikes as a spreadsheet. */
@Controller('admin')
export class AdminController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the admin module on the first call (cached after it), then asks its service. */
  @Get()
  async bikes(): Promise<string> {
    const { AdminModule } = await import('./admin.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => AdminModule);
    const { AdminService } = await import('../areas/admin.service.js');
    return moduleRef.get(AdminService).bikes();
  }
}

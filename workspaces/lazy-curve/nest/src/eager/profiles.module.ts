import { Controller, Get, Module } from '@nestjs/common';
import { ProfilesService } from '../areas/profiles.service.ts';

/** `GET /profiles`: the profiles area (class-transformer). */
@Controller('profiles')
class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  /** Asks the service of the area. */
  @Get()
  show(): string {
    return this.profiles.show('Ayse');
  }
}

/** The profiles area, imported by the application module. */
@Module({ controllers: [ProfilesController], providers: [ProfilesService] })
export class ProfilesModule {}

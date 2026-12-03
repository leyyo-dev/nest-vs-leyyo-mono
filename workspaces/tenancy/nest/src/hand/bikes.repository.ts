import { EntityManager, type RequiredEntityData } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';
import { Bike } from './bike.entity.ts';
import type { NewBikeDto } from './new-bike.dto.ts';
import { TenantContext } from './tenant.context.ts';

/** The bikes of the shops; every method passes the tenant of the call to its query by hand. */
@Injectable()
export class BikesRepository {
  constructor(
    private readonly em: EntityManager,
    private readonly tenant: TenantContext,
  ) {}

  /** The bikes of the caller's shop. */
  findAll(): Promise<Bike[]> {
    return this.em.find(Bike, { tenant: this.tenant.id });
  }

  /** One bike of the caller's shop. */
  findOne(id: string): Promise<Bike | null> {
    return this.em.findOne(Bike, { id, tenant: this.tenant.id });
  }

  /** A new bike of the caller's shop. */
  async add(dto: NewBikeDto): Promise<Bike> {
    const bike = this.em.create(Bike, {
      id: dto.id,
      model: dto.model,
      price: dto.price,
      tenant: this.tenant.id,
    });
    await this.em.flush();
    return bike;
  }

  /** Added later: the bikes under 1000. The tenant condition was forgotten. */
  findOnSale(): Promise<Bike[]> {
    return this.em.find(Bike, { price: { $lt: 1000 } });
  }

  /** Added later: a bike by its id. The tenant condition was forgotten. */
  findById(id: string): Promise<Bike | null> {
    return this.em.findOne(Bike, { id });
  }

  /** Added later: an import that writes the body as it came. */
  async import(body: RequiredEntityData<Bike>): Promise<Bike> {
    const bike = this.em.create(Bike, body);
    await this.em.flush();
    return bike;
  }
}

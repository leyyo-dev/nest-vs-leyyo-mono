import { EntityManager, type RequiredEntityData } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';
import type { NewBikeDto } from '../hand/new-bike.dto.ts';
import { Bike } from './bike.entity.ts';

/** The bikes of the shops; the filter of the entity adds the tenant to every read. */
@Injectable()
export class BikesRepository {
  constructor(private readonly em: EntityManager) {}

  /** The bikes of the caller's shop. */
  findAll(): Promise<Bike[]> {
    return this.em.find(Bike, {});
  }

  /** One bike of the caller's shop. */
  findOne(id: string): Promise<Bike | null> {
    return this.em.findOne(Bike, { id });
  }

  /** A new bike of the caller's shop: a filter covers no insert, so the tenant is set by hand. */
  async add(dto: NewBikeDto): Promise<Bike> {
    const { tenant } = this.em.getFilterParams<{ tenant: string }>('tenant');
    const bike = this.em.create(Bike, { id: dto.id, model: dto.model, price: dto.price, tenant });
    await this.em.flush();
    return bike;
  }

  /** Added later: the bikes under 1000, written without thinking of the shop. */
  findOnSale(): Promise<Bike[]> {
    return this.em.find(Bike, { price: { $lt: 1000 } });
  }

  /** Added later: an import that writes the body as it came. */
  async import(body: RequiredEntityData<Bike>): Promise<Bike> {
    const bike = this.em.create(Bike, body);
    await this.em.flush();
    return bike;
  }
}

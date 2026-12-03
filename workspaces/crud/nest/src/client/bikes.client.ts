import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import type { Bike, CreateBike, UpdateBike } from './bikes.types.ts';

/** Calls the bike service. */
@Injectable()
export class BikesClient {
  constructor(private readonly http: HttpService) {}

  /** Every bike. */
  async findAll(): Promise<Bike[]> {
    const { data } = await firstValueFrom(this.http.get<Bike[]>('/bikes'));
    return data;
  }

  /** One bike. */
  async findOne(id: string): Promise<Bike> {
    const { data } = await firstValueFrom(this.http.get<Bike>(`/bikes/${encodeURIComponent(id)}`));
    return data;
  }

  /** Adds a bike. */
  async create(body: CreateBike): Promise<Bike> {
    const { data } = await firstValueFrom(this.http.post<Bike>('/bikes', body));
    return data;
  }

  /** Changes the given fields of a bike. */
  async update(id: string, body: UpdateBike): Promise<Bike> {
    const { data } = await firstValueFrom(
      this.http.patch<Bike>(`/bikes/${encodeURIComponent(id)}`, body),
    );
    return data;
  }

  /** Removes a bike. */
  async remove(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/bikes/${encodeURIComponent(id)}`));
  }
}

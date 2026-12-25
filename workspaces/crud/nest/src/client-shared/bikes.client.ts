// The client of src/client with the server's own classes as its types, as a library of a NestJS
// monorepo shares them ("Libraries" of the documentation): `#bike-dto` is that library. Only
// type-checked (nvl-t1132), never run.
import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import type { CreateBikeDto } from '#bike-dto/dto/create-bike.dto.js';
import type { UpdateBikeDto } from '#bike-dto/dto/update-bike.dto.js';
import type { Bike } from '#bike-dto/entities/bike.entity.js';

/** The fields of a class as a plain object type: a body is an object literal, not an instance. */
type ShapeOf<T> = { [K in keyof T]: T[K] };

/** Calls the bike service. */
@Injectable()
export class SharedBikesClient {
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
  async create(body: ShapeOf<CreateBikeDto>): Promise<Bike> {
    const { data } = await firstValueFrom(this.http.post<Bike>('/bikes', body));
    return data;
  }

  /** Changes the given fields of a bike. */
  async update(id: string, body: ShapeOf<UpdateBikeDto>): Promise<Bike> {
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

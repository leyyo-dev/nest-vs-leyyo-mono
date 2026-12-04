import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateSensorDto } from './dto/create-sensor.dto.ts';
import { UpdateSensorDto } from './dto/update-sensor.dto.ts';
import { Sensor } from './entities/sensor.entity.ts';

/** What the shop does with its sensors, kept in memory. */
@Injectable()
export class SensorsService {
  private readonly rows = new Map<string, Sensor>([
    [
      'sensor-1',
      Object.assign(new Sensor(), { id: 'sensor-1', name: 'First sensor', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a sensor under the next id. */
  create(createSensorDto: CreateSensorDto): Sensor {
    this.lastId += 1;
    const row = Object.assign(new Sensor(), createSensorDto, {
      id: `sensor-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every sensor. */
  findAll(): Sensor[] {
    return [...this.rows.values()];
  }

  /** One sensor; a 404 for an id the shop has not. */
  findOne(id: string): Sensor {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Sensor ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a sensor. */
  update(id: string, updateSensorDto: UpdateSensorDto): Sensor {
    return Object.assign(this.findOne(id), updateSensorDto);
  }

  /** Removes a sensor; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Sensor ${id} not found`);
    }
  }
}

import { Inject, Input, NoInput, Output } from '@leyyo/core';
import { localEvents } from '@leyyo/app-events';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { REPAIR_BOOKED } from './repair-booked.event.ts';
import { WorkshopBoard } from './repair-handlers.ts';
import { RepairDto } from './repair.dto.ts';

/** The repairs of the workshop. */
@Controller({ path: '/repairs' })
@Public()
export class RepairsController {
  @Inject(WorkshopBoard)
  private accessor _board!: WorkshopBoard;

  /** Books a repair and tells the listeners. */
  @Post()
  @Input(RepairDto)
  @Output(RepairDto)
  async book(input: RepairDto): Promise<RepairDto> {
    await localEvents.emit(REPAIR_BOOKED, { repairId: input.repairId, bikeId: input.bikeId });
    return input;
  }

  /** The repairs on the board of the workshop. */
  @Get('/board')
  @NoInput()
  @Output('string[]')
  board(): string[] {
    return this._board.repairs;
  }
}

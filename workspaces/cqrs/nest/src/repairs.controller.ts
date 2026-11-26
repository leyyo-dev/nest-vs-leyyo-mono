import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { CqrsModule, EventBus } from '@nestjs/cqrs';
import { IsString } from 'class-validator';
import { RepairBookedEvent } from './repair-booked.event.ts';
import { BoardHandler, MailHandler, WorkshopBoard } from './repair.handlers.ts';

/** `POST /repairs`: a repair of a bike. */
class RepairDto {
  @IsString() repairId: string;
  @IsString() bikeId: string;
}

/** The repairs of the workshop. */
@Controller('repairs')
class RepairsController {
  constructor(
    private readonly _events: EventBus,
    private readonly _board: WorkshopBoard,
  ) {}

  /** Books a repair and publishes its event. */
  @Post()
  book(@Body() input: RepairDto): RepairDto {
    this._events.publish(new RepairBookedEvent(input.repairId, input.bikeId));
    return input;
  }

  /** The repairs on the board of the workshop. */
  @Get('board')
  board(): string[] {
    return this._board.repairs;
  }
}

/** The workshop on `@nestjs/cqrs`. */
@Module({
  imports: [CqrsModule.forRoot()],
  controllers: [RepairsController],
  providers: [WorkshopBoard, BoardHandler, MailHandler],
})
export class RepairsModule {}

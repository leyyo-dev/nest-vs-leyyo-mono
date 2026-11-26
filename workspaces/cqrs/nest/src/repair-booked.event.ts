/** A repair was booked in the workshop. */
export class RepairBookedEvent {
  constructor(
    readonly repairId: string,
    readonly bikeId: string,
  ) {}
}

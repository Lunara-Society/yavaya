/** What a shared ride costs and what each one puts in (Trip.tsx). A gallon is the measure at the pump in most of these countries. */
export type TripForm = { km: number; perGallon: number; gallon: number; extra: number; riders: number; driverPays: boolean };
export type Shared = { fuel: number; total: number; payers: number; each: number };

export function shareTrip(trip: TripForm): Shared {
  const fuel = trip.perGallon > 0 ? (trip.km / trip.perGallon) * trip.gallon : 0;
  const total = fuel + trip.extra;
  const payers = trip.riders + (trip.driverPays ? 1 : 0);
  // Up to a whole coin: nobody carries cents, and the driver should not lose them.
  return { fuel, total, payers, each: payers > 0 ? Math.ceil(total / payers - 1e-9) : 0 };
}

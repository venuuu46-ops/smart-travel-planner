import { BudgetBreakdown, CustomExpense } from '../types';

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatCompactInr(amount: number): string {
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)}L`;
  }
  if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k`;
  }
  return formatInr(amount);
}

export function formatDuration(durationMillis: number): string {
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours} hr`;
  return `${hours} hr ${mins} min`;
}

export function formatDistanceKm(distanceMeters: number): string {
  const km = distanceMeters / 1000;
  return `${km >= 100 ? Math.round(km).toLocaleString('en-IN') : km.toFixed(1)} km`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return 'TBD';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export interface BudgetEstimateParams {
  distanceKm: number;
  roundTrip: boolean;
  mileageKmPerL: number;
  fuelPriceInr: number;
  days: number;
  travelers: number;
  stayTier: 'budget' | 'comfort' | 'boutique';
  dailyFoodPerPerson: number;
  tollRatePerKm: number;
  dailyActivityPerPerson: number;
  contingencyPercent: number;
  customExpenses: CustomExpense[];
}

const STAY_PER_ROOM_NIGHT: Record<BudgetEstimateParams['stayTier'], number> = {
  budget: 2200,
  comfort: 4200,
  boutique: 7800,
};

export function calculateTripBudget(params: BudgetEstimateParams): BudgetBreakdown {
  const effectiveDistance = params.roundTrip ? params.distanceKm * 2 : params.distanceKm;
  const safeMileage = Math.max(1, params.mileageKmPerL);
  const fuel = Math.round((effectiveDistance / safeMileage) * params.fuelPriceInr);

  const nights = Math.max(0, params.days - 1);
  const rooms = Math.max(1, Math.ceil(params.travelers / 2));
  const accommodation = Math.round(nights * rooms * STAY_PER_ROOM_NIGHT[params.stayTier]);

  const food = Math.round(params.days * params.travelers * params.dailyFoodPerPerson);
  const tolls = Math.round(effectiveDistance * params.tollRatePerKm);
  const activities = Math.round(params.days * params.travelers * params.dailyActivityPerPerson);

  const customTotal = params.customExpenses.reduce((sum, item) => sum + item.amountInr, 0);
  const subtotal = fuel + accommodation + food + tolls + activities + customTotal;
  const buffer = Math.round(subtotal * (params.contingencyPercent / 100));

  return {
    fuel,
    accommodation,
    food,
    tolls,
    activities,
    buffer,
    customTotal,
    grandTotal: subtotal + buffer,
  };
}

export function buildDraftItineraryDays(
  originName: string,
  destinationName: string,
  stops: string[],
  days: number,
  preferences: string[],
  estimatedDistanceKm: number
): Array<{ day: number; title: string; focus: string; suggestion: string }> {
  const cleanOrigin = originName.split(',')[0] || 'Origin';
  const cleanDest = destinationName.split(',')[0] || 'Destination';
  const safeDays = Math.max(1, Math.min(21, days));
  const prefHint = preferences.slice(0, 2).join(' and ') || 'scenic stops';

  return Array.from({ length: safeDays }, (_, idx) => {
    const dayNum = idx + 1;
    if (safeDays === 1) {
      return {
        day: 1,
        title: `${cleanOrigin} to ${cleanDest} Day Drive`,
        focus: `${estimatedDistanceKm} km estimated · Express turnaround`,
        suggestion: `Start early for smooth highway conditions and prioritize ${prefHint.toLowerCase()} along the main corridor.`,
      };
    }
    if (dayNum === 1) {
      const firstStop = stops[0];
      return {
        day: 1,
        title: firstStop ? `${cleanOrigin} to ${cleanDest} via ${firstStop}` : `Depart ${cleanOrigin} toward ${cleanDest}`,
        focus: firstStop ? `Mid-route break at ${firstStop}` : `Outbound highway leg (~${Math.round(estimatedDistanceKm)} km)`,
        suggestion: `Morning departure recommended. Build in fuel, meal, and ${prefHint.toLowerCase()} buffers before evening check-in.`,
      };
    }
    if (dayNum === safeDays) {
      return {
        day: dayNum,
        title: `Return Journey to ${cleanOrigin}`,
        focus: `Wrap-up & outbound return leg`,
        suggestion: `Schedule a relaxed morning stop, refuel before leaving ${cleanDest}, and depart with daylight margin.`,
      };
    }
    const stopLabel = stops[(dayNum - 2) % Math.max(1, stops.length)];
    const theme = preferences[(dayNum - 2) % Math.max(1, preferences.length)] || 'Local Exploration';
    return {
      day: dayNum,
      title: dayNum === 2 ? `Explore ${cleanDest}` : `${cleanDest} Surroundings · ${theme}`,
      focus: stopLabel ? `Draft focus: ${theme} · Near ${stopLabel}` : `Draft focus: ${theme}`,
      suggestion: `Use this full day to explore local viewpoints, dining, and ${theme.toLowerCase()} around ${cleanDest}.`,
    };
  });
}

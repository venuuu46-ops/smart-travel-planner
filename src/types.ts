export type PageId = 'dashboard' | 'planner' | 'explore' | 'saved' | 'budget';

export type DestinationCategory =
  | 'All'
  | 'Mountains'
  | 'Coastal'
  | 'Heritage'
  | 'Nature';

export type TripStatus = 'Planned' | 'Draft' | 'Completed';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface DestinationItem {
  id: string;
  name: string;
  state: string;
  category: Exclude<DestinationCategory, 'All'>;
  position: LatLngPoint;
  imageUrl?: string;
  accentGradient: string;
  bestSeason: string;
  recommendedDays: number;
  sampleBudgetInr: number;
  sampleDistanceFromOriginKm: number;
  referenceOrigin: string;
  summary: string;
  highlights: string[];
  routeWaypoints: string[];
  isSample: true;
}

export interface CustomExpense {
  id: string;
  label: string;
  category: 'Fuel' | 'Stay' | 'Food' | 'Tolls & Permits' | 'Activities' | 'Other';
  amountInr: number;
}

export interface BudgetBreakdown {
  fuel: number;
  accommodation: number;
  food: number;
  tolls: number;
  activities: number;
  buffer: number;
  customTotal: number;
  grandTotal: number;
}

export interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
  source: 'google_maps_routes' | 'sample_preview';
  computedAt?: string;
}

export interface TripPlan {
  id: string;
  title: string;
  originName: string;
  originCoords?: LatLngPoint;
  destinationName: string;
  destinationCoords?: LatLngPoint;
  stops: string[];
  departureDate: string;
  days: number;
  travelers: number;
  budgetInr: number;
  preferences: string[];
  status: TripStatus;
  notes?: string;
  routeSummary?: RouteSummary;
  estimatedDistanceKm: number;
  customExpenses: CustomExpense[];
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface CityHub {
  name: string;
  state: string;
  position: LatLngPoint;
}

export interface SelectedPlacePin {
  placeId: string;
  name: string;
  address: string;
  position: LatLngPoint;
}

import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  MapPin,
  Navigation,
  Route,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DestinationItem,
  LatLngPoint,
  PageId,
  RouteSummary,
  SelectedPlacePin,
  TripPlan,
} from '../types';
import { STARTING_CITY_HUBS } from '../data/sampleData';
import {
  calculateTripBudget,
  formatCompactInr,
  formatDisplayDate,
  formatDistanceKm,
  formatDuration,
  formatInr,
} from '../utils/format';
import { DestinationImage } from './DestinationImage';
import { PlaceSearchInput } from './PlaceSearchInput';
import { TripMap } from './TripMap';

interface DashboardViewProps {
  apiKeyAvailable: boolean;
  destinations: DestinationItem[];
  savedTrips: TripPlan[];
  activeTrip: TripPlan | null;
  onSelectActiveTrip: (trip: TripPlan) => void;
  onQuickPlanSubmit: (payload: {
    originName: string;
    originCoords?: LatLngPoint;
    destinationName: string;
    destinationCoords?: LatLngPoint;
    departureDate: string;
    days: number;
    travelers: number;
    budgetInr: number;
  }) => void;
  onNavigate: (page: PageId) => void;
  onPlanDestination: (destination: DestinationItem) => void;
  onUpdateRouteSummary: (tripId: string, summary: RouteSummary) => void;
}

const CHART_COLORS = ['#0B1526', '#1D4ED8', '#3B82F6', '#60A5FA', '#94A3B8'];

export function DashboardView({
  apiKeyAvailable,
  destinations,
  savedTrips,
  activeTrip,
  onSelectActiveTrip,
  onQuickPlanSubmit,
  onNavigate,
  onPlanDestination,
  onUpdateRouteSummary,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchPin, setSearchPin] = useState<SelectedPlacePin | null>(null);
  const [activeDestId, setActiveDestId] = useState<string | null>(null);

  // Quick planner local state
  const [originName, setOriginName] = useState(
    activeTrip?.originName || 'Mumbai, Maharashtra'
  );
  const [originCoords, setOriginCoords] = useState<LatLngPoint | undefined>(
    activeTrip?.originCoords
  );
  const [destinationName, setDestinationName] = useState(
    activeTrip?.destinationName || 'South Goa, Goa'
  );
  const [destinationCoords, setDestinationCoords] = useState<LatLngPoint | undefined>(
    activeTrip?.destinationCoords
  );
  const [departureDate, setDepartureDate] = useState(
    activeTrip?.departureDate || '2027-01-15'
  );
  const [days, setDays] = useState(activeTrip?.days || 4);
  const [travelers, setTravelers] = useState(activeTrip?.travelers || 2);
  const [budgetInr, setBudgetInr] = useState(activeTrip?.budgetInr || 40000);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const quickOptions = useMemo(
    () => [
      ...STARTING_CITY_HUBS.map((hub) => ({
        label: hub.name,
        coords: hub.position,
      })),
      ...destinations.map((dest) => ({
        label: `${dest.name}, ${dest.state}`,
        coords: dest.position,
      })),
    ],
    [destinations]
  );

  const featuredDestinations = destinations.slice(0, 6);
  const recentTrips = savedTrips.slice(0, 4);

  const overviewBudget = useMemo(() => {
    const refTrip = activeTrip ?? savedTrips[0];
    if (!refTrip) return null;
    const distance = refTrip.routeSummary
      ? refTrip.routeSummary.distanceMeters / 1000
      : refTrip.estimatedDistanceKm;
    const breakdown = calculateTripBudget({
      distanceKm: distance,
      roundTrip: true,
      mileageKmPerL: 16,
      fuelPriceInr: 102,
      days: refTrip.days,
      travelers: refTrip.travelers,
      stayTier: 'comfort',
      dailyFoodPerPerson: 900,
      tollRatePerKm: 1.8,
      dailyActivityPerPerson: 700,
      contingencyPercent: 8,
      customExpenses: refTrip.customExpenses,
    });
    return {
      trip: refTrip,
      breakdown,
      chartData: [
        { name: 'Stay', value: breakdown.accommodation },
        { name: 'Food', value: breakdown.food },
        { name: 'Fuel', value: breakdown.fuel },
        { name: 'Activities', value: breakdown.activities + breakdown.customTotal },
        { name: 'Tolls & Buffer', value: breakdown.tolls + breakdown.buffer },
      ],
    };
  }, [activeTrip, savedTrips]);

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!originName.trim() || !destinationName.trim()) {
      setFormNotice('Enter both a starting city and destination city.');
      return;
    }
    setFormNotice(null);
    setActiveDestId(null);
    setSearchPin(null);
    onQuickPlanSubmit({
      originName: originName.trim(),
      originCoords,
      destinationName: destinationName.trim(),
      destinationCoords,
      departureDate,
      days: Math.max(1, Number(days) || 1),
      travelers: Math.max(1, Number(travelers) || 1),
      budgetInr: Math.max(1000, Number(budgetInr) || 10000),
    });
  };

  const activeDistanceLabel = activeTrip?.routeSummary
    ? formatDistanceKm(activeTrip.routeSummary.distanceMeters)
    : activeTrip
      ? `~${activeTrip.estimatedDistanceKm.toLocaleString('en-IN')} km`
      : '—';

  const activeDurationLabel = activeTrip?.routeSummary
    ? formatDuration(activeTrip.routeSummary.durationMillis)
    : 'Select route';

  return (
    <div className="animate-page-enter space-y-8">
      {/* Header & Global Destination Search */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl [text-wrap:balance]">
            Plan Your Next Adventure
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Explore road trip corridors, preview live Google Maps routes, and organize budgets in INR.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:max-w-lg">
          <div className="flex-1">
            <PlaceSearchInput
              id="dashboard-destination-search"
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search destination on Google Maps..."
              quickOptions={quickOptions}
              mapsEnabled={apiKeyAvailable}
              compact
              onSelectPlace={(place) => {
                setSearchPin(place);
                setActiveDestId(null);
                setDestinationName(place.address);
                setDestinationCoords(place.position);
              }}
            />
          </div>
          {searchPin && (
            <button
              type="button"
              onClick={() => {
                onQuickPlanSubmit({
                  originName: originName || 'Mumbai, Maharashtra',
                  originCoords,
                  destinationName: searchPin.address,
                  destinationCoords: searchPin.position,
                  departureDate,
                  days,
                  travelers,
                  budgetInr,
                });
                onNavigate('planner');
              }}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
            >
              <span>Plan here</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Focal Split: Large Interactive Map + Quick Trip Planning Card */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-stretch">
        <div className="xl:col-span-8 flex flex-col">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-600">
              <span className="font-semibold text-navy-900">
                {activeTrip
                  ? `${activeTrip.originName.split(',')[0]} → ${activeTrip.destinationName.split(',')[0]}`
                  : 'India Road Trip Map'}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                {activeTrip?.routeSummary?.source === 'google_maps_routes'
                  ? 'Live Google Maps route'
                  : 'Sample preview pins'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Open full planner</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <TripMap
            apiKeyAvailable={apiKeyAvailable}
            destinations={destinations}
            activeDestinationId={activeDestId}
            onSelectDestination={(id) => {
              setActiveDestId(id);
              if (id) setSearchPin(null);
            }}
            onPlanDestination={onPlanDestination}
            routeOrigin={activeTrip?.originCoords ?? activeTrip?.originName}
            routeDestination={
              activeTrip?.destinationCoords ?? activeTrip?.destinationName
            }
            routeStops={activeTrip?.stops}
            originCoords={activeTrip?.originCoords}
            destinationCoords={activeTrip?.destinationCoords}
            originLabel={activeTrip?.originName}
            destinationLabel={activeTrip?.destinationName}
            searchPin={searchPin}
            heightClassName="h-[420px] sm:h-[470px] xl:h-full xl:min-h-[470px]"
            onRouteSummary={(summary) => {
              if (activeTrip && summary) {
                onUpdateRouteSummary(activeTrip.id, summary);
              }
            }}
          />
        </div>

        {/* Quick Trip Planning Card */}
        <section className="xl:col-span-4 flex flex-col rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-navy-900">
              Quick Trip Planner
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Set a route to preview it on the map and start budgeting.
            </p>
          </div>

          <form onSubmit={handleQuickSubmit} className="flex flex-1 flex-col gap-4">
            <PlaceSearchInput
              id="quick-origin"
              label="Starting city"
              value={originName}
              onChange={(val) => {
                setOriginName(val);
                setOriginCoords(undefined);
              }}
              onSelectPlace={(place) => {
                setOriginName(place.address);
                setOriginCoords(place.position);
              }}
              quickOptions={quickOptions}
              mapsEnabled={apiKeyAvailable}
              placeholder="e.g., Mumbai"
              compact
            />

            <PlaceSearchInput
              id="quick-destination"
              label="Destination city"
              value={destinationName}
              onChange={(val) => {
                setDestinationName(val);
                setDestinationCoords(undefined);
              }}
              onSelectPlace={(place) => {
                setDestinationName(place.address);
                setDestinationCoords(place.position);
              }}
              quickOptions={quickOptions}
              mapsEnabled={apiKeyAvailable}
              placeholder="e.g., Goa or Jaipur"
              compact
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="quick-date"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Departure date
                </label>
                <input
                  id="quick-date"
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div>
                <label
                  htmlFor="quick-days"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Travel days
                </label>
                <input
                  id="quick-days"
                  type="number"
                  min={1}
                  max={21}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="quick-travelers"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Travelers
                </label>
                <input
                  id="quick-travelers"
                  type="number"
                  min={1}
                  max={12}
                  value={travelers}
                  onChange={(e) => setTravelers(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div>
                <label
                  htmlFor="quick-budget"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Budget (INR)
                </label>
                <input
                  id="quick-budget"
                  type="number"
                  min={2000}
                  step={1000}
                  value={budgetInr}
                  onChange={(e) => setBudgetInr(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            {formNotice && (
              <p className="text-xs font-medium text-amber-700">{formNotice}</p>
            )}

            <div className="mt-auto pt-2 flex flex-col gap-2">
              <button
                type="submit"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-navy-800 whitespace-nowrap"
              >
                <Navigation className="h-4 w-4" />
                <span>Show route on map</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-navy-900 whitespace-nowrap"
              >
                <span>Add stops &amp; preferences</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Full-Width 4-Column Summary Strip (flat hairline dividers, tabular figures) */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Route className="h-3.5 w-3.5 text-blue-600" />
            <span>Active Route Distance</span>
          </div>
          <p className="mt-2 font-mono text-xl font-semibold text-navy-900 tabular-nums">
            {activeDistanceLabel}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeDurationLabel}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Wallet className="h-3.5 w-3.5 text-blue-600" />
            <span>Target Trip Budget</span>
          </div>
          <p className="mt-2 font-mono text-xl font-semibold text-navy-900 tabular-nums">
            {activeTrip ? formatInr(activeTrip.budgetInr) : '₹0'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeTrip
              ? `${formatCompactInr(activeTrip.budgetInr / Math.max(1, activeTrip.travelers))} per traveler`
              : 'No active trip'}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-blue-600" />
            <span>Next Departure</span>
          </div>
          <p className="mt-2 text-xl font-semibold text-navy-900 tabular-nums">
            {activeTrip ? formatDisplayDate(activeTrip.departureDate) : 'TBD'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeTrip ? `${activeTrip.days} days scheduled` : 'Schedule a trip'}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Users className="h-3.5 w-3.5 text-blue-600" />
            <span>Saved Trips</span>
          </div>
          <p className="mt-2 font-mono text-xl font-semibold text-navy-900 tabular-nums">
            {savedTrips.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Stored locally in browser
          </p>
        </div>
      </div>

      {/* Popular Destinations */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-navy-900">
              Popular Destinations
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Sample preview guides across India · Click to inspect on the map or pre-fill a route
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0"
          >
            <span>Explore all {destinations.length}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featuredDestinations.map((dest) => {
            const isSelected = activeDestId === dest.id;
            return (
              <article
                key={dest.id}
                className={`group flex flex-col overflow-hidden rounded-xl border bg-white transition-colors ${
                  isSelected
                    ? 'border-blue-600 ring-1 ring-blue-600/30'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="relative h-44 w-full overflow-hidden">
                  <DestinationImage
                    src={dest.imageUrl}
                    alt={`${dest.name}, ${dest.state} road trip destination`}
                    title={dest.name}
                    subtitle={dest.state}
                    gradientClass={dest.accentGradient}
                    className="h-full w-full"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/75 via-navy-950/15 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <p className="text-xs text-slate-200">
                      {dest.state} · {dest.category}
                    </p>
                    <h3 className="mt-0.5 text-base font-semibold tracking-tight">
                      {dest.name}
                    </h3>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {dest.summary}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-800 tabular-nums">
                      Est. {formatInr(dest.sampleBudgetInr)}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span>{dest.recommendedDays} days</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span>{dest.bestSeason}</span>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDestId(dest.id);
                        setSearchPin(null);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-navy-900 whitespace-nowrap"
                    >
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span>Locate</span>
                    </button>
                    <span className="text-slate-200" aria-hidden="true">|</span>
                    <button
                      type="button"
                      onClick={() => onPlanDestination(dest)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap ml-auto"
                    >
                      <span>Plan trip</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: Recent Trips + Budget Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-navy-900">
                Recent Trips
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Select any itinerary to load its route on the dashboard map
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('saved')}
              className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              View all
            </button>
          </div>

          {recentTrips.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">No saved trips yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Use the Quick Trip Planner above to create your first road trip.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                    <th className="px-6 py-3 font-medium">Trip</th>
                    <th className="px-4 py-3 font-medium">Departure</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 text-right font-medium">Budget</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentTrips.map((trip) => {
                    const isCurrent = activeTrip?.id === trip.id;
                    return (
                      <tr
                        key={trip.id}
                        onClick={() => onSelectActiveTrip(trip)}
                        className={`cursor-pointer transition-colors ${
                          isCurrent ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-6 py-3.5">
                          <p className="font-medium text-navy-900">
                            {trip.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {trip.originName.split(',')[0]} → {trip.destinationName.split(',')[0]}
                            {trip.isSample ? ' · Sample' : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {formatDisplayDate(trip.departureDate)}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap">
                          <span
                            className={
                              trip.status === 'Planned'
                                ? 'text-emerald-700'
                                : trip.status === 'Completed'
                                  ? 'text-blue-700'
                                  : 'text-slate-600'
                            }
                          >
                            {trip.status}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono text-xs font-semibold text-navy-900 whitespace-nowrap tabular-nums">
                          {formatInr(trip.budgetInr)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Budget Overview */}
        <section className="lg:col-span-5 flex flex-col rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-navy-900">
                Budget Overview
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {overviewBudget
                  ? `Sample round-trip estimate · ${overviewBudget.trip.title}`
                  : 'Create a trip to preview cost breakdown'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('budget')}
              className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              Calculator
            </button>
          </div>

          {overviewBudget ? (
            <>
              <div className="mt-4 flex items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs text-slate-500">Estimated total</p>
                  <p className="mt-0.5 font-mono text-2xl font-bold text-navy-900 tabular-nums">
                    {formatInr(overviewBudget.breakdown.grandTotal)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Target budget</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-700 tabular-nums">
                    {formatInr(overviewBudget.trip.budgetInr)}
                  </p>
                  <p
                    className={`mt-0.5 text-xs font-medium ${
                      overviewBudget.breakdown.grandTotal <=
                      overviewBudget.trip.budgetInr
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    {overviewBudget.breakdown.grandTotal <=
                    overviewBudget.trip.budgetInr
                      ? 'Within target budget'
                      : 'Above target budget'}
                  </p>
                </div>
              </div>

              <div className="mt-4 h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={overviewBudget.chartData}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 4, bottom: 0 }}
                  >
                    <XAxis
                      type="number"
                      tickFormatter={(v) => formatCompactInr(Number(v))}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={88}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [formatInr(Number(val)), 'Estimated']}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={16}>
                      {overviewBudget.chartData.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <div className="my-auto py-8 text-center text-xs text-slate-500">
              No trip selected for budget estimation.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

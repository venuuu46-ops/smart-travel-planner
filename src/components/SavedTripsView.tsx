import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  MapPin,
  Plus,
  Search,
  Share2,
  Trash2,
  Wallet,
} from 'lucide-react';
import { PageId, TripPlan, TripStatus } from '../types';
import { formatDisplayDate, formatInr } from '../utils/format';

interface SavedTripsViewProps {
  trips: TripPlan[];
  activeTripId: string | null;
  onLoadOnMap: (trip: TripPlan) => void;
  onEditTrip: (trip: TripPlan) => void;
  onOpenBudget: (trip: TripPlan) => void;
  onDuplicateTrip: (trip: TripPlan) => void;
  onUpdateStatus: (tripId: string, status: TripStatus) => void;
  onDeleteTrip: (tripId: string) => void;
  onNavigate: (page: PageId) => void;
  onStartNewTrip: () => void;
}

const STATUS_FILTERS: Array<'All' | TripStatus> = [
  'All',
  'Planned',
  'Draft',
  'Completed',
];

export function SavedTripsView({
  trips,
  activeTripId,
  onLoadOnMap,
  onEditTrip,
  onOpenBudget,
  onDuplicateTrip,
  onUpdateStatus,
  onDeleteTrip,
  onStartNewTrip,
}: SavedTripsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | TripStatus>('All');
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredTrips = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trips.filter((t) => {
      const matchStatus = statusFilter === 'All' || t.status === statusFilter;
      const matchQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.originName.toLowerCase().includes(q) ||
        t.destinationName.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [trips, statusFilter, search]);

  const handleCopySummary = async (trip: TripPlan) => {
    const summary = [
      `${trip.title}`,
      `Route: ${trip.originName} -> ${trip.destinationName}${
        trip.stops.length > 0 ? ` (via ${trip.stops.join(', ')})` : ''
      }`,
      `Departure: ${formatDisplayDate(trip.departureDate)} · ${trip.days} days · ${trip.travelers} travelers`,
      `Budget: ${formatInr(trip.budgetInr)}`,
      trip.preferences.length ? `Preferences: ${trip.preferences.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedId(trip.id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
            My Saved Trips
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage, duplicate, and budget your road trip itineraries stored in this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNewTrip}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Plan new trip</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved trips..."
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:w-64"
          />
        </div>
      </div>

      {/* Trips List */}
      {filteredTrips.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <p className="text-base font-semibold text-navy-900">
            {trips.length === 0 ? 'No saved trips yet' : 'No matching trips found'}
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            {trips.length === 0
              ? 'Plan your first road trip to view it here and calculate its INR budget.'
              : 'Adjust your status filter or clear your search query.'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (trips.length === 0) {
                onStartNewTrip();
              } else {
                setStatusFilter('All');
                setSearch('');
              }
            }}
            className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-800"
          >
            {trips.length === 0 ? 'Plan first trip' : 'Reset filters'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredTrips.map((trip) => {
            const isActive = activeTripId === trip.id;
            const isConfirmingDelete = confirmDeleteId === trip.id;
            return (
              <article
                key={trip.id}
                className={`rounded-xl border bg-white p-5 transition-colors ${
                  isActive ? 'border-blue-600/60 ring-1 ring-blue-600/15' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h2 className="text-base font-semibold text-navy-900">
                        {trip.title}
                      </h2>
                      <span className="text-xs text-slate-400">
                        {isActive ? '· Active on map' : ''}
                        {trip.isSample ? ' · Sample preview' : ''}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-slate-700">
                      {trip.originName} <span className="text-slate-400 mx-1">→</span>{' '}
                      {trip.destinationName}
                      {trip.stops.length > 0 && (
                        <span className="text-xs text-slate-500">
                          {' '}
                          (via {trip.stops.join(', ')})
                        </span>
                      )}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                      <span>{formatDisplayDate(trip.departureDate)}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="tabular-nums">{trip.days} days</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="tabular-nums">{trip.travelers} travelers</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono font-semibold text-navy-900 tabular-nums">
                        {formatInr(trip.budgetInr)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono tabular-nums">
                        {trip.routeSummary
                          ? `${Math.round(trip.routeSummary.distanceMeters / 1000)} km`
                          : `~${trip.estimatedDistanceKm} km`}
                      </span>
                    </div>

                    {trip.preferences.length > 0 && (
                      <p className="mt-2 text-xs text-slate-500">
                        {trip.preferences.join(' · ')}
                      </p>
                    )}

                    {trip.notes && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {trip.notes}
                      </p>
                    )}
                  </div>

                  {/* Right Status Selector & Budget */}
                  <div className="flex items-center gap-2 shrink-0">
                    <label htmlFor={`status-${trip.id}`} className="sr-only">
                      Status for {trip.title}
                    </label>
                    <select
                      id={`status-${trip.id}`}
                      value={trip.status}
                      onChange={(e) =>
                        onUpdateStatus(trip.id, e.target.value as TripStatus)
                      }
                      className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="Planned">Planned</option>
                      <option value="Draft">Draft</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                </div>

                {/* Action Row */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadOnMap(trip)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-navy-900 px-3 text-xs font-medium text-white hover:bg-navy-800 whitespace-nowrap"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>View on map</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditTrip(trip)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenBudget(trip)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      <span>Budget</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateTrip(trip)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Duplicate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopySummary(trip)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      {copiedId === trip.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="h-3.5 w-3.5" />
                          <span>Copy summary</span>
                        </>
                      )}
                    </button>
                  </div>

                  {isConfirmingDelete ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-600">Delete trip?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTrip(trip.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-md bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(trip.id)}
                      className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-700 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

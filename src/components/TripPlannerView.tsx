import { FormEvent, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  Navigation,
  Plus,
  Route,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  DestinationItem,
  LatLngPoint,
  PageId,
  RouteSummary,
  TripPlan,
} from '../types';
import { STARTING_CITY_HUBS, TRAVEL_PREFERENCES } from '../data/sampleData';
import {
  buildDraftItineraryDays,
  calculateTripBudget,
  formatDistanceKm,
  formatDuration,
  formatInr,
} from '../utils/format';
import { PlaceSearchInput } from './PlaceSearchInput';
import { TripMap } from './TripMap';

interface TripPlannerViewProps {
  apiKeyAvailable: boolean;
  destinations: DestinationItem[];
  editingTrip: TripPlan | null;
  onSaveTrip: (trip: TripPlan, isNew: boolean) => void;
  onNavigate: (page: PageId) => void;
}

export function TripPlannerView({
  apiKeyAvailable,
  destinations,
  editingTrip,
  onSaveTrip,
  onNavigate,
}: TripPlannerViewProps) {
  const [title, setTitle] = useState(
    editingTrip?.title || 'Custom Road Trip'
  );
  const [originName, setOriginName] = useState(
    editingTrip?.originName || 'Mumbai, Maharashtra'
  );
  const [originCoords, setOriginCoords] = useState<LatLngPoint | undefined>(
    editingTrip?.originCoords
  );
  const [destinationName, setDestinationName] = useState(
    editingTrip?.destinationName || 'South Goa, Goa'
  );
  const [destinationCoords, setDestinationCoords] = useState<LatLngPoint | undefined>(
    editingTrip?.destinationCoords
  );
  const [stops, setStops] = useState<string[]>(editingTrip?.stops || []);
  const [newStop, setNewStop] = useState('');
  const [departureDate, setDepartureDate] = useState(
    editingTrip?.departureDate || '2027-01-20'
  );
  const [days, setDays] = useState(editingTrip?.days || 4);
  const [travelers, setTravelers] = useState(editingTrip?.travelers || 2);
  const [budgetInr, setBudgetInr] = useState(editingTrip?.budgetInr || 45000);
  const [preferences, setPreferences] = useState<string[]>(
    editingTrip?.preferences || ['Scenic Highways', 'Local Food & Cafes']
  );
  const [notes, setNotes] = useState(editingTrip?.notes || '');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(
    editingTrip?.routeSummary || null
  );
  const [previewActive, setPreviewActive] = useState(
    Boolean(editingTrip?.originName && editingTrip?.destinationName)
  );
  const [appliedOrigin, setAppliedOrigin] = useState<string | undefined>(
    editingTrip?.originName
  );
  const [appliedOriginCoords, setAppliedOriginCoords] = useState<LatLngPoint | undefined>(
    editingTrip?.originCoords
  );
  const [appliedDestination, setAppliedDestination] = useState<string | undefined>(
    editingTrip?.destinationName
  );
  const [appliedDestinationCoords, setAppliedDestinationCoords] = useState<
    LatLngPoint | undefined
  >(editingTrip?.destinationCoords);
  const [appliedStops, setAppliedStops] = useState<string[]>(editingTrip?.stops || []);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const quickOptions = useMemo(
    () => [
      ...STARTING_CITY_HUBS.map((h) => ({ label: h.name, coords: h.position })),
      ...destinations.map((d) => ({
        label: `${d.name}, ${d.state}`,
        coords: d.position,
      })),
    ],
    [destinations]
  );

  const togglePreference = (pref: string) => {
    setPreferences((prev) =>
      prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref]
    );
  };

  const handleAddStop = () => {
    const cleaned = newStop.trim();
    if (!cleaned) return;
    if (stops.length >= 6) {
      setErrorMsg('You can add up to 6 intermediate stops.');
      return;
    }
    setStops((prev) => [...prev, cleaned]);
    setNewStop('');
    setErrorMsg(null);
  };

  const handlePreviewRoute = () => {
    if (!originName.trim() || !destinationName.trim()) {
      setErrorMsg('Enter both a starting city and a destination city.');
      return;
    }
    setErrorMsg(null);
    setSaveFeedback(null);
    setAppliedOrigin(originName.trim());
    setAppliedOriginCoords(originCoords);
    setAppliedDestination(destinationName.trim());
    setAppliedDestinationCoords(destinationCoords);
    setAppliedStops(stops);
    setPreviewActive(true);
  };

  const effectiveDistanceKm = routeSummary
    ? Math.round(routeSummary.distanceMeters / 1000)
    : editingTrip?.estimatedDistanceKm || 380;

  const estimatedBudget = useMemo(
    () =>
      calculateTripBudget({
        distanceKm: effectiveDistanceKm,
        roundTrip: true,
        mileageKmPerL: 16,
        fuelPriceInr: 102,
        days,
        travelers,
        stayTier: preferences.includes('Boutique Resorts')
          ? 'boutique'
          : preferences.includes('Budget Stays')
            ? 'budget'
            : 'comfort',
        dailyFoodPerPerson: 900,
        tollRatePerKm: 1.8,
        dailyActivityPerPerson: 700,
        contingencyPercent: 8,
        customExpenses: editingTrip?.customExpenses || [],
      }),
    [effectiveDistanceKm, days, travelers, preferences, editingTrip?.customExpenses]
  );

  const draftItinerary = useMemo(
    () =>
      buildDraftItineraryDays(
        originName,
        destinationName,
        stops,
        days,
        preferences,
        effectiveDistanceKm
      ),
    [originName, destinationName, stops, days, preferences, effectiveDistanceKm]
  );

  const handleSave = (e: FormEvent, saveAsNew: boolean) => {
    e.preventDefault();
    if (!originName.trim() || !destinationName.trim()) {
      setErrorMsg('Please select a starting city and destination city.');
      return;
    }
    const now = new Date().toISOString();
    const isNew = saveAsNew || !editingTrip;
    const derivedTitle =
      title.trim() && title.trim() !== 'Custom Road Trip'
        ? title.trim()
        : `${originName.split(',')[0]} to ${destinationName.split(',')[0]}`;

    const tripPayload: TripPlan = {
      id: isNew ? `trip-${Date.now()}` : editingTrip.id,
      title: derivedTitle,
      originName: originName.trim(),
      originCoords,
      destinationName: destinationName.trim(),
      destinationCoords,
      stops,
      departureDate,
      days: Math.max(1, Math.min(21, days)),
      travelers: Math.max(1, Math.min(12, travelers)),
      budgetInr: Math.max(2000, budgetInr),
      preferences,
      status: isNew ? 'Planned' : editingTrip.status,
      notes: notes.trim(),
      routeSummary: routeSummary ?? undefined,
      estimatedDistanceKm: effectiveDistanceKm,
      customExpenses: editingTrip?.customExpenses || [],
      createdAt: isNew ? now : editingTrip.createdAt,
      updatedAt: now,
      isSample: false,
    };

    onSaveTrip(tripPayload, isNew);
    handlePreviewRoute();
    setSaveFeedback(
      isNew ? 'Trip saved to My Saved Trips.' : 'Changes saved to your trip.'
    );
  };

  return (
    <div className="animate-page-enter space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
            Plan a Trip
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure your road trip route, waypoints, travelers, and INR budget preferences.
          </p>
        </div>
        {saveFeedback && (
          <div className="flex items-center gap-3 text-xs font-medium text-emerald-700">
            <span className="inline-flex items-center gap-1">
              <Check className="h-4 w-4" />
              {saveFeedback}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('saved')}
              className="underline font-semibold text-navy-900 whitespace-nowrap"
            >
              View saved trips
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Form Panel */}
        <form
          onSubmit={(e) => handleSave(e, false)}
          className="xl:col-span-5 space-y-5 rounded-xl border border-slate-200 bg-white p-6"
        >
          <div>
            <label
              htmlFor="planner-title"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Trip name
            </label>
            <input
              id="planner-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Monsoon Western Ghats Drive"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <PlaceSearchInput
            id="planner-origin"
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
            placeholder="Select starting city"
          />

          <PlaceSearchInput
            id="planner-destination"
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
            placeholder="Select destination city"
          />

          {/* Intermediate stops */}
          <div>
            <label
              htmlFor="planner-stop-input"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Intermediate stops (optional)
            </label>
            <div className="flex gap-2">
              <input
                id="planner-stop-input"
                type="text"
                value={newStop}
                onChange={(e) => setNewStop(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddStop();
                  }
                }}
                placeholder="Add city or viewpoint..."
                className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <button
                type="button"
                onClick={handleAddStop}
                className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
            {stops.length > 0 && (
              <ul className="mt-2.5 divide-y divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/70">
                {stops.map((stop, idx) => (
                  <li
                    key={`${stop}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-slate-700"
                  >
                    <span className="truncate">
                      <span className="font-mono text-slate-400 mr-2">{idx + 1}.</span>
                      {stop}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setStops((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove stop ${stop}`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="planner-date"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Departure date
              </label>
              <input
                id="planner-date"
                type="date"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label
                htmlFor="planner-days"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Travel days
              </label>
              <input
                id="planner-days"
                type="number"
                min={1}
                max={21}
                value={days}
                onChange={(e) => setDays(Math.max(1, Math.min(21, Number(e.target.value) || 1)))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label
                htmlFor="planner-travelers"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Travelers
              </label>
              <input
                id="planner-travelers"
                type="number"
                min={1}
                max={12}
                value={travelers}
                onChange={(e) =>
                  setTravelers(Math.max(1, Math.min(12, Number(e.target.value) || 1)))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>

          {/* Budget Slider + Numeric Input */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="planner-budget"
                className="text-xs font-medium text-slate-700"
              >
                Total budget (INR)
              </label>
              <span className="font-mono text-sm font-semibold text-navy-900 tabular-nums">
                {formatInr(budgetInr)}
              </span>
            </div>
            <input
              type="range"
              min={5000}
              max={250000}
              step={2500}
              value={Math.min(250000, budgetInr)}
              onChange={(e) => setBudgetInr(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-blue-700"
            />
            <input
              id="planner-budget"
              type="number"
              min={2000}
              step={500}
              value={budgetInr}
              onChange={(e) => setBudgetInr(Math.max(2000, Number(e.target.value) || 0))}
              className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {/* Travel Preferences (interactive toggle buttons) */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-700">
              Travel preferences
            </p>
            <div className="flex flex-wrap gap-2">
              {TRAVEL_PREFERENCES.map((pref) => {
                const active = preferences.includes(pref);
                return (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => togglePreference(pref)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-navy-900 bg-navy-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-navy-900'
                    }`}
                  >
                    {pref}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="planner-notes"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Road trip notes
            </label>
            <textarea
              id="planner-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Departure timing, vehicle preference, permit reminders..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-red-700">{errorMsg}</p>
          )}

          <div className="flex flex-col gap-2 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={handlePreviewRoute}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-navy-900 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Navigation className="h-4 w-4 text-blue-600" />
              <span>Calculate route</span>
            </button>
            <button
              type="submit"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-navy-800 whitespace-nowrap"
            >
              <BookmarkCheck className="h-4 w-4" />
              <span>{editingTrip ? 'Save changes' : 'Save trip'}</span>
            </button>
          </div>

          {editingTrip && (
            <button
              type="button"
              onClick={(e) => handleSave(e, true)}
              className="w-full text-center text-xs font-medium text-blue-700 hover:underline"
            >
              Save as a new trip copy
            </button>
          )}
        </form>

        {/* Right Side: Interactive Map + Summary + Draft Itinerary */}
        <div className="xl:col-span-7 space-y-6">
          <TripMap
            apiKeyAvailable={apiKeyAvailable}
            destinations={destinations}
            showDestinationPins={false}
            routeOrigin={
              previewActive
                ? appliedOriginCoords ?? appliedOrigin
                : undefined
            }
            routeDestination={
              previewActive
                ? appliedDestinationCoords ?? appliedDestination
                : undefined
            }
            routeStops={previewActive ? appliedStops : undefined}
            originCoords={appliedOriginCoords}
            destinationCoords={appliedDestinationCoords}
            originLabel={appliedOrigin}
            destinationLabel={appliedDestination}
            heightClassName="h-[400px] sm:h-[440px]"
            onRouteSummary={setRouteSummary}
          />

          {/* Route & Cost Snapshot */}
          <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Route className="h-3.5 w-3.5 text-blue-600" />
                <span>Distance</span>
              </div>
              <p className="mt-1.5 font-mono text-lg font-semibold text-navy-900 tabular-nums">
                {routeSummary
                  ? formatDistanceKm(routeSummary.distanceMeters)
                  : `~${effectiveDistanceKm} km`}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {routeSummary ? 'Live Google Maps data' : 'Estimated preview'}
              </p>
            </div>

            <div className="p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Navigation className="h-3.5 w-3.5 text-blue-600" />
                <span>Drive Time (one way)</span>
              </div>
              <p className="mt-1.5 font-mono text-lg font-semibold text-navy-900 tabular-nums">
                {routeSummary ? formatDuration(routeSummary.durationMillis) : 'Click calculate'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {stops.length > 0 ? `Via ${stops.length} stop${stops.length > 1 ? 's' : ''}` : 'Direct highway'}
              </p>
            </div>

            <div className="p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Wallet className="h-3.5 w-3.5 text-blue-600" />
                <span>Est. Round-Trip Spend</span>
              </div>
              <p className="mt-1.5 font-mono text-lg font-semibold text-navy-900 tabular-nums">
                {formatInr(estimatedBudget.grandTotal)}
              </p>
              <p
                className={`mt-0.5 text-xs font-medium ${
                  estimatedBudget.grandTotal <= budgetInr
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {estimatedBudget.grandTotal <= budgetInr
                  ? 'Within your INR budget'
                  : 'Exceeds target budget'}
              </p>
            </div>
          </div>

          {/* Draft Itinerary Skeleton */}
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-navy-900">
                  Draft Day-by-Day Outline
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Rule-based planning structure · Ready for upcoming AI itinerary generation
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('budget')}
                className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
              >
                Fine-tune budget
              </button>
            </div>

            <ol className="divide-y divide-slate-100">
              {draftItinerary.map((item) => (
                <li key={item.day} className="flex gap-4 px-6 py-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-navy-900 font-mono text-xs font-semibold text-white tabular-nums">
                    {item.day}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-navy-900">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-blue-700">{item.focus}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {item.suggestion}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}

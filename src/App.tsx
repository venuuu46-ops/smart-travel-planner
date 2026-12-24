import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Bookmark,
  Calculator,
  Compass,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Route,
  X,
} from 'lucide-react';
import {
  CustomExpense,
  DestinationItem,
  LatLngPoint,
  PageId,
  RouteSummary,
  TripPlan,
  TripStatus,
} from './types';
import { INITIAL_SAMPLE_TRIPS, POPULAR_DESTINATIONS } from './data/sampleData';
import { DashboardView } from './components/DashboardView';
import { TripPlannerView } from './components/TripPlannerView';
import { ExploreDestinationsView } from './components/ExploreDestinationsView';
import { SavedTripsView } from './components/SavedTripsView';
import { BudgetCalculatorView } from './components/BudgetCalculatorView';

const STORAGE_KEY_TRIPS = 'gmp_smart_travel_trips_v1';
const STORAGE_KEY_ACTIVE = 'gmp_smart_travel_active_trip_v1';

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'planner', label: 'Plan a Trip', icon: Route },
  { id: 'explore', label: 'Explore Destinations', icon: Compass },
  { id: 'saved', label: 'My Saved Trips', icon: Bookmark },
  { id: 'budget', label: 'Budget Calculator', icon: Calculator },
];

const PAGE_LABELS: Record<PageId, string> = {
  dashboard: 'Dashboard',
  planner: 'Plan a Trip',
  explore: 'Explore Destinations',
  saved: 'My Saved Trips',
  budget: 'Budget Calculator',
};

function loadInitialTrips(): TripPlan[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_TRIPS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as TripPlan[];
    }
  } catch {
    // Fallback safely to initial sample trips
  }
  return INITIAL_SAMPLE_TRIPS;
}

function loadInitialActiveTripId(trips: TripPlan[]): string | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_ACTIVE);
    if (raw && trips.some((t) => t.id === raw)) return raw;
  } catch {
    // Ignore storage read errors
  }
  return trips[0]?.id ?? null;
}

function MainApp() {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  const apiKeyAvailable = Boolean(apiKey.trim());

  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [quotaDismissed, setQuotaDismissed] = useState(false);

  const [savedTrips, setSavedTrips] = useState<TripPlan[]>(() => loadInitialTrips());
  const [activeTripId, setActiveTripId] = useState<string | null>(() =>
    loadInitialActiveTripId(loadInitialTrips())
  );
  const [editingTrip, setEditingTrip] = useState<TripPlan | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_TRIPS, JSON.stringify(savedTrips));
    } catch {
      // Ignore quota errors on localStorage
    }
  }, [savedTrips]);

  useEffect(() => {
    try {
      if (activeTripId) {
        window.localStorage.setItem(STORAGE_KEY_ACTIVE, activeTripId);
      } else {
        window.localStorage.removeItem(STORAGE_KEY_ACTIVE);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeTripId]);

  useEffect(() => {
    const onQuotaExceeded = () => {
      setQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const activeTrip =
    savedTrips.find((trip) => trip.id === activeTripId) ?? savedTrips[0] ?? null;

  const handleNavigate = useCallback((page: PageId) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleQuickPlanSubmit = useCallback(
    (payload: {
      originName: string;
      originCoords?: LatLngPoint;
      destinationName: string;
      destinationCoords?: LatLngPoint;
      departureDate: string;
      days: number;
      travelers: number;
      budgetInr: number;
    }) => {
      const now = new Date().toISOString();
      const newTrip: TripPlan = {
        id: `trip-${Date.now()}`,
        title: `${payload.originName.split(',')[0]} to ${payload.destinationName.split(',')[0]}`,
        originName: payload.originName,
        originCoords: payload.originCoords,
        destinationName: payload.destinationName,
        destinationCoords: payload.destinationCoords,
        stops: [],
        departureDate: payload.departureDate,
        days: payload.days,
        travelers: payload.travelers,
        budgetInr: payload.budgetInr,
        preferences: ['Scenic Highways'],
        status: 'Planned',
        estimatedDistanceKm: 420,
        customExpenses: [],
        createdAt: now,
        updatedAt: now,
        isSample: false,
      };
      setSavedTrips((prev) => [newTrip, ...prev]);
      setActiveTripId(newTrip.id);
      setEditingTrip(newTrip);
    },
    []
  );

  const handlePlanDestination = useCallback(
    (destination: DestinationItem) => {
      const now = new Date().toISOString();
      const draft: TripPlan = {
        id: `draft-${Date.now()}`,
        title: `${destination.name} Road Trip`,
        originName:
          destination.routeWaypoints[0] || `${destination.referenceOrigin}, India`,
        destinationName: `${destination.name}, ${destination.state}`,
        destinationCoords: destination.position,
        stops: destination.routeWaypoints.slice(1, -1),
        departureDate: '2027-02-14',
        days: destination.recommendedDays,
        travelers: 2,
        budgetInr: destination.sampleBudgetInr,
        preferences:
          destination.category === 'Mountains'
            ? ['Mountain Passes', 'Scenic Highways', 'Photography Stops']
            : destination.category === 'Coastal'
              ? ['Coastal Drives', 'Local Food & Cafes']
              : destination.category === 'Heritage'
                ? ['Heritage & Forts', 'Photography Stops']
                : ['Wildlife & Nature', 'Scenic Highways'],
        status: 'Draft',
        estimatedDistanceKm: destination.sampleDistanceFromOriginKm,
        customExpenses: [],
        createdAt: now,
        updatedAt: now,
        isSample: false,
      };
      setEditingTrip(draft);
      handleNavigate('planner');
    },
    [handleNavigate]
  );

  const handleLocateOnDashboard = useCallback(
    (destination: DestinationItem) => {
      const match = savedTrips.find((t) =>
        t.destinationName.toLowerCase().includes(destination.name.split(' ')[0].toLowerCase())
      );
      if (match) {
        setActiveTripId(match.id);
      } else {
        const now = new Date().toISOString();
        const previewTrip: TripPlan = {
          id: `trip-preview-${destination.id}`,
          title: `${destination.referenceOrigin} to ${destination.name}`,
          originName: destination.routeWaypoints[0] || destination.referenceOrigin,
          destinationName: `${destination.name}, ${destination.state}`,
          destinationCoords: destination.position,
          stops: destination.routeWaypoints.slice(1, -1),
          departureDate: '2027-02-14',
          days: destination.recommendedDays,
          travelers: 2,
          budgetInr: destination.sampleBudgetInr,
          preferences: ['Scenic Highways'],
          status: 'Draft',
          estimatedDistanceKm: destination.sampleDistanceFromOriginKm,
          customExpenses: [],
          createdAt: now,
          updatedAt: now,
          isSample: true,
        };
        setSavedTrips((prev) => [previewTrip, ...prev]);
        setActiveTripId(previewTrip.id);
      }
      handleNavigate('dashboard');
    },
    [savedTrips, handleNavigate]
  );

  const handleSaveTrip = useCallback((trip: TripPlan, isNew: boolean) => {
    setSavedTrips((prev) => {
      if (isNew || !prev.some((item) => item.id === trip.id)) {
        return [trip, ...prev];
      }
      return prev.map((item) => (item.id === trip.id ? trip : item));
    });
    setActiveTripId(trip.id);
    setEditingTrip(trip);
  }, []);

  const handleUpdateRouteSummary = useCallback(
    (tripId: string, summary: RouteSummary) => {
      setSavedTrips((prev) =>
        prev.map((trip) => {
          if (trip.id !== tripId) return trip;
          const prevDist = trip.routeSummary?.distanceMeters;
          const prevDur = trip.routeSummary?.durationMillis;
          if (
            prevDist === summary.distanceMeters &&
            prevDur === summary.durationMillis
          ) {
            return trip;
          }
          return {
            ...trip,
            routeSummary: summary,
            estimatedDistanceKm: Math.round(summary.distanceMeters / 1000),
          };
        })
      );
    },
    []
  );

  const handleDuplicateTrip = useCallback((trip: TripPlan) => {
    const now = new Date().toISOString();
    const copy: TripPlan = {
      ...trip,
      id: `trip-${Date.now()}`,
      title: `${trip.title} (Copy)`,
      status: 'Draft',
      createdAt: now,
      updatedAt: now,
      isSample: false,
    };
    setSavedTrips((prev) => [copy, ...prev]);
    setActiveTripId(copy.id);
  }, []);

  const handleUpdateStatus = useCallback((tripId: string, status: TripStatus) => {
    setSavedTrips((prev) =>
      prev.map((trip) =>
        trip.id === tripId
          ? { ...trip, status, updatedAt: new Date().toISOString() }
          : trip
      )
    );
  }, []);

  const handleDeleteTrip = useCallback(
    (tripId: string) => {
      setSavedTrips((prev) => {
        const next = prev.filter((trip) => trip.id !== tripId);
        if (activeTripId === tripId) {
          setActiveTripId(next[0]?.id ?? null);
        }
        return next;
      });
    },
    [activeTripId]
  );

  const handleUpdateTripExpenses = useCallback(
    (tripId: string, customExpenses: CustomExpense[]) => {
      setSavedTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId
            ? { ...trip, customExpenses, updatedAt: new Date().toISOString() }
            : trip
        )
      );
    },
    []
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-white">
      {/* Brand Lockup */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <MapIcon className="h-4 w-4" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-white whitespace-nowrap">
              Google Maps AI
            </span>
            <span className="block text-[11px] font-medium text-slate-300 whitespace-nowrap">
              Smart Travel Planner
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav Items */}
      <nav className="sidebar-scroll flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'planner' && activePage !== 'planner') {
                  setEditingTrip(activeTrip);
                }
                handleNavigate(item.id);
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
              {item.id === 'saved' && savedTrips.length > 0 && (
                <span
                  className={`ml-auto font-mono text-xs tabular-nums ${
                    isActive ? 'text-blue-100' : 'text-slate-400'
                  }`}
                >
                  {savedTrips.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet Footer Note */}
      <div className="border-t border-white/10 p-4">
        <div className="rounded-lg bg-white/5 px-3.5 py-3">
          <p className="text-xs font-medium text-white">Local Workspace</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            Saved trips persist in this browser. Live map routes use Google Maps Platform.
          </p>
        </div>
      </div>
    </div>
  );

  const pageContent = (
    <div className="min-h-screen bg-canvas text-slate-900">
      {/* Required Google Maps Platform Demo Quota Notice Banner */}
      {quotaExceeded && !quotaDismissed && (
        <div className="sticky top-0 z-50 flex items-center justify-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
          <button
            type="button"
            onClick={() => setQuotaDismissed(true)}
            aria-label="Dismiss quota notice"
            className="rounded p-1 text-amber-800 hover:bg-amber-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Desktop Fixed Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Compact One-Row Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="truncate text-sm font-semibold text-navy-900">
              {PAGE_LABELS[activePage]}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingTrip(null);
              handleNavigate('planner');
            }}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
          >
            <Route className="h-3.5 w-3.5" />
            <span>New trip</span>
          </button>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {activePage === 'dashboard' && (
            <DashboardView
              apiKeyAvailable={apiKeyAvailable}
              destinations={POPULAR_DESTINATIONS}
              savedTrips={savedTrips}
              activeTrip={activeTrip}
              onSelectActiveTrip={(trip) => {
                setActiveTripId(trip.id);
              }}
              onQuickPlanSubmit={handleQuickPlanSubmit}
              onNavigate={handleNavigate}
              onPlanDestination={handlePlanDestination}
              onUpdateRouteSummary={handleUpdateRouteSummary}
            />
          )}

          {activePage === 'planner' && (
            <TripPlannerView
              apiKeyAvailable={apiKeyAvailable}
              destinations={POPULAR_DESTINATIONS}
              editingTrip={editingTrip}
              onSaveTrip={handleSaveTrip}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'explore' && (
            <ExploreDestinationsView
              destinations={POPULAR_DESTINATIONS}
              onPlanDestination={handlePlanDestination}
              onLocateOnDashboard={handleLocateOnDashboard}
            />
          )}

          {activePage === 'saved' && (
            <SavedTripsView
              trips={savedTrips}
              activeTripId={activeTripId}
              onLoadOnMap={(trip) => {
                setActiveTripId(trip.id);
                handleNavigate('dashboard');
              }}
              onEditTrip={(trip) => {
                setEditingTrip(trip);
                handleNavigate('planner');
              }}
              onOpenBudget={(trip) => {
                setActiveTripId(trip.id);
                handleNavigate('budget');
              }}
              onDuplicateTrip={handleDuplicateTrip}
              onUpdateStatus={handleUpdateStatus}
              onDeleteTrip={handleDeleteTrip}
              onNavigate={handleNavigate}
              onStartNewTrip={() => {
                setEditingTrip(null);
                handleNavigate('planner');
              }}
            />
          )}

          {activePage === 'budget' && (
            <BudgetCalculatorView
              trips={savedTrips}
              selectedTripId={activeTripId}
              onSelectTripId={setActiveTripId}
              onUpdateTripExpenses={handleUpdateTripExpenses}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1380px] flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span>Google Maps AI – Smart Travel Planner</span>
            <span>Sample destination figures shown for planning preview only</span>
          </div>
        </footer>
      </div>
    </div>
  );

  if (!apiKeyAvailable) {
    return pageContent;
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      region="IN"
      libraries={['marker', 'places', 'routes']}
    >
      {pageContent}
    </APIProvider>
  );
}

export default function App() {
  return <MainApp />;
}

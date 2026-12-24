import { useMemo, useState } from 'react';
import { ArrowRight, MapPin, Search, X } from 'lucide-react';
import { DestinationCategory, DestinationItem } from '../types';
import { formatInr } from '../utils/format';
import { DestinationImage } from './DestinationImage';

interface ExploreDestinationsViewProps {
  destinations: DestinationItem[];
  onPlanDestination: (destination: DestinationItem) => void;
  onLocateOnDashboard: (destination: DestinationItem) => void;
}

const CATEGORIES: DestinationCategory[] = [
  'All',
  'Mountains',
  'Coastal',
  'Heritage',
  'Nature',
];

type SortMode = 'recommended' | 'budget-asc' | 'distance-asc' | 'days-desc';

export function ExploreDestinationsView({
  destinations,
  onPlanDestination,
  onLocateOnDashboard,
}: ExploreDestinationsViewProps) {
  const [category, setCategory] = useState<DestinationCategory>('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('recommended');
  const [selected, setSelected] = useState<DestinationItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = destinations.filter((item) => {
      const matchesCat = category === 'All' || item.category === category;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.state.toLowerCase().includes(q) ||
        item.highlights.some((h) => h.toLowerCase().includes(q));
      return matchesCat && matchesQuery;
    });

    if (sortBy === 'budget-asc') {
      return [...list].sort((a, b) => a.sampleBudgetInr - b.sampleBudgetInr);
    }
    if (sortBy === 'distance-asc') {
      return [...list].sort(
        (a, b) => a.sampleDistanceFromOriginKm - b.sampleDistanceFromOriginKm
      );
    }
    if (sortBy === 'days-desc') {
      return [...list].sort((a, b) => b.recommendedDays - a.recommendedDays);
    }
    return list;
  }, [destinations, category, search, sortBy]);

  return (
    <div className="animate-page-enter space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
          Explore Destinations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Curated sample road trip circuits across India. Prices and distances are indicative preview figures.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by city, state, highlight..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:w-64"
            />
          </div>

          <select
            aria-label="Sort destinations"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          >
            <option value="recommended">Sort: Recommended</option>
            <option value="budget-asc">Sort: Lowest est. budget</option>
            <option value="distance-asc">Sort: Shortest reference drive</option>
            <option value="days-desc">Sort: Most travel days</option>
          </select>
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <p className="text-sm font-semibold text-navy-900">
            No destinations match your filters
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing the search query or choosing All categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setSearch('');
            }}
            className="mt-4 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((dest) => (
            <article
              key={dest.id}
              onClick={() => setSelected(dest)}
              className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300"
            >
              <div className="relative h-48 w-full overflow-hidden">
                <DestinationImage
                  src={dest.imageUrl}
                  alt={`${dest.name} in ${dest.state}`}
                  title={dest.name}
                  subtitle={`${dest.state} · ${dest.category}`}
                  gradientClass={dest.accentGradient}
                  className="h-full w-full"
                />
                {dest.imageUrl && (
                  <>
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/75 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <p className="text-xs text-slate-200">
                        {dest.state} · {dest.category}
                      </p>
                      <h2 className="mt-0.5 text-lg font-semibold tracking-tight">
                        {dest.name}
                      </h2>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-1 flex-col p-5">
                <p className="text-xs leading-relaxed text-slate-600">
                  {dest.summary}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3.5 text-xs">
                  <div>
                    <p className="text-slate-500">Est. budget (sample)</p>
                    <p className="mt-0.5 font-mono font-semibold text-navy-900 tabular-nums">
                      {formatInr(dest.sampleBudgetInr)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">From {dest.referenceOrigin}</p>
                    <p className="mt-0.5 font-mono font-semibold text-navy-900 tabular-nums">
                      {dest.sampleDistanceFromOriginKm} km · {dest.recommendedDays}d
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">
                    Best: {dest.bestSeason}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlanDestination(dest);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
                  >
                    <span>Plan this route</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail Slide-Over Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-navy-950/50 backdrop-blur-[2px]"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selected.name}
        >
          <div
            className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-60 w-full shrink-0">
              <DestinationImage
                src={selected.imageUrl}
                alt={selected.name}
                title={selected.name}
                subtitle={selected.state}
                gradientClass={selected.accentGradient}
                className="h-full w-full"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/80 via-navy-950/20 to-transparent" />
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close destination details"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg bg-navy-950/60 text-white hover:bg-navy-950/80"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="absolute bottom-4 left-6 right-6 text-white">
                <p className="text-xs text-slate-200">
                  {selected.state} · {selected.category} · Sample guide
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight">
                  {selected.name}
                </h2>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-6 p-6">
              <p className="text-sm leading-relaxed text-slate-600">
                {selected.summary}
              </p>

              <div className="grid grid-cols-2 gap-4 border-y border-slate-100 py-4 text-xs">
                <div>
                  <p className="text-slate-500">Indicative budget</p>
                  <p className="mt-1 font-mono text-base font-semibold text-navy-900 tabular-nums">
                    {formatInr(selected.sampleBudgetInr)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Recommended duration</p>
                  <p className="mt-1 font-mono text-base font-semibold text-navy-900 tabular-nums">
                    {selected.recommendedDays} days
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Best season</p>
                  <p className="mt-1 font-medium text-slate-800">
                    {selected.bestSeason}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Coordinates</p>
                  <p className="mt-1 font-mono text-slate-800 tabular-nums">
                    {selected.position.lat.toFixed(3)}, {selected.position.lng.toFixed(3)}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-navy-900">
                  Key Highlights
                </h3>
                <ul className="mt-2.5 space-y-2 text-sm text-slate-600">
                  {selected.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-navy-900">
                  Sample Route Corridor
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {selected.routeWaypoints.join('  →  ')}
                </p>
              </div>

              <div className="mt-auto flex flex-col gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    onPlanDestination(selected);
                    setSelected(null);
                  }}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800"
                >
                  <span>Plan trip to {selected.name}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLocateOnDashboard(selected);
                    setSelected(null);
                  }}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>View on dashboard map</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

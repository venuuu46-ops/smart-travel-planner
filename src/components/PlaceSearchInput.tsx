import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { LatLngPoint, SelectedPlacePin } from '../types';
import { notifyIfMapsQuotaError } from '../utils/mapsQuota';

interface PlaceSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectPlace?: (place: SelectedPlacePin) => void;
  placeholder?: string;
  id?: string;
  label?: string;
  quickOptions?: Array<{ label: string; coords?: LatLngPoint }>;
  compact?: boolean;
  mapsEnabled?: boolean;
}

function PlaceSearchInputWithMaps({
  value,
  onChange,
  onSelectPlace,
  placeholder = 'Search city or destination...',
  id,
  label,
  quickOptions,
  compact = false,
}: PlaceSearchInputProps) {
  const placesLib = useMapsLibrary('places');
  const [isOpen, setIsOpen] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(value, isOpen);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      const prediction = suggestion.placePrediction;
      if (!prediction) return;

      const labelText = prediction.text?.text ?? value;
      onChange(labelText);
      setIsOpen(false);
      setResolveError(null);

      if (!placesLib || !onSelectPlace) {
        resetSession();
        return;
      }

      setIsResolving(true);
      try {
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'id'],
        });
        const loc = place.location;
        if (loc) {
          onSelectPlace({
            placeId: place.id || prediction.placeId || labelText,
            name: place.displayName || labelText.split(',')[0],
            address: place.formattedAddress || labelText,
            position: {
              lat:
                typeof loc.lat === 'function'
                  ? loc.lat()
                  : (loc.lat as unknown as number),
              lng:
                typeof loc.lng === 'function'
                  ? loc.lng()
                  : (loc.lng as unknown as number),
            },
          });
        }
        resetSession();
      } catch (err: unknown) {
        notifyIfMapsQuotaError(err);
        setResolveError('Could not load coordinates for this location.');
        console.error('Place fetchFields error:', err);
      } finally {
        setIsResolving(false);
      }
    },
    [onChange, onSelectPlace, placesLib, resetSession, value]
  );

  const filteredQuick = quickOptions
    ? quickOptions.filter((opt) =>
        value.trim()
          ? opt.label.toLowerCase().includes(value.trim().toLowerCase())
          : true
      )
    : [];

  const showDropdown =
    isOpen &&
    (suggestions.length > 0 ||
      isLoading ||
      Boolean(error) ||
      (value.trim().length < 2 && filteredQuick.length > 0));

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setResolveError(null);
            setIsOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 ${
            compact ? 'h-10 py-2' : 'h-11 py-2.5'
          }`}
        />
        {(isLoading || isResolving) && (
          <Loader2
            className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-blue-600"
            aria-label="Searching"
          />
        )}
        {!isLoading && !isResolving && value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setResolveError(null);
              resetSession();
            }}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {resolveError && (
        <p className="mt-1 text-xs text-amber-700">{resolveError}</p>
      )}

      {showDropdown && (
        <div
          className="absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"
          role="listbox"
        >
          {error && (
            <div className="flex items-center justify-between gap-2 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
              <span>Live place suggestions unavailable.</span>
              <button
                type="button"
                onClick={retry}
                className="font-semibold underline whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {suggestions.length > 0 && (
            <ul className="py-1">
              {suggestions.map((suggestion) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                const mainText = pred.mainText?.text || pred.text?.text || '';
                const secondaryText = pred.secondaryText?.text || '';
                return (
                  <li key={pred.placeId || mainText}>
                    <button
                      type="button"
                      onClick={() => {
                        void handleSelectSuggestion(suggestion);
                      }}
                      className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left text-sm transition-colors hover:bg-slate-50"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-slate-900">
                          {mainText}
                        </span>
                        {secondaryText && (
                          <span className="block truncate text-xs text-slate-500">
                            {secondaryText}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {!isLoading &&
            suggestions.length === 0 &&
            filteredQuick.length > 0 && (
              <div className="py-1">
                <p className="px-3 py-1.5 text-xs font-medium text-slate-500">
                  Suggested cities
                </p>
                {filteredQuick.slice(0, 6).map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      onChange(opt.label);
                      setIsOpen(false);
                      if (onSelectPlace && opt.coords) {
                        onSelectPlace({
                          placeId: opt.label,
                          name: opt.label.split(',')[0],
                          address: opt.label,
                          position: opt.coords,
                        });
                      }
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
        </div>
      )}
    </div>
  );
}

function PlaceSearchInputFallback({
  value,
  onChange,
  onSelectPlace,
  placeholder = 'Search city or destination...',
  id,
  label,
  quickOptions,
  compact = false,
}: PlaceSearchInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredQuick = quickOptions
    ? quickOptions.filter((opt) =>
        value.trim()
          ? opt.label.toLowerCase().includes(value.trim().toLowerCase())
          : true
      )
    : [];

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 ${
            compact ? 'h-10 py-2' : 'h-11 py-2.5'
          }`}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {isOpen && filteredQuick.length > 0 && (
        <div className="absolute left-0 right-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          <p className="px-3 py-1.5 text-xs font-medium text-slate-500">
            Suggested cities
          </p>
          {filteredQuick.slice(0, 6).map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => {
                onChange(opt.label);
                setIsOpen(false);
                if (onSelectPlace && opt.coords) {
                  onSelectPlace({
                    placeId: opt.label,
                    name: opt.label.split(',')[0],
                    address: opt.label,
                    position: opt.coords,
                  });
                }
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PlaceSearchInput(props: PlaceSearchInputProps) {
  if (!props.mapsEnabled) {
    return <PlaceSearchInputFallback {...props} />;
  }
  return <PlaceSearchInputWithMaps {...props} />;
}

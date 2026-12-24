import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Layers,
  Loader2,
  MapPin,
  Navigation,
  RotateCcw,
} from 'lucide-react';
import {
  DestinationItem,
  LatLngPoint,
  RouteSummary,
  SelectedPlacePin,
} from '../types';
import { formatDistanceKm, formatDuration, formatInr } from '../utils/format';
import { notifyIfMapsQuotaError } from '../utils/mapsQuota';

type MapStyleType = 'roadmap' | 'terrain' | 'hybrid';

const DEFAULT_INDIA_CENTER: LatLngPoint = { lat: 21.1458, lng: 79.0882 };
const DEFAULT_INDIA_ZOOM = 5;

function serializeEndpoint(value: string | LatLngPoint | undefined): string {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  return `${value.lat.toFixed(5)},${value.lng.toFixed(5)}`;
}

interface RouteOverlayProps {
  origin?: string | LatLngPoint;
  destination?: string | LatLngPoint;
  originCoords?: LatLngPoint;
  destinationCoords?: LatLngPoint;
  intermediates?: string[];
  retryToken: number;
  onRouteSummary?: (summary: RouteSummary | null) => void;
  onRouteError?: (message: string | null) => void;
  onRouteLoading?: (loading: boolean) => void;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

function normalizeWaypointLabel(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.includes(',') ? trimmed : `${trimmed}, India`;
}

function isNetworkOrRpcError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err ?? '');
  return (
    text.includes('Rpc failed due to xhr error') ||
    text.includes('error code: 6') ||
    text.includes('Failed to fetch') ||
    text.includes('NetworkError')
  );
}

function RouteOverlay({
  origin,
  destination,
  originCoords,
  destinationCoords,
  intermediates,
  retryToken,
  onRouteSummary,
  onRouteError,
  onRouteLoading,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const originCoordsRef = useRef(originCoords);
  const destinationCoordsRef = useRef(destinationCoords);
  const intermediatesRef = useRef(intermediates);
  const onRouteSummaryRef = useRef(onRouteSummary);
  const onRouteErrorRef = useRef(onRouteError);
  const onRouteLoadingRef = useRef(onRouteLoading);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    originCoordsRef.current = originCoords;
    destinationCoordsRef.current = destinationCoords;
    intermediatesRef.current = intermediates;
    onRouteSummaryRef.current = onRouteSummary;
    onRouteErrorRef.current = onRouteError;
    onRouteLoadingRef.current = onRouteLoading;
  });

  const originKey = serializeEndpoint(origin);
  const destinationKey = serializeEndpoint(destination);
  const intermediatesKey =
    intermediates
      ?.map((item) => normalizeWaypointLabel(item))
      .filter(Boolean)
      .join('|') ?? '';

  useEffect(() => {
    if (!originKey || !destinationKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onRouteErrorRef.current?.(null);
      onRouteLoadingRef.current?.(false);
      return;
    }

    if (!routesLib || !map) {
      return;
    }

    const requestKey = `${originKey}->${intermediatesKey}->${destinationKey}:DRIVING:${retryToken}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      onRouteLoadingRef.current?.(false);
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const waypointList = (intermediatesRef.current ?? [])
        .map(normalizeWaypointLabel)
        .filter(Boolean);

      const resolvedOrigin =
        typeof originRef.current === 'string'
          ? normalizeWaypointLabel(originRef.current)
          : originRef.current!;
      const resolvedDestination =
        typeof destinationRef.current === 'string'
          ? normalizeWaypointLabel(destinationRef.current)
          : destinationRef.current!;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: resolvedOrigin,
        destination: resolvedDestination,
        ...(waypointList.length > 0
          ? { intermediates: waypointList.map((location) => ({ location })) }
          : {}),
        travelMode: 'DRIVING',
        language: 'en',
        region: 'IN',
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onRouteErrorRef.current?.(null);
    onRouteLoadingRef.current?.(true);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current?.(false);

        if (!routes || routes.length === 0) {
          onRouteErrorRef.current?.('No driving route found between these cities.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#1D4ED8',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, {
            top: 64,
            right: 48,
            bottom: 48,
            left: 48,
          });
        }

        onRouteSummaryRef.current?.({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          source: 'google_maps_routes',
          computedAt: new Date().toISOString(),
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        // Latch failed request key so failed routes never auto-retry
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current?.(false);
        onRouteSummaryRef.current?.(null);

        const quotaHit = notifyIfMapsQuotaError(err);
        const startPt =
          originCoordsRef.current ??
          (typeof originRef.current === 'object' ? originRef.current : undefined);
        const endPt =
          destinationCoordsRef.current ??
          (typeof destinationRef.current === 'object'
            ? destinationRef.current
            : undefined);

        // Render a clearly dashed direct-path preview when both endpoints have coordinates
        if (startPt && endPt) {
          const fallbackLine = new google.maps.Polyline({
            path: [startPt, endPt],
            geodesic: true,
            strokeColor: '#1D4ED8',
            strokeOpacity: 0,
            icons: [
              {
                icon: {
                  path: 'M 0,-1 0,1',
                  strokeOpacity: 0.85,
                  strokeColor: '#1D4ED8',
                  scale: 3,
                },
                offset: '0',
                repeat: '16px',
              },
            ],
          });
          fallbackLine.setMap(map);
          polylinesRef.current = [fallbackLine];

          const bounds = new google.maps.LatLngBounds();
          bounds.extend(startPt);
          bounds.extend(endPt);
          map.fitBounds(bounds, { top: 64, right: 48, bottom: 48, left: 48 });
        }

        onRouteErrorRef.current?.(
          quotaHit
            ? 'Route lookup paused due to API quota.'
            : startPt && endPt
              ? 'Live driving route unavailable — showing direct path preview.'
              : 'Live driving route unavailable right now.'
        );

        if (isNetworkOrRpcError(err)) {
          console.warn(
            'Google Maps Routes RPC unreachable; displaying direct path preview where coordinates are available.',
            err instanceof Error ? err.message : err
          );
        } else {
          console.warn('Route calculation unavailable:', err);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey, intermediatesKey, retryToken]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

interface DestinationMarkerProps {
  destination: DestinationItem;
  isActive: boolean;
  onSelect: (id: string) => void;
  onPlanHere?: (destination: DestinationItem) => void;
  showInfo: boolean;
  onCloseInfo: () => void;
}

function DestinationMarker({
  destination,
  isActive,
  onSelect,
  onPlanHere,
  showInfo,
  onCloseInfo,
}: DestinationMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={destination.position}
        title={destination.name}
        zIndex={isActive ? 40 : 10}
        onClick={() => onSelect(destination.id)}
      >
        <Pin
          background={isActive ? '#1D4ED8' : '#0B1526'}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          scale={isActive ? 1.15 : 0.95}
        />
      </AdvancedMarker>

      {showInfo && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onCloseInfo}>
          <div className="p-0.5 text-slate-900">
            <p className="text-sm font-semibold text-slate-900">
              {destination.name}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {destination.state} · {destination.category} · Sample guide
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {destination.summary}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
              <span className="font-mono font-medium text-slate-700 tabular-nums">
                Est. {formatInr(destination.sampleBudgetInr)}
              </span>
              {onPlanHere && (
                <button
                  type="button"
                  onClick={() => onPlanHere(destination)}
                  className="font-semibold text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0"
                >
                  Plan trip here
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function EndpointMarker({
  position,
  label,
  variant,
}: {
  position: LatLngPoint;
  label: string;
  variant: 'origin' | 'destination' | 'search';
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(variant === 'search');

  const bg =
    variant === 'origin'
      ? '#0F766E'
      : variant === 'destination'
        ? '#1D4ED8'
        : '#B45309';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={label}
        zIndex={50}
        onClick={() => setOpen(true)}
      >
        <Pin background={bg} borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={1.15} />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={220} onCloseClick={() => setOpen(false)}>
          <div className="text-xs text-slate-800">
            <p className="font-semibold text-slate-900">{label}</p>
            <p className="mt-0.5 text-slate-500 font-mono tabular-nums">
              {position.lat.toFixed(4)}, {position.lng.toFixed(4)}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function MapCameraController({
  focusPoint,
  focusZoom,
  resetSignal,
}: {
  focusPoint?: LatLngPoint | null;
  focusZoom?: number;
  resetSignal: number;
}) {
  const map = useMap();
  const lastLat = focusPoint?.lat;
  const lastLng = focusPoint?.lng;

  useEffect(() => {
    if (!map || lastLat === undefined || lastLng === undefined) return;
    map.panTo({ lat: lastLat, lng: lastLng });
    if (focusZoom) {
      map.setZoom(focusZoom);
    }
  }, [map, lastLat, lastLng, focusZoom]);

  useEffect(() => {
    if (!map || resetSignal === 0) return;
    map.panTo(DEFAULT_INDIA_CENTER);
    map.setZoom(DEFAULT_INDIA_ZOOM);
  }, [map, resetSignal]);

  return null;
}

export interface TripMapProps {
  apiKeyAvailable: boolean;
  destinations?: DestinationItem[];
  activeDestinationId?: string | null;
  onSelectDestination?: (id: string | null) => void;
  onPlanDestination?: (destination: DestinationItem) => void;
  routeOrigin?: string | LatLngPoint;
  routeDestination?: string | LatLngPoint;
  routeStops?: string[];
  originCoords?: LatLngPoint;
  destinationCoords?: LatLngPoint;
  originLabel?: string;
  destinationLabel?: string;
  searchPin?: SelectedPlacePin | null;
  onRouteSummary?: (summary: RouteSummary | null) => void;
  heightClassName?: string;
  showDestinationPins?: boolean;
  compact?: boolean;
}

function TripMapFallback({
  heightClassName,
  apiKeyAvailable,
}: {
  heightClassName: string;
  apiKeyAvailable: boolean;
}) {
  return (
    <div
      className={`relative flex ${heightClassName} w-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-navy-900 px-6 text-center text-white`}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/10">
        {apiKeyAvailable ? (
          <AlertTriangle className="h-6 w-6 text-amber-300" />
        ) : (
          <MapPin className="h-6 w-6 text-blue-300" />
        )}
      </div>
      <h3 className="text-base font-semibold">
        {apiKeyAvailable ? 'Google Maps could not load' : 'Google Maps API key needed'}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-300">
        {apiKeyAvailable
          ? 'Check network connectivity or API key restrictions, then refresh the page.'
          : 'Enable Google Maps Platform to render live interactive routes and place markers.'}
      </p>
    </div>
  );
}

function TripMapWithApi({
  apiKeyAvailable,
  destinations = [],
  activeDestinationId,
  onSelectDestination,
  onPlanDestination,
  routeOrigin,
  routeDestination,
  routeStops,
  originCoords,
  destinationCoords,
  originLabel,
  destinationLabel,
  searchPin,
  onRouteSummary,
  heightClassName = 'h-[480px]',
  showDestinationPins = true,
  compact = false,
}: TripMapProps) {
  const status = useApiLoadingStatus();
  const [mapType, setMapType] = useState<MapStyleType>('roadmap');
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [localRouteSummary, setLocalRouteSummary] = useState<RouteSummary | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [routeRetryToken, setRouteRetryToken] = useState(0);

  const handleSummary = useCallback(
    (summary: RouteSummary | null) => {
      setLocalRouteSummary(summary);
      onRouteSummary?.(summary);
    },
    [onRouteSummary]
  );

  const activeDestination = destinations.find((d) => d.id === activeDestinationId);
  const focusPoint = searchPin?.position ?? activeDestination?.position ?? null;
  const focusZoom = searchPin ? 10 : activeDestination ? 7 : undefined;

  const hasRoute = Boolean(routeOrigin && routeDestination);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <TripMapFallback
        heightClassName={heightClassName}
        apiKeyAvailable={apiKeyAvailable}
      />
    );
  }

  return (
    <div
      className={`relative ${heightClassName} w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100`}
    >
      <GoogleMap
        mapId="DEMO_MAP_ID"
        mapTypeId={mapType}
        defaultCenter={DEFAULT_INDIA_CENTER}
        defaultZoom={DEFAULT_INDIA_ZOOM}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraController
          focusPoint={focusPoint}
          focusZoom={focusZoom}
          resetSignal={resetSignal}
        />

        {hasRoute && (
          <RouteOverlay
            origin={routeOrigin}
            destination={routeDestination}
            originCoords={originCoords}
            destinationCoords={destinationCoords}
            intermediates={routeStops}
            retryToken={routeRetryToken}
            onRouteSummary={handleSummary}
            onRouteError={setRouteError}
            onRouteLoading={setRouteLoading}
          />
        )}

        {showDestinationPins &&
          destinations.map((dest) => (
            <DestinationMarker
              key={dest.id}
              destination={dest}
              isActive={activeDestinationId === dest.id}
              showInfo={activeDestinationId === dest.id}
              onSelect={(id) => onSelectDestination?.(id)}
              onCloseInfo={() => onSelectDestination?.(null)}
              onPlanHere={onPlanDestination}
            />
          ))}

        {originCoords && hasRoute && (
          <EndpointMarker
            position={originCoords}
            label={originLabel || 'Starting Point'}
            variant="origin"
          />
        )}

        {destinationCoords && hasRoute && (
          <EndpointMarker
            position={destinationCoords}
            label={destinationLabel || 'Destination'}
            variant="destination"
          />
        )}

        {searchPin && (
          <EndpointMarker
            position={searchPin.position}
            label={searchPin.name}
            variant="search"
          />
        )}
      </GoogleMap>

      {/* Top-left map layer segmented control */}
      <div className="pointer-events-auto absolute left-3 top-3 z-10 flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white/95 p-1 shadow-sm backdrop-blur-sm">
        <span className="hidden items-center px-1.5 text-slate-400 sm:flex" aria-hidden="true">
          <Layers className="h-3.5 w-3.5" />
        </span>
        {(['roadmap', 'terrain', 'hybrid'] as MapStyleType[]).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setMapType(type)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
              mapType === type
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {type}
          </button>
        ))}
      </div>

      {/* Top-right reset view action */}
      <button
        type="button"
        onClick={() => {
          onSelectDestination?.(null);
          setResetSignal((c) => c + 1);
        }}
        className="pointer-events-auto absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-sm transition-colors hover:bg-white hover:text-slate-900 whitespace-nowrap shrink-0"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span>Reset view</span>
      </button>

      {/* Bottom-left live route summary bar */}
      {(routeLoading || routeError || (hasRoute && localRouteSummary && !compact)) && (
        <div className="pointer-events-auto absolute bottom-3 left-3 z-10 max-w-[calc(100%-24px)] rounded-lg border border-slate-200/90 bg-white/95 px-3.5 py-2.5 shadow-sm backdrop-blur-sm">
          {routeLoading ? (
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              <span>Calculating driving route via Google Maps...</span>
            </div>
          ) : routeError ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{routeError}</span>
              <button
                type="button"
                onClick={() => setRouteRetryToken((n) => n + 1)}
                className="font-semibold text-blue-700 underline hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          ) : localRouteSummary ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-navy-900">
                <Navigation className="h-3.5 w-3.5 text-blue-600" />
                Active Route
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono font-medium text-slate-800 tabular-nums">
                {formatDistanceKm(localRouteSummary.distanceMeters)}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono font-medium text-slate-800 tabular-nums">
                {formatDuration(localRouteSummary.durationMillis)}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-500">Live Google Maps route</span>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function TripMap(props: TripMapProps) {
  if (!props.apiKeyAvailable) {
    return (
      <TripMapFallback
        heightClassName={props.heightClassName ?? 'h-[480px]'}
        apiKeyAvailable={false}
      />
    );
  }
  return <TripMapWithApi {...props} />;
}

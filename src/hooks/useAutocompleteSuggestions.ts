import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { notifyIfMapsQuotaError } from '../utils/mapsQuota';

export interface UseAutocompleteSuggestionsReturn {
  suggestions: google.maps.places.AutocompleteSuggestion[];
  isLoading: boolean;
  error: Error | null;
  retry: () => void;
  resetSession: () => void;
  isReady: boolean;
}

/**
 * Fetches debounced Places API (New) autocomplete suggestions using
 * AutocompleteSessionToken reuse, request-key deduplication, and error latching.
 */
export function useAutocompleteSuggestions(
  inputString: string,
  enabled = true
): UseAutocompleteSuggestionsReturn {
  const placesLib = useMapsLibrary('places');

  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const trimmed = inputString.trim();

  useEffect(() => {
    if (!placesLib || !enabled) return;

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::IN::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      const request: google.maps.places.AutocompleteRequest = {
        input: trimmed,
        includedRegionCodes: ['in'],
        sessionToken: sessionTokenRef.current,
      };

      setIsLoading(true);
      setError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions ?? []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          notifyIfMapsQuotaError(err);
          // Latch key so failed requests never auto-retry
          setSuggestions([]);
          setIsLoading(false);
          setError(err instanceof Error ? err : new Error(String(err)));
          console.error('Autocomplete request failed:', err);
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [placesLib, enabled, trimmed, retryCount]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setError(null);
    setSuggestions([]);
    setIsLoading(false);
  }, []);

  return {
    suggestions,
    isLoading,
    error,
    retry,
    resetSession,
    isReady: Boolean(placesLib),
  };
}

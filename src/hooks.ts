import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Manages a loading flag for one or more promises.
 *
 * `withLoading(promise)` sets `isLoading` until the promise settles. With several
 * promises in flight, loading ends when the last one settles.
 *
 * @example
 * ```tsx
 * const { isLoading, withLoading } = useAutoSkeleton();
 * useEffect(() => { withLoading(fetchUser()).then(setUser); }, []);
 * ```
 */
export function useAutoSkeleton(initialState = true) {
  const [isLoading, setIsLoading] = useState(initialState);
  const [error, setError] = useState<Error | null>(null);
  const pending = useRef(0);
  // Bumped by reset(), so promises started before it can't touch the new state.
  const generation = useRef(0);

  const withLoading = useCallback(async <T>(promise: Promise<T>): Promise<T> => {
    const started = generation.current;
    pending.current += 1;
    setIsLoading(true);
    setError(null);
    try {
      return await promise;
    } catch (err) {
      if (started === generation.current) {
        setError(err instanceof Error ? err : new Error(String(err)));
      }
      throw err;
    } finally {
      if (started === generation.current) {
        pending.current -= 1;
        if (pending.current === 0) setIsLoading(false);
      }
    }
  }, []);

  const reset = useCallback(() => {
    generation.current += 1;
    pending.current = 0;
    setIsLoading(initialState);
    setError(null);
  }, [initialState]);

  return { isLoading, setIsLoading, error, withLoading, reset };
}

/**
 * Returns true only once `isLoading` has stayed true for `delay` ms, so fast
 * responses never flash a skeleton.
 */
export function useDelayedLoading(isLoading: boolean, delay = 200): boolean {
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setShowSkeleton(false);
      return;
    }
    const timer = setTimeout(() => setShowSkeleton(true), delay);
    return () => clearTimeout(timer);
  }, [isLoading, delay]);

  return showSkeleton;
}

/**
 * Keeps the skeleton up for at least `minTime` ms once it has appeared, so a
 * quick response doesn't make it blink.
 */
export function useMinimumLoadingTime(isLoading: boolean, minTime = 500): boolean {
  const [showSkeleton, setShowSkeleton] = useState(isLoading);
  const startedAt = useRef<number | null>(isLoading ? Date.now() : null);

  useEffect(() => {
    if (isLoading) {
      startedAt.current ??= Date.now();
      setShowSkeleton(true);
      return;
    }
    if (startedAt.current === null) {
      setShowSkeleton(false);
      return;
    }
    const remaining = minTime - (Date.now() - startedAt.current);
    const finish = () => {
      startedAt.current = null;
      setShowSkeleton(false);
    };
    if (remaining <= 0) {
      finish();
      return;
    }
    const timer = setTimeout(finish, remaining);
    return () => clearTimeout(timer);
  }, [isLoading, minTime]);

  return showSkeleton;
}

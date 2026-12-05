import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { loadGraphicsQuality, saveGraphicsQuality } from '../storage/offlineStore';
import type { GraphicsQuality } from '../storage/offlineStore';

interface GraphicsContextValue {
  quality: GraphicsQuality;
  isUltra: boolean;
  setQuality: (q: GraphicsQuality) => void;
  toggleQuality: () => GraphicsQuality;
}

const GraphicsContext = createContext<GraphicsContextValue | null>(null);

export function GraphicsProvider({ children }: { children: ReactNode }) {
  const [quality, setQualityState] = useState<GraphicsQuality>(() => loadGraphicsQuality());

  const setQuality = useCallback((next: GraphicsQuality) => {
    setQualityState(next);
    saveGraphicsQuality(next);
  }, []);

  const toggleQuality = useCallback((): GraphicsQuality => {
    let computed: GraphicsQuality = 'ultra';
    setQualityState((prev) => {
      computed = prev === 'ultra' ? 'performance' : 'ultra';
      saveGraphicsQuality(computed);
      return computed;
    });
    return computed;
  }, []);

  const value = useMemo(
    () => ({
      quality,
      isUltra: quality === 'ultra',
      setQuality,
      toggleQuality,
    }),
    [quality, setQuality, toggleQuality],
  );

  return <GraphicsContext.Provider value={value}>{children}</GraphicsContext.Provider>;
}

export function useGraphics(): GraphicsContextValue {
  const ctx = useContext(GraphicsContext);
  if (!ctx) {
    return {
      quality: 'ultra',
      isUltra: true,
      setQuality: () => undefined,
      toggleQuality: () => 'ultra',
    };
  }
  return ctx;
}

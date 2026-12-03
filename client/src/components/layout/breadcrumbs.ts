import { createContext, useContext, useEffect } from 'react';

export interface BreadcrumbCtx {
  label: string | null;
  setLabel: (l: string | null) => void;
}
export const BreadcrumbContext = createContext<BreadcrumbCtx>({ label: null, setLabel: () => undefined });

/** Lets a detail page replace the trailing id segment in the breadcrumb with a readable name. */
export function useBreadcrumbLabel(label: string | undefined | null) {
  const { setLabel } = useContext(BreadcrumbContext);
  useEffect(() => {
    setLabel(label ?? null);
    return () => setLabel(null);
  }, [label, setLabel]);
}

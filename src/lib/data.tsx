import * as React from "react";
import { buildTargets, type Snapshot, type Target } from "@/lib/app";

type AppData = Snapshot & { targets: Target[]; targetById: Map<string, Target> };

const DataContext = React.createContext<AppData | null>(null);

export function DataProvider({ snapshot, children }: { snapshot: Snapshot; children: React.ReactNode }) {
  const value = React.useMemo(() => {
    const targets = buildTargets(snapshot);
    return { ...snapshot, targets, targetById: new Map(targets.map((t) => [t.id, t])) };
  }, [snapshot]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

/** The signed-in member's snapshot: records, kits, catalog and active shortages. */
export function useData() {
  const ctx = React.useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within <DataProvider>");
  return ctx;
}

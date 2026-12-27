import { createContext, useContext, type ReactNode } from "react";

const SSRDataContext = createContext<Record<string, unknown>>({});

export function SSRDataProvider({
  value,
  children,
}: {
  value?: Record<string, unknown> | undefined;
  children: ReactNode;
}) {
  return (
    <SSRDataContext.Provider value={value ?? {}}>
      {children}
    </SSRDataContext.Provider>
  );
}

export function useSSRData<T>(key: string): T | null {
  const data = useContext(SSRDataContext);
  return (data[key] as T | undefined) ?? null;
}

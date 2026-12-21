// PROTOTYPE (throwaway): the touches of a visual direction that theme tokens
// can't express, read by variant D. The default leaves D unchanged.

import { createContext, type CSSProperties, type ReactNode } from "react";

export type Brand = {
  wordmark?: ReactNode;
  glossaryStyle?: (id: string) => CSSProperties;
};

export const BrandContext = createContext<Brand>({});

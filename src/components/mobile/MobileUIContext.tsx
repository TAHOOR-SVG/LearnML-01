import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

interface MobileUIContextValue {
  fullscreenOverlay: boolean;
  setFullscreenOverlay: (active: boolean) => void;
  headerTitleOverride: string | null;
  setHeaderTitleOverride: (title: string | null) => void;
  headerBackOverride: string | null;
  setHeaderBackOverride: (backTo: string | null) => void;
  headerRightAction: React.ReactNode | null;
  setHeaderRightAction: (node: React.ReactNode | null) => void;
  hideGlobalMobileHeader: boolean;
  setHideGlobalMobileHeader: (hidden: boolean) => void;
  resetMobileHeader: () => void;
}

const MobileUIContext = createContext<MobileUIContextValue | null>(null);

export const MobileUIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [fullscreenOverlay, setFullscreenOverlay] = useState(false);
  const [headerTitleOverride, setHeaderTitleOverride] = useState<string | null>(null);
  const [headerBackOverride, setHeaderBackOverride] = useState<string | null>(null);
  const [headerRightAction, setHeaderRightAction] = useState<React.ReactNode | null>(null);
  const [hideGlobalMobileHeader, setHideGlobalMobileHeader] = useState(false);

  const resetMobileHeader = useCallback(() => {
    setHeaderTitleOverride(null);
    setHeaderBackOverride(null);
    setHeaderRightAction(null);
    setHideGlobalMobileHeader(false);
  }, []);

  const value = useMemo(
    () => ({
      fullscreenOverlay,
      setFullscreenOverlay,
      headerTitleOverride,
      setHeaderTitleOverride,
      headerBackOverride,
      setHeaderBackOverride,
      headerRightAction,
      setHeaderRightAction,
      hideGlobalMobileHeader,
      setHideGlobalMobileHeader,
      resetMobileHeader,
    }),
    [
      fullscreenOverlay,
      headerTitleOverride,
      headerBackOverride,
      headerRightAction,
      hideGlobalMobileHeader,
      resetMobileHeader,
    ],
  );

  return <MobileUIContext.Provider value={value}>{children}</MobileUIContext.Provider>;
};

export function useMobileUI(): MobileUIContextValue {
  const ctx = useContext(MobileUIContext);
  if (!ctx) {
    return {
      fullscreenOverlay: false,
      setFullscreenOverlay: () => {},
      headerTitleOverride: null,
      setHeaderTitleOverride: () => {},
      headerBackOverride: null,
      setHeaderBackOverride: () => {},
      headerRightAction: null,
      setHeaderRightAction: () => {},
      hideGlobalMobileHeader: false,
      setHideGlobalMobileHeader: () => {},
      resetMobileHeader: () => {},
    };
  }
  return ctx;
}

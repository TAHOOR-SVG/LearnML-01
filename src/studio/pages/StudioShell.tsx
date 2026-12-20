import React from 'react';
import { Outlet } from 'react-router-dom';
import { StudioProvider } from '../hooks/StudioContext';

/**
 * Shared route shell keeping StudioProvider state persistent across all /studio/*
 * routes while keeping the ML Studio bundle lazy-loaded away from other routes.
 */
export const StudioShell: React.FC = () => (
  <StudioProvider>
    <Outlet />
  </StudioProvider>
);

import React from 'react';
import { BrandIcon } from '../brand/BrandIcon';

interface LogoProps {
  className?: string;
}

/**
 * Legacy-compatible export redirecting cleanly to the official Bitty BrandIcon.
 */
export const LearnMLLogo: React.FC<LogoProps> = ({ className = 'w-7 h-7' }) => (
  <BrandIcon className={className} size={30} />
);

import React, { useState } from 'react';
import { BRAND_CONFIG } from './BrandConfig';
import { BittyMascot } from './BittyMascot';

export interface LearnbitLogoProps {
  variant?: 'full' | 'horizontal' | 'wordmark';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const RASTER_HEIGHT: Record<NonNullable<LearnbitLogoProps['size']>, string> = {
  xs: 'h-7',
  sm: 'h-9',
  md: 'h-11',
  lg: 'h-16',
  xl: 'h-24',
};

const ICON_SIZE: Record<NonNullable<LearnbitLogoProps['size']>, number> = {
  xs: 26,
  sm: 32,
  md: 40,
  lg: 54,
  xl: 76,
};

export const LearnbitLogo: React.FC<LearnbitLogoProps> = ({
  variant = 'horizontal',
  size = 'sm',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  const renderVectorFallback = () => (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <BittyMascot expression="winking" size={ICON_SIZE[size]} />
      <span className="font-extrabold tracking-[-0.03em] text-[#141329] leading-none flex items-center">
        learn<span className="text-[#6842FA]">bit</span>
      </span>
    </span>
  );

  if (imgError || variant === 'wordmark') {
    return renderVectorFallback();
  }

  if (variant === 'full') {
    return (
      <img
        src={BRAND_CONFIG.assets.logoFull}
        alt={`${BRAND_CONFIG.name} — ${BRAND_CONFIG.tagline}`}
        className={`w-auto object-contain select-none ${RASTER_HEIGHT[size]} ${className}`}
        draggable={false}
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <img
      src={BRAND_CONFIG.assets.logoHorizontal}
      alt={BRAND_CONFIG.name}
      className={`w-auto object-contain select-none ${RASTER_HEIGHT[size]} ${className}`}
      draggable={false}
      onError={() => setImgError(true)}
    />
  );
};


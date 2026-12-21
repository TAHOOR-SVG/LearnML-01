import React from 'react';
import { BittyMascot, type BittyAnimation, type BittyExpression } from './BittyMascot';

export interface BrandIconProps {
  size?: number;
  expression?: BittyExpression;
  animation?: BittyAnimation;
  framed?: boolean;
  className?: string;
  label?: string;
}

export const BrandIcon: React.FC<BrandIconProps> = ({
  size = 32,
  expression = 'winking',
  animation = 'none',
  framed = false,
  className = '',
  label,
}) => {
  if (!framed) {
    return (
      <BittyMascot
        expression={expression}
        animation={animation}
        size={size}
        className={className}
        label={label}
      />
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-[14px] bg-[#FCFAF6] border border-[#E4E0F0] p-1.5 shadow-xs shrink-0 ${className}`}
      style={{ width: size + 12, height: size + 12 }}
    >
      <BittyMascot
        expression={expression}
        animation={animation}
        size={size}
        label={label}
      />
    </span>
  );
};

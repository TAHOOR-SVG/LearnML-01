import React from 'react';

interface LogoProps {
  className?: string;
}

export const LearnMLLogo: React.FC<LogoProps> = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      width="36"
      height="36"
      rx="9"
      className="fill-[#2563EB]"
    />
    <path
      d="M10 11L18 18M10 25L18 18M18 18L26 13M18 18L26 23"
      stroke="white"
      strokeOpacity="0.55"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    <circle cx="10" cy="11" r="2.75" fill="white" />
    <circle cx="10" cy="25" r="2.75" fill="white" />
    <circle cx="18" cy="18" r="3.25" fill="#0D9488" stroke="white" strokeWidth="1.5" />
    <circle cx="26" cy="13" r="2.5" fill="white" />
    <circle cx="26" cy="23" r="2.5" fill="white" />
  </svg>
);

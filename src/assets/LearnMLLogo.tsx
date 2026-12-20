import React from 'react';

interface LogoProps {
  className?: string;
}

export const LearnMLLogo: React.FC<LogoProps> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M16 8.2C13.6 6.7 10.2 6.2 6.2 6.5C5.2 6.6 4.5 7.4 4.5 8.4V23.2C4.5 24.3 5.4 25.1 6.5 25C10.4 24.7 13.6 25.2 16 26.7M16 8.2C18.4 6.7 21.8 6.2 25.8 6.5C26.8 6.6 27.5 7.4 27.5 8.4V23.2C27.5 24.3 26.6 25.1 25.5 25C21.6 24.7 18.4 25.2 16 26.7M16 8.2V26.7"
      stroke="#086B57"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M8.5 11.5H12.5M8.5 15.5H12.5M19.5 11.5H23.5M19.5 15.5H23.5"
      stroke="#086B57"
      strokeWidth="1.65"
      strokeLinecap="round"
      opacity="0.7"
    />
  </svg>
);

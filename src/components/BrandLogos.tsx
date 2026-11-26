import React from 'react';

export const BatonLogo: React.FC<{ variant?: 'dark' | 'light'; compact?: boolean }> = ({
  variant = 'dark',
  compact = false,
}) => {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#0B3B70]';
  const strokeColor = variant === 'light' ? '#FFFFFF' : '#0B3B70';
  const sizeClass = compact ? 'text-lg' : 'text-[22px]';
  const iconSize = compact ? 18 : 21;

  return (
    <div className={`inline-flex items-center font-extrabold tracking-[0.09em] select-none ${sizeClass} ${textColor}`}>
      <span>BAT</span>
      <span className="relative inline-flex items-center justify-center mx-[1px]">
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 28 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle
            cx="14"
            cy="14"
            r="10.2"
            stroke={strokeColor}
            strokeWidth="3.2"
          />
          <path
            d="M9.5 14.3L12.7 17.5L19.4 10.6"
            stroke="#D9232E"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span>N</span>
    </div>
  );
};

export const FaithAndHopeBadge: React.FC<{ variant?: 'dark' | 'light'; size?: 'sm' | 'md' }> = ({
  variant = 'dark',
  size = 'md',
}) => {
  const titleColor = variant === 'light' ? 'text-white' : 'text-[#0B3B70]';
  const subColor = variant === 'light' ? 'text-blue-200' : 'text-slate-500';
  const markSize = size === 'sm' ? 24 : 32;

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path d="M20 3L37 20L20 37L3 20L20 3Z" fill="#0B3B70" />
        <path d="M20 3L3 20L12.5 29.5L22 20L12.5 10.5L20 3Z" fill="#D9232E" />
        <path d="M20 12L28 20L20 28L12 20L20 12Z" fill="#FFFFFF" fillOpacity="0.92" />
        <path d="M20 15.5L24.5 20L20 24.5L15.5 20L20 15.5Z" fill="#0B3B70" />
      </svg>
      <div className="leading-none">
        <div className={`font-extrabold tracking-wide ${size === 'sm' ? 'text-xs' : 'text-sm'} ${titleColor}`}>
          FAITH &amp; HOPE
        </div>
        <div
          className={`font-semibold tracking-[0.06em] mt-0.5 ${
            size === 'sm' ? 'text-[8px]' : 'text-[9px]'
          } ${subColor}`}
        >
          IMAGINATION + CREATIVITY = INNOVATION
        </div>
      </div>
    </div>
  );
};

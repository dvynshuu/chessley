import React from 'react';

interface ChessleyLogoProps {
  size?: number;
  withWordmark?: boolean;
}

export const ChessleyLogo: React.FC<ChessleyLogoProps> = ({
  size = 34,
  withWordmark = false,
}) => {
  return (
    <div
      className="chessley-logo-container"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: withWordmark ? Math.max(8, Math.round(size * 0.28)) : 0,
        userSelect: 'none',
      }}
    >
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: `${Math.max(6, Math.round(size * 0.22))}px`,
          backgroundColor: '#81b64c',
          boxShadow: `0 ${Math.max(2, Math.round(size * 0.08))}px 0 #45753c`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <svg
          viewBox="0 0 36 36"
          width={Math.round(size * 0.72)}
          height={Math.round(size * 0.72)}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M18 6.5a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4Zm-3.6 9.6c-1.1 0-1.9.9-1.6 1.9l.8 2.4c-1.8 2-3 4.6-3.3 7.6h15.4c-.3-3-1.5-5.6-3.3-7.6l.8-2.4c.3-1-.5-1.9-1.6-1.9h-7.2Zm-5.4 13.4c-.8 0-1.5.7-1.5 1.5v1.5h21V31c0-.8-.7-1.5-1.5-1.5H9Z"
            fill="#ffffff"
          />
        </svg>
      </div>

      {withWordmark && (
        <span
          className="chessley-wordmark"
          style={{
            fontSize: `${Math.max(16, Math.round(size * 0.52))}px`,
            fontWeight: 800,
            color: '#ffffff',
            letterSpacing: '-0.4px',
            fontFamily: "'Montserrat', 'Inter', sans-serif",
            lineHeight: 1.05,
          }}
        >
          Chessley
        </span>
      )}
    </div>
  );
};

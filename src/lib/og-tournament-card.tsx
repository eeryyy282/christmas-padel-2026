import { ImageResponse } from 'next/og';
import { id as copy } from '@/i18n/id';

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
} as const;

export function renderTournamentOgImage(): ImageResponse {
  const { ogCard } = copy.meta;
  const infoTextStyle = {
    display: 'flex',
    color: '#FAF8F5',
    fontSize: 18,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  } as const;
  const separatorStyle = {
    display: 'flex',
    width: 1,
    height: 24,
    backgroundColor: '#2A6B5B',
  } as const;

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: '#0D2E26',
        position: 'relative',
        overflow: 'hidden',
        padding: '54px 60px 42px 60px',
        fontFamily: 'sans-serif',
      }}
    >
      {/* Top Champagne Gold broadcast framing rule */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 1200,
          height: 8,
          display: 'flex',
          backgroundColor: '#F5C451',
        }}
      />

      {/* Subtle architectural court-line backdrop */}
      <svg
        width="1200"
        height="630"
        viewBox="0 0 1200 630"
        fill="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
        }}
      >
        <line x1="60" y1="0" x2="60" y2="630" stroke="rgba(245, 196, 81, 0.06)" strokeWidth="1" />
        <line
          x1="1140"
          y1="0"
          x2="1140"
          y2="630"
          stroke="rgba(245, 196, 81, 0.06)"
          strokeWidth="1"
        />
        <line
          x1="0"
          y1="140"
          x2="1200"
          y2="140"
          stroke="rgba(255, 255, 255, 0.04)"
          strokeWidth="1"
        />
        <line
          x1="0"
          y1="430"
          x2="1200"
          y2="430"
          stroke="rgba(255, 255, 255, 0.04)"
          strokeWidth="1"
        />
      </svg>

      {/* Right-side isometric architectural padel court & Champagne Gold ball arc */}
      <svg
        width="440"
        height="230"
        viewBox="0 0 420 220"
        fill="none"
        style={{
          position: 'absolute',
          right: 24,
          top: 46,
        }}
      >
        {/* Low-opacity geometric 4-point winter stars (<= 18% opacity) */}
        <path
          d="M 56 26 L 58.2 31.8 L 64 34 L 58.2 36.2 L 56 42 L 53.8 36.2 L 48 34 L 53.8 31.8 Z"
          fill="rgba(245, 196, 81, 0.18)"
        />
        <path
          d="M 356 22 L 357.8 26.8 L 362.5 28.5 L 357.8 30.2 L 356 35 L 354.2 30.2 L 349.5 28.5 L 354.2 26.8 Z"
          fill="rgba(245, 196, 81, 0.16)"
        />
        <path
          d="M 392 48 L 393.2 51.2 L 396.5 52.5 L 393.2 53.8 L 392 57 L 390.8 53.8 L 387.5 52.5 L 390.8 51.2 Z"
          fill="rgba(255, 255, 255, 0.15)"
        />

        {/* Isometric Deep Pine Emerald court floor */}
        <polygon
          points="42,148 182,42 384,96 244,204"
          fill="#154036"
          stroke="#1F5447"
          strokeWidth="1.5"
        />
        <polygon
          points="42,148 182,42 384,96 244,204"
          fill="none"
          stroke="rgba(255, 255, 255, 0.24)"
          strokeWidth="1.25"
        />

        {/* Back left panoramic glass wall */}
        <polygon
          points="42,148 42,106 182,14 182,42"
          fill="rgba(255, 255, 255, 0.045)"
          stroke="rgba(255, 255, 255, 0.22)"
          strokeWidth="1.25"
        />
        <line x1="88" y1="118" x2="88" y2="76" stroke="rgba(255, 255, 255, 0.14)" strokeWidth="1" />
        <line
          x1="136"
          y1="80"
          x2="136"
          y2="44"
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth="1"
        />

        {/* Far side glass & mesh wall */}
        <polygon
          points="182,42 182,14 384,68 384,96"
          fill="rgba(255, 255, 255, 0.035)"
          stroke="rgba(255, 255, 255, 0.2)"
          strokeWidth="1.25"
        />
        <line
          x1="232"
          y1="55"
          x2="232"
          y2="27"
          stroke="rgba(255, 255, 255, 0.13)"
          strokeWidth="1"
        />
        <line
          x1="283"
          y1="69"
          x2="283"
          y2="41"
          stroke="rgba(255, 255, 255, 0.13)"
          strokeWidth="1"
        />
        <line
          x1="334"
          y1="83"
          x2="334"
          y2="55"
          stroke="rgba(255, 255, 255, 0.13)"
          strokeWidth="1"
        />

        {/* Inner court service lines */}
        <line
          x1="84"
          y1="159"
          x2="224"
          y2="53"
          stroke="rgba(250, 248, 245, 0.55)"
          strokeWidth="1.35"
        />
        <line
          x1="202"
          y1="192"
          x2="342"
          y2="85"
          stroke="rgba(250, 248, 245, 0.55)"
          strokeWidth="1.35"
        />
        <line
          x1="154"
          y1="106"
          x2="272"
          y2="138"
          stroke="rgba(250, 248, 245, 0.55)"
          strokeWidth="1.35"
        />

        {/* Net structure at court midpoint */}
        <polygon
          points="143,176 143,154 283,48 283,69"
          fill="rgba(245, 196, 81, 0.1)"
          stroke="rgba(255, 255, 255, 0.55)"
          strokeWidth="1.5"
        />
        <line x1="143" y1="154" x2="283" y2="48" stroke="#FAF8F5" strokeWidth="2" />
        <line
          x1="171"
          y1="155"
          x2="171"
          y2="133"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth="1"
        />
        <line
          x1="199"
          y1="133"
          x2="199"
          y2="112"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth="1"
        />
        <line
          x1="227"
          y1="112"
          x2="227"
          y2="91"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth="1"
        />
        <line
          x1="255"
          y1="91"
          x2="255"
          y2="69"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth="1"
        />

        {/* Near right glass corner accents */}
        <polyline
          points="384,96 384,68 352,92"
          stroke="rgba(255, 255, 255, 0.28)"
          strokeWidth="1.25"
        />
        <polyline
          points="244,204 244,178 278,152"
          stroke="rgba(255, 255, 255, 0.24)"
          strokeWidth="1.25"
        />

        {/* Champagne Gold padel ball trajectory arc & landing accent */}
        <circle cx="104" cy="118" r="3.2" fill="rgba(250, 248, 245, 0.78)" />
        <path
          d="M 104 118 C 156 36, 236 32, 294 116"
          stroke="rgba(245, 196, 81, 0.88)"
          strokeWidth="2.4"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />
        <ellipse
          cx="294"
          cy="118"
          rx="11"
          ry="6"
          fill="rgba(245, 196, 81, 0.14)"
          stroke="rgba(245, 196, 81, 0.6)"
          strokeWidth="1.2"
        />
        <circle cx="294" cy="114" r="6.5" fill="#F5C451" />
        <circle cx="292.2" cy="112.2" r="2" fill="rgba(255, 255, 255, 0.5)" />
      </svg>

      {/* Top bar: Category pill + subtle official scoreboard label */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 18,
          position: 'relative',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            backgroundColor: '#BE123C',
            color: '#FFFFFF',
            borderRadius: 6,
            padding: '9px 18px',
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: '0.08em',
          }}
        >
          {ogCard.categoryBadge}
        </div>
        <div
          style={{
            display: 'flex',
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: '#F5C451',
          }}
        />
        <div
          style={{
            display: 'flex',
            color: '#D6D3D1',
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: '0.14em',
          }}
        >
          {ogCard.eyebrow}
        </div>
      </div>

      {/* Main Typography */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          maxWidth: 690,
          position: 'relative',
        }}
      >
        <div
          style={{
            display: 'flex',
            color: '#FFFFFF',
            fontSize: 54,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: '-0.02em',
          }}
        >
          {ogCard.titleLine1}
        </div>
        <div
          style={{
            display: 'flex',
            color: '#F5C451',
            fontSize: 50,
            fontWeight: 700,
            lineHeight: 1.1,
            letterSpacing: '-0.02em',
          }}
        >
          {ogCard.titleLine2}
        </div>
      </div>

      {/* Bottom Elevated Info Strip & Subtle Credit */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          width: '100%',
          position: 'relative',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            backgroundColor: '#154036',
            border: '1px solid #1F5447',
            borderRadius: 10,
            padding: '22px 28px 22px 34px',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: 6,
              display: 'flex',
              backgroundColor: '#F5C451',
            }}
          />
          <div style={infoTextStyle}>{ogCard.dateLabel}</div>
          <div style={separatorStyle} />
          <div style={infoTextStyle}>{ogCard.timeLabel}</div>
          <div style={separatorStyle} />
          <div style={infoTextStyle}>{ogCard.venueLabel}</div>
          <div style={separatorStyle} />
          <div style={infoTextStyle}>{ogCard.formatLabel}</div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'flex-end',
            alignItems: 'center',
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              color: '#A8B8B2',
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: '0.04em',
            }}
          >
            {ogCard.credit}
          </div>
        </div>
      </div>
    </div>,
    {
      ...OG_IMAGE_SIZE,
    },
  );
}

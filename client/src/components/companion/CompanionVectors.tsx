import type { AIVibe } from '../../types/models';

export function CompanionVectorScene({ vibe }: { vibe: AIVibe }) {
  if (vibe === 'GYMER_BRO') {
    return (
      <svg
        viewBox="0 0 320 220"
        className="h-full w-full select-none overflow-visible"
        fill="none"
        aria-label="Athletic Coach Editorial Line-Art"
      >
        <defs>
          <radialGradient id="gymAmbient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="gymFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--accent-secondary)" stopOpacity="0.48" />
            <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.22" />
          </linearGradient>
          <linearGradient id="sheenCone" x1="100%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent-secondary)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Ground Horizon Line */}
        <line
          x1="36"
          y1="186"
          x2="284"
          y2="186"
          stroke="var(--border-strong)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Ambient Halo */}
        <circle data-halo cx="160" cy="102" r="76" fill="url(#gymAmbient)" />

        {/* Reflected Sheen from Minimalist Dumbbell */}
        <path
          data-screen-glow
          d="M242 152 L166 102 L192 86 L262 146 Z"
          fill="url(#sheenCone)"
        />

        {/* Minimalist Studio Dumbbell (Line-Art + Pastel Fill) */}
        <g data-prop-right transform="translate(226, 152) rotate(-12)">
          <rect
            x="10"
            y="11"
            width="36"
            height="5"
            rx="2.5"
            fill="var(--surface-elevated)"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
          <rect
            x="2"
            y="3"
            width="10"
            height="21"
            rx="4"
            fill="url(#gymFill)"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
          <rect
            x="44"
            y="3"
            width="10"
            height="21"
            rx="4"
            fill="url(#gymFill)"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
        </g>

        {/* Glass Hydration Flask (Left) */}
        <g data-prop-left transform="translate(48, 130)">
          <rect
            x="6"
            y="0"
            width="12"
            height="7"
            rx="3"
            fill="var(--surface-elevated)"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
          <rect
            x="2"
            y="7"
            width="20"
            height="48"
            rx="8"
            fill="var(--accent-soft)"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
          <line
            x1="8"
            y1="16"
            x2="8"
            y2="46"
            stroke="var(--accent-primary)"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeOpacity="0.65"
          />
        </g>

        {/* Character Editorial Line-Art */}
        <g data-character-body>
          {/* Athleisure Silhouette */}
          <path
            d="M112 184 C114 136 128 118 160 118 C192 118 206 136 208 184"
            fill="url(#gymFill)"
            stroke="var(--text-primary)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M142 119 L160 135 L178 119"
            stroke="var(--text-primary)"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Neck & Head */}
          <path
            d="M152 106 L152 118 M168 106 L168 118"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <g data-character-head>
            <rect
              x="134"
              y="48"
              width="52"
              height="58"
              rx="24"
              fill="var(--surface-elevated)"
              stroke="var(--text-primary)"
              strokeWidth="1.5"
            />
            {/* Minimalist Hairline + Athletic Band */}
            <path
              d="M134 68 C136 46 150 40 164 40 C176 40 186 48 186 64"
              stroke="var(--text-primary)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <rect
              x="134"
              y="56"
              width="52"
              height="6"
              rx="3"
              fill="var(--accent-primary)"
              fillOpacity="0.85"
            />
            {/* Calm Focused Expression */}
            <circle cx="149" cy="76" r="2" fill="var(--text-primary)" />
            <circle cx="171" cy="76" r="2" fill="var(--text-primary)" />
            <path
              d="M153 89 Q160 93 167 89"
              stroke="var(--text-primary)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Minimalist Studio Console */}
        <g transform="translate(106, 162)">
          <rect
            x="0"
            y="8"
            width="108"
            height="16"
            rx="8"
            fill="var(--surface-elevated)"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
          <line
            x1="22"
            y1="16"
            x2="86"
            y2="16"
            stroke="var(--accent-primary)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>

        {/* Left & Right Hands */}
        <g data-hand-left>
          <circle
            cx="130"
            cy="163"
            r="7.5"
            fill="var(--surface-elevated)"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
        </g>
        <g data-hand-right>
          <circle
            cx="190"
            cy="163"
            r="7.5"
            fill="var(--surface-elevated)"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 220"
      className="h-full w-full select-none overflow-visible"
      fill="none"
      aria-label="IT Coder Editorial Line-Art"
    >
      <defs>
        <radialGradient id="coderAmbient" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="coderFill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--accent-secondary)" stopOpacity="0.45" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id="laptopLightCone" x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--accent-secondary)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Studio Desk Horizon */}
      <line
        x1="34"
        y1="186"
        x2="286"
        y2="186"
        stroke="var(--border-strong)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Ambient Breathing Halo */}
      <circle data-halo cx="160" cy="102" r="76" fill="url(#coderAmbient)" />

      {/* Ceramic Pour-Over Cup */}
      <g data-prop-left transform="translate(46, 152)">
        <rect
          x="0"
          y="6"
          width="22"
          height="24"
          rx="6"
          fill="var(--surface-elevated)"
          stroke="var(--text-primary)"
          strokeWidth="1.4"
        />
        <path
          d="M22 12 C28 12 28 23 22 23"
          stroke="var(--text-primary)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M7 2 C7 -2 9 -3 8 -6 M14 2 C14 -2 16 -3 15 -6"
          stroke="var(--accent-primary)"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.6"
        />
      </g>

      {/* Character Editorial Line-Art */}
      <g data-character-body>
        <path
          d="M112 184 C114 138 128 120 160 120 C192 120 206 138 208 184"
          fill="url(#coderFill)"
          stroke="var(--text-primary)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M144 121 Q160 132 176 121"
          stroke="var(--text-primary)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />

        {/* Neck & Head */}
        <path
          d="M152 106 L152 120 M168 106 L168 120"
          stroke="var(--text-primary)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <g data-character-head>
          <rect
            x="134"
            y="48"
            width="52"
            height="58"
            rx="24"
            fill="var(--surface-elevated)"
            stroke="var(--text-primary)"
            strokeWidth="1.5"
          />

          {/* Studio Headphones (Refined Line-Art) */}
          <path
            d="M126 74 C126 42 142 33 160 33 C178 33 194 42 194 74"
            stroke="var(--text-primary)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect
            x="121"
            y="64"
            width="9"
            height="22"
            rx="4.5"
            fill="var(--accent-primary)"
            fillOpacity="0.85"
            stroke="var(--text-primary)"
            strokeWidth="1.3"
          />
          <rect
            x="190"
            y="64"
            width="9"
            height="22"
            rx="4.5"
            fill="var(--accent-primary)"
            fillOpacity="0.85"
            stroke="var(--text-primary)"
            strokeWidth="1.3"
          />

          {/* Thin Rim Glasses & Calm Eyes */}
          <rect
            x="140"
            y="70"
            width="16"
            height="11"
            rx="4"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
          <rect
            x="164"
            y="70"
            width="16"
            height="11"
            rx="4"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
          <line
            x1="156"
            y1="75"
            x2="164"
            y2="75"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
          />
          <circle cx="148" cy="75.5" r="1.7" fill="var(--text-primary)" />
          <circle cx="172" cy="75.5" r="1.7" fill="var(--text-primary)" />
          <path
            d="M155 89 Q160 92.5 165 89"
            stroke="var(--text-primary)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      </g>

      {/* Soft Screen Light Cone Reflecting on Character */}
      <path
        data-screen-glow
        d="M104 134 L124 72 L196 72 L216 134 Z"
        fill="url(#laptopLightCone)"
      />

      {/* Thin Aluminum Laptop */}
      <g transform="translate(94, 134)">
        <rect
          x="10"
          y="0"
          width="112"
          height="46"
          rx="8"
          fill="var(--surface-elevated)"
          stroke="var(--text-primary)"
          strokeWidth="1.5"
        />
        <circle
          cx="66"
          cy="23"
          r="4"
          fill="var(--accent-primary)"
          fillOpacity="0.55"
        />
        <path
          d="M0 46 L132 46 L138 52 L-6 52 Z"
          fill="var(--accent-soft)"
          stroke="var(--text-primary)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </g>

      {/* Typing Hands */}
      <g data-hand-left>
        <circle
          cx="132"
          cy="176"
          r="7"
          fill="var(--surface-elevated)"
          stroke="var(--text-primary)"
          strokeWidth="1.4"
        />
      </g>
      <g data-hand-right>
        <circle
          cx="188"
          cy="176"
          r="7"
          fill="var(--surface-elevated)"
          stroke="var(--text-primary)"
          strokeWidth="1.4"
        />
      </g>
    </svg>
  );
}

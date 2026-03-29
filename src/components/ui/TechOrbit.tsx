import React from 'react';

const icons = {
  react: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-8 h-8">
      <circle cx="12" cy="12" r="2.5" fill="#61DAFB"/>
      <ellipse cx="12" cy="12" rx="10" ry="4" stroke="#61DAFB" strokeWidth="1.5" fill="none"/>
      <ellipse cx="12" cy="12" rx="10" ry="4" stroke="#61DAFB" strokeWidth="1.5" fill="none" transform="rotate(60 12 12)"/>
      <ellipse cx="12" cy="12" rx="10" ry="4" stroke="#61DAFB" strokeWidth="1.5" fill="none" transform="rotate(120 12 12)"/>
    </svg>
  ),
  python: (
    <svg viewBox="0 0 128 128" className="w-8 h-8">
      <path fill="#3776AB" d="M64.6 15c-15.6 0-16.1 6.8-16.1 6.8l-.1 16.5h32.7v2.3H46.8s-22.1-1-22.1 21.6 21 22.1 21 22.1h7V69.7s-.3-9.9 10.3-9.9h22s9.2-.5 9.2-9V31s1.3-16-19.6-16zm-5.4 11.2c2.1 0 3.8 1.7 3.8 3.8s-1.7 3.8-3.8 3.8-3.8-1.7-3.8-3.8 1.7-3.8 3.8-3.8z"/>
      <path fill="#FFD43B" d="M63.8 112.5c15.6 0 16.1-6.8 16.1-6.8l.1-16.5H47.3v-2.3h34.3s22.1 1 22.1-21.6-21-22.1-21-22.1h-7v14.6s.3 9.9-10.3 9.9H43.4s-9.2.5-9.2 9v19.8s-1.3 16 19.6 16zm5.4-11.2c-2.1 0-3.8-1.7-3.8-3.8s1.7-3.8 3.8-3.8 3.8 1.7 3.8 3.8-1.7 3.8-3.8 3.8z"/>
    </svg>
  ),
  firebase: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-8 h-8">
      <path d="M4.09 18.23l2.88-16.7c.18-1 .18-1.12.9-.84l4.24 2.22-8.02 15.32z" fill="#FFA000"/>
      <path d="M11.66 4.38L15.3 10.7l2.84-2.92c.54-.53.77-.5.77.27l1 10.18-8.25-13.85z" fill="#F57C00"/>
      <path d="M4.09 18.23l7.63 4.24c1.1.58 1.4.58 2.5 0l5.69-3.15-5.94-11.16c0-.28 0-1.1-.9-.83-.44.13-5.28 9.9-9 10.9zm1.3-.92L11.5 5.25z" fill="#FFCA28"/>
    </svg>
  ),
  fastapi: (
    <svg viewBox="0 0 48 48" fill="none" className="w-8 h-8" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="22" fill="#009688"/>
      <path d="M22 6L11 26h11v16l15-20H26V6z" fill="#fff"/>
    </svg>
  ),
  vite: (
    <svg viewBox="0 0 410 404" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-8 h-8">
      <path d="M399.641 49.387c-1.393-4.225-5.275-7.143-9.596-7.21l-380.057-5.981c-5.594-.088-9.846 4.887-8.88 10.38l68.79 391.895c1.47 8.37 9.8 13.568 17.697 11.028l112.576-36.234c2.81-1.285 5.92-.813 8.322 1.258l73.342 63.473c5.445 4.713 13.882 2.536 16.494-4.256l101.312-263.84z" fill="url(#a)"/>
      <path d="M298.536 70.925L208.575 233.91l-75.908-96.16c-3.189-4.04-9.352-3.87-12.302.34L7.545 299.309c-3.593 5.126.965 12.016 7.042 10.643l108.675-24.524c5.051-1.14 10.16.892 12.784 5.084l46.22 73.864c2.972 4.748 9.944 4.81 13.004.114l117.75-180.59-14.484-113.82c-.8-6.287-9.513-8.082-13.6-3.59z" fill="url(#b)"/>
      <defs>
        <linearGradient id="a" x1="6.068" y1="20.354" x2="284.093" y2="442.22" gradientUnits="userSpaceOnUse"><stop stopColor="#41D1FF"/><stop offset="1" stopColor="#BD34FE"/></linearGradient>
        <linearGradient id="b" x1="316.3" y1="67.781" x2="167.925" y2="389.261" gradientUnits="userSpaceOnUse"><stop stopColor="#FFEA83"/><stop offset=".083" stopColor="#FFDD35"/><stop offset="1" stopColor="#FFA800"/></linearGradient>
      </defs>
    </svg>
  ),
  gemini: (
    <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2C12 7.52285 7.52285 12 2 12C7.52285 12 12 16.4772 12 22C12 16.4772 16.4772 12 22 12C16.4772 12 12 7.52285 12 2Z" fill="url(#geminiGrad)" />
      <path d="M19.5 3C19.5 5.48528 17.4853 7.5 15 7.5C17.4853 7.5 19.5 9.51472 19.5 12C19.5 9.51472 21.5147 7.5 24 7.5C21.5147 7.5 19.5 5.48528 19.5 3Z" fill="url(#geminiGrad)" />
      <defs>
        <linearGradient id="geminiGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4285F4"/>
          <stop offset="0.5" stopColor="#9B72CB"/>
          <stop offset="1" stopColor="#D96570"/>
        </linearGradient>
      </defs>
    </svg>
  )
};

const cards = [
  { name: 'Gemini', angle: 0, delay: 0, duration: 3.0, icon: icons.gemini },
  { name: 'React', angle: 60, delay: 0.5, duration: 3.4, icon: icons.react },
  { name: 'FastAPI', angle: 120, delay: 1.0, duration: 2.8, icon: icons.fastapi },
  { name: 'Firebase', angle: 180, delay: 1.5, duration: 3.2, icon: icons.firebase },
  { name: 'Python', angle: 240, delay: 2.0, duration: 3.6, icon: icons.python },
  { name: 'Vite', angle: 300, delay: 2.5, duration: 2.9, icon: icons.vite },
];

export function TechOrbit() {
  return (
    <>
      <style>{`
        @keyframes techFloat {
          0%   { transform: translateY(0px); }
          100% { transform: translateY(-10px); }
        }
      `}</style>
      
      <div className="relative w-full aspect-square max-w-[520px] mx-auto">
        {/* Orbit circle */}
        <div className="absolute inset-0 rounded-full border-2 border-dashed border-ink/15" />

        {/* Connecting Lines */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" xmlns="http://www.w3.org/2000/svg">
          {cards.map((card, i) => {
            const rad = (card.angle - 90) * (Math.PI / 180); // -90 so 0 starts at top
            const cx = 50 + 42 * Math.cos(rad);
            const cy = 50 + 42 * Math.sin(rad);

            return (
              <line
                key={i}
                x1={`${cx}%`} y1={`${cy}%`}
                x2="50%" y2="50%"
                stroke="#1A1814" strokeOpacity="0.08" strokeWidth="1" strokeDasharray="4 4"
              />
            );
          })}
        </svg>

        {/* Laptop center */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <svg width="220" height="160" viewBox="0 0 220 160">
            {/* Screen/lid */}
            <rect x="20" y="8" width="180" height="110" rx="8" fill="#1A1814"/>
            {/* Screen interior */}
            <rect x="28" y="16" width="164" height="94" rx="4" fill="#F0EDE8"/>
            {/* Mini navbar bar inside screen */}
            <rect x="28" y="16" width="164" height="12" rx="4" fill="#2D2B27"/>
            {/* Mini AO logo dot */}
            <rect x="34" y="19" width="12" height="6" rx="1" fill="#E8520A"/>
            {/* Content lines */}
            <rect x="40" y="38" width="80" height="6" rx="2" fill="#1A1814" opacity="0.6"/>
            <rect x="40" y="52" width="60" height="4" rx="2" fill="#E8520A" opacity="0.7"/>
            <rect x="40" y="64" width="100" height="4" rx="2" fill="#1A1814" opacity="0.25"/>
            <rect x="40" y="74" width="70" height="4" rx="2" fill="#1A1814" opacity="0.25"/>
            {/* CTA button in screen */}
            <rect x="40" y="88" width="48" height="14" rx="3" fill="#E8520A"/>
            {/* Base/keyboard */}
            <rect x="10" y="118" width="200" height="14" rx="4" fill="#2D2B27"/>
            {/* Trackpad */}
            <rect x="80" y="120" width="60" height="8" rx="3" fill="#3D3B37"/>
            {/* Bottom foot */}
            <rect x="0" y="130" width="220" height="6" rx="3" fill="#1A1814" opacity="0.4"/>
          </svg>
        </div>

        {/* Logo Cards */}
        {cards.map((card, i) => {
          const rad = (card.angle - 90) * (Math.PI / 180);
          const top = `calc(50% + ${42 * Math.sin(rad)}% - 28px)`;
          const left = `calc(50% + ${42 * Math.cos(rad)}% - 28px)`;
          
          return (
            <div 
              key={i}
              className="absolute w-14 h-14 rounded-2xl bg-surface border border-ink/10 shadow-sm shadow-ink/8 flex items-center justify-center group hover:scale-110 hover:border-accent/40 hover:shadow-accent/20 transition-all duration-300 z-10"
              style={{
                top,
                left,
                animation: `techFloat ${card.duration}s ease-in-out infinite alternate ${card.delay}s`
              }}
            >
              <div className="flex items-center justify-center">
                {card.icon}
              </div>
              
              {/* Tooltip */}
              <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap font-mono text-xs text-inkMuted pointer-events-none">
                {card.name}
              </div>
            </div>
          );
        })}

        {/* TinyFish card (center or specific position? User specified 6 cards, Gemini, React, FastAPI, Firebase, Python, Vite. The TinyFish badge was included in the prompt description but not assigned to the 6 positions.) */}
        {/* So TinyFish is excluded from the 6 orbit items given in the prompt, doing nothing for it for now unless requested. */}
      </div>
    </>
  );
}

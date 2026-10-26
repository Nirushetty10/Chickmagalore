/**
 * Illustrated misty-hills backdrop used when no licensed photograph is configured.
 * Set NEXT_PUBLIC_HERO_IMAGE_URL to a photo you have the rights to use and PageHero will show it instead.
 */
export function HeroArt() {
  return (
    <svg viewBox="0 0 1440 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F3B27F" />
          <stop offset="0.35" stopColor="#E9CDAA" />
          <stop offset="0.7" stopColor="#A9C2A8" />
          <stop offset="1" stopColor="#5E8F74" />
        </linearGradient>
        <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1440" height="560" fill="url(#sky)" />
      <circle cx="860" cy="215" r="34" fill="#FFF3D6" opacity="0.95" />
      <circle cx="860" cy="215" r="70" fill="#FFE2B0" opacity="0.35" />
      <path d="M0 330 C140 270 260 300 380 250 C520 190 640 260 760 230 C900 195 1040 270 1180 235 C1290 210 1370 250 1440 235 L1440 560 L0 560 Z" fill="#7FA98D" opacity="0.9" />
      <ellipse cx="420" cy="330" rx="520" ry="34" fill="url(#mist)" />
      <path d="M0 400 C120 350 240 380 380 340 C520 300 660 370 800 335 C960 295 1100 365 1240 330 C1330 308 1400 335 1440 325 L1440 560 L0 560 Z" fill="#3F7C5C" />
      <ellipse cx="1000" cy="385" rx="560" ry="30" fill="url(#mist)" />
      <path d="M0 470 C160 420 300 455 460 425 C620 395 760 450 920 420 C1080 392 1240 440 1440 410 L1440 560 L0 560 Z" fill="#1F5A40" />
      <path d="M0 520 C200 490 380 515 580 495 C800 475 1000 520 1220 497 C1320 487 1390 497 1440 492 L1440 560 L0 560 Z" fill="#0F3F2C" />
    </svg>
  );
}

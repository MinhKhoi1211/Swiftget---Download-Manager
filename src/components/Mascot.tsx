import React, { useEffect, useRef, useState } from "react";
import "../assets/mascot/mascot.css";

export type MascotMood = "zooming" | "completed" | "idle" | "error";

interface MascotProps {
  mood: MascotMood;
  speedLabel: string;
  className?: string;
}

const INTERACTIVE_TIPS = [
  { title: "Hey there!", subtitle: "Click + Add URL to start" },
  { title: "8-Segment Turbo", subtitle: "Parallel chunks ready" },
  { title: "Defender Shield", subtitle: "Scan files after download" },
  { title: "Disk Guard", subtitle: "Auto-warns on low space" },
  { title: "Browser Sync", subtitle: "Tracks Chrome & Edge" },
];

export const Mascot: React.FC<MascotProps> = ({ mood, speedLabel, className = "" }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [hopping, setHopping] = useState(false);
  const [tipIndex, setTipIndex] = useState<number | null>(null);
  const tipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.max(-2.6, Math.min(2.6, (e.clientX - cx) / 70));
      const dy = Math.max(-2.0, Math.min(2.0, (e.clientY - cy) / 70));
      setGaze({ x: dx, y: dy });
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  useEffect(() => {
    return () => {
      if (tipTimerRef.current) window.clearTimeout(tipTimerRef.current);
    };
  }, []);

  const handleInteract = () => {
    setHopping(true);
    setTimeout(() => setHopping(false), 550);

    setTipIndex((prev) => (prev === null ? 0 : (prev + 1) % INTERACTIVE_TIPS.length));
    if (tipTimerRef.current) window.clearTimeout(tipTimerRef.current);
    tipTimerRef.current = window.setTimeout(() => setTipIndex(null), 3500);
  };

  const pillContent = (() => {
    if (tipIndex !== null) {
      const tip = INTERACTIVE_TIPS[tipIndex];
      return {
        title: tip.title,
        subtitle: tip.subtitle,
        titleClass: "mascot-pill-title-completed",
        subtitleClass: "mascot-pill-subtitle-muted",
      };
    }
    switch (mood) {
      case "zooming":
        return {
          title: "Zooming!",
          subtitle: speedLabel || "0.0 MB/s",
          titleClass: "mascot-pill-title-default",
          subtitleClass: "mascot-pill-subtitle-muted",
        };
      case "completed":
        return {
          title: "All done!",
          subtitle: "Ready to open",
          titleClass: "mascot-pill-title-completed",
          subtitleClass: "mascot-pill-subtitle-muted",
        };
      case "error":
        return {
          title: "Retrying...",
          subtitle: "Check link",
          titleClass: "mascot-pill-title-error",
          subtitleClass: "mascot-pill-subtitle-muted",
        };
      case "idle":
      default:
        return {
          title: "Chilling...",
          subtitle: "Standing by",
          titleClass: "mascot-pill-title-default",
          subtitleClass: "mascot-pill-subtitle",
        };
    }
  })();

  const bodyAnimClass =
    mood === "zooming"
      ? "mascot-body-zooming"
      : mood === "completed"
        ? "mascot-body-completed"
        : mood === "error"
          ? "mascot-body-error"
          : "mascot-body-idle";

  return (
    <div
      ref={containerRef}
      role="button"
      tabIndex={0}
      onClick={handleInteract}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleInteract();
        }
      }}
      title="Click mascot for a quick tip"
      className={`relative flex items-end gap-2.5 pt-2 select-none cursor-pointer group focus:outline-none ${className}`}
      aria-label={`SwiftGet mascot: ${pillContent.title} ${pillContent.subtitle}`}
    >
      {/* Animated SwiftGet Mini Courier Mascot */}
      <div
        className={`relative w-[82px] h-[82px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${
          hopping ? "-translate-y-2 scale-110" : ""
        }`}
      >
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full overflow-visible mascot-svg-glow"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="sgMascotBody" cx="38%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="42%" stopColor="#E09F3E" />
              <stop offset="100%" stopColor="#C9872B" />
            </radialGradient>
            <linearGradient id="sgMascotSuit" x1="20%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="#3E6F7C" />
              <stop offset="55%" stopColor="#335C67" />
              <stop offset="100%" stopColor="#25454E" />
            </linearGradient>
            <linearGradient id="sgHeadband" x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#732023" />
              <stop offset="50%" stopColor="#540B0E" />
              <stop offset="100%" stopColor="#3B0608" />
            </linearGradient>
          </defs>

          {/* Ground Shadow */}
          <ellipse
            cx="50"
            cy="92"
            rx="22"
            ry="4.5"
            fill="#540B0E"
            opacity="0.22"
            className={mood === "zooming" ? "mascot-shadow-zooming" : ""}
          />

          {/* Main Animated Character Group */}
          <g className={bodyAnimClass}>
            {/* Feet */}
            <ellipse cx="41" cy="87" rx="5.5" ry="4" fill="#C9872B" />
            <ellipse cx="40.5" cy="86" rx="3.4" ry="1.9" fill="#E09F3E" />
            <ellipse cx="59" cy="87" rx="5.5" ry="4" fill="#C9872B" />
            <ellipse cx="58.5" cy="86" rx="3.4" ry="1.9" fill="#E09F3E" />

            {/* Left Arm */}
            <path
              d="M29 63 C22 65, 21 73, 26 75 C30 76, 32 71, 32 66 Z"
              fill="#E09F3E"
              stroke="#C9872B"
              strokeWidth="1"
            />

            {/* Right Arm (waves when zooming or completed) */}
            <g className={mood === "zooming" || mood === "completed" ? "mascot-arm-zooming" : ""}>
              {mood === "zooming" || mood === "completed" ? (
                <path
                  d="M70 63 C77 58, 82 52, 79 48 C76 45, 71 50, 68 58 Z"
                  fill="#E09F3E"
                  stroke="#C9872B"
                  strokeWidth="1"
                />
              ) : (
                <path
                  d="M71 63 C78 65, 79 73, 74 75 C70 76, 68 71, 68 66 Z"
                  fill="#E09F3E"
                  stroke="#C9872B"
                  strokeWidth="1"
                />
              )}
            </g>

            {/* Golden-Amber Capsule Body */}
            <rect x="29" y="25" width="42" height="58" rx="21" fill="url(#sgMascotBody)" />

            {/* Police Blue Lower Outfit */}
            <path
              d="M29 60 C29 60, 40 63, 50 63 C60 63, 71 60, 71 60 L71 64 C71 76, 61.6 84, 50 84 C38.4 84, 29 76, 29 64 Z"
              fill="url(#sgMascotSuit)"
            />
            <path
              d="M31 61 C41 63.5, 59 63.5, 69 61"
              stroke="#FFF3B0"
              strokeOpacity="0.35"
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            {/* Forehead Specular Highlight */}
            <ellipse
              cx="40"
              cy="36"
              rx="6.5"
              ry="3.2"
              transform="rotate(-24 40 36)"
              fill="#FFF3B0"
              opacity="0.55"
            />

            {/* Headphones (bob + pulse when zooming) */}
            <g className={mood === "zooming" ? "mascot-headphones-zooming" : ""}>
              <path
                d="M26 51 C26 22, 74 22, 74 51"
                stroke="url(#sgHeadband)"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <path
                d="M31 35 C38 24, 62 24, 69 35"
                stroke="#FFF3B0"
                strokeOpacity="0.28"
                strokeWidth="1.4"
                strokeLinecap="round"
              />

              {/* Left Ear Cup */}
              <rect x="20" y="42" width="10" height="19" rx="5" fill="#540B0E" />
              <rect
                x="22"
                y="45"
                width="4.5"
                height="13"
                rx="2.25"
                fill="#E09F3E"
                className={mood === "zooming" ? "mascot-earcup-zooming" : ""}
              />

              {/* Right Ear Cup */}
              <rect x="70" y="42" width="10" height="19" rx="5" fill="#540B0E" />
              <rect
                x="73.5"
                y="45"
                width="4.5"
                height="13"
                rx="2.25"
                fill="#E09F3E"
                className={mood === "zooming" ? "mascot-earcup-zooming" : ""}
              />
            </g>

            {/* Expressive Eyes by Mood (tracks cursor gently) */}
            <g style={{ transform: `translate(${gaze.x.toFixed(2)}px, ${gaze.y.toFixed(2)}px)` }}>
              {hopping ? (
                <>
                  <path
                    d="M38 48 Q41.5 43.5 45 48"
                    stroke="#540B0E"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  <circle cx="58.5" cy="47.5" r="2.7" fill="#540B0E" />
                  <circle cx="57.6" cy="46.4" r="0.95" fill="#FFF3B0" />
                </>
              ) : (
                <>
                  {mood === "zooming" && (
              <>
                <path
                  d="M38 48 Q41.5 43.5 45 48"
                  stroke="#540B0E"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M55 48 Q58.5 43.5 62 48"
                  stroke="#540B0E"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </>
            )}

            {mood === "completed" && (
              <>
                <circle cx="41.5" cy="46.5" r="3.4" fill="#540B0E" />
                <circle cx="40.4" cy="45.2" r="1.2" fill="#FFF3B0" />
                <circle cx="58.5" cy="46.5" r="3.4" fill="#540B0E" />
                <circle cx="57.4" cy="45.2" r="1.2" fill="#FFF3B0" />
              </>
            )}

            {mood === "idle" && (
              <>
                <path
                  d="M38 47.5 Q41.5 50.5 45 47.5"
                  stroke="#540B0E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M55 47.5 Q58.5 50.5 62 47.5"
                  stroke="#540B0E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </>
            )}

            {mood === "error" && (
              <>
                <path
                  d="M38 44.5 L44 47.5 L38 50.5"
                  stroke="#540B0E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M62 44.5 L56 47.5 L62 50.5"
                  stroke="#540B0E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
                </>
              )}
            </g>

            {/* Warm Cheek Blushes */}
            <ellipse cx="36.5" cy="52" rx="2.8" ry="1.6" fill="#9E2A2B" opacity="0.22" />
            <ellipse cx="63.5" cy="52" rx="2.8" ry="1.6" fill="#9E2A2B" opacity="0.22" />

            {/* Expressive Mouth */}
            {mood === "error" ? (
              <path
                d="M44.5 55.5 Q47.2 53 50 55.5 Q52.8 58 55.5 55.5"
                stroke="#540B0E"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            ) : mood === "idle" ? (
              <ellipse cx="50" cy="54.5" rx="2.2" ry="1.8" fill="#540B0E" />
            ) : (
              <path
                d="M45.5 53 Q50 57.5 54.5 53"
                stroke="#540B0E"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Mood Ambient Effects */}
          {mood === "zooming" && (
            <g>
              <path
                d="M84 23 L78 33 L83 33 L79 42 L89 31 L84 31 Z"
                fill="#E09F3E"
                stroke="#FFF3B0"
                strokeWidth="0.9"
                className="mascot-sparkle-1"
              />
            </g>
          )}

          {mood === "completed" && (
            <g>
              <path
                d="M17 28 L19 23 L21 28 L26 30 L21 32 L19 37 L17 32 L12 30 Z"
                fill="#E09F3E"
                className="mascot-sparkle-1"
              />
              <path
                d="M83 22 L84.5 18 L86 22 L90 23.5 L86 25 L84.5 29 L83 25 L79 23.5 Z"
                fill="#335C67"
                className="mascot-sparkle-2"
              />
              <path
                d="M85 40 L86 37 L87 40 L90 41 L87 42 L86 45 L85 42 L82 41 Z"
                fill="#FFF3B0"
                stroke="#E09F3E"
                strokeWidth="0.6"
                className="mascot-sparkle-3"
              />
            </g>
          )}

          {mood === "idle" && (
            <g>
              <text
                x="74"
                y="28"
                fontSize="11"
                fontWeight="700"
                fontFamily="system-ui, sans-serif"
                className="mascot-zzz-1 mascot-zzz-primary"
              >
                Z
              </text>
              <text
                x="82"
                y="19"
                fontSize="8.5"
                fontWeight="700"
                fontFamily="system-ui, sans-serif"
                className="mascot-zzz-2 mascot-zzz-secondary"
              >
                z
              </text>
            </g>
          )}

          {mood === "error" && (
            <g className="mascot-alert-error">
              <circle cx="80" cy="27" r="7.5" fill="#9E2A2B" />
              <rect x="79" y="22.5" width="2" height="5.5" rx="1" fill="#FFF3B0" />
              <circle cx="80" cy="30.5" r="1.15" fill="#FFF3B0" />
            </g>
          )}
        </svg>
      </div>

      {/* Soft Neumorphic Speech Pill */}
      <div className="mascot-speech-pill rounded-2xl rounded-bl-sm px-3 py-2 text-[11px] leading-snug mb-1.5 min-w-[92px]">
        <div className={`font-bold tracking-tight ${pillContent.titleClass}`}>
          {pillContent.title}
        </div>
        <div className={`font-medium opacity-90 ${pillContent.subtitleClass}`}>
          {pillContent.subtitle}
        </div>
      </div>
    </div>
  );
};

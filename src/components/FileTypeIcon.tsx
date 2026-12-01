import React from "react";
import { DownloadCategory } from "../types";

export interface FileTypeIconProps {
  category: DownloadCategory;
  fileName?: string;
  size?: number;
  className?: string;
}

const PALETTE = {
  frenchPuce: "#540B0E",
  auburn: "#9E2A2B",
  hunyadiYellow: "#E09F3E",
  policeBlue: "#335C67",
  vanilla: "#FFF3B0",
} as const;

function isDiscImage(fileName?: string): boolean {
  if (!fileName) return false;
  return /\.(iso|img|dmg|vhd|vmdk)$/i.test(fileName);
}

/**
 * Crisp custom vector file-type icon pack in SwiftGet's 5-color palette.
 */
export function FileTypeIcon({
  category,
  fileName,
  size = 24,
  className = "",
}: FileTypeIconProps): React.ReactElement {
  const commonProps = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    className,
    "aria-hidden": true as const,
  };

  if (category === "programs") {
    if (isDiscImage(fileName)) {
      // Disc-on-page icon for .iso / .img / .dmg images
      return (
        <svg {...commonProps}>
          <path
            d="M6 2.75H14.5L19.25 7.5V20C19.25 20.69 18.69 21.25 18 21.25H6C5.31 21.25 4.75 20.69 4.75 20V4C4.75 3.31 5.31 2.75 6 2.75Z"
            fill={PALETTE.vanilla}
            fillOpacity={0.55}
            stroke={PALETTE.frenchPuce}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path
            d="M14.25 2.75V7.75H19.25"
            stroke={PALETTE.frenchPuce}
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx="12"
            cy="14"
            r="4.25"
            fill={PALETTE.hunyadiYellow}
            fillOpacity={0.35}
            stroke={PALETTE.auburn}
            strokeWidth={1.5}
          />
          <circle
            cx="12"
            cy="14"
            r="1.35"
            fill={PALETTE.frenchPuce}
          />
        </svg>
      );
    }

    // Application / installer window icon for .exe / .msi / programs
    return (
      <svg {...commonProps}>
        <rect
          x="3"
          y="4"
          width="18"
          height="16"
          rx="2.5"
          fill={PALETTE.vanilla}
          fillOpacity={0.5}
          stroke={PALETTE.frenchPuce}
          strokeWidth={1.6}
        />
        <path
          d="M3 8.5H21"
          stroke={PALETTE.frenchPuce}
          strokeWidth={1.6}
        />
        <circle cx="6" cy="6.25" r="0.85" fill={PALETTE.auburn} />
        <circle cx="8.75" cy="6.25" r="0.85" fill={PALETTE.hunyadiYellow} />
        <circle cx="11.5" cy="6.25" r="0.85" fill={PALETTE.policeBlue} />
        <path
          d="M12 11.25V16.25M12 16.25L9.75 14M12 16.25L14.25 14"
          stroke={PALETTE.auburn}
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (category === "archives") {
    // Zipped archive box with zipper teeth
    return (
      <svg {...commonProps}>
        <rect
          x="4.75"
          y="3"
          width="14.5"
          height="18"
          rx="2.5"
          fill={PALETTE.vanilla}
          fillOpacity={0.55}
          stroke={PALETTE.frenchPuce}
          strokeWidth={1.6}
        />
        <path
          d="M12 3V13"
          stroke={PALETTE.hunyadiYellow}
          strokeWidth={2.2}
          strokeDasharray="2 1.5"
        />
        <path
          d="M10.5 5H12M12 7.5H13.5M10.5 10H12"
          stroke={PALETTE.frenchPuce}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
        <rect
          x="9.75"
          y="13.25"
          width="4.5"
          height="4.25"
          rx="1"
          fill={PALETTE.auburn}
          stroke={PALETTE.frenchPuce}
          strokeWidth={1.3}
        />
        <circle cx="12" cy="15.35" r="0.7" fill={PALETTE.vanilla} />
      </svg>
    );
  }

  if (category === "documents") {
    // Folded-corner document with crisp text lines
    return (
      <svg {...commonProps}>
        <path
          d="M6 2.75H14.5L19.25 7.5V20C19.25 20.69 18.69 21.25 18 21.25H6C5.31 21.25 4.75 20.69 4.75 20V4C4.75 3.31 5.31 2.75 6 2.75Z"
          fill={PALETTE.vanilla}
          fillOpacity={0.55}
          stroke={PALETTE.frenchPuce}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <path
          d="M14.25 2.75V7.75H19.25"
          fill={PALETTE.hunyadiYellow}
          fillOpacity={0.5}
          stroke={PALETTE.frenchPuce}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8.25 11.5H15.75M8.25 14.75H15.75M8.25 18H12.75"
          stroke={PALETTE.policeBlue}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (category === "videos") {
    // Media frame with play triangle
    return (
      <svg {...commonProps}>
        <rect
          x="3"
          y="4.5"
          width="18"
          height="15"
          rx="2.5"
          fill={PALETTE.vanilla}
          fillOpacity={0.5}
          stroke={PALETTE.frenchPuce}
          strokeWidth={1.6}
        />
        <path
          d="M6.5 4.5V19.5M17.5 4.5V19.5"
          stroke={PALETTE.policeBlue}
          strokeOpacity={0.45}
          strokeWidth={1.4}
        />
        <path
          d="M10.25 9.25L15.25 12L10.25 14.75V9.25Z"
          fill={PALETTE.auburn}
          stroke={PALETTE.frenchPuce}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // audio
  return (
    <svg {...commonProps}>
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="4"
        fill={PALETTE.vanilla}
        fillOpacity={0.5}
        stroke={PALETTE.frenchPuce}
        strokeWidth={1.6}
      />
      <path
        d="M10 15.25V8.5L16 7.25V14"
        stroke={PALETTE.policeBlue}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="8.5"
        cy="15.5"
        r="1.85"
        fill={PALETTE.hunyadiYellow}
        stroke={PALETTE.frenchPuce}
        strokeWidth={1.4}
      />
      <circle
        cx="14.5"
        cy="14.25"
        r="1.85"
        fill={PALETTE.auburn}
        stroke={PALETTE.frenchPuce}
        strokeWidth={1.4}
      />
    </svg>
  );
}

export default FileTypeIcon;

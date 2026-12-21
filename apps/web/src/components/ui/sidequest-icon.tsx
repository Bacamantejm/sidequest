import * as React from "react";
import { cn } from "@/lib/utils";

export interface SideQuestIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
}

/**
 * SideQuest compass-star crest logo matching the midnight-navy & gold RPG identity.
 * Renders cleanly at navbar, footer, auth, and splash sizes.
 */
export function SideQuestIcon({
  size = 24,
  strokeWidth = 1.6,
  className,
  ...props
}: SideQuestIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      className={cn("shrink-0", className)}
      {...props}
    >
      {/* Outer compass crest ring */}
      <circle cx="16" cy="16" r="13.5" fill="#1B1F36" stroke="#F5C451" strokeWidth={strokeWidth} />
      {/* Inner subtle dial ring */}
      <circle cx="16" cy="16" r="9.8" stroke="#A2A8C9" strokeWidth="0.9" strokeOpacity="0.6" />
      {/* Cardinal compass ticks */}
      <path
        d="M16 1.5V5M16 27V30.5M1.5 16H5M27 16H30.5"
        stroke="#F5C451"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Four-point compass star (secondary lavender points) */}
      <path
        d="M16 6.2L18.1 13.9L25.8 16L18.1 18.1L16 25.8L13.9 18.1L6.2 16L13.9 13.9L16 6.2Z"
        fill="#E4DEFF"
        fillOpacity="0.88"
      />
      {/* Tilted adventurer needle pointing North-East (gold + crisp white) */}
      <polygon points="22.8 9.2 18.3 18.3 16 16" fill="#F5C451" />
      <polygon points="9.2 22.8 13.7 13.7 16 16" fill="#7C6CF0" />
      <polygon points="22.8 9.2 13.7 13.7 16 16" fill="#FDE68A" />
      {/* Center core hub */}
      <circle cx="16" cy="16" r="2.6" fill="#131525" stroke="#F5C451" strokeWidth="1.1" />
      <circle cx="16" cy="16" r="1" fill="#F5F6FB" />
    </svg>
  );
}

import * as React from "react";
import { cn } from "@/lib/utils";

export interface SideQuestIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
}

/**
 * Minimalist geometric compass-waypoint icon for SideQuest.
 * Matches 24x24 single-weight monochrome outline iconography.
 */
export function SideQuestIcon({
  size = 24,
  strokeWidth = 1.75,
  className,
  ...props
}: SideQuestIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="8.5" />
      <polygon points="15.25 8.75 13.35 13.35 8.75 15.25 10.65 10.65" />
    </svg>
  );
}

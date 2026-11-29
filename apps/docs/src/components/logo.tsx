import { cn } from "@/lib/utils";

/** The xo mark (black artwork, inverted in dark mode — same as the web app). */
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}logo.svg`}
      alt="xo"
      width={size}
      height={size}
      className={cn("select-none dark:invert", className)}
    />
  );
}

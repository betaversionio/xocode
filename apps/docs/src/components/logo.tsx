import { cn } from "@/lib/utils";

/** The xo mark (full-colour artwork, same in light and dark mode). */
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}logo.svg`}
      alt="xo"
      width={size}
      height={size}
      className={cn("select-none", className)}
    />
  );
}

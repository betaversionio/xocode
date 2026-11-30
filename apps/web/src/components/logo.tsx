import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  /** Width/height in pixels. Defaults to 32. */
  size?: number;
}

/** The xo mark (full-colour artwork, same in light and dark mode). */
export function Logo({ className, size = 32 }: LogoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo.svg"
      alt="xo"
      width={size}
      height={size}
      className={cn("select-none", className)}
      aria-hidden="true"
    />
  );
}

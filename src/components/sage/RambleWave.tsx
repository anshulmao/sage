import { cn } from "@/lib/utils";

/**
 * Stylized audio-waveform mark, inspired by the Ramble brand mark.
 * Six rounded vertical bars of varying heights — uses currentColor so
 * the parent controls the tint (sage-500 idle, white when listening).
 */
export function RambleWave({
  className,
  animated = false,
}: {
  className?: string;
  animated?: boolean;
}) {
  // Heights as percentages of the viewBox; mirrored shape feels like a voice.
  const bars = [38, 64, 90, 90, 64, 38];
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      className={cn("block", className)}
      aria-hidden="true"
    >
      {bars.map((h, i) => {
        const x = 6 + i * 7;
        const y = (48 - (h * 40) / 100) / 2;
        const height = (h * 40) / 100;
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={4}
            height={height}
            rx={2}
            ry={2}
            fill="currentColor"
            stroke="none"
            style={
              animated
                ? {
                    transformOrigin: `${x + 2}px 24px`,
                    animation: `bar-wave 0.9s ease-in-out ${i * 0.08}s infinite`,
                  }
                : undefined
            }
          />
        );
      })}
    </svg>
  );
}

import { type SVGProps } from "react";

type BotanicalProps = SVGProps<SVGSVGElement> & { className?: string };

/** Sage leaf logo mark */
export function SageLeaf({ className, ...props }: BotanicalProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
      <path
        d="M24 4C12 8 6 18 6 28c0 8 6 14 14 16 0-10 4-18 12-24 4-3 8-8 10-12-4-2-12-4-18-4z"
        fill="currentColor"
        opacity="0.85"
      />
      <path
        d="M20 44c0-12 6-22 18-28"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.4"
      />
    </svg>
  );
}

/** Cluster of 3 leaves branching from a stem (Home, splash) */
export function LeafCluster({ className, ...props }: BotanicalProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none">
        <path d="M100 190 C 100 140, 110 90, 130 40" />
        <path d="M118 130 C 100 120, 80 122, 60 130 Q 90 150, 118 130 Z" />
        <path d="M125 95 C 145 88, 165 92, 180 105 Q 150 115, 125 95 Z" />
        <path d="M130 55 C 120 35, 100 25, 80 25 Q 95 60, 130 55 Z" />
        <path d="M118 130 Q 90 135, 75 132" opacity="0.6" />
        <path d="M125 95 Q 150 100, 168 102" opacity="0.6" />
      </g>
    </svg>
  );
}

/** Single upward sprig with 5 leaves (check-in header) */
export function SingleSprig({ className, ...props }: BotanicalProps) {
  return (
    <svg viewBox="0 0 120 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none">
        <path d="M60 195 L 60 10" />
        <path d="M60 160 C 40 158, 25 150, 18 140 Q 45 145, 60 160 Z" />
        <path d="M60 130 C 80 128, 95 120, 102 110 Q 75 115, 60 130 Z" />
        <path d="M60 95 C 40 93, 25 85, 18 75 Q 45 80, 60 95 Z" />
        <path d="M60 60 C 80 58, 95 50, 102 40 Q 75 45, 60 60 Z" />
        <path d="M60 25 C 55 18, 55 10, 60 4 Q 65 10, 60 25 Z" />
      </g>
    </svg>
  );
}

/** Curved arc branch with leaves (post-checkin celebration) */
export function BranchArc({ className, ...props }: BotanicalProps) {
  return (
    <svg viewBox="0 0 320 160" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none">
        <path d="M10 140 Q 160 -20, 310 140" />
        <path d="M60 95 C 50 80, 50 70, 55 60 Q 75 80, 60 95 Z" />
        <path d="M105 55 C 95 40, 95 30, 100 20 Q 120 40, 105 55 Z" />
        <path d="M160 35 C 150 20, 150 10, 155 0 Q 175 20, 160 35 Z" />
        <path d="M215 55 C 225 40, 225 30, 220 20 Q 200 40, 215 55 Z" />
        <path d="M260 95 C 270 80, 270 70, 265 60 Q 245 80, 260 95 Z" />
      </g>
    </svg>
  );
}

/** Corner frame frond (alert modal bottom-left) */
export function CornerFrond({ className, ...props }: BotanicalProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none">
        <path d="M-10 210 Q 60 180, 110 130 T 210 -10" />
        <path d="M30 165 C 20 150, 18 138, 22 128 Q 42 150, 30 165 Z" />
        <path d="M65 125 C 55 110, 53 98, 57 88 Q 77 110, 65 125 Z" />
        <path d="M100 90 C 90 75, 88 63, 92 53 Q 112 75, 100 90 Z" />
        <path d="M135 55 C 125 40, 123 28, 127 18 Q 147 40, 135 55 Z" />
      </g>
    </svg>
  );
}

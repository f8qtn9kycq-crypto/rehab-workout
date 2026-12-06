import type { LucideProps } from 'lucide-react';

export default function StraightChairIcon({ size = 24, className, ...props }: LucideProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={["straight-chair-icon", className].filter(Boolean).join(" ")} {...props}>
      <path d="M5 21V4h3v9h11v8M5 16h14M8 13H5" />
    </svg>
  );
}

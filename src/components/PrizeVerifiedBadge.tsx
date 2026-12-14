interface PrizeVerifiedBadgeProps {
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  label?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-[18px] h-[18px]',
};

export function PrizeVerifiedBadge({
  size = 'xs',
  className = '',
  label = 'Verified PRIZE Member',
}: PrizeVerifiedBadgeProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-label={label}
      className={`inline-block shrink-0 align-middle ${SIZE_CLASSES[size]} ${className}`}
    >
      <title>{label}</title>
      <path
        d="M12 1.75L14.48 3.63L17.56 3.31L18.54 6.26L21.31 7.66L20.67 10.7L22.5 13.2L20.67 15.7L21.31 18.74L18.54 20.14L17.56 23.09L14.48 22.77L12 24.65L9.52 22.77L6.44 23.09L5.46 20.14L2.69 18.74L3.33 15.7L1.5 13.2L3.33 10.7L2.69 7.66L5.46 6.26L6.44 3.31L9.52 3.63L12 1.75Z"
        transform="translate(0 -1.2)"
        fill="#6D4AFF"
      />
      <path
        d="M8.3 12.2L10.8 14.7L15.9 9.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

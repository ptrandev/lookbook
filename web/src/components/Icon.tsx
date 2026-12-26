import { cn } from 'cn';

const PATHS = {
  out: 'M8 13V3M3.5 7.5 8 3l4.5 4.5',
  in: 'M8 3v10M3.5 8.5 8 13l4.5-4.5',
  add: 'M8 3v10M3 8h10',
  theme: 'M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2v12M8 5h5M8 8h6M8 11h5',
};

export function Icon({ name, className }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg
      className={cn('size-4 fill-none stroke-current stroke-[1.5] [stroke-linecap:square]', className)}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

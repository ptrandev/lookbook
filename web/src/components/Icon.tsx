import { cn } from 'cn';

const PATHS = {
  out: 'M8 13V3M3.5 7.5 8 3l4.5 4.5',
  in: 'M8 3v10M3.5 8.5 8 13l4.5-4.5',
  add: 'M8 3v10M3 8h10',
  settings: 'M2 4.5h6.5M12.5 4.5H14M8.5 2.5h4v4h-4zM2 11.5h1.5M7.5 11.5H14M3.5 9.5h4v4h-4z',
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

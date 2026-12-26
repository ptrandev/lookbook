const PATHS = {
  out: 'M8 13V3M3.5 7.5 8 3l4.5 4.5',
  in: 'M8 3v10M3.5 8.5 8 13l4.5-4.5',
  add: 'M8 3v10M3 8h10',
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

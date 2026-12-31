const PATHS = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  history: 'M5 6h14M5 12h14M5 18h9',
  add: 'M12 5v14M5 12h14',
  people:
    'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-4 2-6 6-6s6 2 6 6M16 5a3 3 0 010 6M18 14c2 1 3 3 3 6',
  insights: 'M5 20v-7M12 20V5M19 20v-10',
};

export type IconName = keyof typeof PATHS;

/** Decorative only. Always show a text label beside it. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

import { NameChips } from '../components/NameChips.tsx';

interface PlacePickerProps {
  /** Places used before, most recent first. */
  recentPlaces: string[];
  place: string;
  onChange: (place: string) => void;
}

/** Works like tags, but an expense has only one place. Tapping it again clears it. */
export function PlacePicker({ recentPlaces, place, onChange }: PlacePickerProps) {
  return (
    <NameChips
      title="Place"
      addLabel="New place"
      recent={recentPlaces}
      selected={place ? [place] : []}
      onChange={(names) => onChange(names.at(-1) ?? '')}
    />
  );
}

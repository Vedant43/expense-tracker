import { ChoiceChips } from '../components/ChoiceChips.tsx';
import type { PayMode } from './splitDraft.ts';

export type PayChoice = PayMode | 'theirs';

interface PayModeChipsProps {
  selected: PayChoice;
  onSelect: (choice: PayChoice) => void;
  /** A saved expense cannot become a treat from somebody else. */
  offerTheirTreat: boolean;
}

const CHOICES: { id: PayChoice; name: string }[] = [
  { id: 'own', name: 'Each their own' },
  { id: 'cover', name: 'Someone covered' },
  { id: 'treat', name: 'My treat' },
  { id: 'theirs', name: 'Their treat' },
];

export function PayModeChips({ selected, onSelect, offerTheirTreat }: PayModeChipsProps) {
  return (
    <ChoiceChips
      label="Who paid?"
      className="titled-chips"
      choices={CHOICES.filter(({ id }) => id !== 'theirs' || offerTheirTreat)}
      selectedId={selected}
      onSelect={onSelect}
    />
  );
}

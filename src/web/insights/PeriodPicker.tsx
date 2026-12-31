import { useState } from 'react';
import { ChoiceChips, type Choice } from '../components/ChoiceChips.tsx';
import { today } from '../localTime.ts';
import { DateBlank } from './DateBlank.tsx';
import { getPresets, type Period, type PresetId } from './periods.ts';

const CHOICES: Choice<PresetId | 'own'>[] = [
  { id: 'month', name: 'This month' },
  { id: 'last', name: 'Last month' },
  { id: 'three', name: 'Three months' },
  { id: 'own', name: 'Choose dates' },
];

interface PeriodPickerProps {
  period: Period;
  onChange: (period: Period) => void;
}

export function PeriodPicker({ period, onChange }: PeriodPickerProps) {
  const presets = getPresets(today());
  const preset = CHOICES.find(({ id }) => {
    const { from, to } = id === 'own' ? {} : presets[id];
    return from === period.from && to === period.to;
  })?.id;
  const [isChoosing, setIsChoosing] = useState(false);
  const selected = isChoosing || !preset ? 'own' : preset;

  function choose(id: PresetId | 'own') {
    setIsChoosing(id === 'own');
    if (id !== 'own') onChange(presets[id]);
  }

  /** The other end follows when it would be on the wrong side. */
  function changeFrom(from: string) {
    onChange({ from, to: period.to < from ? from : period.to });
  }
  function changeTo(to: string) {
    onChange({ from: period.from > to ? to : period.from, to });
  }

  return (
    <>
      <ChoiceChips label="Dates" choices={CHOICES} selectedId={selected} onSelect={choose} />
      {selected === 'own' && (
        <p className="sentence">
          From <DateBlank label="From" value={period.from} onChange={changeFrom} /> to{' '}
          <DateBlank label="To" value={period.to} onChange={changeTo} />
        </p>
      )}
    </>
  );
}

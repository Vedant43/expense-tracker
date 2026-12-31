import { ME } from '../../money/index.ts';
import type { Person, SplitPart } from '../../shared/api.ts';
import { getPersonName } from '../people/personName.ts';
import { payAllBy, shareEqually } from './splitDraft.ts';

interface SplitTableProps {
  people: Person[];
  amount: string;
  split: SplitPart[];
  onChange: (split: SplitPart[]) => void;
  invalid: boolean;
}

/** Each person's share of the bill, and what they paid towards it. */
export function SplitTable({ people, amount, split, onChange, invalid }: SplitTableProps) {
  function changePart(person: string, changes: Partial<SplitPart>) {
    onChange(split.map((part) => (part.person === person ? { ...part, ...changes } : part)));
  }

  return (
    <>
      <table className="split-table" data-invalid={invalid}>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Share</th>
            <th scope="col">Paid</th>
          </tr>
        </thead>
        <tbody>
          {split.map(({ person, share, paid }) => {
            const name = getPersonName(people, person);
            return (
              <tr key={person}>
                <th scope="row">{name}</th>
                <td>
                  <RupeeCell
                    label={`${name}: share`}
                    value={share}
                    onChange={(newShare) => changePart(person, { share: newShare })}
                  />
                </td>
                <td>
                  <RupeeCell
                    label={`${name}: paid`}
                    value={paid}
                    onChange={(newPaid) => changePart(person, { paid: newPaid })}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="split-shortcuts">
        <button
          type="button"
          className="text-button"
          onClick={() => onChange(shareEqually(split, amount))}
        >
          Make shares equal
        </button>
      </p>
      <p className="split-shortcuts">
        <span className="muted">All paid by</span>
        {split.map(({ person }) => (
          <button
            key={person}
            type="button"
            className="text-button"
            onClick={() => onChange(payAllBy(split, person, amount))}
          >
            {person === ME ? 'me' : getPersonName(people, person)}
          </button>
        ))}
      </p>
    </>
  );
}

interface RupeeCellProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

/** Ignores anything that is not a digit. Empty means zero. */
function RupeeCell({ label, value, onChange }: RupeeCellProps) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      maxLength={13}
      value={value === 0 ? '' : value}
      onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, '')))}
    />
  );
}

import type { Person } from '../../shared/api.ts';
import { RupeeCell } from '../components/RupeeCell.tsx';
import { formatNumber } from '../format.ts';
import { getPersonName } from '../people/personName.ts';
import type { RemainingShare } from './remainingShares.ts';

interface ShareReductionsProps {
  shares: RemainingShare[];
  /** In the same order as the shares. */
  reductions: number[];
  onChange: (reductions: number[]) => void;
  people: Person[];
}

/** Whose share of the bill the refund lowers. */
export function ShareReductions({ shares, reductions, onChange, people }: ShareReductionsProps) {
  return (
    <table className="split-table">
      <thead>
        <tr>
          <th scope="col">Share of</th>
          <th scope="col">Goes down</th>
          <th scope="col">Becomes</th>
        </tr>
      </thead>
      <tbody>
        {shares.map(({ person, amount }, index) => {
          const name = getPersonName(people, person);
          const reduction = reductions[index] ?? 0;
          return (
            <tr key={person}>
              <th scope="row">{name}</th>
              <td>
                <RupeeCell
                  label={`${name}: goes down`}
                  value={reduction}
                  onChange={(value) => onChange(reductions.with(index, value))}
                />
              </td>
              <td className="left-over">{formatNumber(amount - reduction)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

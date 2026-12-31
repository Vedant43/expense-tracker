import { useState } from 'react';
import type { CategoryPart, Lists } from '../../shared/api.ts';
import { getMainAmount } from '../../shared/categories.ts';
import { RupeeCell } from '../components/RupeeCell.tsx';
import { formatNumber } from '../format.ts';
import { findSubcategoryName } from './describeEntry.ts';
import { SubcategorySelect } from './SubcategorySelect.tsx';

interface OtherCategoriesProps {
  lists: Lists;
  /** The whole bill. */
  amount: number;
  mainSubcategoryId: string;
  parts: CategoryPart[];
  onChange: (parts: CategoryPart[]) => void;
  invalid: boolean;
}

/** Divides one bill between categories. The main category always gets what is left. */
export function OtherCategories({
  lists,
  amount,
  mainSubcategoryId,
  parts,
  onChange,
  invalid,
}: OtherCategoriesProps) {
  const [startsOpen] = useState(parts.length > 0);
  const mainName = mainSubcategoryId
    ? findSubcategoryName(lists, mainSubcategoryId)
    : 'The category above';

  function changePart(index: number, changes: Partial<CategoryPart>) {
    onChange(parts.map((part, i) => (i === index ? { ...part, ...changes } : part)));
  }

  return (
    <details className="more" open={startsOpen}>
      <summary>More than one category</summary>
      {parts.length > 0 && (
        <table className="split-table" data-invalid={invalid}>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">
                {mainName}
                <span className="entry-detail">Gets what is left</span>
              </th>
              <td className="left-over">
                {formatNumber(getMainAmount({ amount, otherCategories: parts }))}
              </td>
            </tr>
            {parts.map((part, index) => (
              <tr key={index}>
                <th scope="row">
                  <div className="removable">
                    <SubcategorySelect
                      label={`Category ${index + 2}`}
                      categories={lists.categories}
                      selectedId={part.subcategoryId}
                      onSelect={(subcategoryId) => changePart(index, { subcategoryId })}
                    />
                    <button
                      type="button"
                      className="text-button"
                      aria-label={`Remove category ${index + 2}`}
                      onClick={() => onChange(parts.toSpliced(index, 1))}
                    >
                      Remove
                    </button>
                  </div>
                </th>
                <td>
                  <RupeeCell
                    label={`Category ${index + 2}: amount`}
                    value={part.amount}
                    onChange={(newAmount) => changePart(index, { amount: newAmount })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button
        type="button"
        className="text-button"
        onClick={() => onChange([...parts, { subcategoryId: '', amount: 0 }])}
      >
        Add a category
      </button>
    </details>
  );
}

import { useState } from 'react';
import type { Item } from '../../shared/api.ts';
import { getUnlistedAmount } from '../../shared/items.ts';
import { RupeeCell } from '../components/RupeeCell.tsx';
import { formatNumber, formatRupees } from '../format.ts';

interface ItemListProps {
  /** The whole bill. */
  total: number;
  items: Item[];
  onChange: (items: Item[]) => void;
  onChangeTotal: (total: number) => void;
  invalid: boolean;
}

const NEW_ITEM: Item = { name: '', amount: null, isAdjustment: false };

/** What was on the receipt. Prices are optional, and never add to the amount. */
export function ItemList({ total, items, onChange, onChangeTotal, invalid }: ItemListProps) {
  const [startsOpen] = useState(items.length > 0);

  function changeItem(index: number, changes: Partial<Item>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...changes } : item)));
  }

  return (
    <details className="more" open={startsOpen}>
      <summary>Items</summary>
      {items.length > 0 && (
        <table className="split-table" data-invalid={invalid}>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Price</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={index}>
                <th scope="row">
                  <div className="removable">
                    {item.isAdjustment ? (
                      item.name
                    ) : (
                      <input
                        className="item-name"
                        aria-label={`Item ${index + 1}`}
                        placeholder="Name"
                        value={item.name}
                        onChange={(event) => changeItem(index, { name: event.target.value })}
                        maxLength={100}
                      />
                    )}
                    <button
                      type="button"
                      className="text-button"
                      aria-label={`Remove item ${index + 1}`}
                      onClick={() => onChange(items.toSpliced(index, 1))}
                    >
                      Remove
                    </button>
                  </div>
                </th>
                <td className={item.isAdjustment ? 'left-over' : undefined}>
                  {item.isAdjustment ? (
                    formatNumber(item.amount ?? 0)
                  ) : (
                    <RupeeCell
                      label={`Item ${index + 1}: price`}
                      value={item.amount ?? 0}
                      onChange={(price) => changeItem(index, { amount: price || null })}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <ItemDifference
        total={total}
        items={items}
        onChange={onChange}
        onChangeTotal={onChangeTotal}
      />
      <button
        type="button"
        className="text-button"
        onClick={() => onChange([...items, { ...NEW_ITEM }])}
      >
        Add an item
      </button>
    </details>
  );
}

/** Offers two ways to explain a difference between the prices and the amount. */
function ItemDifference({ total, items, onChange, onChangeTotal }: Omit<ItemListProps, 'invalid'>) {
  const unlisted = getUnlistedAmount(items, total);
  if (!unlisted) return null;
  const itemsTotal = total - unlisted;

  function addAdjustment() {
    const listed = items.filter(({ isAdjustment }) => !isAdjustment);
    const amount = getUnlistedAmount(listed, total) ?? 0;
    onChange([...listed, { name: 'Tax, tip or discount', amount, isAdjustment: true }]);
  }

  return (
    <>
      <p>
        The items add up to {formatRupees(itemsTotal)}, which is {formatRupees(Math.abs(unlisted))}{' '}
        {unlisted > 0 ? 'less' : 'more'} than the amount.
      </p>
      <p className="split-shortcuts">
        <button type="button" className="text-button" onClick={addAdjustment}>
          {unlisted > 0 ? 'It is tax or a tip' : 'It is a discount'}
        </button>
        {itemsTotal > 0 && (
          <button type="button" className="text-button" onClick={() => onChangeTotal(itemsTotal)}>
            Change the amount to {formatRupees(itemsTotal)}
          </button>
        )}
      </p>
    </>
  );
}

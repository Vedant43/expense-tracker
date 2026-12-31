import { useState } from 'react';
import { sum } from '../../money/index.ts';
import type { BillAmount, Lists, OpenItem, PersonDetails } from '../../shared/api.ts';
import { Sheet } from '../components/Sheet.tsx';
import { formatRupees } from '../format.ts';
import { localNow } from '../localTime.ts';
import { newId } from '../newId.ts';
import { allocateOldestFirst } from './allocate.ts';
import { getItemTitle } from './itemTitle.ts';
import { useSettle } from './useSettle.ts';

interface SetOffSheetProps {
  person: PersonDetails;
  theyOweMe: OpenItem[];
  iOweThem: OpenItem[];
  lists: Lists;
  onClose: () => void;
}

const total = (items: OpenItem[]) => sum(items.map(({ outstanding }) => Math.abs(outstanding)));

/** Every bill starts chosen. Whichever side is smaller decides the amount. */
export function SetOffSheet({ person, theyOweMe, iOweThem, lists, onClose }: SetOffSheetProps) {
  const [id] = useState(newId);
  const [leftOut, setLeftOut] = useState<string[]>([]);
  const settling = useSettle(onClose);

  const isChosen = (item: OpenItem) => !leftOut.includes(item.id);
  const theirBills = theyOweMe.filter(isChosen);
  const myBills = iOweThem.filter(isChosen);
  const amount = Math.min(total(theirBills), total(myBills));

  function toggle(billId: string) {
    setLeftOut(
      leftOut.includes(billId) ? leftOut.filter((other) => other !== billId) : [...leftOut, billId],
    );
  }

  function setOff() {
    settling.mutate({
      type: 'set_off',
      id,
      happenedAt: localNow(),
      personId: person.id,
      theyOweMe: toBillAmounts(theirBills, amount),
      iOweThem: toBillAmounts(myBills, amount),
    });
  }

  const renderSide = (label: string, items: OpenItem[]) => (
    <fieldset className="chips">
      <legend>{label}</legend>
      {items.map((item) => (
        <label key={item.id} className="chip">
          <input type="checkbox" checked={isChosen(item)} onChange={() => toggle(item.id)} />
          {getItemTitle(item, lists)}, {formatRupees(Math.abs(item.outstanding))}
        </label>
      ))}
    </fieldset>
  );

  return (
    <Sheet title="Set off" onClose={onClose}>
      {renderSide(`${person.name} owes me`, theyOweMe)}
      {renderSide('I owe', iOweThem)}
      <p>
        {amount > 0
          ? `This closes ${formatRupees(amount)} on both sides. No money moves.`
          : 'Choose at least one bill on each side.'}
      </p>
      {settling.isError && (
        <p className="problem" role="alert">
          {settling.error.message}
        </p>
      )}
      <button className="button" onClick={setOff} disabled={amount === 0 || settling.isPending}>
        Set off {formatRupees(amount)}
      </button>
    </Sheet>
  );
}

function toBillAmounts(items: OpenItem[], amount: number): BillAmount[] {
  return [...allocateOldestFirst(items, amount)]
    .filter(([, part]) => part > 0)
    .map(([billId, part]) => ({ billId, amount: part }));
}

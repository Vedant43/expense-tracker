import { useState } from 'react';
import type { Lists, OverpaymentChoice, OverpaymentQuestion } from '../../shared/api.ts';
import { ChoiceChips, type Choice } from '../components/ChoiceChips.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { AccountPicker } from '../entries/AccountPicker.tsx';
import { describeEntry } from '../entries/describeEntry.ts';
import { formatRupees } from '../format.ts';
import { getPersonName } from './personName.ts';

interface OverpaidSheetProps {
  questions: OverpaymentQuestion[];
  lists: Lists;
  onChoose: (choices: OverpaymentChoice[]) => void;
  onClose: () => void;
}

/** Asks what happened to money that was paid before the bill became smaller. */
export function OverpaidSheet({ questions, lists, onChoose, onClose }: OverpaidSheetProps) {
  const [choices, setChoices] = useState(() =>
    questions.map(({ personId }): OverpaymentChoice => ({ personId, kind: 'credit' })),
  );

  function changeChoice(changed: OverpaymentChoice) {
    setChoices(choices.map((choice) => (choice.personId === changed.personId ? changed : choice)));
  }

  return (
    <Sheet title="Somebody has paid too much" onClose={onClose}>
      {questions.map((question, index) => (
        <OverpaidQuestion
          key={question.personId}
          question={question}
          choice={choices[index]!}
          onChange={changeChoice}
          lists={lists}
        />
      ))}
      <button className="button" onClick={() => onChoose(choices)}>
        Save
      </button>
    </Sheet>
  );
}

interface OverpaidQuestionProps {
  question: OverpaymentQuestion;
  choice: OverpaymentChoice;
  onChange: (choice: OverpaymentChoice) => void;
  lists: Lists;
}

function OverpaidQuestion({ question, choice, onChange, lists }: OverpaidQuestionProps) {
  const { personId, amount, paidBy, openBills } = question;
  const name = getPersonName(lists.people, personId);
  const theyPaid = paidBy === 'them';
  const kinds: Choice<OverpaymentChoice['kind']>[] = [
    { id: 'credit', name: 'Keep as credit' },
    { id: 'returned', name: theyPaid ? 'I gave it back' : `${name} gave it back` },
  ];
  if (openBills.length > 0) kinds.push({ id: 'move', name: 'Use for another bill' });

  function chooseKind(kind: OverpaymentChoice['kind']) {
    switch (kind) {
      case 'credit':
        return onChange({ personId, kind });
      case 'returned': {
        const accountId = lists.accounts.find(({ isDefault }) => isDefault)?.id ?? '';
        return onChange({ personId, kind, accountId });
      }
      case 'move':
        return onChange({ personId, kind, toBillId: openBills[0]!.id });
    }
  }

  return (
    <div>
      <p>
        {theyPaid ? `${name} paid you` : `You paid ${name}`} {formatRupees(amount)} more than this
        bill now needs. What happened to it?
      </p>
      <ChoiceChips
        label={`Extra money: ${name}`}
        choices={kinds}
        selectedId={choice.kind}
        onSelect={chooseKind}
      />
      {choice.kind === 'credit' && (
        <p className="muted">
          {theyPaid ? `You will owe ${name}` : `${name} will owe you`} {formatRupees(amount)}.
        </p>
      )}
      {choice.kind === 'returned' && (
        <p className="sentence">
          {theyPaid ? 'From' : 'Into'}{' '}
          <AccountPicker
            label="Account"
            accounts={lists.accounts}
            selectedId={choice.accountId}
            onSelect={(accountId) => onChange({ ...choice, accountId })}
            invalid={false}
          />{' '}
          today
        </p>
      )}
      {choice.kind === 'move' && (
        <ChoiceChips
          label="Which bill?"
          choices={openBills.map((bill) => ({
            id: bill.id,
            name: describeEntry(bill, lists).title,
          }))}
          selectedId={choice.toBillId}
          onSelect={(toBillId) => onChange({ ...choice, toBillId })}
        />
      )}
    </div>
  );
}

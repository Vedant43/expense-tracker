import type { ExpenseEntry, Lists } from '../../shared/api.ts';
import { FormSection } from '../components/FormSection.tsx';
import type { Draft } from './draft.ts';
import { ItemList } from './ItemList.tsx';
import { NotesField } from './NotesField.tsx';
import { OtherCategories } from './OtherCategories.tsx';
import { toTotal } from './splitDraft.ts';
import { TagPicker } from './TagPicker.tsx';

interface ExpenseDetailsProps {
  lists: Lists;
  draft: Draft<ExpenseEntry>;
  change: (changes: Partial<Draft<ExpenseEntry>>) => void;
  onChangeAmount: (amount: string) => void;
  isInvalid: (field: string) => boolean;
}

/** What most expenses do not need: items, several categories, tags and notes. */
export function ExpenseDetails({
  lists,
  draft,
  change,
  onChangeAmount,
  isInvalid,
}: ExpenseDetailsProps) {
  const total = toTotal(draft.amount);
  return (
    <>
      <FormSection title="Items">
        <ItemList
          total={total}
          items={draft.items}
          onChange={(items) => change({ items })}
          onChangeTotal={(newTotal) => onChangeAmount(String(newTotal))}
          invalid={isInvalid('items')}
        />
      </FormSection>
      <FormSection title="Other categories on this bill">
        <OtherCategories
          lists={lists}
          amount={total}
          mainSubcategoryId={draft.subcategoryId}
          parts={draft.otherCategories}
          onChange={(otherCategories) => change({ otherCategories })}
          invalid={isInvalid('otherCategories')}
        />
      </FormSection>
      <TagPicker
        recentTags={lists.suggestions.tags}
        selected={draft.tags}
        onChange={(tags) => change({ tags })}
      />
      <FormSection title="Notes">
        <NotesField value={draft.notes} onChange={(notes) => change({ notes })} />
      </FormSection>
    </>
  );
}

export function hasDetails({ items, otherCategories, tags, notes }: Draft<ExpenseEntry>): boolean {
  return items.length + otherCategories.length + tags.length + notes.length > 0;
}

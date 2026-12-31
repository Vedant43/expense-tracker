import { useState } from 'react';
import type { Category, CategoryKind } from '../../shared/api.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { CategoryTiles } from './CategoryTiles.tsx';

interface SubcategoryPickerProps {
  kind: CategoryKind;
  categories: Category[];
  selectedId: string;
  onSelect: (id: string) => void;
  invalid: boolean;
}

/** Archived choices appear only when the entry already uses them. */
export function SubcategoryPicker({
  kind,
  categories,
  selectedId,
  onSelect,
  invalid,
}: SubcategoryPickerProps) {
  const isSelected = ({ id }: { id: string }) => id === selectedId;
  const [categoryId, setCategoryId] = useState(
    () => categories.find((category) => category.subcategories.some(isSelected))?.id ?? '',
  );

  const visibleCategories = categories.filter(
    (category) => category.kind === kind && (!category.archived || category.id === categoryId),
  );
  const subcategories =
    categories
      .find((category) => category.id === categoryId)
      ?.subcategories.filter((choice) => !choice.archived || isSelected(choice)) ?? [];

  function chooseCategory(id: string) {
    setCategoryId(id);
    const choices = categories.find((category) => category.id === id)?.subcategories ?? [];
    const available = choices.filter((choice) => !choice.archived);
    // With a single choice there is nothing left to ask.
    onSelect(available.length === 1 ? available[0]!.id : '');
  }

  return (
    <>
      <CategoryTiles
        categories={visibleCategories}
        selectedId={categoryId}
        onSelect={chooseCategory}
        invalid={invalid && !categoryId}
      />
      {categoryId && (
        <ChoiceChips
          label="Subcategory"
          choices={subcategories}
          selectedId={selectedId}
          onSelect={onSelect}
          invalid={invalid}
        />
      )}
    </>
  );
}

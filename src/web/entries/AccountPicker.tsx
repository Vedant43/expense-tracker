import type { Account } from '../../shared/api.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';

interface AccountPickerProps {
  label: string;
  accounts: Account[];
  selectedId: string;
  onSelect: (id: string) => void;
  invalid: boolean;
}

/** Archived accounts appear only when the entry already uses them. */
export function AccountPicker({ accounts, ...chipsProps }: AccountPickerProps) {
  const choices = accounts.filter(({ id, archived }) => !archived || id === chipsProps.selectedId);
  return <ChoiceChips choices={choices} {...chipsProps} />;
}

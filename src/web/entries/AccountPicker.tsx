import type { Account } from '../../shared/api.ts';
import { SentenceSelect } from '../components/SentenceSelect.tsx';

interface AccountPickerProps {
  label: string;
  accounts: Account[];
  selectedId: string;
  onSelect: (id: string) => void;
  invalid: boolean;
}

/** Archived accounts appear only when the entry already uses them. */
export function AccountPicker({ accounts, ...selectProps }: AccountPickerProps) {
  const choices = accounts.filter(({ id, archived }) => !archived || id === selectProps.selectedId);
  return <SentenceSelect choices={choices} {...selectProps} />;
}

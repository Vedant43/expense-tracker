import { useState } from 'react';
import type { Account } from '../../shared/api.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { ListItemSheet } from './ListItemSheet.tsx';
import { ListTable } from './ListTable.tsx';
import { useChangeList } from './useChangeList.ts';
import { WithLists } from './WithLists.tsx';

export function AccountsPage() {
  return <WithLists>{({ accounts }) => <Accounts accounts={accounts} />}</WithLists>;
}

function Accounts({ accounts }: { accounts: Account[] }) {
  const [openId, setOpenId] = useState<string>();
  const [isAdding, setIsAdding] = useState(false);
  const open = accounts.find(({ id }) => id === openId);
  const close = () => setOpenId(undefined);

  return (
    <>
      <PageHeader title="Accounts">
        <button className="text-button" onClick={() => setIsAdding(true)}>
          Add an account
        </button>
      </PageHeader>
      <ListTable
        list="accounts"
        rows={accounts.map(({ id, name, archived, isDefault }) => ({
          ...{ id, name, archived },
          ...(isDefault && { detail: 'Default' }),
        }))}
        renderName={({ id }, content) => (
          <button className="settings-name" onClick={() => setOpenId(id)}>
            {content}
          </button>
        )}
      />
      <p className="muted">New entries start with the default account.</p>
      {isAdding && (
        <ListItemSheet list="accounts" newTitle="New account" onClose={() => setIsAdding(false)} />
      )}
      {open && (
        <ListItemSheet list="accounts" newTitle="New account" item={open} onClose={close}>
          {!open.isDefault && !open.archived && <MakeDefault id={open.id} onDone={close} />}
        </ListItemSheet>
      )}
    </>
  );
}

function MakeDefault({ id, onDone }: { id: string; onDone: () => void }) {
  const changing = useChangeList(onDone);
  return (
    <>
      <button
        className="button button-quiet"
        onClick={() => changing.mutate({ method: 'PUT', path: `accounts/${id}/default` })}
        disabled={changing.isPending}
      >
        Make this the default
      </button>
      {changing.isError && (
        <p className="problem" role="alert">
          {changing.error.message}
        </p>
      )}
    </>
  );
}

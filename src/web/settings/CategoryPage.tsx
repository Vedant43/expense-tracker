import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { Category } from '../../shared/api.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { categoryIcon, subcategoryIcon } from '../entries/entryIcon.ts';
import { ListItemSheet } from './ListItemSheet.tsx';
import { ListTable } from './ListTable.tsx';
import { MoveEntries } from './MoveEntries.tsx';
import { WithLists } from './WithLists.tsx';

/** One category with its subcategories. */
export function CategoryPage() {
  const { id } = useParams();
  return (
    <WithLists>
      {({ categories }) => {
        const category = categories.find((candidate) => candidate.id === id);
        if (!category) return <p>There is nothing here.</p>;
        const sameKind = categories.filter(({ kind }) => kind === category.kind);
        return <Subcategories category={category} sameKind={sameKind} />;
      }}
    </WithLists>
  );
}

type OpenSheet = 'category' | 'new' | { subcategoryId: string };

interface SubcategoriesProps {
  category: Category;
  /** Every category its entries could move to. */
  sameKind: Category[];
}

function Subcategories({ category, sameKind }: SubcategoriesProps) {
  const [openSheet, setOpenSheet] = useState<OpenSheet>();
  const navigate = useNavigate();
  const close = () => setOpenSheet(undefined);
  const { subcategories } = category;
  const open =
    typeof openSheet === 'object' && subcategories.find(({ id }) => id === openSheet.subcategoryId);
  const fields = { categoryId: category.id };

  return (
    <>
      <PageHeader title={category.name}>
        <button className="text-button" onClick={() => setOpenSheet('category')}>
          Edit category
        </button>
      </PageHeader>
      {category.archived && <p className="muted">Archived, so not offered on new entries.</p>}
      <ListTable
        list="subcategories"
        rows={subcategories
          .filter(({ isOther }) => !isOther)
          .map((subcategory) => ({ ...subcategory, icon: subcategoryIcon(subcategory, category) }))}
        renderName={(row, content) => (
          <button className="settings-name" onClick={() => setOpenSheet({ subcategoryId: row.id })}>
            {content}
          </button>
        )}
      />
      <button className="text-button" onClick={() => setOpenSheet('new')}>
        Add a subcategory
      </button>
      <p className="muted">Every category also has “Other”, which always comes last.</p>

      {openSheet === 'category' && (
        <ListItemSheet
          list="categories"
          newTitle="New category"
          item={category}
          icon={categoryIcon(category)}
          fields={{ kind: category.kind }}
          onClose={close}
          onDeleted={() => void navigate(`/settings/categories/${category.kind}`)}
        />
      )}
      {openSheet === 'new' && (
        <ListItemSheet
          list="subcategories"
          newTitle="New subcategory"
          icon={categoryIcon(category)}
          fields={fields}
          onClose={close}
        />
      )}
      {open && (
        <ListItemSheet
          list="subcategories"
          newTitle="New subcategory"
          item={open}
          icon={subcategoryIcon(open, category)}
          fields={fields}
          onClose={close}
        >
          <MoveEntries fromId={open.id} categories={sameKind} />
        </ListItemSheet>
      )}
    </>
  );
}

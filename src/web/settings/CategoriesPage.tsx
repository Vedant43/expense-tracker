import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { PageHeader } from '../components/PageHeader.tsx';
import { categoryIcon } from '../entries/entryIcon.ts';
import { CATEGORY_KINDS } from './categoryKinds.ts';
import { ListItemSheet } from './ListItemSheet.tsx';
import { ListTable } from './ListTable.tsx';
import { WithLists } from './WithLists.tsx';

/** The categories of one kind. Tapping one opens its subcategories. */
export function CategoriesPage() {
  const params = useParams();
  const found = CATEGORY_KINDS.find(({ kind }) => kind === params.kind);
  const [isAdding, setIsAdding] = useState(false);
  if (!found) return <Navigate to="/settings" replace />;
  const { kind, title } = found;

  return (
    <>
      <PageHeader title={title}>
        <button className="text-button" onClick={() => setIsAdding(true)}>
          Add a category
        </button>
      </PageHeader>
      <WithLists>
        {({ categories }) => (
          <ListTable
            list="categories"
            rows={categories
              .filter((category) => category.kind === kind)
              .map((category) => ({ ...category, icon: categoryIcon(category) }))}
            renderName={({ id }, content) => (
              <Link className="settings-name" to={`/settings/category/${id}`}>
                {content}
              </Link>
            )}
          />
        )}
      </WithLists>
      {isAdding && (
        <ListItemSheet
          list="categories"
          newTitle="New category"
          icon="label"
          fields={{ kind }}
          onClose={() => setIsAdding(false)}
        />
      )}
    </>
  );
}

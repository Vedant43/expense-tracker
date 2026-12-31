import { useState } from 'react';
import { Outlet } from 'react-router';
import { AddSheet } from './AddSheet.tsx';
import { NavigationBar } from './NavigationBar.tsx';

/** The frame around every signed-in screen. */
export function AppLayout() {
  const [isAdding, setIsAdding] = useState(false);

  return (
    <div className="app">
      <main className="app-content">
        <Outlet />
      </main>
      <NavigationBar onAdd={() => setIsAdding(true)} />
      {isAdding && <AddSheet onClose={() => setIsAdding(false)} />}
    </div>
  );
}

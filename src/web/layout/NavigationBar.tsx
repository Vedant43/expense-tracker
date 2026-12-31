import { NavLink } from 'react-router';
import { Icon, type IconName } from '../components/Icon.tsx';

export function NavigationBar({ onAdd }: { onAdd: () => void }) {
  return (
    <nav className="navigation" aria-label="Main">
      <NavigationLink to="/" icon="home" label="Home" />
      <NavigationLink to="/history" icon="history" label="History" />
      <button className="navigation-item navigation-add" onClick={onAdd} aria-haspopup="dialog">
        <Icon name="add" />
        Add
      </button>
      <NavigationLink to="/people" icon="people" label="People" />
      <NavigationLink to="/insights" icon="insights" label="Insights" />
    </nav>
  );
}

interface NavigationLinkProps {
  to: string;
  icon: IconName;
  label: string;
}

function NavigationLink({ to, icon, label }: NavigationLinkProps) {
  return (
    <NavLink className="navigation-item" to={to} end>
      <Icon name={icon} />
      {label}
    </NavLink>
  );
}

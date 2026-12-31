import Add from '~icons/pepicons-print/plus';
import Bank from '~icons/pepicons-print/bank';
import Book from '~icons/pepicons-print/book';
import Briefcase from '~icons/pepicons-print/briefcase';
import Clapperboard from '~icons/pepicons-print/clapperboard';
import Coins from '~icons/pepicons-print/coins';
import Cup from '~icons/pepicons-print/cup';
import Dots from '~icons/pepicons-print/dots-x';
import Electricity from '~icons/pepicons-print/electricity';
import Down from '~icons/pepicons-print/angle-down';
import Eye from '~icons/pepicons-print/eye';
import Gear from '~icons/pepicons-print/gear';
import Gift from '~icons/pepicons-print/gift';
import Heart from '~icons/pepicons-print/heart';
import House from '~icons/pepicons-print/house';
import KnifeFork from '~icons/pepicons-print/knive-fork';
import Label from '~icons/pepicons-print/label';
import Left from '~icons/pepicons-print/angle-left';
import Monitor from '~icons/pepicons-print/monitor';
import People from '~icons/pepicons-print/persons';
import Pill from '~icons/pepicons-print/pill';
import Right from '~icons/pepicons-print/angle-right';
import Scooter from '~icons/pepicons-print/motorcycle';
import Search from '~icons/pepicons-print/loop';
import Seedling from '~icons/pepicons-print/seedling';
import Snack from '~icons/pepicons-print/soft-drink';
import Taxi from '~icons/pepicons-print/taxi';
import Ticket from '~icons/pepicons-print/ticket';
import Transfer from '~icons/pepicons-print/arrow-right';
import TShirt from '~icons/pepicons-print/t-shirt';
import Up from '~icons/pepicons-print/angle-up';
import Wifi from '~icons/pepicons-print/wifi';
import Wrench from '~icons/pepicons-print/wrench';

/** Pepicons Print by CyCraft, CC BY 4.0. Credited in Settings. */
const ICONS = {
  add: Add,
  bank: Bank,
  book: Book,
  briefcase: Briefcase,
  clapperboard: Clapperboard,
  coins: Coins,
  cup: Cup,
  dots: Dots,
  down: Down,
  electricity: Electricity,
  eye: Eye,
  gear: Gear,
  gift: Gift,
  heart: Heart,
  house: House,
  knifeFork: KnifeFork,
  label: Label,
  left: Left,
  monitor: Monitor,
  people: People,
  pill: Pill,
  right: Right,
  scooter: Scooter,
  search: Search,
  seedling: Seedling,
  snack: Snack,
  taxi: Taxi,
  ticket: Ticket,
  transfer: Transfer,
  tShirt: TShirt,
  up: Up,
  wifi: Wifi,
  wrench: Wrench,
};

export type IconName = keyof typeof ICONS;

/** Used for buttons, so they would be confusing beside a category. */
const FOR_BUTTONS: IconName[] = ['add', 'down', 'gear', 'left', 'right', 'search', 'up'];

/** What a category can be given. */
export const ICON_CHOICES = (Object.keys(ICONS) as IconName[]).filter(
  (name) => !FOR_BUTTONS.includes(name),
);

export const isIconName = (name: string | null): name is IconName => name !== null && name in ICONS;

/** Decorative only. Always give a text label beside it, or on its button. */
export function Icon({ name }: { name: IconName }) {
  const Drawing = ICONS[name];
  return <Drawing className="icon" aria-hidden="true" />;
}

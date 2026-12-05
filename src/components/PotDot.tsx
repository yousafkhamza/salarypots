import type { PotColor } from '../db/types';
import { POT_COLOR_CLASSES } from './potColors';

export function PotDot({ color, className = '' }: { color: PotColor; className?: string }) {
  return <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${POT_COLOR_CLASSES[color].dot} ${className}`} />;
}

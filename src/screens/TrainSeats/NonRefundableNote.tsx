import { useState } from 'react';
import { ChevronIcon } from '@mtravel/ui';
import { TicketTrainIcon } from './icons';
import s from './NonRefundableNote.module.css';

/**
 * «Невозвратный билет» (Figma: DS Info block 955:62750, Tone=Error, Size=Compact, trailing chevron-right 16). The DS InfoBlock has
 * no code in mtravel-ui (it was removed
 * on 2026-11-19 at the user's request), so the bar is built here on the DS `--info-block-*` tokens. Not a DS component:
 * do not add it back to mtravel-ui. The whole bar is one button that opens the explanation sheet.
 */
export function NonRefundableNote({ onOpen }: { onOpen: () => void }) {
  const [pressed, setPressed] = useState(false);
  const off = () => setPressed(false);
  return (
    <button
      type="button"
      className={s.note}
      data-note=""
      data-pressed={pressed || undefined}
      aria-haspopup="dialog"
      aria-label="Невозвратный билет. Подробнее"
      onClick={onOpen}
      onPointerDown={() => setPressed(true)}
      onPointerUp={off}
      onPointerLeave={off}
      onPointerCancel={off}
    >
      <span className={s.lead} aria-hidden="true">
        <TicketTrainIcon size={20} />
      </span>
      <span className={s.text}>Невозвратный билет</span>
      <span className={s.trail} aria-hidden="true">
        <ChevronIcon size={16} strokeWidth={1.5} />
      </span>
    </button>
  );
}

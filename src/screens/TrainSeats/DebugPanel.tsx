import { useEffect, useRef, useState } from 'react';
import type { CarType } from './cars';
import { CARS, CAR_ORDER } from './data';
import base from '../PassportScan/DebugPanel.module.css';
import s from './DebugPanel.module.css';

export type Scenario = 'normal' | 'noseats' | 'loading';
export type Outcome = 'success' | 'taken' | 'fail';

const SCENARIOS: { id: Scenario; label: string; hint: string }[] = [
  { id: 'normal', label: 'Обычный', hint: 'Схема со свободными местами' },
  { id: 'noseats', label: 'Нет мест', hint: 'Все места заняты' },
  { id: 'loading', label: 'Загрузка схемы', hint: 'Скелетон, пока не выберешь другой' },
];
const OUTCOMES: [Outcome, string][] = [
  ['success', 'Успех'],
  ['taken', 'Место заняли'],
  ['fail', 'Ошибка'],
];
const DELAYS: [number, string][] = [
  [1000, '1 с'],
  [3000, '3 с'],
];

type Props = {
  car: CarType;
  onCar: (c: CarType) => void;
  scenario: Scenario;
  onScenario: (s: Scenario) => void;
  outcome: Outcome;
  onOutcome: (o: Outcome) => void;
  delay: number;
  onDelay: (ms: number) => void;
  refundable: boolean;
  onRefundable: (v: boolean) => void;
};

function Segment<T extends string | number>({ label, value, items, onChange, columns }: { label: string; value: T; items: [T, string][]; onChange: (v: T) => void; columns: number }) {
  return (
    <>
      <p className={base.label}>{label}</p>
      <div role="radiogroup" aria-label={label} className={s.grid} style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {items.map(([v, text]) => (
          <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={base.time} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </>
  );
}

/** Developer panel of the seat screen, same look as the scan one. `?debug=0` hides it. Not part of the design. */
export function DebugPanel({ car, onCar, scenario, onScenario, outcome, onOutcome, delay, onDelay, refundable, onRefundable }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) {
        // the tap only closes the panel: it must not reach the seat underneath (pointer-down is stopped before React sees it,
        // and the click it would produce is swallowed, as in the excursion detail's DebugPanel)
        e.stopPropagation();
        setOpen(false);
        const guard = (ev: Event) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        document.addEventListener('click', guard, { capture: true, once: true });
        window.setTimeout(() => document.removeEventListener('click', guard, true), 700);
      }
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={s.layer}>
      <div ref={root} className={base.root}>
        <button type="button" className={base.pill} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((v) => !v)}>
          Debug
        </button>
        {open && (
          <div className={base.card} role="dialog" aria-label="Debug">
            <Segment label="Вагон" value={car} items={CAR_ORDER.map((c) => [c, CARS[c].className])} onChange={onCar} columns={2} />
            <div className={base.sep} />
            <p className={base.label}>Сценарий</p>
            <div role="radiogroup" aria-label="Сценарий" className={base.list}>
              {SCENARIOS.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={c.id === scenario} className={base.option} onClick={() => onScenario(c.id)}>
                  <span className={base.optionText}>
                    {c.label}
                    <span className={base.optionHint}>{c.hint}</span>
                  </span>
                  <span className={base.dot} data-on={c.id === scenario ? '1' : '0'} aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className={base.sep} />
            <Segment label="Бронирование" value={outcome} items={OUTCOMES} onChange={onOutcome} columns={3} />
            {/* a `ms=` that is not a preset is shown as a third option, so the checked radio always matches the delay */}
            <Segment
              label="Время бронирования"
              value={delay}
              items={DELAYS.some(([v]) => v === delay) ? DELAYS : [...DELAYS, [delay, `${String(+(delay / 1000).toFixed(2)).replace('.', ',')} с`]]}
              onChange={onDelay}
              columns={DELAYS.some(([v]) => v === delay) ? 2 : 3}
            />
            <div className={base.sep} />
            <button type="button" role="switch" aria-checked={refundable} className={base.switchRow} onClick={() => onRefundable(!refundable)}>
              <span>Невозвратный билет (Стандарт)</span>
              <span className={base.track} data-on={refundable ? '1' : '0'}>
                <span className={base.knob} />
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

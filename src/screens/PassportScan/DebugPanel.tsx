import { useEffect, useRef, useState } from 'react';
import s from './DebugPanel.module.css';

export type DebugCase = 'camera' | 'scanning' | 'result' | 'error';

const CASES: { id: DebugCase; label: string; hint: string }[] = [
  { id: 'camera', label: 'Камера', hint: 'Рамка, галерея, фонарик' },
  { id: 'scanning', label: 'Сканирование', hint: 'Частицы, спиннер, шиммер — без таймера' },
  { id: 'result', label: 'Данные распознаны', hint: 'Bottom Sheet с данными' },
  { id: 'error', label: 'Ошибка', hint: 'Не удалось распознать документ' },
];

type Props = {
  current: DebugCase;
  onCase: (id: DebugCase) => void;
  /** What a real shot ends with. */
  failNext: boolean;
  onFailNext: (v: boolean) => void;
  portrait: boolean;
  onPortrait: (v: boolean) => void;
  demo: boolean;
  onDemo: (v: boolean) => void;
  /** Recognition time, ms; 0 = until another case is chosen. */
  scanMs: number;
  onScanMs: (ms: number) => void;
  /** Share of lattice nodes with a particle, 0…1. */
  density: number;
  onDensity: (v: number) => void;
  /** Read the photo for real (on-device OCR of the MRZ) instead of showing the mock data. */
  real: boolean;
  onReal: (v: boolean) => void;
};

const DENSITIES: [number, string][] = [
  [0.15, 'Мало'],
  [0.44, 'Средне'],
  [0.7, 'Много'],
  [1, 'Все'],
];

const TIMES: [number, string][] = [
  [3600, '4 с'],
  [10000, '10 с'],
  [30000, '30 с'],
  [0, '∞'],
];

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={s.switchRow} onClick={() => onChange(!checked)}>
      <span>{label}</span>
      <span className={s.track} data-on={checked ? '1' : '0'}>
        <span className={s.knob} />
      </span>
    </button>
  );
}

/** Small developer panel: jump to any state of the scan, choose how a shot ends. `?debug=0` hides it. */
export function DebugPanel({ current, onCase, failNext, onFailNext, portrait, onPortrait, demo, onDemo, scanMs, onScanMs, density, onDensity, real, onReal }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={s.root}>
      <button type="button" className={s.pill} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((v) => !v)}>
        Debug
      </button>
      {open && (
        <div className={s.card} role="dialog" aria-label="Debug">
          <p className={s.label}>Кейс</p>
          <div role="radiogroup" aria-label="Кейс" className={s.list}>
            {CASES.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={c.id === current}
                className={s.option}
                onClick={() => {
                  onCase(c.id);
                  setOpen(false);
                }}
              >
                <span className={s.optionText}>
                  {c.label}
                  <span className={s.optionHint}>{c.hint}</span>
                </span>
                <span className={s.dot} data-on={c.id === current ? '1' : '0'} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className={s.sep} />
          <p className={s.label}>Время сканирования</p>
          <div role="radiogroup" aria-label="Время сканирования" className={s.times}>
            {TIMES.map(([ms, label]) => (
              <button key={ms} type="button" role="radio" aria-checked={ms === scanMs} className={s.time} onClick={() => onScanMs(ms)}>
                {label}
              </button>
            ))}
          </div>
          <p className={s.label}>Количество частиц</p>
          <div role="radiogroup" aria-label="Количество частиц" className={s.times}>
            {DENSITIES.map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={v === density} className={s.time} onClick={() => onDensity(v)}>
                {label}
              </button>
            ))}
          </div>
          <input
            className={s.range}
            type="range"
            min={2}
            max={100}
            step={1}
            value={Math.round(density * 100)}
            aria-label="Количество частиц, процент узлов сетки"
            onChange={(e) => onDensity(Number(e.target.value) / 100)}
          />
          <div className={s.sep} />
          <Switch label="Настоящее распознавание" checked={real} onChange={onReal} />
          <Switch label="Съёмка заканчивается ошибкой" checked={failNext} onChange={onFailNext} />
          <Switch label="Портретное фото (образец)" checked={portrait} onChange={onPortrait} />
          <Switch label="Образец вместо камеры" checked={demo} onChange={onDemo} />
        </div>
      )}
    </div>
  );
}

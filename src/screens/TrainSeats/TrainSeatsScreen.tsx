import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Appbar,
  AppbarButton,
  BottomSheet,
  Button,
  Cell,
  ChevronIcon,
  CircleCheckIcon,
  Divider,
  FloatingContainer,
  FloatingPrice,
  SnackbarHost,
  SwapNumber,
  snackbar,
  type SnackbarOptions,
} from '@mtravel/ui';
import { haptic, nativeBack, nativeCheckout, nativeStatusBar } from '../../lib/native';
import { HomeIndicatorMock } from '../../preview/mocks';
import type { CarType } from './cars';
import { CARS, caption, freeLabel, limitMessage, limitOf, money, nextCar, schemeNumbers, spokenPrice, total } from './data';
import { CrossFade } from './CrossFade';
import { DebugPanel, type Outcome, type Scenario } from './DebugPanel';
import { CircleXIcon, DoubleChevronIcon, TrainCarIcon } from './icons';
import { NonRefundableNote } from './NonRefundableNote';
import { Chair } from './Seat';
import { Scheme } from './Scheme';
import { trackUserScroll, type Cue } from './tap';
import s from './TrainSeatsScreen.module.css';

export type TrainSeatsScreenProps = {
  /** iOS status bar mock for the desktop preview. */
  statusBar?: ReactNode;
  /** Draw the home indicator mock inside the footer (desktop preview only; the app has the real one). */
  homeIndicator?: boolean;
  /** Developer panel. `?debug=0` hides it. */
  debug?: boolean;
  car?: CarType;
  scenario?: Scenario;
  booking?: Outcome;
  /** Show the «Невозвратный билет» note in Стандарт. */
  refundable?: boolean;
  /** How long a booking takes, ms. */
  bookingMs?: number;
};

/** Query params of `?mode=seats`, mirroring the debug panel: `car=`, `scenario=`, `booking=`, `note=0`, `ms=`. */
export function readSeatsParams(search: string = window.location.search): Omit<TrainSeatsScreenProps, 'statusBar' | 'homeIndicator'> {
  const q = new URLSearchParams(search);
  const car = q.get('car') as CarType | null;
  const scenario = q.get('scenario') as Scenario | null;
  const booking = q.get('booking') as Outcome | null;
  return {
    debug: q.get('debug') !== '0',
    car: car && car in CARS ? car : undefined,
    scenario: scenario === 'noseats' || scenario === 'loading' || scenario === 'normal' ? scenario : undefined,
    booking: booking === 'taken' || booking === 'fail' || booking === 'success' ? booking : undefined,
    refundable: q.get('note') !== '0',
    bookingMs: Number(q.get('ms')) || undefined,
  };
}

const ROUTE = 'Бишкек — Балыкчы · сб, 20 июн';
/** The scheme shows a skeleton this long every time the car changes (SPEC «Logic»). */
const CAR_LOAD_MS = 600;
const CAR_KIND = { standard: 'middle', lux: 'front', vip: 'rear', vipcoupe: 'rear' } as const;
/** The hint fades after the first scroll of this many px and never comes back. */

const BOOKED = 'на 15 минут';

export function TrainSeatsScreen(props: TrainSeatsScreenProps) {
  const { statusBar, homeIndicator = false, debug = false } = props;
  const [car, setCar] = useState<CarType>(props.car ?? 'standard');
  const [scenario, setScenario] = useState<Scenario>(props.scenario ?? 'normal');
  const [outcome, setOutcome] = useState<Outcome>(props.booking ?? 'success');
  const [delay, setDelay] = useState(props.bookingMs ?? 1000);
  const [refundable, setRefundable] = useState(props.refundable ?? true);

  const [selected, setSelected] = useState<number[]>([]);
  /** Seats bought by someone else while we were booking, per car. */
  const [taken, setTaken] = useState<Record<CarType, number[]>>({ standard: [], lux: [], vip: [], vipcoupe: [] });
  const [carLoading, setCarLoading] = useState(false);
  /** A booking is in flight. */
  const [booking, setBooking] = useState(false);
  /**
   * The booking succeeded: the seats stay selected and locked, «Продолжить» stays enabled and only re-sends the checkout message.
   * Kept simple on purpose: any seat tap after a success drops the booking and unlocks the selection.
   */
  const [booked, setBooked] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [cue, setCue] = useState<(Cue & { n: number }) | null>(null);

  const [stuck, setStuck] = useState(false);
  const [atEnd, setAtEnd] = useState(false);

  const screen = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLDivElement>(null);

  const info = CARS[car];
  const coupes = info.by === 'coupe';
  const loading = scenario === 'loading' || carLoading;

  const occupied = useMemo(() => {
    if (scenario === 'noseats') return new Set(schemeNumbers(car));
    return new Set<number>([...info.occupied, ...taken[car]]);
  }, [scenario, car, info, taken]);
  const free = Math.max(0, info.total - occupied.size);
  const noSeats = !loading && free === 0;
  const sel = useMemo(() => selected.filter((n) => !occupied.has(n)), [selected, occupied]);
  const sum = total(car, sel);
  const text = caption(car, sel);

  // ---- the latest state for the stable tap callback (the memoised seats must not re-render on every change)
  const live = useRef({ car, occupied, sel, booking, loading, booked, taken });
  live.current = { car, occupied, sel, booking, loading, booked, taken };
  const cueSeq = useRef(0);
  const bookingTimer = useRef(0);
  const bookingToken = useRef(0);
  const carTimer = useRef(0);
  const toastIds = useRef(new Set<number>());

  /**
   * One snackbar per message: while the same title is still on screen the new one is skipped (the DS store cannot restart a
   * timer without a new enter animation), so tap spam gives one steady toast.
   */
  const toast = useCallback((o: SnackbarOptions) => {
    const key = String(o.title);
    const shown = [...(screen.current?.querySelectorAll('[data-snackbar-host] li:not([data-removed])') ?? [])].some((li) => li.textContent?.includes(key));
    if (shown) return;
    toastIds.current.add(snackbar(o));
  }, []);
  /** This screen's snackbars belong to the car they were about: they leave when the car or the scenario changes. */
  const dropToasts = useCallback(() => {
    toastIds.current.forEach((id) => snackbar.dismiss(id));
    toastIds.current.clear();
  }, []);

  const fire = (kind: Cue['kind'], n: number) => setCue({ kind, n, id: ++cueSeq.current });

  /** A pending booking belongs to the screen it was started on: changing the car or the scenario (or leaving) drops it. */
  const cancelBooking = useCallback(() => {
    window.clearTimeout(bookingTimer.current);
    bookingToken.current++;
    setBooking(false);
    setBooked(false);
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(bookingTimer.current);
      window.clearTimeout(carTimer.current);
      bookingToken.current++;
      snackbar.clear();
    },
    [],
  );

  // the status bar of the app: dark content over the white appbar, handed back on leaving; the area a rubber-band pull
  // reveals above the appbar is the appbar's white too
  useEffect(() => {
    nativeStatusBar('dark');
    const html = document.documentElement;
    const prev = html.style.backgroundColor;
    html.style.backgroundColor = 'var(--nav-bg-default)';
    return () => {
      nativeStatusBar('light');
      html.style.backgroundColor = prev;
    };
  }, []);

  const onTap = useCallback((n: number) => {
    const { car: c, occupied: occ, sel: cur, booking: busy, loading: wait, booked: done } = live.current;
    if (wait) return;
    if (busy) {
      // a booking is in flight: the seats are locked, a tap only shakes, softly
      fire('nope', n);
      haptic('soft');
      return;
    }
    if (done) setBooked(false);
    if (occ.has(n)) {
      fire('nope', n);
      haptic('error');
      return;
    }
    if (cur.includes(n)) {
      setSelected((p) => p.filter((x) => x !== n));
      haptic('soft');
      return;
    }
    if (cur.length >= limitOf(c)) {
      fire('nope', n);
      haptic('error');
      toast({ tone: 'info', title: limitMessage(c) });
      return;
    }
    setSelected((p) => [...p, n]);
    fire('pop', n);
    haptic('light');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- changing the car
  const changeCar = useCallback((next: CarType, keepScenario = true) => {
    cancelBooking();
    dropToasts();
    setCue(null);
    setCar(next);
    setSelected([]);
    if (!keepScenario) setScenario('normal');
    setCarLoading(true);
    window.clearTimeout(carTimer.current); // rapid switches: every one shows the full skeleton
    carTimer.current = window.setTimeout(() => setCarLoading(false), CAR_LOAD_MS);
    scroller.current?.scrollTo({ top: 0 });
  }, [cancelBooking, dropToasts]);

  // ---- booking
  const book = () => {
    if (!sel.length || booking || loading) return;
    if (booked) {
      nativeCheckout(); // already booked: only the hand-over to the app again, no second booking, no second snackbar
      return;
    }
    setBooking(true);
    const token = ++bookingToken.current;
    const picked = sel;
    window.clearTimeout(bookingTimer.current);
    bookingTimer.current = window.setTimeout(() => {
      if (token !== bookingToken.current) return;
      setBooking(false);
      const what = coupes ? 'Купе' : 'Место';
      if (outcome === 'success') {
        const many = picked.length > 1;
        setBooked(true);
        toast({ tone: 'success', title: coupes ? `${many ? 'Купе забронированы' : 'Купе забронировано'} ${BOOKED}` : `${many ? 'Места забронированы' : 'Место забронировано'} ${BOOKED}` });
        haptic('success');
        nativeCheckout();
      } else if (outcome === 'taken') {
        const last = picked[picked.length - 1]!;
        const left = live.current.occupied.size + 1 < info.total;
        setTaken((t) => ({ ...t, [car]: [...t[car], last] }));
        setSelected((p) => p.filter((n) => n !== last));
        fire('nope', last);
        haptic('error');
        // the footer turns into the no-seats bar by itself when this was the last free one
        toast({ tone: 'error', title: left ? `${what} ${last} уже купили — выберите другое` : `${what} ${last} уже купили — свободных ${coupes ? 'купе' : 'мест'} больше нет` });
      } else {
        haptic('error');
        toast({ tone: 'error', title: coupes ? 'Не получилось забронировать купе' : 'Не получилось забронировать место', subtitle: 'Попробуйте ещё раз' });
      }
    }, delay);
  };

  // ---- scroll: the footer shadow, the tap guard; the legend's hairline is an IntersectionObserver
  const frame = useRef(0);
  const measureEnd = useCallback(() => {
    const sc = scroller.current;
    if (sc) setAtEnd(sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1);
  }, []);
  const onScroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(measureEnd);
  };
  useEffect(() => {
    const sc = scroller.current;
    const sn = sentinel.current;
    const br = bar.current;
    if (!sc || !sn || !br) return;
    const untrack = trackUserScroll(sc); // a tap that only stops a scroll must not select
    let io: IntersectionObserver | null = null;
    const watch = () => {
      io?.disconnect();
      // the sentinel sits right above the legend: once it is under the appbar the legend is stuck
      io = new IntersectionObserver(([e]) => e && setStuck(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0)), {
        root: sc,
        rootMargin: `-${br.offsetHeight}px 0px 0px 0px`,
        threshold: 0,
      });
      io.observe(sn);
    };
    watch();
    const ro = new ResizeObserver(watch);
    ro.observe(br);
    window.addEventListener('resize', measureEnd);
    measureEnd();
    return () => {
      untrack();
      io?.disconnect();
      ro.disconnect();
      window.removeEventListener('resize', measureEnd);
      cancelAnimationFrame(frame.current);
    };
  }, [measureEnd]);

  // the page clears the footer whatever height it has (one line of caption, two, the no-seats bar): written straight to the
  // screen's custom property from the observer, no React state, so the padding follows in the same frame
  useLayoutEffect(() => {
    const el = footer.current;
    const root = screen.current;
    if (!el || !root) return;
    const set = () => {
      root.style.setProperty('--footer-h', `${el.offsetHeight}px`);
      measureEnd();
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureEnd]);
  useEffect(measureEnd, [car, loading, noSeats, measureEnd]);

  // ---- the note: a tap on it while the sheet is still leaving opens the sheet again (the sheet's backdrop is on top until it is gone)
  const closing = useRef(false);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!closing.current) return;
      const r = document.querySelector('button[data-note]')?.getBoundingClientRect();
      if (r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        e.stopPropagation();
        setSheet(true);
        // the rest of this tap would land on the leaving sheet's backdrop and close it again
        const guard = (ev: Event) => ev.stopPropagation();
        for (const t of ['pointerup', 'click']) document.addEventListener(t, guard, { capture: true, once: true });
        window.setTimeout(() => ['pointerup', 'click'].forEach((t) => document.removeEventListener(t, guard, true)), 700);
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, []);

  // the note's slot exists while a Стандарт car loads (nothing below jumps when it arrives); the note itself shows once loaded
  const noteCar = refundable && car === 'standard' && !noSeats;
  const back = () => void (nativeBack() || history.back());
  const sumFormat = useCallback((n: number) => money(n), []);
  const locked = booking || booked;

  return (
    <div ref={screen} className={s.screen}>
      <div ref={scroller} className={s.scroller} onScroll={onScroll} data-scroller="">
        <div ref={bar} className={s.bar}>
          <Appbar
            surface="solid"
            rightIcons={1}
            statusBar={statusBar}
            left={<AppbarButton icon={<ChevronIcon direction="left" size={24} />} label="Назад" bold onClick={back} />}
            title={coupes ? 'Выберите купе' : 'Выберите места'}
            subtitle={ROUTE}
          />
        </div>

        <section className={s.wagon} aria-label="Вагон">
          <div className={s.wagonLeft}>
            <p className={s.wagonTitle}>{info.wagon}</p>
            <p className={s.wagonClass}>
              <TrainCarIcon kind={CAR_KIND[car]} size={20} className={s.carIcon} />
              {info.className}
            </p>
          </div>
          <span className={s.vline} aria-hidden="true" />
          <div className={s.wagonCols}>
            <div className={s.col}>
              <p className={s.colBig}>{money(info.price)}</p>
              <p className={s.colSmall}>{info.unit}</p>
            </div>
            <div className={s.col} aria-live="polite">
              <p className={s.colBig}>
                {free} из {info.total}
              </p>
              <p className={s.colSmall}>{freeLabel(car)}</p>
            </div>
          </div>
        </section>
        <Divider variant="full" />

        <div ref={sentinel} className={s.sentinel} aria-hidden="true" />
        <div className={s.legend} data-stuck={stuck || undefined} role="list" aria-label="Обозначения">
          <span className={s.legendItem} role="listitem" data-state="free">
            <Chair width={20} height={18.125} className={s.legendChair} />
            Свободно
          </span>
          <span className={s.legendItem} role="listitem" data-state="occupied">
            <Chair width={20} height={18.125} stroke="var(--color-bg-sunken-strong)" className={s.legendChair} />
            Занято
          </span>
          <span className={s.legendItem} role="listitem" data-state="selected">
            <Chair width={20} height={18.125} className={s.legendChair} />
            Выбрано
          </span>
        </div>

        <main className={s.page} data-note={noteCar || undefined}>
          {noteCar && (
            <div className={s.noteWrap} data-pending={loading || undefined} {...(loading ? ({ inert: '' } as Record<string, unknown>) : {})}>
              <NonRefundableNote onOpen={() => setSheet(true)} />
            </div>
          )}
          <div className={s.schemeWrap}>
            <Scheme car={car} occupied={occupied} selected={sel} cue={cue} loading={loading} price={spokenPrice(info.price)} locked={locked} onTap={onTap} />
          </div>
          {/* the hint rail runs from the legend down to the end of the scheme; the hint in it sticks 80 px under the legend */}
          <div className={s.hintRail} aria-hidden="true">
            <div className={s.hint} data-hint="">
              <DoubleChevronIcon direction="up" />
              <span className={s.hintText}>Двигайте схему, чтобы увидеть весь вагон</span>
              <DoubleChevronIcon direction="down" />
            </div>
          </div>
        </main>
      </div>

      <FloatingContainer
        ref={footer}
        className={s.footer}
        layout={noSeats ? 'column' : 'row'}
        shadow={!atEnd}
        topText={noSeats ? 'В этом вагоне мест нет' : undefined}
        homeIndicator={homeIndicator ? <HomeIndicatorMock /> : undefined}
      >
        {noSeats ? (
          <Button size={52} variant="secondary" fullWidth onClick={() => changeCar(nextCar(car, live.current.taken), false)}>
            Выбрать другой вагон
          </Button>
        ) : (
          <>
            <FloatingPrice
              price={money(sum)}
              priceContent={<SwapNumber value={sum} format={sumFormat} />}
              caption={<CrossFade text={text} />}
              aria-live="polite"
            />
            <Button size={48} loading={booking} loader="spinner" loadingLabel="Бронируем" disabled={sel.length === 0 || loading} onClick={book}>
              Продолжить
            </Button>
          </>
        )}
      </FloatingContainer>

      <SnackbarHost strategy="absolute" top="calc(var(--safe-t) + 64px + var(--spacing-md))" />

      <BottomSheet
        open={sheet}
        onOpenChange={(v) => {
          setSheet(v);
          closing.current = !v;
        }}
        onOpened={() => (closing.current = false)}
        onClosed={() => (closing.current = false)}
        title="Невозвратные билеты"
        primaryAction={{ label: 'Понятно', onClick: () => setSheet(false) }}
      >
        <div className={s.rules}>
          <Cell wrap icon={<CircleXIcon size={20} style={{ color: 'var(--control-icon-error)' }} />} title="Билеты в «Стандарт» нельзя вернуть или обменять" />
          <Cell wrap icon={<CircleXIcon size={20} style={{ color: 'var(--control-icon-error)' }} />} title="Если не сможете поехать, деньги не вернутся" />
          <Cell wrap icon={<CircleCheckIcon size={20} style={{ color: 'var(--control-icon-success)' }} />} title={`Зато дешевле — ${money(CARS.standard.price)} за место`} />
          <Cell wrap icon={<CircleCheckIcon size={20} style={{ color: 'var(--control-icon-success)' }} />} title="Вернуть можно билеты в Люкс, VIP и VIP-купе — за 48 часов до отправления" />
          <p className={s.rulesNote}>Так установил перевозчик КТЖ</p>
        </div>
      </BottomSheet>

      {debug && (
        <DebugPanel
          car={car}
          onCar={(c) => changeCar(c)}
          scenario={scenario}
          onScenario={(v) => {
            cancelBooking();
            dropToasts();
            setCue(null);
            setScenario(v);
            if (v !== 'normal') setSelected([]);
          }}
          outcome={outcome}
          onOutcome={setOutcome}
          delay={delay}
          onDelay={setDelay}
          refundable={refundable}
          onRefundable={setRefundable}
        />
      )}
    </div>
  );
}

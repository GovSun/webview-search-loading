import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Appbar, BottomSheet, Button, IconButton } from '@mtravel/ui';
import { DebugPanel, type DebugCase } from './DebugPanel';
import { fitPhoto } from './fit';
import { SAMPLE_DATA, type DocumentData } from './mrz';
import { haptic, nativeTorch } from '../../lib/native';
import { recognize, warmUp } from './recognize';
import { DENSITY, ScanParticles } from './ScanParticles';
import sampleLandscape from '../../assets/scan/sample-landscape.jpg';
import samplePortrait from '../../assets/scan/sample-portrait.jpg';
import frameUrl from '../../assets/scan/frame.svg';
import s from './PassportScanScreen.module.css';

type Step = 'camera' | 'scanning' | 'result' | 'error';
type Photo = { src: string; width: number; height: number; revoke?: boolean };
type Camera = 'pending' | 'live' | 'fallback';

export type PassportScanScreenProps = {
  /** iOS status bar mock for the desktop preview. */
  statusBar?: ReactNode;
  onClose?: () => void;
  /** What the (mocked) recognition returns. `?result=error` in the preview. */
  outcome?: 'success' | 'error';
  /**
   * Review mode (desktop preview, `?demo=1`): a sample photo stands in for the camera feed and for the shot.
   * Without it a missing or denied camera leaves only the gallery.
   */
  demo?: boolean;
  /** Which sample the review mode uses. `?sample=portrait`. */
  sample?: 'landscape' | 'portrait';
  /** How long the recognition takes in the demo, ms. */
  scanMs?: number;
  /** Developer panel with the cases. `?debug=0` hides it. */
  debug?: boolean;
};

const DESIGN_W = 393;

function loadSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = reject;
    img.src = src;
  });
}

/** Corner brackets of the document frame for any box: 3 px stroke, 36 px arms, round caps (Figma «Рамка документа»). */
function Corners({ width, height, className }: { width: number; height: number; className?: string }) {
  const r = 14.5;
  const a = 36;
  const o = 1.5;
  const W = width - o;
  const H = height - o;
  const d =
    `M${o} ${a}V${o + r}A${r} ${r} 0 0 1 ${o + r} ${o}H${a}` +
    `M${width - a} ${o}H${W - r}A${r} ${r} 0 0 1 ${W} ${o + r}V${a}` +
    `M${W} ${height - a}V${H - r}A${r} ${r} 0 0 1 ${W - r} ${H}H${width - a}` +
    `M${a} ${H}H${o + r}A${r} ${r} 0 0 1 ${o} ${H - r}V${height - a}`;
  return (
    <svg className={className} width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PassportScanScreen(props: PassportScanScreenProps) {
  const { statusBar, onClose, debug = false } = props;
  const [scanMs, setScanMs] = useState(props.scanMs ?? 3600);
  const [density, setDensity] = useState(DENSITY);
  /** Read real photos on the device; the bundled sample always gets the mock data (it is too small to read). */
  const [real, setReal] = useState(true);
  const [data, setData] = useState<DocumentData>(SAMPLE_DATA);
  // the debug panel can override what came with the props
  const [outcome, setOutcome] = useState(props.outcome ?? 'success');
  const [demo, setDemo] = useState(props.demo ?? false);
  const [sample, setSample] = useState(props.sample ?? 'landscape');
  /** Debug: the scanning state stays until another case is chosen. */
  const [hold, setHold] = useState(false);
  const [step, setStep] = useState<Step>('camera');
  const [camera, setCamera] = useState<Camera>('pending');
  const [torch, setTorch] = useState(false);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [scale, setScale] = useState(1);

  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLImageElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  /** Where the shot comes from: the frame of the viewfinder, in viewport px. Null for a gallery photo. */
  const originRef = useRef<DOMRect | null>(null);

  const sampleSrc = sample === 'portrait' ? samplePortrait : sampleLandscape;

  // the layout is drawn for 393: narrower phones get the photo box scaled down with them
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1.15, el.clientWidth / DESIGN_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // camera on while the viewfinder is shown
  useEffect(() => {
    if (step !== 'camera') return;
    let cancelled = false;
    if (real) warmUp(); // the engine and the model load while the user is aiming
    setCamera('pending');
    const md = navigator.mediaDevices;
    if (!md?.getUserMedia) {
      setCamera('fallback');
      return;
    }
    md.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        const v = videoRef.current;
        if (v) {
          v.srcObject = stream;
          v.play().catch(() => undefined);
        }
        setCamera('live');
      })
      .catch(() => !cancelled && setCamera('fallback'));
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [step, stopCamera, real]);

  const applyTorch = useCallback((on: boolean) => {
    // inside the app the torch is switched natively; the camera track is tried as well (WebKit 17.5+, Android Chrome)
    nativeTorch(on);
    const track = streamRef.current?.getVideoTracks()[0];
    const caps = track?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
    if (track && caps?.torch) track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }).catch(() => undefined);
  }, []);

  const toggleTorch = () => {
    haptic('light');
    setTorch((on) => {
      applyTorch(!on);
      return !on;
    });
  };

  const startScan = useCallback(
    (p: Photo) => {
      setHold(false);
      if (torch) {
        applyTorch(false);
        setTorch(false);
      }
      setPhoto((prev) => {
        if (prev?.revoke) URL.revokeObjectURL(prev.src);
        return p;
      });
      setStep('scanning');
    },
    [torch, applyTorch],
  );

  const shoot = async () => {
    haptic('soft');
    originRef.current = frameRef.current?.getBoundingClientRect() ?? null;
    flashRef.current?.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    const v = videoRef.current;
    if (camera === 'live' && v && v.videoWidth > 0) {
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d')?.drawImage(v, 0, 0);
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.9));
      if (blob) return startScan({ src: URL.createObjectURL(blob), width: c.width, height: c.height, revoke: true });
    }
    if (!demo) return;
    const size = await loadSize(sampleSrc).catch(() => ({ width: 4, height: 3 }));
    startScan({ src: sampleSrc, ...size });
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    originRef.current = null;
    const src = URL.createObjectURL(file);
    try {
      const size = await loadSize(src);
      startScan({ src, ...size, revoke: true });
    } catch {
      URL.revokeObjectURL(src);
      setPhoto(null);
      setStep('error');
    }
  };

  // The shot travels from the viewfinder frame to its place on the next screen (one object, not two screens).
  useLayoutEffect(() => {
    const el = photoRef.current;
    const from = originRef.current;
    if (step !== 'scanning' || !el || !from) return;
    originRef.current = null;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = el.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    // One uniform scale (the photo is never squashed) and a clip that opens from the frame's shape to the full box:
    // a portrait shot starts as the landscape slice seen in the viewfinder and unfolds to its own height.
    const k = Math.max(from.width / to.width, from.height / to.height);
    const ix = Math.max(0, (to.width - from.width / k) / 2);
    const iy = Math.max(0, (to.height - from.height / k) / 2);
    const r = 16;
    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${k})`, clipPath: `inset(${iy}px ${ix}px round ${r / k}px)`, opacity: 1 },
        { transform: 'none', clipPath: `inset(0px 0px round ${r}px)`, opacity: 1 },
      ],
      { duration: 460, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
    );
  }, [step, photo]);

  // Recognition. A real photo is read on the device; the result is shown no earlier than `scanMs`, so the
  // scanning state never flashes by. The sample and the forced error keep the mock.
  useEffect(() => {
    if (step !== 'scanning' || hold || scanMs <= 0 || !photo) return;
    const ctrl = new AbortController();
    const wait = new Promise<void>((res) => window.setTimeout(res, scanMs));
    const isSample = !photo.revoke;
    const job: Promise<DocumentData | null> =
      outcome === 'error'
        ? Promise.resolve(null)
        : real && !isSample
          ? recognize(photo.src, { signal: ctrl.signal })
              .then((r) => r.data)
              .catch(() => null)
          : Promise.resolve(SAMPLE_DATA);
    Promise.all([job, wait]).then(([found]) => {
      if (ctrl.signal.aborted) return;
      if (found) setData(found);
      haptic(found ? 'success' : 'error');
      setStep(found ? 'result' : 'error');
    });
    return () => ctrl.abort();
  }, [step, outcome, scanMs, hold, photo, real]);

  /** Debug: jump straight to a state. States with a photo take the current one or the sample. */
  const jump = async (target: DebugCase, src?: string) => {
    if (target !== 'camera' && (!photo || (src !== undefined && photo.src !== src))) {
      const next = src ?? sampleSrc;
      const size = await loadSize(next).catch(() => ({ width: 4, height: 3 }));
      setPhoto((prev) => {
        if (prev?.revoke) URL.revokeObjectURL(prev.src);
        return { src: next, ...size };
      });
    }
    setHold(target === 'scanning');
    setStep(target);
  };

  const retake = () => {
    haptic('light');
    setStep('camera');
  };

  const close = () => {
    haptic('light');
    stopCamera();
    onClose?.();
  };

  const noCamera = camera === 'fallback' && !demo;
  const fit = photo ? fitPhoto(photo.width, photo.height, scale) : fitPhoto(4, 3, scale);
  const boxStyle = { '--box-w': `${fit.width}px`, '--box-h': `${fit.height}px`, '--box-top': `${fit.top}px` } as CSSProperties;

  return (
    <div ref={rootRef} className={s.screen} data-step={step} data-torch={torch || undefined}>
      {step === 'camera' && (
        <section className={s.camera} aria-label="Камера">
          <video ref={videoRef} className={s.feed} data-live={camera === 'live' || undefined} playsInline muted autoPlay />
          {demo && camera !== 'live' && <img className={s.feed} data-live="true" src={sampleSrc} alt="" />}
          <div className={s.dim} aria-hidden="true" />
          <img ref={frameRef} className={s.frame} src={frameUrl} width={343} height={216} alt="" />

          <div className={s.intro}>
            <h1 className={s.title}>Сканировать документ</h1>
            <p className={s.lead}>
              Подойдут ID-паспорт, загранпаспорт
              <br />
              или свидетельство о рождении
            </p>
          </div>

          <p className={s.hint}>
            <span className={`${s.icon} ${s.iconInfo}`} aria-hidden="true" />
            {noCamera ? 'Нет доступа к камере, загрузите фото' : 'Убедитесь, что все данные хорошо видны'}
          </p>

          <div className={s.controls}>
            <button type="button" className={s.control} aria-label="Загрузить из галереи" onPointerDown={() => haptic('light')} onClick={() => fileRef.current?.click()}>
              <span className={`${s.icon} ${s.iconGallery}`} aria-hidden="true" />
            </button>
            <button type="button" className={s.shutter} aria-label="Сфотографировать" disabled={noCamera} onClick={shoot}>
              <span className={s.shutterDisc} aria-hidden="true" />
            </button>
            <button type="button" className={s.control} aria-label="Фонарик" aria-pressed={torch} disabled={noCamera} onClick={toggleTorch}>
              <span className={`${s.icon} ${s.iconFlash}`} aria-hidden="true" />
            </button>
          </div>
          <input
            ref={fileRef}
            className={s.file}
            type="file"
            accept="image/*"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              pickFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <div ref={flashRef} className={s.flash} aria-hidden="true" />
        </section>
      )}

      {step !== 'camera' && (
        <section className={s.review} style={boxStyle} data-orientation={fit.orientation} aria-live="polite">
          {photo && (
            <div ref={photoRef} className={s.photo}>
              <img className={s.photoImg} src={photo.src} alt="Снимок документа" />
              <div className={s.scrim} aria-hidden="true" />
              {/* stays mounted after the scan so the dots fade out instead of vanishing */}
              <ScanParticles className={s.particles} density={density} data-on={step === 'scanning' || undefined} paused={step !== 'scanning'} />
              {step === 'error' && <Corners className={s.corners} width={fit.width} height={fit.height} />}
            </div>
          )}

          {step === 'scanning' && (
            <div className={s.status} key="scanning">
              <p className={s.statusTitle}>
                <span className={s.spinner} aria-hidden="true" />
                Сканируем документ
              </p>
              <p className={`${s.statusText} ${s.shimmer}`}>Распознаём данные, займёт немного времени</p>
            </div>
          )}

          {step === 'error' && (
            <>
              <div className={s.status} key="error" role="alert">
                <p className={s.statusTitle}>Не удалось распознать документ</p>
                <p className={s.statusText}>Переснимите документ, чтобы все данные были хорошо видны</p>
              </div>
              <div className={s.footer}>
                <Button fullWidth onClick={retake}>
                  Переснять документ
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      <Appbar
        className={s.appbar}
        surface="cover"
        rightIcons={1}
        statusBar={statusBar}
        left={<IconButton variant="glass-light" size={40} radius="full" aria-label="Закрыть" icon={<span className={`${s.icon} ${s.iconClose}`} />} onClick={close} />}
      />

      {debug && (
        <DebugPanel
          current={step}
          onCase={(id) => jump(id)}
          failNext={outcome === 'error'}
          onFailNext={(v) => setOutcome(v ? 'error' : 'success')}
          portrait={sample === 'portrait'}
          onPortrait={(v) => {
            setSample(v ? 'portrait' : 'landscape');
            // the photo on screen is the sample: swap it right away to compare the two formats
            if (step !== 'camera' && photo && !photo.revoke) jump(step, v ? samplePortrait : sampleLandscape);
          }}
          demo={demo}
          onDemo={setDemo}
          scanMs={scanMs}
          onScanMs={setScanMs}
          density={density}
          onDensity={setDensity}
          real={real}
          onReal={setReal}
        />
      )}

      <BottomSheet
        open={step === 'result'}
        onOpenChange={(open) => !open && step === 'result' && setStep('camera')}
        aria-label="Данные документа"
        showClose={false}
        primaryAction={{ label: 'Подтвердить', onClick: close }}
        secondaryAction={{ label: 'Сканировать заново', onClick: retake }}
      >
        <div className={s.data}>
          <div className={s.person}>
            <span className={s.avatar} aria-hidden="true">
              <span className={`${s.icon} ${s.iconUser}`} />
            </span>
            <p className={s.name}>{data.name}</p>
            <p className={s.check}>
              Сверьте данные с документом
              <br />и подтвердите их
            </p>
          </div>
          <p className={s.doc}>
            <span className={s.docIcon} aria-hidden="true" />
            <span>{data.docLabel}</span>
            <span aria-hidden="true">∙</span>
            <b>{data.number}</b>
          </p>
          <dl className={s.fields}>
            {[
              ['Дата рождения', data.birthDate],
              ['Пол', data.sex],
              ['Гражданство', data.nationality],
              ['Срок окончания', data.expiry],
            ].map(([k, v]) => (
              <div key={k} className={s.field}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </BottomSheet>
    </div>
  );
}

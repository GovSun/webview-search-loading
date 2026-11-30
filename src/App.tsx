import { useEffect, useState } from 'react';
import { readParams } from './components/TrainWindow/params';
import { HomeIndicatorMock, StatusBarMock } from './preview/mocks';
import { StatusBar } from './preview/StatusBar';
import { SearchLoadingScreen } from './screens/SearchLoadingScreen';
import { TrainResultsScreen } from './screens/TrainResultsScreen';
import { PassportScanScreen } from './screens/PassportScan/PassportScanScreen';
import { TrainSeatsScreen, readSeatsParams } from './screens/TrainSeats/TrainSeatsScreen';
import { nativeBack } from './lib/native';
import s from './preview/Preview.module.css';

const PHONE = '(max-width: 480px)';

function useIsPhone() {
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

/**
 * On a phone (the webview) the screen fills the viewport and the native status bar sits above it.
 * On a desktop browser it is shown in a 360 × 800 frame with the status bar from Figma for review.
 */
export default function App() {
  const phone = useIsPhone();

  // `?mode=scan`: the passport scan flow (Figma «ЖД Поезда» 955:64388). `&result=error`, `&sample=portrait` for the preview.
  if (readParams().mode === 'scan') {
    const q = new URLSearchParams(window.location.search);
    const props = {
      outcome: q.get('result') === 'error' ? ('error' as const) : ('success' as const),
      sample: q.get('sample') === 'portrait' ? ('portrait' as const) : ('landscape' as const),
      scanMs: Number(q.get('ms')) || undefined,
      demo: !phone || q.get('demo') === '1',
      debug: q.get('debug') !== '0',
      onClose: () => void (nativeBack() || history.back()),
    };
    if (phone) {
      return (
        <div className={s.full}>
          <PassportScanScreen {...props} />
        </div>
      );
    }
    return (
      <div className={s.stage}>
        <div className={`${s.device} ${s.deviceTall}`}>
          <PassportScanScreen statusBar={<StatusBarMock />} {...props} />
          <span aria-hidden="true" className={s.homeLight} />
        </div>
      </div>
    );
  }

  // `?mode=seats`: the train seat selection (Figma «ЖД Поезда» → «Выбор места»). `?car=`, `?scenario=`, `?booking=`, `?debug=0`.
  if (readParams().mode === 'seats') {
    const props = readSeatsParams();
    if (phone) {
      return (
        <div className={s.full}>
          <TrainSeatsScreen {...props} />
        </div>
      );
    }
    return (
      <div className={s.stage}>
        <div className={`${s.device} ${s.deviceTall}`}>
          <TrainSeatsScreen statusBar={<StatusBarMock />} homeIndicator {...props} />
        </div>
      </div>
    );
  }

  // `?mode=train`: the train results screen (Figma «ЖД Поезда» 865:116355), 393 × 852 in the preview frame.
  if (readParams().mode === 'train') {
    if (phone) {
      return (
        <div className={s.full}>
          <TrainResultsScreen onBack={() => history.back()} />
        </div>
      );
    }
    return (
      <div className={s.stage}>
        <div className={`${s.device} ${s.deviceTall}`}>
          <TrainResultsScreen statusBar={<StatusBarMock />} onBack={() => history.back()} />
          <HomeIndicatorMock />
        </div>
      </div>
    );
  }

  const screen = <SearchLoadingScreen onBack={() => history.back()} />;

  if (phone) return <div className={s.full}>{screen}</div>;
  return (
    <div className={s.stage}>
      <div className={s.device}>
        <StatusBar />
        {screen}
      </div>
    </div>
  );
}

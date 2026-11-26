import type { ReactNode, SVGProps } from 'react';
import { Appbar, AppbarButton, AppbarSummary, ArrowsUpDownIcon, Chip, ChevronIcon, FilterChip } from '@mtravel/ui';
import { TrainWindow } from '../components/TrainWindow/TrainWindow';
import loading from './SearchLoadingScreen.module.css';
import s from './TrainResultsScreen.module.css';

/**
 * Figma «ЖД Поезда» → «Результаты · Бишкек — Балыкчы» (865:116355): the header and the quick filters
 * are DS components (Appbar variant="filter", AppbarSummary, FilterChip, Chip); the results area
 * shows the train window and the search message.
 */

/** Figma `pets` (imgPets.svg, 16 px): a temporary local icon in the file, there is no DS glyph yet. */
const PetsIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false" {...p}>
    <path d="M2.99999 7.66663C2.53333 7.66663 2.13777 7.5044 1.81333 7.17996C1.49333 6.85996 1.33333 6.46663 1.33333 5.99997C1.33333 5.52886 1.49555 5.13331 1.82 4.81331C2.13999 4.49331 2.53333 4.33332 2.99999 4.33332C3.46665 4.33332 3.86221 4.49331 4.18665 4.81331C4.51109 5.13331 4.67109 5.52886 4.66664 5.99997C4.6622 6.47108 4.5022 6.86441 4.18665 7.17996C3.86221 7.5044 3.46665 7.66663 2.99999 7.66663ZM4.81998 4.51331C4.49553 4.19332 4.33331 3.79999 4.33331 3.33332C4.33331 2.86666 4.49553 2.47111 4.81998 2.14666C5.13997 1.82667 5.53331 1.66667 5.99997 1.66667C6.46663 1.66667 6.86218 1.82667 7.18663 2.14666C7.51107 2.46666 7.67107 2.86221 7.66662 3.33332C7.66218 3.80443 7.50218 4.19776 7.18663 4.51331C6.86218 4.83776 6.46663 4.99998 5.99997 4.99998C5.53331 4.99998 5.13997 4.83776 4.81998 4.51331ZM8.81995 4.51331C8.49551 4.19332 8.33329 3.79999 8.33329 3.33332C8.33329 2.86666 8.49551 2.47111 8.81995 2.14666C9.13995 1.82667 9.53328 1.66667 9.99994 1.66667C10.4666 1.66667 10.8622 1.82667 11.1866 2.14666C11.511 2.46666 11.671 2.86221 11.6666 3.33332C11.6622 3.80443 11.5022 4.19776 11.1866 4.51331C10.8622 4.83776 10.4666 4.99998 9.99994 4.99998C9.53328 4.99998 9.13995 4.83776 8.81995 4.51331ZM12.9999 7.66663C12.5333 7.66663 12.1399 7.5044 11.8199 7.17996C11.4955 6.85996 11.3333 6.46663 11.3333 5.99997C11.3333 5.53331 11.4955 5.13775 11.8199 4.81331C12.1399 4.49331 12.5333 4.33332 12.9999 4.33332C13.4666 4.33332 13.8621 4.49331 14.1866 4.81331C14.511 5.13331 14.671 5.52886 14.6666 5.99997C14.6621 6.47108 14.5021 6.86441 14.1866 7.17996C13.8621 7.5044 13.4666 7.66663 12.9999 7.66663ZM4.43331 14.3332C3.93109 14.3332 3.5111 14.1421 3.17332 13.7599C2.83555 13.3777 2.66666 12.9244 2.66666 12.3999C2.66666 11.8222 2.86443 11.3155 3.25999 10.8799C3.65554 10.4488 4.04665 10.0222 4.43331 9.59995C4.75331 9.25328 5.03109 8.87773 5.26664 8.47329C5.50219 8.06885 5.77997 7.68885 6.09997 7.33329C6.34441 7.04441 6.62885 6.80441 6.9533 6.6133C7.27329 6.42663 7.62218 6.3333 7.99996 6.3333C8.37773 6.3333 8.72884 6.42219 9.05328 6.59997C9.37328 6.77774 9.65772 7.01107 9.90661 7.29996C10.2177 7.65551 10.4933 8.03773 10.7333 8.44662C10.9733 8.85995 11.2533 9.24439 11.5733 9.59995C11.9644 10.0222 12.3555 10.4488 12.7466 10.8799C13.1377 11.3155 13.3333 11.8222 13.3333 12.3999C13.3333 12.9199 13.1644 13.3733 12.8266 13.7599C12.4888 14.1466 12.0688 14.3377 11.5666 14.3332C10.9666 14.3332 10.3711 14.2821 9.77994 14.1799C9.19328 14.0821 8.59995 14.0332 7.99996 14.0332C7.39996 14.0332 6.80663 14.0821 6.21997 14.1799C5.62886 14.2821 5.03331 14.3332 4.43331 14.3332Z" />
  </svg>
);

type Props = {
  /** Desktop-preview status-bar mock (the app has the native one). */
  statusBar?: ReactNode;
  onBack?: () => void;
  onEditSearch?: () => void;
  onSort?: () => void;
  onOpenAllFilters?: () => void;
};

export function TrainResultsScreen({ statusBar, onBack, onEditSearch, onSort, onOpenAllFilters }: Props) {
  const message = 'Ищем билеты на поезд....';
  return (
    <div className={s.screen}>
      <div className={s.header}>
        <Appbar
          variant="filter"
          surface="solid"
          statusBar={statusBar}
          left={<AppbarButton size={36} icon={<ChevronIcon direction="left" size={24} />} label="Назад" bold onClick={onBack} />}
          center={<AppbarSummary title="Бишкек — Балыкчы" subtitle="сб, 20 июн · 2 пассажира" onClick={onEditSearch} />}
          // Figma icon: arrows down / up (sort). The DS has ArrowsUpDownIcon, drawn the other way round: mirrored here.
          right={<AppbarButton size={36} icon={<ArrowsUpDownIcon style={{ transform: 'scaleX(-1)' }} />} label="Сортировка" onClick={onSort} />}
          bottom={
            <>
              <FilterChip onClick={onOpenAllFilters} />
              <Chip>Есть места</Chip>
              <Chip trailing="chevron" aria-haspopup="dialog">
                Время
              </Chip>
              <Chip trailing="chevron" aria-haspopup="dialog">
                Класс вагона
              </Chip>
              <Chip icon={<PetsIcon />}>Можно с животными</Chip>
            </>
          }
        />
      </div>

      <main className={s.results}>
        <div className={s.loader} role="status" aria-live="polite">
          <TrainWindow />
          <p className={loading.message}>
            {message}
            <span className={loading.shimmer} aria-hidden="true">
              {message}
            </span>
          </p>
        </div>
      </main>
    </div>
  );
}

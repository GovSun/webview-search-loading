/*
 * Desktop-preview mocks of the iOS chrome (the app has the real one): the status bar (Figma
 * iOS_StatusBar: 9:41, signal, Wi-Fi, battery, in currentColor) and the home indicator
 * (134 × 5, 8 px from the bottom). Same drawing as the DS Storybook phone kit.
 */
export function StatusBarMock() {
  return (
    <div
      aria-hidden="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: '100%',
        padding: '10px 30px 0 44px',
        boxSizing: 'border-box',
        font: '600 17px/22px -apple-system, "SF Pro Text", system-ui, sans-serif',
      }}
    >
      <span>9:41</span>
      <svg width="78" height="13" viewBox="0 0 78 13" fill="currentColor">
        <rect x="0" y="8" width="3" height="5" rx="1" />
        <rect x="5" y="6" width="3" height="7" rx="1" />
        <rect x="10" y="3" width="3" height="10" rx="1" />
        <rect x="15" y="0" width="3" height="13" rx="1" />
        <path d="M33 3.2c2.4 0 4.6.9 6.2 2.5l1.2-1.2A10.5 10.5 0 0 0 33 1.5c-2.9 0-5.5 1.1-7.4 3l1.2 1.2A8.7 8.7 0 0 1 33 3.2Zm0 3.4c1.4 0 2.8.6 3.8 1.5l1.2-1.2a7 7 0 0 0-10 0l1.2 1.2c1-.9 2.4-1.5 3.8-1.5Zm0 3.4c.5 0 1 .2 1.4.6L33 12l-1.4-1.4c.4-.4.9-.6 1.4-.6Z" />
        <rect x="50.5" y="0.5" width="24" height="12" rx="3.5" fill="none" stroke="currentColor" opacity="0.4" />
        <rect x="52" y="2" width="21" height="9" rx="2" />
        <rect x="75.5" y="4" width="1.5" height="5" rx="0.75" opacity="0.4" />
      </svg>
    </div>
  );
}

export function HomeIndicatorMock() {
  return (
    <span
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: '50%',
        bottom: 8,
        width: 134,
        height: 5,
        marginLeft: -67,
        borderRadius: 3,
        background: 'var(--color-text-primary)',
      }}
    />
  );
}

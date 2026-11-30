/**
 * Bridge to the MBank app (same contract as webview-excursion-detail): one handler,
 * `window.webkit.messageHandlers.mbank.postMessage(msg)`. Outside the app every call falls back to the web API.
 */
type Msg =
  | { type: 'haptic'; style: 'light' | 'soft' | 'success' | 'error' }
  | { type: 'torch'; on: boolean }
  | { type: 'back' }
  | { type: 'cta'; action: 'checkout' }
  | { type: 'statusBar'; style: 'light' | 'dark' };

function post(msg: Msg): boolean {
  const h = (window as unknown as { webkit?: { messageHandlers?: { mbank?: { postMessage: (m: unknown) => void } } } }).webkit
    ?.messageHandlers?.mbank;
  if (!h) return false;
  try {
    h.postMessage(msg);
    return true;
  } catch {
    return false;
  }
}

const PATTERN: Record<Extract<Msg, { type: 'haptic' }>['style'], number | number[]> = {
  light: 8,
  soft: 12,
  success: [10, 60, 14],
  error: [16, 50, 16, 50, 16],
};

/** A short tap of the Taptic Engine through the app; Android Chrome gets `navigator.vibrate`; iOS Safari has neither. */
export function haptic(style: Extract<Msg, { type: 'haptic' }>['style'] = 'light') {
  if (post({ type: 'haptic', style })) return;
  try {
    navigator.vibrate?.(PATTERN[style]);
  } catch {
    /* not allowed before a user gesture */
  }
}

/** Asks the app to switch the torch. Returns false outside the app: the caller then tries the camera track. */
export const nativeTorch = (on: boolean) => post({ type: 'torch', on });

export const nativeBack = () => post({ type: 'back' });

/** The booking is done: the app opens its checkout (same message as the excursion detail's `cta('checkout')`). */
export const nativeCheckout = () => post({ type: 'cta', action: 'checkout' });

/** Status-bar content colour: `dark` over a white appbar, `light` to hand back to the host's default. */
export const nativeStatusBar = (style: 'light' | 'dark') => post({ type: 'statusBar', style });

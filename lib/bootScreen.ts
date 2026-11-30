interface BootHook {
  step: (fraction: number, label: string) => void;
}

declare global {
  interface Window {
    __boot?: BootHook;
  }
}

/** Fill the bar and fade the static boot screen out (left in the DOM: React owns that node). */
export function liftBootScreen(): void {
  window.__boot?.step(1, 'Launching...');
  const boot = document.getElementById('boot');
  if (!boot || boot.classList.contains('out')) return;
  boot.classList.add('out');
}

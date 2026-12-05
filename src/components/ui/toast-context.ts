import { createContext, useContext } from 'react';

export interface ToastOptions {
  message: string;
  action?: { label: string; onClick: () => void };
  tone?: 'default' | 'success' | 'error';
  durationMs?: number;
}

export const ToastContext = createContext<(options: ToastOptions) => void>(() => undefined);

export function useToast() {
  return useContext(ToastContext);
}

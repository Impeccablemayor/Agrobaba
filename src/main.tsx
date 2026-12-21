import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { startQueryPersistence } from './lib/queryPersist';
import './styles/style.css';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { MessagesProvider } from './contexts/MessagesContext';
import { NotificationsProvider } from './contexts/NotificationsContext';
import { ToastProvider } from './contexts/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initSentry } from './lib/sentry';
import App from './App.tsx';

initSentry();
// IndexedDB restore is non-critical: defer it past first paint so it cannot compete with
// hero rendering on low-end phones. Strict allowlist in queryPersist.ts (no auth/cart/orders).
const defer = window.requestIdleCallback?.bind(window)
  ?? ((cb: IdleRequestCallback) => window.setTimeout(cb, 1));
defer(() => startQueryPersistence(queryClient), { timeout: 2000 });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <CartProvider>
              <MessagesProvider>
                <NotificationsProvider>
                  <ErrorBoundary>
                    <App />
                  </ErrorBoundary>
                </NotificationsProvider>
              </MessagesProvider>
            </CartProvider>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);


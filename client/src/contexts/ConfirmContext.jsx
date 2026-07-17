import { createContext, useCallback, useContext, useRef, useState } from 'react';
import ConfirmModal from '../components/modals/ConfirmModal';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'warning',
    confirmText: undefined,
    cancelText: 'Cancel',
    hideCancel: false,
    loading: false,
  });
  const resolverRef = useRef(null);

  const close = useCallback((result) => {
    setState((s) => ({ ...s, isOpen: false, loading: false }));
    resolverRef.current?.(result);
    resolverRef.current = null;
  }, []);

  const openModal = useCallback((options) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setState({
        isOpen: true,
        title: options.title || 'Confirm',
        message: options.message || 'Are you sure?',
        type: options.type || 'warning',
        confirmText: options.confirmText,
        cancelText: options.cancelText || 'Cancel',
        hideCancel: Boolean(options.hideCancel),
        loading: false,
      });
    });
  }, []);

  /** Promise-based confirm. Resolves true/false. */
  const confirm = useCallback((options) => openModal({
    type: 'delete',
    cancelText: 'Cancel',
    ...options,
    hideCancel: false,
  }), [openModal]);

  /** Alert-style modal (OK only). */
  const alert = useCallback((options) => openModal({
    type: 'info',
    hideCancel: true,
    confirmText: 'OK',
    ...options,
    cancelText: undefined,
  }), [openModal]);

  const success = useCallback((message, title = 'Success') =>
    alert({ type: 'success', title, message, confirmText: 'OK' }), [alert]);

  const error = useCallback((message, title = 'Something went wrong') =>
    alert({ type: 'error', title, message, confirmText: 'Close' }), [alert]);

  const warning = useCallback((message, title = 'Warning') =>
    alert({ type: 'warning', title, message, confirmText: 'OK' }), [alert]);

  const info = useCallback((message, title = 'Information') =>
    alert({ type: 'info', title, message, confirmText: 'OK' }), [alert]);

  const setLoading = useCallback((loading) => {
    setState((s) => (s.isOpen ? { ...s, loading } : s));
  }, []);

  const value = {
    confirm,
    alert,
    success,
    error,
    warning,
    info,
    setLoading,
  };

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <ConfirmModal
        isOpen={state.isOpen}
        title={state.title}
        message={state.message}
        type={state.type}
        confirmText={state.confirmText}
        cancelText={state.cancelText}
        hideCancel={state.hideCancel}
        loading={state.loading}
        onConfirm={() => close(true)}
        onCancel={() => close(false)}
      />
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within ConfirmProvider');
  }
  return ctx;
}

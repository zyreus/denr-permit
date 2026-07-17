import { Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { motion } from 'framer-motion';
import {
  TrashIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  InformationCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

const TYPE_CONFIG = {
  delete: {
    icon: TrashIcon,
    iconWrap: 'bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400',
    confirmBtn: 'bg-red-600 hover:bg-red-700 focus:ring-red-500 text-white',
    defaultConfirm: 'Delete',
  },
  danger: {
    icon: TrashIcon,
    iconWrap: 'bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400',
    confirmBtn: 'bg-red-600 hover:bg-red-700 focus:ring-red-500 text-white',
    defaultConfirm: 'Delete',
  },
  warning: {
    icon: ExclamationTriangleIcon,
    iconWrap: 'bg-yellow-100 text-yellow-600 dark:bg-yellow-950/50 dark:text-yellow-400',
    confirmBtn: 'bg-yellow-500 hover:bg-yellow-600 focus:ring-yellow-500 text-white',
    defaultConfirm: 'Continue',
  },
  success: {
    icon: CheckCircleIcon,
    iconWrap: 'bg-green-100 text-green-600 dark:bg-green-950/50 dark:text-green-400',
    confirmBtn: 'bg-green-600 hover:bg-green-700 focus:ring-green-500 text-white',
    defaultConfirm: 'OK',
  },
  info: {
    icon: InformationCircleIcon,
    iconWrap: 'bg-blue-100 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
    confirmBtn: 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500 text-white',
    defaultConfirm: 'OK',
  },
  error: {
    icon: XCircleIcon,
    iconWrap: 'bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400',
    confirmBtn: 'bg-red-600 hover:bg-red-700 focus:ring-red-500 text-white',
    defaultConfirm: 'Close',
  },
  save: {
    icon: CheckCircleIcon,
    iconWrap: 'bg-green-100 text-green-600 dark:bg-green-950/50 dark:text-green-400',
    confirmBtn: 'bg-green-600 hover:bg-green-700 focus:ring-green-500 text-white',
    defaultConfirm: 'Save',
  },
};

/**
 * Reusable confirmation / alert modal.
 * Replaces window.confirm(), window.alert(), and window.prompt() UX.
 */
export default function ConfirmModal({
  isOpen,
  title = 'Confirm',
  message = 'Are you sure?',
  type = 'warning',
  confirmText,
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  loading = false,
  hideCancel = false,
}) {
  const config = TYPE_CONFIG[type] || TYPE_CONFIG.warning;
  const Icon = config.icon;
  const confirmLabel = confirmText || config.defaultConfirm;

  return (
    <Transition show={isOpen} as={Fragment}>
      <Dialog
        onClose={() => {
          if (!loading) onCancel?.();
        }}
        className="relative z-[4000]"
      >
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 flex items-center justify-center p-4">
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0 scale-95"
            enterTo="opacity-100 scale-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100 scale-100"
            leaveTo="opacity-0 scale-95"
          >
            <Dialog.Panel
              as={motion.div}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-[500px] rounded-2xl bg-white dark:bg-gray-900 p-8 shadow-2xl border border-transparent dark:border-gray-800"
            >
              <div className="flex flex-col items-center text-center">
                <div className={`mb-4 flex h-14 w-14 items-center justify-center rounded-full ${config.iconWrap}`}>
                  <Icon className="h-7 w-7" />
                </div>

                <Dialog.Title className="text-xl font-bold text-gray-900 dark:text-gray-100">
                  {title}
                </Dialog.Title>

                <Dialog.Description
                  as="div"
                  className="mt-3 text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line leading-relaxed"
                >
                  {message}
                </Dialog.Description>
              </div>

              <div className={`mt-8 flex flex-col-reverse sm:flex-row gap-3 ${hideCancel ? 'justify-center' : 'sm:justify-end'}`}>
                {!hideCancel && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={onCancel}
                    className="px-5 py-2.5 rounded-full text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
                  >
                    {cancelText}
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={onConfirm}
                  className={`px-5 py-2.5 rounded-full text-sm font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 ${config.confirmBtn}`}
                >
                  {loading && (
                    <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  )}
                  {loading ? 'Please wait…' : confirmLabel}
                </button>
              </div>
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition>
  );
}

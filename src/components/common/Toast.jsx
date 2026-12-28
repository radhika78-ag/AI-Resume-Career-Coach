import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0 no-print">
      <AnimatePresence>
        {toasts.map((toast) => {
          const icon =
            toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-brand-error shrink-0" />
            ) : toast.type === 'info' ? (
              <Info className="w-4 h-4 text-brand-primary shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-brand-success shrink-0" />
            );
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-white border border-brand-border shadow-elevated text-sm text-brand-plum"
            >
              {icon}
              <span className="flex-1 font-medium leading-snug">{toast.message}</span>
              <button
                onClick={() => dismissToast(toast.id)}
                className="text-brand-muted hover:text-brand-plum p-0.5 rounded"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

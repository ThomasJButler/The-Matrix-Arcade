import React, { useEffect, useRef } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRegisterSW } from 'virtual:pwa-register/react';

const SNOOZE_MS = 120_000;

export const PWAUpdatePrompt: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      if (import.meta.env.DEV) console.error('SW registration error:', error);
    },
  });

  const snoozeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swWaiting = useRef(false);

  useEffect(() => {
    if (needRefresh) {
      swWaiting.current = true;
    }
  }, [needRefresh]);

  useEffect(() => {
    return () => {
      if (snoozeTimer.current) clearTimeout(snoozeTimer.current);
    };
  }, []);

  const close = () => {
    setNeedRefresh(false);
    if (snoozeTimer.current) clearTimeout(snoozeTimer.current);
    snoozeTimer.current = setTimeout(() => {
      if (swWaiting.current) {
        setNeedRefresh(true);
      }
    }, SNOOZE_MS);
  };

  const updateSW = () => {
    swWaiting.current = false;
    updateServiceWorker(true);
  };

  return (
    <AnimatePresence>
      {needRefresh && (
        <motion.div
          className="fixed top-8 left-1/2 transform -translate-x-1/2 z-50"
          role="alertdialog"
          aria-labelledby="pwa-update-title"
          aria-describedby="pwa-update-desc"
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
        >
          <div className="kit-toast">
            <div className="kit-toast__plate skin-plate">
              <RefreshCw className="animate-spin" aria-hidden="true" />
              <h4 id="pwa-update-title">
                NEW VERSION AVAILABLE
              </h4>
              <button
                onClick={close}
                aria-label="Dismiss update notification"
                className="kit-toast__close"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="kit-toast__body backdrop-blur-md flex items-center gap-3">
              <p id="pwa-update-desc" className="flex-1 font-mono text-green-300 text-xs">
                Reload to get the latest features and improvements
              </p>
              <button
                onClick={updateSW}
                className="skin-button-primary"
              >
                RELOAD
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

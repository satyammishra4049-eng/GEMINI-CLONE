'use client';

import { motion, AnimatePresence } from 'framer-motion';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  darkMode: boolean;
  onThemeChange: (value: boolean) => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, darkMode, onThemeChange }) => (
  <AnimatePresence>
    {isOpen ? (
      <motion.div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="w-full max-w-md rounded-3xl border border-gemini-line bg-gemini-surface p-8 shadow-glow"
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-xl font-medium text-white">Settings</h2>
            <button
              type="button"
              className="text-sm text-neutral-400 hover:text-orange-400"
              onClick={onClose}
            >
              Close
            </button>
          </div>
          <div className="rounded-2xl border border-gemini-line bg-gemini-elevated p-5">
            <h3 className="font-medium text-white">Appearance</h3>
            <p className="mt-1 text-sm text-neutral-500">Orange & black theme is the default Gemini-style look.</p>
            <button
              type="button"
              className="mt-4 rounded-full border border-orange-500/40 px-5 py-2.5 text-sm text-orange-300 transition hover:bg-orange-500/10"
              onClick={() => onThemeChange(!darkMode)}
            >
              {darkMode ? 'Dark mode (active)' : 'Switch to dark'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    ) : null}
  </AnimatePresence>
);

export default SettingsModal;

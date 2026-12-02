import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Info,
  ShieldAlert,
  X,
} from 'lucide-react';
import { modalBackdropVariants, modalContentVariants, drawerVariants } from '../../motion/variants';
import { useApp } from '../../contexts/AppContext';

export const AnimatedCounter: React.FC<{
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
}> = ({ value, decimals = 0, prefix = '', suffix = '' }) => {
  const shouldReduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(shouldReduceMotion ? value : 0);

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 650;
    const initial = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(initial + (value - initial) * eased);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, shouldReduceMotion]);

  const formatted = display.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

export type SemanticTone = 'green' | 'yellow' | 'red' | 'grey' | 'blue';

export function getStatusTone(status: string): SemanticTone {
  const s = status.toLowerCase();
  if (
    ['active', 'completed', 'approved', 'renewed', 'paid', 'healthy', 'verified', 'verified (demo)', 'operational', 'resolved', 'closed', 'converted to tenancy', 'verified & published'].some(
      (k) => s.includes(k)
    )
  ) {
    return 'green';
  }
  if (
    ['expiring', 'warning', 'requires attention', 'more information', 'service due', 'investigating', 'awaiting', 'under review', 'pending tenant confirmation', 'action required', 'pending renewal'].some(
      (k) => s.includes(k)
    )
  ) {
    return 'yellow';
  }
  if (
    ['expired', 'critical', 'rejected', 'overdue', 'disputed', 'unverified'].some((k) =>
      s.includes(k)
    )
  ) {
    return 'red';
  }
  if (['in progress', 'scheduled', 'assigned', 'for rent', 'for sale', 'sandbox ready'].some((k) => s.includes(k))) {
    return 'blue';
  }
  return 'grey';
}

export const StatusText: React.FC<{ status: string; className?: string }> = ({
  status,
  className = '',
}) => {
  const tone = getStatusTone(status);
  const colorMap: Record<SemanticTone, string> = {
    green: 'text-[#21966A]',
    yellow: 'text-[#B57B14]',
    red: 'text-[#D94B4B]',
    blue: 'text-[#3985C9]',
    grey: 'text-[#68778B]',
  };
  const barMap: Record<SemanticTone, string> = {
    green: 'bg-[#21966A]',
    yellow: 'bg-[#E5AA32]',
    red: 'bg-[#D94B4B]',
    blue: 'bg-[#3985C9]',
    grey: 'bg-[#68778B]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${colorMap[tone]} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-sm shrink-0 ${barMap[tone]}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
};

export const KPICard: React.FC<{
  label: string;
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  subtext?: string;
  accentGold?: boolean;
  onClick?: () => void;
}> = ({ label, value, decimals = 0, prefix = '', suffix = '', subtext, accentGold, onClick }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-start w-full bg-white border border-[#E5EAF0] rounded-xl p-5 transition-all duration-200 ${
        onClick
          ? 'hover:border-[#142B49]/30 hover:-translate-y-0.5 hover:shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-[#142B49]'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium text-[#68778B] truncate">{label}</span>
        {accentGold && <span className="w-2 h-0.5 bg-[#C5A46D] shrink-0" aria-hidden="true" />}
      </div>
      <div className="text-2xl font-display font-bold text-[#17283F] tracking-tight tabular-nums">
        <AnimatedCounter value={value} decimals={decimals} prefix={prefix} suffix={suffix} />
      </div>
      {subtext && <p className="text-xs text-[#68778B] mt-1.5 truncate">{subtext}</p>}
    </Tag>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidthClass = 'max-w-3xl', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-[#142B49]/40 backdrop-blur-[2px]"
          />
          <motion.div
            variants={modalContentVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={`relative w-full ${maxWidthClass} bg-white border border-[#E5EAF0] rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden`}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5EAF0] shrink-0">
              <div className="min-w-0">
                <h3 className="text-lg font-display font-semibold text-[#17283F] truncate">{title}</h3>
                {subtitle && <p className="text-xs text-[#68778B] mt-0.5 truncate">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="p-2 rounded-lg text-[#68778B] hover:text-[#17283F] hover:bg-[#F5F6F8] transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => {
  const { isRtl } = useApp();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-[#142B49]/35 backdrop-blur-[2px]"
          />
          <motion.div
            variants={drawerVariants(isRtl)}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative w-full max-w-xl bg-white border-s border-[#E5EAF0] shadow-2xl h-full flex flex-col overflow-hidden z-10"
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5EAF0] shrink-0">
              <div className="min-w-0">
                <h3 className="text-lg font-display font-semibold text-[#17283F] truncate">{title}</h3>
                {subtitle && <p className="text-xs text-[#68778B] mt-0.5 truncate">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="p-2 rounded-lg text-[#68778B] hover:text-[#17283F] hover:bg-[#F5F6F8] transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="bg-white border border-[#E5EAF0] rounded-xl p-10 text-center flex flex-col items-center justify-center">
    <div className="w-11 h-11 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex items-center justify-center text-[#68778B] mb-3">
      <FolderOpen className="w-5 h-5" />
    </div>
    <h4 className="text-sm font-semibold text-[#17283F]">{title}</h4>
    <p className="text-xs text-[#68778B] max-w-md mt-1 leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#142B49] rounded-lg hover:bg-[#203B5C] transition-colors whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const PermissionDeniedScreen: React.FC<{ moduleName: string }> = ({ moduleName }) => (
  <div className="bg-white border border-[#E5EAF0] rounded-xl p-10 text-center max-w-lg mx-auto my-10">
    <div className="w-12 h-12 rounded-xl bg-[#D94B4B]/10 text-[#D94B4B] flex items-center justify-center mx-auto mb-3">
      <ShieldAlert className="w-6 h-6" />
    </div>
    <h3 className="text-base font-semibold text-[#17283F]">Access Not Authorised</h3>
    <p className="text-xs text-[#68778B] mt-2 leading-relaxed">
      Your current role does not hold permission to view or modify <span className="font-medium text-[#17283F]">{moduleName}</span>.
      In production, access boundaries are enforced both in the UI and on the FastAPI backend.
    </p>
  </div>
);

export const SkeletonBlock: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="bg-white border border-[#E5EAF0] rounded-xl p-6 space-y-3 animate-pulse">
    <div className="h-4 bg-[#E5EAF0] rounded w-1/3" />
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-10 bg-[#F5F6F8] rounded-lg w-full" />
    ))}
  </div>
);

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  return (
    <div className="fixed bottom-4 end-4 z-[60] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => {
          const icon =
            toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#21966A] shrink-0" />
            ) : toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-[#D94B4B] shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-[#3985C9] shrink-0" />
            );
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-auto bg-white border border-[#E5EAF0] shadow-lg rounded-xl px-4 py-3 flex items-start gap-3"
            >
              {icon}
              <p className="text-xs text-[#17283F] flex-1 leading-relaxed">{toast.text}</p>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-[#68778B] hover:text-[#17283F]"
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
};

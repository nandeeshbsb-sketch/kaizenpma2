import type { Variants, Transition } from 'motion/react';

export const APPLE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const pageTransition: Transition = {
  duration: 0.26,
  ease: APPLE_EASE,
};

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: pageTransition },
  exit: { opacity: 0, y: -6, transition: { duration: 0.18, ease: APPLE_EASE } },
};

export const fadeRevealVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: APPLE_EASE },
  },
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: APPLE_EASE },
  },
};

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2, ease: APPLE_EASE } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: APPLE_EASE } },
};

export const modalContentVariants: Variants = {
  hidden: { opacity: 0, scale: 0.97, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.24, ease: APPLE_EASE },
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 8,
    transition: { duration: 0.16, ease: APPLE_EASE },
  },
};

export const drawerVariants = (isRtl: boolean): Variants => ({
  hidden: { opacity: 0, x: isRtl ? '-100%' : '100%' },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.28, ease: APPLE_EASE },
  },
  exit: {
    opacity: 0,
    x: isRtl ? '-100%' : '100%',
    transition: { duration: 0.2, ease: APPLE_EASE },
  },
});

export const galleryImageVariants: Variants = {
  enter: { opacity: 0, scale: 1.02 },
  center: { opacity: 1, scale: 1, transition: { duration: 0.32, ease: APPLE_EASE } },
  exit: { opacity: 0, scale: 0.99, transition: { duration: 0.2, ease: APPLE_EASE } },
};

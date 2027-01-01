import { useEffect, useRef, type ReactNode } from "react";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { useLocation } from "react-router";

type MotionPageTransitionProps = {
  children: ReactNode;
  enabled?: boolean;
  animateOnMount?: boolean;
};

export default function MotionPageTransition({
  children,
  enabled = true,
  animateOnMount = false,
}: MotionPageTransitionProps) {
  const location = useLocation();
  const controls = useAnimationControls();
  const shouldReduceMotion = useReducedMotion();
  const previousPath = useRef(location.pathname);
  const hasMounted = useRef(false);

  useEffect(() => {
    const pathChanged = previousPath.current !== location.pathname;
    previousPath.current = location.pathname;
    const shouldAnimate =
      pathChanged || (animateOnMount && !hasMounted.current);
    hasMounted.current = true;

    if (!shouldAnimate || !enabled || shouldReduceMotion) return;

    void controls.start(
      { opacity: [0, 1], y: [7, 0] },
      { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
    );
  }, [
    animateOnMount,
    controls,
    enabled,
    location.pathname,
    shouldReduceMotion,
  ]);

  return (
    <motion.div initial={false} animate={controls}>
      {children}
    </motion.div>
  );
}

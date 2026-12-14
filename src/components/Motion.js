'use client';

/* 사이트 공통 모션. 원칙: transform/opacity만, 등장 200~500ms, 퇴장은 더 짧게,
   "동작 줄이기" 설정이면 움직임 없이 바로 보여 준다. */
import { forwardRef, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useInView, useReducedMotion, animate } from 'motion/react';

export const EASE_OUT = [0.23, 1, 0.32, 1];

/* 화면에 들어올 때 아래에서 올라오며 나타난다. */
export const Reveal = forwardRef(function Reveal({ as = 'div', delay = 0, y = 24, className, children, ...rest }, ref) {
  const reduce = useReducedMotion();
  const Tag = motion[as] || motion.div;
  return (
    <Tag
      ref={ref}
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.5, delay, ease: EASE_OUT }}
      {...rest}
    >
      {children}
    </Tag>
  );
});

/* 페이지가 바뀔 때: 이전 화면은 빠르게 사라지고, 새 화면이 살짝 올라오며 나타난다. */
/* instant: 주소로 바로 들어온 첫 화면은 이전 화면(홈)을 기다리지 않고 즉시 바꾼다. */
export function PageTransition({ pageKey, instant = false, children }) {
  const reduce = useReducedMotion();
  if (reduce) return children;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pageKey}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
        exit={{ opacity: 0, transition: { duration: instant ? 0 : 0.14, ease: 'easeIn' } }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/* 숫자가 화면에 들어올 때 0에서 목표값까지 올라간다. */
export function CountUp({ value, className }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (reduce || !inView) {
      el.textContent = String(reduce ? value : 0);
      return undefined;
    }
    const controls = animate(0, value, {
      duration: 0.9,
      ease: EASE_OUT,
      onUpdate: (v) => { el.textContent = String(Math.round(v)); },
    });
    return () => controls.stop();
  }, [value, inView, reduce]);

  return <span ref={ref} className={className}>0</span>;
}

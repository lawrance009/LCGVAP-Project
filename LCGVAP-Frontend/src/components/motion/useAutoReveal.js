import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { animate, inView } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1];

// What rises into view, per section. Headings and their intro lead the way;
// cards and list items follow with a stagger inside each list.
const BLOCK_SELECTOR = [
  ':scope h2',
  ':scope h2 + p',
  ':scope [data-reveal]',
].join(', ');
const GROUP_SELECTOR = ':scope ul, :scope ol, :scope [data-reveal-group]';
const ITEM_LIMIT = 12;

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Site-wide scroll reveals. Every <section> in <main> after the first (the
 * hero, which has its own entrance) fades and rises once as it scrolls in.
 * Works off the DOM, so page components need no wrappers; mark extra pieces
 * with data-reveal, opt a section out with data-no-reveal.
 */
export default function useAutoReveal(rootSelector = '#main') {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const root = document.querySelector(rootSelector);
    if (!root) return undefined;

    const cleanups = [];
    const prepared = new WeakSet();
    // Hidden but not yet revealed; restored on cleanup so nothing stays invisible.
    const pending = new Set();

    const prepare = (el) => {
      if (prepared.has(el)) return false;
      // Already on screen at load: leave it alone, no flash.
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) return false;
      prepared.add(el);
      pending.add(el);
      el.style.opacity = '0';
      el.style.transform = 'translateY(12px)';
      return true;
    };

    const reveal = (el, delay = 0) => {
      pending.delete(el);
      return animate(el, { opacity: [0, 1], transform: ['translateY(12px)', 'translateY(0px)'] }, { duration: 0.45, delay, ease: EASE });
    };

    const scan = () => {
      const sections = [...root.querySelectorAll('section')]
        .filter((s, i) => i > 0 && !s.closest('[data-no-reveal]') && !s.parentElement.closest('section'));

      sections.forEach((section) => {
        section.querySelectorAll(BLOCK_SELECTOR).forEach((el) => {
          if (!prepare(el)) return;
          cleanups.push(inView(el, () => { reveal(el); }, { amount: 0.2 }));
        });

        section.querySelectorAll(GROUP_SELECTOR).forEach((group) => {
          if (group.closest('[role="log"], nav, [role="listbox"], details, [data-no-reveal]')) return;
          const items = [...group.children].slice(0, ITEM_LIMIT).filter(prepare);
          if (!items.length) return;
          cleanups.push(inView(group, () => {
            items.forEach((item, i) => reveal(item, i * 0.05));
          }, { amount: 0.15 }));
        });
      });
    };

    scan();
    // Sections that arrive after data loads (news, graduates) get picked up too.
    const observer = new MutationObserver(() => scan());
    observer.observe(root, { childList: true, subtree: true });
    const stopWatching = window.setTimeout(() => observer.disconnect(), 6000);

    return () => {
      observer.disconnect();
      window.clearTimeout(stopWatching);
      cleanups.forEach((stop) => stop?.());
      pending.forEach((el) => {
        el.style.opacity = '';
        el.style.transform = '';
      });
    };
  }, [pathname, rootSelector]);
}

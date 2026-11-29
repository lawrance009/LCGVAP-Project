import { motion } from 'framer-motion';
import { Container, cn } from './ui';

const MotionDiv = motion.div;
const MotionP = motion.p;
const MotionSpan = motion.span;

const EASE = [0.22, 1, 0.36, 1];
const fadeUp = (delay) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.75, delay, ease: EASE },
});

/**
 * Interior-page header: deep blue band, display-type title and lead.
 * `children` sits below (search, actions). The title rises word by word from
 * behind a mask (same entrance as the home hero), then the lead and actions.
 * No eyebrow label above the title (banned pattern, design-system.md).
 */
export default function PageHero({ title, lead, breadcrumb, children, className }) {
  const words = typeof title === 'string' ? title.split(' ') : null;

  return (
    <section className={cn('overflow-hidden bg-deep text-on-primary', className)}>
      <Container className="py-12 sm:py-16 lg:py-20">
        {breadcrumb && <MotionDiv {...fadeUp(0)} className="mb-6">{breadcrumb}</MotionDiv>}
        <h1
          aria-label={words ? title : undefined}
          className="max-w-3xl font-display text-headline font-semibold text-balance sm:text-display"
        >
          {words
            ? words.map((word, i) => (
                <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-top">
                  <MotionSpan
                    className="inline-block"
                    initial={{ y: '105%' }}
                    animate={{ y: '0%' }}
                    transition={{ duration: 0.85, delay: 0.05 + i * 0.06, ease: EASE }}
                  >
                    {word}&nbsp;
                  </MotionSpan>
                </span>
              ))
            : title}
        </h1>
        {lead && (
          <MotionP {...fadeUp(0.35)} className="mt-4 max-w-2xl text-lead text-canton-100">
            {lead}
          </MotionP>
        )}
        {children && (
          <MotionDiv {...fadeUp(0.5)} className="mt-8">
            {children}
          </MotionDiv>
        )}
      </Container>
    </section>
  );
}

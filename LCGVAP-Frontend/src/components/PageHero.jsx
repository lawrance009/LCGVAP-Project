import { Container, cn } from './ui';

// Entrances are plain CSS animations (index.css) so the header is never left
// blank while JavaScript is busy. Delays in ms.
const rise = (delayMs) => ({ style: { animationDelay: `${delayMs}ms` } });

/**
 * Interior-page header: deep blue band, display-type title and lead.
 * `children` sits below (search, actions). The title rises word by word from
 * behind a mask (same entrance as the home hero), then the lead and actions.
 * Kept compact: it introduces the page, the content below is the point.
 * No eyebrow label above the title (banned pattern, design-system.md).
 */
export default function PageHero({ title, lead, breadcrumb, children, className }) {
  const words = typeof title === 'string' ? title.split(' ') : null;

  return (
    <section className={cn('overflow-hidden bg-deep text-on-primary', className)}>
      <Container className="py-10 sm:py-12 lg:py-14">
        {breadcrumb && (
          <div {...rise(0)} className="mb-5 animate-rise">
            {breadcrumb}
          </div>
        )}
        <h1
          aria-label={words ? title : undefined}
          className="max-w-3xl font-display text-headline font-semibold text-balance sm:text-display"
        >
          {words
            ? words.map((word, i) => (
                <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-top">
                  <span className="inline-block animate-word" style={{ animationDelay: `${40 + i * 40}ms` }}>
                    {word}&nbsp;
                  </span>
                </span>
              ))
            : title}
        </h1>
        {lead && (
          <p {...rise(250)} className="mt-3 max-w-2xl animate-rise text-lead text-canton-100">
            {lead}
          </p>
        )}
        {children && (
          <div {...rise(350)} className="mt-6 animate-rise">
            {children}
          </div>
        )}
      </Container>
    </section>
  );
}

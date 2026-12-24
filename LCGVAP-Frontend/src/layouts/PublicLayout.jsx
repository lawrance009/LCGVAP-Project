import { Outlet, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import SiteFooter from '../components/SiteFooter';
import VeteranAssistantChat from '../components/VeteranAssistantChat';
import useSmoothScroll from '../components/motion/useSmoothScroll';
import useAutoReveal from '../components/motion/useAutoReveal';

const PublicLayout = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const hideAssistant = ['/profile', '/dashboard'].some((path) => location.pathname.startsWith(path));

  useSmoothScroll();
  useAutoReveal('#main');

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-paper text-ink">
        <a
          href="#main"
          className="sr-only z-50 rounded-doc bg-primary px-4 py-3 text-caption font-semibold text-on-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to main content
        </a>

        <Navbar user={user} logout={logout} />

        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
          {/* Each page fades in briefly as it arrives. CSS, not JS, so a busy
              main thread can never leave the page invisible. */}
          <div key={location.pathname} className="animate-swap">
            <Outlet />
          </div>
        </main>

        <SiteFooter />

        {!hideAssistant && <VeteranAssistantChat />}
      </div>
    </MotionConfig>
  );
};

export default PublicLayout;

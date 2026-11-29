import { Outlet, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import SiteFooter from '../components/SiteFooter';
import VeteranAssistantChat from '../components/VeteranAssistantChat';
import useSmoothScroll from '../components/motion/useSmoothScroll';
import useAutoReveal from '../components/motion/useAutoReveal';

const MotionDiv = motion.div;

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
          {/* Each page fades up as it arrives. */}
          <MotionDiv
            key={location.pathname}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </MotionDiv>
        </main>

        <SiteFooter />

        {!hideAssistant && <VeteranAssistantChat />}
      </div>
    </MotionConfig>
  );
};

export default PublicLayout;

import { lazy, Suspense, useEffect } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Toaster, TooltipProvider } from '@/components/ui/overlay';
import { HomePage } from '@/pages/HomePage';

const TemplatesPage = lazy(() => import('@/pages/TemplatesPage').then((m) => ({ default: m.TemplatesPage })));
const BulkPage = lazy(() => import('@/pages/BulkPage').then((m) => ({ default: m.BulkPage })));
const ScannerPage = lazy(() => import('@/pages/ScannerPage').then((m) => ({ default: m.ScannerPage })));
const MyQrCodesPage = lazy(() => import('@/pages/MyQrCodesPage').then((m) => ({ default: m.MyQrCodesPage })));
const info = () => import('@/pages/InfoPages');
const SettingsPage = lazy(() => info().then((m) => ({ default: m.SettingsPage })));
const HelpPage = lazy(() => info().then((m) => ({ default: m.HelpPage })));
const AboutPage = lazy(() => info().then((m) => ({ default: m.AboutPage })));
const PrivacyPage = lazy(() => info().then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => info().then((m) => ({ default: m.TermsPage })));
const NotFoundPage = lazy(() => info().then((m) => ({ default: m.NotFoundPage })));
const QrTypeRoute = lazy(() => info().then((m) => ({ default: m.QrTypeRoute })));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    else setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 80);
  }, [pathname, hash]);
  return null;
}

function Layout() {
  const { pathname } = useLocation();
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <ScrollToTop />
        <Header />
        <main id="main" className="min-h-[60vh]">
          <Suspense fallback={<div className="flex justify-center py-24 text-muted"><Loader2 className="h-5 w-5 animate-spin" aria-label="Loading page" /></div>}>
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </Suspense>
        </main>
        <Footer />
        <Toaster />
      </TooltipProvider>
    </MotionConfig>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="templates" element={<TemplatesPage />} />
        <Route path="bulk-generator" element={<BulkPage />} />
        <Route path="scanner" element={<ScannerPage />} />
        <Route path="my-qr-codes" element={<MyQrCodesPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="help" element={<HelpPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="qr/:slug" element={<QrTypeRoute />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

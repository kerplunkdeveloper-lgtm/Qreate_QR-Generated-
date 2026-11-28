import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { HelpCircle, Menu, Moon, Plus, Sun, X } from 'lucide-react';
import { BrandLogo } from './Brand';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/overlay';
import { useUi } from '@/stores/uiStore';
import { cn } from '@/utils/cn';

export const NAV = [
  { to: '/', label: 'QR Generator', end: true },
  { to: '/templates', label: 'Templates' },
  { to: '/bulk-generator', label: 'Bulk Generator' },
  { to: '/scanner', label: 'QR Scanner' },
  { to: '/my-qr-codes', label: 'My QR Codes' },
];

function ThemeToggle() {
  const { toggleTheme, isDark, theme } = useUi();
  const dark = isDark();
  void theme; // re-render when theme changes
  return (
    <Tooltip content={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
        {dark ? <Sun /> : <Moon />}
      </Button>
    </Tooltip>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [loc.pathname]);

  const create = () => {
    if (loc.pathname === '/' || loc.pathname.startsWith('/qr/')) document.getElementById('generator')?.scrollIntoView({ behavior: 'smooth' });
    else navigate('/#generator');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/15 bg-[#011588]/95 backdrop-blur-md supports-[backdrop-filter]:bg-[#011588]/90">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-yellow-400 focus:px-3 focus:py-1.5 focus:font-semibold focus:text-[#011588]">Skip to content</a>
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-3 sm:h-[72px] sm:gap-4 sm:px-4 lg:px-6">
        <Link to="/" aria-label="Qreate home" className="shrink-0"><BrandLogo /></Link>
        <nav aria-label="Main" className="mx-auto hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} className={({ isActive }) => cn('rounded-md px-3 py-1.5 text-[13.5px] font-medium transition-colors', isActive ? 'bg-white/15 text-yellow-300' : 'text-white/80 hover:bg-white/10 hover:text-white')}>
                  {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <ThemeToggle />
          <Tooltip content="Help centre">
            <Link to="/help" aria-label="Help centre" className="inline-flex h-9 w-9 items-center justify-center rounded-md text-white/85 hover:bg-white/15 hover:text-white"><HelpCircle className="h-4 w-4" /></Link>
          </Tooltip>
          <Button variant="accent" size="sm" className="ml-1 hidden sm:inline-flex" onClick={create}><Plus /> Create QR</Button>
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? 'Close menu' : 'Open menu'}>
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-nav"
            aria-label="Mobile"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-white/15 bg-[#011588] md:hidden"
          >
            <ul className="space-y-0.5 px-4 py-3">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} end={n.end} className={({ isActive }) => cn('block rounded-md px-3 py-2.5 text-[15px] font-medium', isActive ? 'bg-white/15 text-yellow-300' : 'text-white/90 hover:bg-white/10')}>
                    {n.label}
                  </NavLink>
                </li>
              ))}
              <li className="pt-2"><Button variant="accent" className="w-full" onClick={create}><Plus /> Create QR</Button></li>
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

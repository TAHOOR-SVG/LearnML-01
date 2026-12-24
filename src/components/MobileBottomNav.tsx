import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Blocks,
  BookOpen,
  Compass,
  House,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { useMobileUI } from './mobile/MobileUIContext';
import { shouldShowMobileBottomNav } from './mobile/mobileRoutes';

export const MobileBottomNav: React.FC = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { fullscreenOverlay } = useMobileUI();

  if (!shouldShowMobileBottomNav(pathname, Boolean(user), fullscreenOverlay)) {
    return null;
  }

  const isExploreActive =
    pathname.startsWith('/explore') ||
    pathname.startsWith('/experiments') ||
    pathname.startsWith('/visualise') ||
    pathname.startsWith('/playground') ||
    pathname.startsWith('/train');

  const isBuildActive =
    pathname.startsWith('/studio') || pathname.startsWith('/build');

  const isProfileActive =
    pathname.startsWith('/profile') ||
    pathname.startsWith('/settings') ||
    pathname.startsWith('/progress') ||
    pathname.startsWith('/history') ||
    pathname.startsWith('/quiz') ||
    pathname.startsWith('/recap') ||
    pathname.startsWith('/learn/bookmarks') ||
    pathname.startsWith('/learn/notes') ||
    pathname.startsWith('/learn/revision') ||
    pathname.startsWith('/about') ||
    ['/payments', '/contact', '/refunds', '/support', '/notifications', '/certificates'].some(
      path => pathname === path || pathname.startsWith(path + '/'),
    ) ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/terms');

  const isLearnActive =
    pathname.startsWith('/learn') &&
    !pathname.startsWith('/learn/bookmarks') &&
    !pathname.startsWith('/learn/notes') &&
    !pathname.startsWith('/learn/revision');

  const items = [
    { to: '/', label: 'Home', icon: House, active: pathname === '/' },
    { to: '/learn', label: 'Learn', icon: BookOpen, active: isLearnActive },
    { to: '/explore', label: 'Explore', icon: Compass, active: isExploreActive },
    { to: '/studio', label: 'Build', icon: Blocks, active: isBuildActive },
    { to: '/profile', label: 'Profile', icon: UserRound, active: isProfileActive },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E4E0F0] bg-white/97 backdrop-blur-md shadow-[0_-4px_20px_rgba(20,19,41,0.05)] safe-bottom-pad no-print"
      aria-label="Mobile Navigation"
      data-testid="mobile-bottom-nav"
    >
      <div className="grid grid-cols-5 items-center h-16 px-1.5 max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className="flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[48px] py-1 transition-colors whitespace-nowrap shrink-0"
            >
              <span
                className={`w-11 h-7 rounded-full inline-flex items-center justify-center transition-colors ${
                  item.active ? 'bg-[#F1EDFF] text-[#6842FA]' : 'text-[#5C5A76]'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={item.active ? 2.25 : 1.9} aria-hidden="true" />
              </span>
              <span
                className={`text-[10.5px] leading-none tracking-[0.01em] ${
                  item.active ? 'font-bold text-[#6842FA]' : 'font-medium text-[#5C5A76]'
                }`}
              >
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

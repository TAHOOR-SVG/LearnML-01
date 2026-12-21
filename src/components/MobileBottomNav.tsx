import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Compass,
  Cpu,
  Home,
} from 'lucide-react';

import { useAuth } from '../services/AuthContext';

export const MobileBottomNav: React.FC = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (!user) return null;

  const isExploreActive =
    pathname.startsWith('/explore') ||
    pathname.startsWith('/experiments') ||
    pathname.startsWith('/visualise') ||
    pathname.startsWith('/playground') ||
    pathname.startsWith('/train');

  const isBuildActive =
    pathname.startsWith('/studio') || pathname.startsWith('/build');

  const isProgressActive =
    pathname.startsWith('/progress') ||
    pathname.startsWith('/history') ||
    pathname.startsWith('/quiz') ||
    pathname.startsWith('/recap') ||
    pathname.startsWith('/learn/bookmarks') ||
    pathname.startsWith('/learn/notes') ||
    pathname.startsWith('/learn/revision');

  const isLearnActive =
    pathname.startsWith('/learn') &&
    !pathname.startsWith('/learn/bookmarks') &&
    !pathname.startsWith('/learn/notes') &&
    !pathname.startsWith('/learn/revision');

  const items = [
    { to: '/', label: 'Home', icon: Home, active: pathname === '/' },
    { to: '/learn', label: 'Learn', icon: BookOpen, active: isLearnActive },
    { to: '/explore', label: 'Explore', icon: Compass, active: isExploreActive },
    { to: '/studio', label: 'Build', icon: Cpu, active: isBuildActive },
    { to: '/progress', label: 'Progress', icon: Award, active: isProgressActive },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#DCE4DF] bg-white/95 backdrop-blur-sm safe-bottom-pad no-print"
      aria-label="Mobile Navigation"
    >
      <div className="grid grid-cols-5 items-center h-[60px] px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[48px] px-1 py-1 rounded-[10px] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                item.active
                  ? 'text-[#086B57] bg-[#E8F6F0]/60'
                  : 'text-[#52615D] hover:text-[#14213D]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

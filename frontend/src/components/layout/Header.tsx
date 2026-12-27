import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  Search,
  Sun,
  Moon,
  Bell,
  ChevronDown,
  Box,
  UserCircle2,
  LogOut,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ERP_ASSETS } from '../../assets/images';
import { navigateToPath } from '../../utils/navigation';
import { SamsBrandLogo } from '../auth/SamsBrandLogo';

export const Header: React.FC = () => {
  const {
    sidebarOpen,
    setSidebarOpen,
    setSearchOpen,
    setNotificationsOpen,
    setProfileOpen,
    profile,
    notifications,
    theme,
    toggleTheme,
    activeSubmodule,
    navigateTo,
    authUser,
    logoutSession,
  } = useERP();

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <header className="h-16 shrink-0 bg-[#F8F5EF]/95 dark:bg-[#0B221D] backdrop-blur-xs border-b border-[#E8DFD2] dark:border-[#1C3D34] px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
      {/* Left: Sidebar Toggle, Collapsed Brand Logo & Desktop Search */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          aria-label={sidebarOpen ? 'Hide Navigator' : 'Open Navigator'}
          aria-expanded={sidebarOpen}
          title={sidebarOpen ? 'Hide Navigator' : 'Open Navigator'}
          className={`w-9 h-9 rounded-xl flex items-center justify-center border shadow-xs transition-all shrink-0 cursor-pointer ${
            sidebarOpen
              ? 'bg-[#062B23] dark:bg-[#133A2F] border-[#062B23] dark:border-[#B99A65]/60 text-[#E8C58C] hover:bg-[#0B382D]'
              : 'bg-[#FFFFFF] dark:bg-[#0D2620] border-[#D8CCBA] dark:border-[#1C3D34] text-[#062B23] dark:text-[#E8C58C] hover:border-[#B99A65] hover:bg-[#FAF7F2] dark:hover:bg-[#133A2F]'
          }`}
        >
          <Menu className="w-[18px] h-[18px]" strokeWidth={2.25} />
        </button>

        {!sidebarOpen && (
          <button
            type="button"
            onClick={() => navigateTo('executive', 'executive-dashboard')}
            title="SAM'S Solution — Go to Executive Dashboard"
            className="w-[144px] sm:w-[156px] shrink-0 text-left focus:outline-none hover:opacity-95 transition-opacity cursor-pointer"
          >
            <SamsBrandLogo compact />
          </button>
        )}

        <button
          onClick={() => setSearchOpen(true)}
          className="hidden md:flex items-center justify-between gap-3 w-full max-w-md px-3.5 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#718078] dark:text-[#9BB1A7] hover:border-[#B99A65] transition-colors whitespace-nowrap cursor-pointer"
        >
          <span className="flex items-center gap-2.5 truncate">
            <Search className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
            <span className="truncate">Search projects, BOQ, leads, reports...</span>
          </span>
          <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#A3B8AE]">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Right: 3D BIM Quick Button, Mobile Search, Theme Toggle, Notifications, Executive Profile */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('executive', '3d-intelligence')}
          title="Open 3D Project Intelligence, BIM & Site Map"
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubmodule === '3d-intelligence' || activeSubmodule === 'project-location-map'
              ? 'bg-[#062B23] text-white border-[#062B23] dark:bg-[#B99A65] dark:text-[#062B23] dark:border-[#B99A65]'
              : 'bg-[#FFFFFF] dark:bg-[#0D2620] border-[#E8DFD2] dark:border-[#1C3D34] text-[#062B23] dark:text-[#F0ECE3] hover:border-[#B99A65]'
          }`}
        >
          <Box
            className={`w-3.5 h-3.5 shrink-0 ${
              activeSubmodule === '3d-intelligence' || activeSubmodule === 'project-location-map'
                ? 'text-[#E8C58C] dark:text-[#062B23]'
                : 'text-[#062B23] dark:text-[#E8C58C]'
            }`}
          />
          <span>3D BIM</span>
        </button>

        <button
          onClick={() => setSearchOpen(true)}
          aria-label="Global Search"
          className="md:hidden p-2 rounded-xl bg-[#FFFFFF] dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65]"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          onClick={toggleTheme}
          aria-label="Toggle Light or Dark Theme"
          className="p-2 rounded-xl bg-[#FFFFFF] dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] transition-colors cursor-pointer"
        >
          {theme === 'light' ? <Moon className="w-4 h-4 text-[#062B23]" /> : <Sun className="w-4 h-4 text-[#E8C58C]" />}
        </button>

        <button
          onClick={() => setNotificationsOpen(true)}
          aria-label="Open Compliance Notifications"
          className="relative p-2 rounded-xl bg-[#FFFFFF] dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4 text-[#062B23] dark:text-[#F0ECE3]" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC5555] text-white font-mono text-[10px] font-semibold flex items-center justify-center shadow-xs">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Top-Right Profile Avatar Dropdown with Full Profile & Logout */}
        <div className="relative pl-2 border-l border-[#E8DFD2] dark:border-[#1C3D34] shrink-0" ref={profileMenuRef}>
          <button
            type="button"
            onClick={() => setProfileMenuOpen((o) => !o)}
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            title="Account Menu — Profile & Logout"
            className="flex items-center gap-2.5 px-2 py-1 rounded-xl hover:bg-[#FFFFFF] dark:hover:bg-[#0D2620] border border-transparent hover:border-[#E8DFD2] dark:hover:border-[#1C3D34] transition-colors text-left cursor-pointer"
          >
            <img
              src={ERP_ASSETS.avatarRajeshSharma}
              alt={authUser?.fullName || profile.name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-[#B99A65] shrink-0"
            />
            <div className="hidden xl:block text-left leading-tight">
              <div className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] whitespace-nowrap">
                {authUser?.fullName || profile.name}
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] whitespace-nowrap">
                {authUser?.username
                  ? `@${authUser.username}${authUser.empCode ? ` · ${authUser.empCode}` : ''}`
                  : `Director · ${profile.location.split('·')[0].trim()}`}
              </div>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#718078] dark:text-[#E8C58C] transition-transform duration-150 shrink-0 ${
                profileMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {profileMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-64 bg-[#FFFFFF] dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl shadow-xl py-2 z-50"
            >
              <div className="px-3.5 py-2.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center gap-3">
                <img
                  src={ERP_ASSETS.avatarRajeshSharma}
                  alt={authUser?.fullName || profile.name}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-[#B99A65] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#26352F] dark:text-[#F0ECE3] truncate">
                    {authUser?.fullName || profile.name}
                  </div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate">
                    {authUser?.email || profile.email}
                  </div>
                  {authUser?.username && (
                    <div className="text-[10px] font-mono text-[#B99A65] dark:text-[#E8C58C] truncate">
                      @{authUser.username} · {authUser.empCode || profile.empCode}
                    </div>
                  )}
                </div>
              </div>

              <div className="py-1">
                {(authUser?.isSuperAdmin || authUser?.canonicalRole === 'SUPER_ADMIN') && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigateToPath('/super-admin');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#062B23] dark:text-[#E8C58C] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#062B23] dark:text-[#E8C58C]" />
                    <span>Super Admin Panel</span>
                  </button>
                )}

                {(authUser?.isSuperAdmin ||
                  authUser?.canonicalRole === 'SUPER_ADMIN' ||
                  authUser?.canonicalRole === 'ADMIN' ||
                  authUser?.roleId === 'ROLE-ADMIN') && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigateTo('office', 'admin-users');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#062B23] dark:text-[#E8C58C] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <UserCog className="w-4 h-4 text-[#062B23] dark:text-[#E8C58C]" />
                    <span>Employee IDs &amp; Passwords</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setProfileOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <UserCircle2 className="w-4 h-4 text-[#062B23] dark:text-[#E8C58C]" />
                  <span>Full-Screen Profile</span>
                </button>
              </div>

              <div className="pt-1 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    logoutSession();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#DC5555] dark:text-[#E26969] hover:bg-[#DC5555]/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

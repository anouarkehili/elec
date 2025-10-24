import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useGym } from '../../contexts/GymContext';
import { LogOut, User as UserIcon } from 'lucide-react';

const HEADER_HEIGHT = 72;

const Header: React.FC = () => {
  const { user, logout } = useAuth();
  const { gymName } = useGym();

  const [now, setNow] = useState<Date>(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const dateStr = now.toLocaleDateString('ar-DZ', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const timeStr = now.toLocaleTimeString('ar-DZ');

  return (
    <header style={{ height: HEADER_HEIGHT }} className="fixed top-0 left-0 right-0 z-40 bg-white border-b border-gray-100">
      <div className="h-full grid grid-cols-3 items-center px-6">
        {/* Left column: program/gym name (moved) */}
        <div className="flex items-center gap-3 justify-start min-w-0">
          <div className="text-lg font-bold text-gray-800 arabic-text truncate">{gymName}</div>
        </div>

        {/* Center column: date & time centered both horizontally & vertically */}
        <div className="justify-self-center text-center">
          <div className="text-sm text-gray-500 arabic-text">{dateStr}</div>
          <div className="text-base font-mono font-semibold arabic-text">{timeStr}</div>
        </div>

        {/* Right column: user + avatar + logout (icon-only) */}
        <div className="flex items-center gap-3 justify-end min-w-0">
          <div className="flex items-center gap-3 truncate text-right">
            <div className="text-sm font-semibold text-gray-800 arabic-text truncate">{user?.full_name}</div>
            <div className="w-9 h-9 bg-gradient-to-r from-purple-600 to-blue-500 rounded-full flex items-center justify-center ring-1 ring-gray-100 flex-shrink-0">
              <UserIcon className="w-4 h-4 text-white" />
            </div>
            <button onClick={logout} aria-label="تسجيل الخروج" title="تسجيل الخروج" className="p-2 text-gray-700 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
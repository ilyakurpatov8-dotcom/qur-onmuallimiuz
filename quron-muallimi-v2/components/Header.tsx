
import React from 'react';

interface HeaderProps {
  onHome: () => void;
  title?: string;
}

const Header: React.FC<HeaderProps> = ({ onHome, title }) => {
  return (
    <header className="fixed top-0 left-0 right-0 bg-white/80 backdrop-blur-md border-b border-emerald-50 z-50">
      <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
        <button 
          onClick={onHome}
          className="flex items-center gap-2 group"
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold group-hover:bg-emerald-700 transition-colors">
            Q
          </div>
          <span className="font-semibold text-emerald-900 hidden sm:inline">Qur'on Muallimi</span>
        </button>
        {title && (
          <h1 className="text-sm font-medium text-slate-500 truncate max-w-[200px] sm:max-w-none">
            {title}
          </h1>
        )}
        <div className="w-8"></div> {/* Spacer */}
      </div>
    </header>
  );
};

export default Header;

'use client';

import { useEffect, useState } from 'react';

type ThemeMode = 'light' | 'dark';

export function AppearanceSettingsPanel() {
  const [theme, setTheme] = useState<ThemeMode>('dark');

  useEffect(() => {
    const saved = window.localStorage.getItem('landifi-theme');
    const nextTheme: ThemeMode = saved === 'light' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  }, []);

  const applyTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    window.localStorage.setItem('landifi-theme', nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Giao diện</h2>
        <p className="mt-1 text-sm text-slate-600">Chọn chế độ hiển thị phù hợp khi làm việc.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => applyTheme('light')}
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
            theme === 'light'
              ? 'border-teal-600 bg-teal-50 text-teal-800'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
            <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
            <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6" stroke="currentColor" strokeWidth="2" />
          </svg>
          <span className="text-sm font-medium">Sáng</span>
        </button>

        <button
          type="button"
          onClick={() => applyTheme('dark')}
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
            theme === 'dark'
              ? 'border-teal-600 bg-teal-50 text-teal-800'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
            <path d="M20 14.2A8 8 0 1 1 9.8 4a6.2 6.2 0 1 0 10.2 10.2Z" stroke="currentColor" strokeWidth="2" />
          </svg>
          <span className="text-sm font-medium">Tối</span>
        </button>
      </div>
    </section>
  );
}

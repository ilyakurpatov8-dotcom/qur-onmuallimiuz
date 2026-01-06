
import React, { useState } from 'react';
import { Surah } from '../types';
import { SURAHS_UZ } from '../constants';

interface SurahListProps {
  surahs: Surah[];
  onSelect: (surah: Surah) => void;
}

const SurahList: React.FC<SurahListProps> = ({ surahs, onSelect }) => {
  const [search, setSearch] = useState('');

  const filtered = surahs.filter((s, idx) => {
    const uzName = SURAHS_UZ[idx].toLowerCase();
    const query = search.toLowerCase();
    return uzName.includes(query) || s.number.toString() === query;
  });

  return (
    <div className="w-full max-w-2xl mx-auto pt-4">
      <div className="relative mb-6">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <input
          type="text"
          placeholder="Surani qidirish (nomi yoki tartib raqami)..."
          className="block w-full pl-10 pr-3 py-3 border border-emerald-100 rounded-2xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all shadow-sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-3">
        {filtered.map((surah) => (
          <button
            key={surah.number}
            onClick={() => onSelect(surah)}
            className="flex items-center justify-between p-4 bg-white border border-emerald-50 rounded-2xl hover:bg-emerald-50 hover:border-emerald-200 transition-all text-left group"
          >
            <div className="flex items-center gap-4">
              <span className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-sm group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                {surah.number}
              </span>
              <div>
                <h3 className="font-semibold text-slate-800">{SURAHS_UZ[surah.number - 1]}</h3>
                <p className="text-xs text-slate-400">{surah.numberOfAyahs} oyat • {surah.revelationType === 'Meccan' ? 'Makka' : 'Madina'}</p>
              </div>
            </div>
            <span className="quran-font text-2xl text-emerald-900 opacity-60 group-hover:opacity-100">{surah.name}</span>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="text-center py-12 text-slate-400">Hech qanday sura topilmadi.</div>
        )}
      </div>
    </div>
  );
};

export default SurahList;

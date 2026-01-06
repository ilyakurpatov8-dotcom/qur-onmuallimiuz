
import React, { useState, useEffect, useRef } from 'react';
import { AppView, Surah, Ayah, AnalysisError } from './types';
import { SURAHS_UZ } from './constants';
import { fetchSurahs, fetchSurahDetails, getAudioUrl } from './services/quranService';
import { analyzeRecitation } from './services/geminiService';
import Header from './components/Header';
import SurahList from './components/SurahList';
import AudioPlayer from './components/AudioPlayer';

const App: React.FC = () => {
  const [view, setView] = useState<AppView>(AppView.Home);
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<Surah | null>(null);
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [numAyahsToRead, setNumAyahsToRead] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const [analysisResults, setAnalysisResults] = useState<AnalysisError[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    fetchSurahs().then(setSurahs);
  }, []);

  const handleSurahSelect = async (surah: Surah, mode: 'check' | 'translation') => {
    setSelectedSurah(surah);
    const details = await fetchSurahDetails(surah.number, mode === 'translation');
    setAyahs(details);
    if (mode === 'check') {
      setShowLimitModal(true);
    } else {
      setView(AppView.ReadingMode);
    }
  };

  const startRecitation = () => {
    setShowLimitModal(false);
    setView(AppView.RecitationMode);
    setAudioChunks([]);
    setRecordingTime(0);
  };

  const toggleRecording = async () => {
    if (isRecording) {
      if (isPaused) {
        mediaRecorderRef.current?.resume();
        setIsPaused(false);
        startTimer();
      } else {
        mediaRecorderRef.current?.pause();
        setIsPaused(true);
        stopTimer();
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        // Audio sifatini oshirish: 128kbps bitreyt
        const options = { mimeType: 'audio/webm;codecs=opus' };
        const recorder = new MediaRecorder(stream, options);
        mediaRecorderRef.current = recorder;
        
        const chunks: Blob[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = async () => {
          setAudioChunks(chunks);
        };

        recorder.start();
        setIsRecording(true);
        setIsPaused(false);
        startTimer();
      } catch (err) {
        alert("Mikrofonga ruxsat berilmadi yoki qurilmada xatolik mavjud.");
      }
    }
  };

  const startTimer = () => {
    timerRef.current = window.setInterval(() => {
      setRecordingTime((prev) => prev + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const finishRecitation = async () => {
    stopTimer();
    setIsRecording(false);
    setIsPaused(false);
    
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    
    // Stop tracks to release microphone
    mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop());

    setIsAnalyzing(true);
    setView(AppView.AnalysisResult);

    // Bir oz kutamiz audio chunks yig'ilishi uchun
    setTimeout(() => {
      processAudioAndAnalyze();
    }, 500);
  };

  const processAudioAndAnalyze = async () => {
    const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
    if (audioBlob.size === 0) {
      alert("Audio yozilmadi. Iltimos qaytadan urinib ko'ring.");
      setIsAnalyzing(false);
      setView(AppView.RecitationMode);
      return;
    }

    const reader = new FileReader();
    reader.readAsDataURL(audioBlob);
    reader.onloadend = async () => {
      const base64 = (reader.result as string).split(',')[1];
      const relevantAyahs = numAyahsToRead 
        ? ayahs.slice(0, numAyahsToRead) 
        : ayahs;
      
      try {
        const results = await analyzeRecitation(base64, relevantAyahs.map(a => ({
          text: a.text,
          numberInSurah: a.numberInSurah
        })));
        setAnalysisResults(results);
      } catch (err) {
        console.error("Analysis Error:", err);
      } finally {
        setIsAnalyzing(false);
      }
    };
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center">
      <Header 
        onHome={() => {
          if (isRecording) {
            mediaRecorderRef.current?.stop();
            mediaRecorderRef.current?.stream.getTracks().forEach(t => t.stop());
          }
          setView(AppView.Home);
          setSelectedSurah(null);
          setAyahs([]);
          setNumAyahsToRead(null);
          setIsRecording(false);
          setAnalysisResults([]);
          stopTimer();
        }} 
        title={selectedSurah ? `${selectedSurah.number}-sura — ${SURAHS_UZ[selectedSurah.number - 1]}` : ''}
      />

      <main className="w-full max-w-4xl px-4 pt-24 pb-32 flex-1">
        {view === AppView.Home && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="text-center space-y-4 mb-8">
              <h1 className="text-4xl font-extrabold text-emerald-900 tracking-tight">Qur'on Muallimi</h1>
              <p className="text-slate-500 max-w-md mx-auto">Sun'iy intellekt yordamida qiroatingizni tekshiring va xatolaringizni tuzating.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
              <button
                onClick={() => setView(AppView.SurahListCheck)}
                className="p-8 bg-white border-2 border-emerald-50 rounded-[2.5rem] shadow-sm hover:shadow-2xl hover:border-emerald-500 transition-all flex flex-col items-center gap-6 group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-150 transition-transform duration-500">
                   <svg className="w-24 h-24 text-emerald-900" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9v-2h2v2zm0-4H9V7h2v5z"/></svg>
                </div>
                <div className="w-20 h-20 rounded-3xl bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all duration-300">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"/></svg>
                </div>
                <div className="text-center">
                  <span className="text-2xl font-bold text-slate-800 block mb-1">Xatolarni aniqlash</span>
                  <p className="text-sm text-slate-400">O'qing va sun'iy intellekt tahlil qilsin</p>
                </div>
              </button>

              <button
                onClick={() => setView(AppView.SurahListTranslation)}
                className="p-8 bg-white border-2 border-emerald-50 rounded-[2.5rem] shadow-sm hover:shadow-2xl hover:border-emerald-500 transition-all flex flex-col items-center gap-6 group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-150 transition-transform duration-500">
                   <svg className="w-24 h-24 text-emerald-900" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>
                </div>
                <div className="w-20 h-20 rounded-3xl bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all duration-300">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>
                </div>
                <div className="text-center">
                  <span className="text-2xl font-bold text-slate-800 block mb-1">Ma'nolar tarjimasi</span>
                  <p className="text-sm text-slate-400">O'zbek tilidagi ma'nolari bilan tanishing</p>
                </div>
              </button>
            </div>
          </div>
        )}

        {(view === AppView.SurahListCheck || view === AppView.SurahListTranslation) && (
          <SurahList 
            surahs={surahs} 
            onSelect={(s) => handleSurahSelect(s, view === AppView.SurahListCheck ? 'check' : 'translation')} 
          />
        )}

        {view === AppView.ReadingMode && selectedSurah && (
          <div className="flex flex-col gap-12 max-w-3xl mx-auto">
            {ayahs.map((ayah) => (
              <div key={ayah.number} className="bg-white p-10 rounded-[2.5rem] shadow-sm border border-emerald-50 hover:shadow-md transition-all">
                <div className="flex justify-between items-center mb-8">
                  <span className="px-4 py-1.5 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold">
                    {ayah.numberInSurah}-OYAT
                  </span>
                  <button 
                    onClick={() => {
                      const audio = new Audio(getAudioUrl(selectedSurah.number, ayah.number));
                      audio.play();
                    }}
                    className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 hover:bg-emerald-100 hover:text-emerald-600 transition-all"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
                  </button>
                </div>
                <div className="quran-font text-5xl sm:text-6xl leading-[1.8] text-right text-slate-900 mb-10" dir="rtl">
                  {ayah.text}
                </div>
                {ayah.translation && (
                  <div className="pt-8 border-t border-slate-50">
                    <p className="text-xl text-slate-600 leading-relaxed font-medium">
                      {ayah.translation}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {view === AppView.RecitationMode && selectedSurah && (
          <div className="flex flex-col gap-8 max-w-3xl mx-auto">
            <div className="bg-white p-12 rounded-[3rem] shadow-xl border-2 border-emerald-50 min-h-[50vh] flex flex-col items-center justify-center relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-slate-100">
                <div 
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${(recordingTime / 60) * 100}%` }}
                ></div>
              </div>
              
              <div className="w-full space-y-16 py-8">
                {(numAyahsToRead ? ayahs.slice(0, numAyahsToRead) : ayahs.slice(0, 5)).map((ayah) => (
                  <div key={ayah.number} className="text-center animate-in fade-in zoom-in duration-500">
                    <div className="quran-font text-5xl sm:text-7xl leading-[1.6] text-slate-900 mb-4">
                      {ayah.text}
                    </div>
                    <span className="text-sm font-bold text-slate-300">({ayah.numberInSurah})</span>
                  </div>
                ))}
                {(!numAyahsToRead && ayahs.length > 5) && (
                   <div className="text-center text-slate-400 italic">Davomi bor...</div>
                )}
              </div>
            </div>
          </div>
        )}

        {view === AppView.AnalysisResult && (
          <div className="max-w-2xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-8 duration-500">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-bold text-slate-800">Tahlil natijasi</h2>
              <p className="text-slate-500">Qiroatingiz bo'yicha sun'iy intellekt xulosasi</p>
            </div>
            
            {isAnalyzing ? (
              <div className="bg-white p-16 rounded-[3rem] shadow-sm border border-emerald-50 flex flex-col items-center justify-center gap-8">
                <div className="relative">
                   <div className="w-24 h-24 border-8 border-emerald-100 border-t-emerald-500 rounded-full animate-spin"></div>
                   <div className="absolute inset-0 flex items-center justify-center">
                      <svg className="w-8 h-8 text-emerald-500 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"/></svg>
                   </div>
                </div>
                <div className="text-center space-y-2">
                  <p className="text-xl font-bold text-slate-800">Tahlil qilinmoqda...</p>
                  <p className="text-sm text-slate-400 max-w-xs mx-auto">Har bir so'z va harf diqqat bilan tekshirilmoqda. Iltimos, sahifani yopmang.</p>
                </div>
              </div>
            ) : analysisResults.length > 0 ? (
              <div className="space-y-6">
                {analysisResults.map((err, i) => (
                  <div key={i} className="bg-white p-8 rounded-[2.5rem] border border-red-50 shadow-sm space-y-6 hover:shadow-md transition-all">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center text-lg font-black shrink-0">
                        {err.ayahNumber}
                      </div>
                      <div>
                        <h4 className="font-bold text-red-900 text-lg leading-tight">{err.message}</h4>
                        <p className="text-xs text-red-400 font-bold uppercase tracking-wider mt-1">{err.errorType === 'wrong' ? 'Xato talaffuz' : err.errorType === 'missing' ? 'Tushirib qoldirildi' : 'O'tkazib yuborildi'}</p>
                      </div>
                    </div>
                    <div className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 mb-4 uppercase tracking-[0.2em]">To'g'ri matn:</p>
                      <p className="quran-font text-3xl text-slate-800 text-right mb-6 leading-relaxed" dir="rtl">{err.correctText}</p>
                      <AudioPlayer url={getAudioUrl(selectedSurah!.number, ayahs.find(a => a.numberInSurah === err.ayahNumber)?.number || 1)} />
                    </div>
                  </div>
                ))}
                
                <div className="p-6 bg-amber-50 rounded-3xl border border-amber-100 flex gap-4 items-start">
                   <div className="text-amber-500 mt-1">
                      <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
                   </div>
                   <p className="text-sm text-amber-800 leading-relaxed font-medium">
                     Yuqoridagi xatolar asosan so'zlar va harflar bilan bog'liq. Tajvid qoidalarini (madlar, g'unnalar) mustaqil ustoz bilan tekshirish tavsiya etiladi.
                   </p>
                </div>
              </div>
            ) : (
              <div className="bg-white p-16 rounded-[3rem] text-center space-y-6 border border-emerald-50 shadow-xl">
                <div className="w-24 h-24 bg-emerald-500 rounded-full flex items-center justify-center text-white mx-auto shadow-lg shadow-emerald-100">
                  <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"/></svg>
                </div>
                <div className="space-y-2">
                  <h3 className="text-3xl font-black text-emerald-900">Mashallah!</h3>
                  <p className="text-emerald-700 font-medium">Hech qanday jiddiy xato aniqlanmadi. Qiroatingiz go'zal va aniq!</p>
                </div>
              </div>
            )}
            
            <button 
              onClick={() => setView(AppView.Home)}
              className="w-full py-5 bg-emerald-600 text-white font-bold rounded-[1.5rem] hover:bg-emerald-700 shadow-xl shadow-emerald-100 transition-all hover:-translate-y-1 active:scale-95"
            >
              Bosh sahifaga qaytish
            </button>
          </div>
        )}
      </main>

      {/* Recitation Floating Controls */}
      {view === AppView.RecitationMode && (
        <div className="fixed bottom-0 left-0 right-0 p-8 bg-gradient-to-t from-white via-white/90 to-transparent pointer-events-none z-40">
          <div className="max-w-xl mx-auto bg-white border border-emerald-50 rounded-[2.5rem] shadow-2xl p-6 pointer-events-auto flex flex-col items-center gap-6">
            <div className="flex items-center justify-between w-full px-6 text-emerald-900 font-mono text-xl font-black">
               <div className="flex items-center gap-2">
                 <div className={`w-3 h-3 rounded-full ${isRecording && !isPaused ? 'bg-red-500 animate-pulse' : 'bg-slate-300'}`}></div>
                 <span>{isRecording ? (isPaused ? "To'xtatildi" : "Yozilmoqda") : "Tayyor"}</span>
               </div>
               <span className="bg-slate-50 px-4 py-1 rounded-xl">{formatTime(recordingTime)}</span>
            </div>
            
            <div className="flex items-center gap-8">
              <button 
                onClick={() => {
                   if (confirm("Yozuvni bekor qilib bosh sahifaga qaytmoqchimisiz?")) {
                      setView(AppView.Home);
                      setIsRecording(false);
                      stopTimer();
                      mediaRecorderRef.current?.stream.getTracks().forEach(t => t.stop());
                   }
                }}
                className="w-14 h-14 rounded-full border-2 border-slate-100 text-slate-400 flex items-center justify-center hover:bg-red-50 hover:text-red-500 hover:border-red-100 transition-all"
                title="Bekor qilish"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
              
              <button 
                onClick={toggleRecording}
                className={`w-24 h-24 rounded-full flex items-center justify-center shadow-2xl transition-all duration-500 hover:scale-110 active:scale-95 ${
                  isRecording && !isPaused ? 'bg-red-500 shadow-red-200' : 'bg-emerald-600 shadow-emerald-200'
                }`}
              >
                {isRecording && !isPaused ? (
                  <div className="w-8 h-8 bg-white rounded-sm"></div>
                ) : (
                  <div className="w-10 h-10 bg-white rounded-full"></div>
                )}
              </button>

              <button 
                onClick={finishRecitation}
                className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition-all ${
                  isRecording ? 'border-emerald-500 text-emerald-600 hover:bg-emerald-50' : 'border-slate-100 text-slate-200 pointer-events-none'
                }`}
                title="Tahlilni boshlash"
              >
                <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Limit Modal */}
      {showLimitModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white rounded-[3rem] p-10 w-full max-w-sm shadow-2xl space-y-10 animate-in zoom-in-95 duration-300">
            <div className="text-center space-y-3">
              <div className="w-20 h-20 bg-emerald-50 rounded-3xl flex items-center justify-center text-emerald-600 mx-auto mb-4">
                 <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
              </div>
              <h3 className="text-2xl font-black text-slate-800 leading-tight">Nechta oyat o‘qiysiz?</h3>
              <p className="text-sm text-slate-400">Aniq tahlil uchun oyatlar sonini belgilab olish tavsiya etiladi.</p>
            </div>
            
            <div className="space-y-6">
              <div className="relative">
                <input 
                  type="number" 
                  min="1" 
                  max={ayahs.length}
                  value={numAyahsToRead || ''}
                  onChange={(e) => setNumAyahsToRead(parseInt(e.target.value) || null)}
                  placeholder="Masalan: 3"
                  className="w-full bg-slate-50 p-5 rounded-2xl outline-none text-center font-black text-2xl text-emerald-900 border-2 border-transparent focus:border-emerald-200 transition-all"
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-300">OYAT</div>
              </div>
              
              <div className="flex gap-2">
                {[3, 5, 10].map(n => (
                  <button 
                    key={n}
                    onClick={() => setNumAyahsToRead(n)}
                    className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all ${numAyahsToRead === n ? 'bg-emerald-600 text-white' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                  >
                    {n} oyat
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button 
                onClick={startRecitation}
                className="w-full py-5 bg-emerald-600 text-white font-bold rounded-[1.2rem] hover:bg-emerald-700 shadow-xl shadow-emerald-100 transition-all hover:-translate-y-1"
              >
                Boshlash
              </button>
              <button 
                onClick={() => setShowLimitModal(false)}
                className="w-full py-3 text-slate-400 text-xs font-bold hover:text-slate-600 transition-colors"
              >
                Orqaga qaytish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;

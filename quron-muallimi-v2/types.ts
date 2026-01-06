
export interface Surah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface Ayah {
  number: number;
  audio?: string;
  text: string;
  translation?: string;
  numberInSurah: number;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
}

export interface AnalysisError {
  ayahNumber: number;
  errorType: 'missing' | 'wrong' | 'order' | 'skipped';
  message: string;
  correctText: string;
}

export enum AppView {
  Home,
  SurahListCheck,
  SurahListTranslation,
  ReadingMode,
  RecitationMode,
  AnalysisResult
}

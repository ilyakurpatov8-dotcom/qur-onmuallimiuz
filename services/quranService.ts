
import { Surah, Ayah } from '../types';
import { TRANSLATION_ID } from '../constants';

const BASE_URL = 'https://api.alquran.cloud/v1';

export const fetchSurahs = async (): Promise<Surah[]> => {
  const response = await fetch(`${BASE_URL}/surah`);
  const data = await response.json();
  return data.data;
};

export const fetchSurahDetails = async (surahNumber: number, includeTranslation = false): Promise<Ayah[]> => {
  const response = await fetch(`${BASE_URL}/surah/${surahNumber}`);
  const data = await response.json();
  const ayahs: Ayah[] = data.data.ayahs;

  if (includeTranslation) {
    const transResponse = await fetch(`${BASE_URL}/surah/${surahNumber}/${TRANSLATION_ID}`);
    const transData = await transResponse.json();
    ayahs.forEach((ayah, index) => {
      ayah.translation = transData.data.ayahs[index].text;
    });
  }

  return ayahs;
};

export const getAudioUrl = (surah: number, ayah: number) => {
  // Use a reliable CDN for audio
  return `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${ayah}.mp3`;
};

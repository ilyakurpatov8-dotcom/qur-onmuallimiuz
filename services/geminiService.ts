
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisError } from "../types";

export const analyzeRecitation = async (
  audioBase64: string, 
  originalAyahs: { text: string; numberInSurah: number }[]
): Promise<AnalysisError[]> => {
  // Har safar yangi instance yaratish barqarorlikni ta'minlaydi
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });

  const systemInstruction = `
    Siz professional va o'ta qattiqqo'l Qur'on muallimisiz. Sizning vazifangiz foydalanuvchi qiroatini arabcha asl matn bilan solishtirishdir.
    
    TAHLIL JARAYONI:
    1. Audiodagi har bir so'zni diqqat bilan tinglang.
    2. Uni berilgan arabcha matn bilan so'zma-so'z solishtiring.
    3. Faqatgina quyidagi JIDDIY xatolarni aniqlang:
       - So'z tushib qolishi (Missing).
       - So'zni noto'g'ri talaffuz qilish yoki boshqa so'z bilan almashtirish (Wrong).
       - Oyatni to'liq o'tkazib yuborish (Skipped).
       - Oyatlar tartibini buzish (Order).
    
    QOIDALAR:
    - Tajvid xatolariga (mad, g'unna) hozircha e'tibor bermang.
    - Faqat harf va so'z o'zgarishlarini toping.
    - Natijani faqat JSON formatida qaytaring.
    - Xato xabarlarini o'zbek tilida, muloyim lekin aniq yozing.
    - Agar xato bo'lmasa, bo'sh massiv [] qaytaring.
  `;

  const prompt = `
    Quyidagi oyatlarni audio bilan solishtiring:
    
    ASL MATN:
    ${originalAyahs.map(a => `${a.numberInSurah}-oyat: ${a.text}`).join('\n')}
    
    Vazifa: Audioni eshitib, yuqoridagi matn bilan solishtiring va topilgan xatolarni ro'yxat qiling.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: "audio/webm",
                data: audioBase64
              }
            }
          ]
        }
      ],
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              ayahNumber: { 
                type: Type.INTEGER,
                description: "Xato aniqlangan oyat tartib raqami"
              },
              errorType: { 
                type: Type.STRING, 
                enum: ['missing', 'wrong', 'order', 'skipped'],
                description: "Xato turi"
              },
              message: { 
                type: Type.STRING,
                description: "Xatoning o'zbek tilidagi tavsifi (masalan: 'So'z tushirib qoldirildi' yoki 'Noto'g'ri talaffuz')"
              },
              correctText: { 
                type: Type.STRING,
                description: "Xato qilingan oyatning to'liq asl matni"
              }
            },
            required: ['ayahNumber', 'errorType', 'message', 'correctText']
          }
        },
        temperature: 0.1, // Tasodifiylikni kamaytirish uchun
      }
    });

    const resultText = response.text || "[]";
    return JSON.parse(resultText);
  } catch (error) {
    console.error("AI Analysis error:", error);
    // Xatolik yuz berganda foydalanuvchiga tushunarli xabar qaytarish uchun mantiqni App.tsx da ko'ramiz
    return [];
  }
};

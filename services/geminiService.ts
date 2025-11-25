import { GoogleGenAI, Type } from "@google/genai";
import { ItineraryItem, ActivityType } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

// Helper to extract JSON from response text if needed, though we try to use responseSchema
const cleanJson = (text: string) => {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start === -1 || end === -1) return '[]';
  return text.substring(start, end + 1);
};

export const parseItineraryFromInput = async (
  inputText: string, 
  imageBase64?: string
): Promise<ItineraryItem[]> => {
  
  const modelId = imageBase64 ? 'gemini-2.5-flash' : 'gemini-2.5-flash';

  const promptText = `
    你是一个智能旅行助手。
    请分析提供的旅行笔记、博客文章文本或图片内容。
    提取一个结构化的行程单。
    
    对于发现的每一个活动：
    1. 分配第几天 (Day number, 1, 2, 3...)。
    2. 具体时间 (Time, e.g., "10:00")。
    3. 地点名称 (Location name, 请使用中文)。
    4. 简短描述 (Brief Description, 请使用中文)。
    5. 类型 (Type: SIGHTSEEING, FOOD, TRANSPORT, ACCOMMODATION)。
    
    仅返回 JSON 数组。
  `;

  const parts: any[] = [{ text: promptText }];
  
  if (inputText) {
    parts.push({ text: `来源文本: ${inputText}` });
  }

  if (imageBase64) {
    parts.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: imageBase64
      }
    });
  }

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              day: { type: Type.INTEGER },
              time: { type: Type.STRING },
              location: { type: Type.STRING },
              description: { type: Type.STRING },
              type: { type: Type.STRING, enum: [
                'SIGHTSEEING', 'FOOD', 'TRANSPORT', 'ACCOMMODATION'
              ]},
              costEstimate: { type: Type.NUMBER, nullable: true }
            },
            required: ['day', 'time', 'location', 'description', 'type']
          }
        }
      }
    });

    const jsonStr = response.text || '[]';
    const items = JSON.parse(jsonStr);
    
    return items.map((item: any, index: number) => ({
      ...item,
      id: `gen-${Date.now()}-${index}`,
      type: item.type as ActivityType
    }));

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("生成行程失败，请重试。");
  }
};

export const getTravelAdvice = async (location: string, date: string): Promise<string> => {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `针对 ${date} 去 ${location} 旅行，请给出一句简短的穿搭建议和天气提醒（中文回答）。包含emoji。`
    });
    return response.text || "祝你旅途愉快！请查看当地天气预报。";
};
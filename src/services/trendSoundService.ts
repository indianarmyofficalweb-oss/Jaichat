import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

export interface SongSuggestion {
  title: string;
  artist: string;
  reason: string;
  mood: string;
  language: string;
  youtubeUrl: string;
}

export async function suggestTrendingSongs(
  content: { type: 'text' | 'image' | 'video'; data: string },
  language: string
): Promise<SongSuggestion[]> {
  const prompt = `Analyze the provided ${content.type} content and suggest 5 trending songs in the "${language}" language that perfectly match its mood and vibe.
  
  For each song, provide:
  1. Song Title
  2. Artist Name
  3. Reason for selection based on the content's mood/scene
  4. Mood of the song
  5. Language of the song
  6. A valid YouTube search URL for the song (e.g., https://www.youtube.com/results?search_query=song+title+artist)
  
  Return the result as a JSON array.`;

  const model = "gemini-3-flash-preview";
  
  let contents: any;
  if (content.type === 'text') {
    contents = { parts: [{ text: `Content to analyze: "${content.data}"\n\n${prompt}` }] };
  } else if (content.type === 'image') {
    contents = {
      parts: [
        { inlineData: { mimeType: "image/jpeg", data: content.data.split(',')[1] || content.data } },
        { text: prompt }
      ]
    };
  } else {
    contents = { parts: [{ text: `A video with the following characteristics: "${content.data}"\n\n${prompt}` }] };
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              artist: { type: Type.STRING },
              reason: { type: Type.STRING },
              mood: { type: Type.STRING },
              language: { type: Type.STRING },
              youtubeUrl: { type: Type.STRING }
            },
            required: ["title", "artist", "reason", "mood", "language", "youtubeUrl"]
          }
        }
      }
    });

    return JSON.parse(response.text || "[]");
  } catch (error) {
    console.error("Gemini API Error:", error);
    return [];
  }
}

import { NextResponse } from "next/server";

export const maxDuration = 60; // Prevent Vercel edge/hobby tier timeouts
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from "@supabase/supabase-js";

// Initialize Gemini API
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const cache = new Map();

export async function POST(req: Request) {
  try {
    const { topic, level, duration, sessionType = "Group Discussion", tone = "Standard" } = await req.json();

    if (!topic || !level || !duration) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const cacheKey = `${topic}-${level}-${duration}-${sessionType}-${tone}`.toLowerCase();
    if (cache.has(cacheKey)) {
      return NextResponse.json(cache.get(cacheKey));
    }

    // Prepare the prompt for Gemini
    let systemRole = "expert English teacher";
    let taskDescription = "Create a discussion material for an English club.";
    let specificInstructions = `
      - Adapt the content's style, vocabulary, and role-play scenario to perfectly match a "${tone}" tone.
    `;

    if (sessionType === "1-on-1 Tutoring") {
      systemRole = "expert private ESL tutor";
      taskDescription = "Create a private tutoring lesson material.";
      specificInstructions += `
      - "Ice breakers" should be treated as personal warm-up questions.
      - "Discussion questions" should be deep, open-ended prompts designed to make a single student speak extensively.
      - "Role_play" must be strictly designed for exactly two people (Tutor and Student).
      `;
    }

    const prompt = `
      Act as an ${systemRole}. ${taskDescription}
      Topic: "${topic}"
      Level: ${level} (Strictly adhere to this CEFR level for vocabulary and sentence structures)
      Duration: ${duration}
      ${specificInstructions}

      Output the material strictly as a JSON object with the following structure:
      {
        "topic": "string",
        "ice_breakers": ["string", "string", "string"],
        "vocabulary": [
          { "word": "string", "meaning": "string", "example": "string" },
          { "word": "string", "meaning": "string", "example": "string" }
        ],
        "idioms": [
          { "idiom": "string", "meaning": "string", "example": "string" }
        ],
        "discussion_questions": ["string", "string", "string", "string", "string"],
        "role_play": {
          "scenario": "string",
          "roles": ["string", "string"]
        }
      }

      Provide exactly the raw, minified JSON object and absolutely no conversational text or markdown code blocks. Do NOT use \`\`\`json.
    `;

    // Sửa lại dòng 43-48 trong file route.ts
    const model = genAI.getGenerativeModel({
      model: "gemini-3-flash-preview", // Phải chính xác từng chữ này
      generationConfig: {
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
      }
    });

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    // Xóa bỏ các ký tự markdown ```json và ``` nếu AI lỡ tay thêm vào
    const cleanedText = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();

    let content;
    try {
      let jsonStr = cleanedText;
      // Find the first '{' and last '}' just in case there is trailing text
      const startIndex = jsonStr.indexOf('{');
      const endIndex = jsonStr.lastIndexOf('}');
      if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
        jsonStr = jsonStr.substring(startIndex, endIndex + 1);
      }

      // Fix trailing commas in objects and arrays (common AI formatting error)
      jsonStr = jsonStr.replace(/,\s*([}\]])/g, '$1');

      content = JSON.parse(jsonStr);
    } catch (e) {
      console.error("Failed to parse AI response. Raw text:", responseText, "Error details:", e);
      return NextResponse.json({ error: "Failed to parse AI response. The generated content might be too long." }, { status: 500 });
    }

    // Initialize Supabase Client (Optional for stateless sharing)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    let dbId = null;
    if (supabaseUrl && supabaseAnonKey) {
      try {
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        
        // Save to Supabase
        const { data, error } = await supabase
          .from("materials")
          .insert([{ topic, level, duration, content }])
          .select("id")
          .single();

        if (error) {
          console.error("Supabase insert error (continuing statelessly):", error);
        } else if (data) {
          dbId = data.id;
        }
      } catch (dbError) {
        console.error("Supabase execution error (continuing statelessly):", dbError);
      }
    } else {
      console.warn("Supabase env vars missing. Continuing statelessly without database ID.");
    }

    const responseData = { id: dbId, content, level, duration, topic, sessionType, tone };
    
    // LRU Cache eviction to prevent memory leak
    if (cache.size >= 100) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
    cache.set(cacheKey, responseData);

    return NextResponse.json(responseData);
  } catch (error: any) {
    console.error("API Route error:", error);
    return NextResponse.json({ error: `Internal server error: ${error.message || "Unknown error"}` }, { status: 500 });
  }
}

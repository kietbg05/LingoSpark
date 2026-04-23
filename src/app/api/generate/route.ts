import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from "@supabase/supabase-js";

// Initialize Gemini API
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(req: Request) {
  try {
    const { topic, level, duration } = await req.json();

    if (!topic || !level || !duration) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Prepare the prompt for Gemini
    const prompt = `
      Act as an expert English teacher. Create a discussion material for an English club.
      Topic: "${topic}"
      Level: ${level} (Strictly adhere to this CEFR level for vocabulary and sentence structures)
      Duration: ${duration}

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

      Provide exactly the JSON and nothing else. Do NOT use markdown formatting like \`\`\`json.
    `;

    // Sửa lại dòng 43-48 trong file route.ts
    const model = genAI.getGenerativeModel({
      model: "gemini-3-flash-preview", // Phải chính xác từng chữ này
      generationConfig: {
        responseMimeType: "application/json",
      }
    });

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    // Xóa bỏ các ký tự markdown ```json và ``` nếu AI lỡ tay thêm vào
    const cleanedText = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();

    let content;
    try {
      // Find the first '{' and last '}' just in case there is trailing text
      const startIndex = cleanedText.indexOf('{');
      const endIndex = cleanedText.lastIndexOf('}');
      if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
        content = JSON.parse(cleanedText.substring(startIndex, endIndex + 1));
      } else {
        content = JSON.parse(cleanedText);
      }
    } catch (e) {
      console.error("Dữ liệu AI trả về bị lỗi định dạng:", cleanedText);
      return NextResponse.json({ error: "AI trả về dữ liệu không đúng chuẩn JSON" }, { status: 500 });
    }

    // Initialize Supabase Client
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ error: "Supabase environment variables are missing" }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    // Save to Supabase
    const { data, error } = await supabase
      .from("materials")
      .insert([
        {
          topic,
          level,
          duration,
          content,
        },
      ])
      .select("id")
      .single();

    if (error) {
      console.error("Supabase insert error:", error);
      return NextResponse.json({ error: "Failed to save material to database" }, { status: 500 });
    }

    return NextResponse.json({ id: data.id, content, level, duration, topic });
  } catch (error) {
    console.error("API Route error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

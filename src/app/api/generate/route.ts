import { NextResponse } from "next/server";

export const maxDuration = 60; // Prevent Vercel edge/hobby tier timeouts
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from "@supabase/supabase-js";

// Initialize Gemini API
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const cache = new Map();

export async function POST(req: Request) {
  try {
    const { topic: rawTopic, level, duration, sessionType = "Group Discussion", tone = "Standard" } = await req.json();

    if (!rawTopic || !level || !duration) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // --- Input Validation (Prompt Injection Mitigation) ---
    const MAX_TOPIC_LENGTH = 200;
    const topic = String(rawTopic).trim().slice(0, MAX_TOPIC_LENGTH);

    const VALID_LEVELS = ["CEFR A2 Beginner", "CEFR B1 Intermediate", "CEFR B2 Upper Intermediate", "CEFR C1 Advanced"];
    const VALID_DURATIONS = ["60 mins", "90 mins"];
    const VALID_SESSION_TYPES = ["Group Discussion", "1-on-1 Tutoring"];
    const VALID_TONES = ["Standard", "Humorous", "Business/Corporate", "Academic"];

    if (!VALID_LEVELS.includes(level)) {
      return NextResponse.json({ error: "Invalid level" }, { status: 400 });
    }
    if (!VALID_DURATIONS.includes(duration)) {
      return NextResponse.json({ error: "Invalid duration" }, { status: 400 });
    }
    if (!VALID_SESSION_TYPES.includes(sessionType)) {
      return NextResponse.json({ error: "Invalid session type" }, { status: 400 });
    }
    if (!VALID_TONES.includes(tone)) {
      return NextResponse.json({ error: "Invalid tone" }, { status: 400 });
    }

    const cacheKey = `${topic}-${level}-${duration}-${sessionType}-${tone}`.toLowerCase();
    if (cache.has(cacheKey)) {
      return NextResponse.json(cache.get(cacheKey));
    }

    // Initialize Supabase Client with server-only service role key (bypasses RLS for inserts)
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    let supabase = null;

    if (supabaseUrl && supabaseServiceKey) {
      try {
        supabase = createClient(supabaseUrl, supabaseServiceKey);

        // 1. Database Caching (Cost Saving)
        const { data: existingData, error: searchError } = await supabase
          .from("materials")
          .select("id, content, topic, level, duration")
          .eq("topic", topic)
          .eq("level", level)
          .eq("duration", duration)
          // Note: If sessionType and tone are not columns, this will safely fail and fallback to Gemini
          .limit(1);

        if (!searchError && existingData && existingData.length > 0) {
          const matched = existingData[0];
          // We found a cache hit!
          const cachedResponse = {
            id: matched.id,
            content: matched.content,
            level: matched.level,
            duration: matched.duration,
            topic: matched.topic,
            sessionType,
            tone
          };

          if (cache.size >= 100) {
            const firstKey = cache.keys().next().value;
            cache.delete(firstKey);
          }
          cache.set(cacheKey, cachedResponse);

          return NextResponse.json(cachedResponse);
        }
      } catch (dbCacheError) {
        console.warn("Supabase cache check failed, proceeding to Gemini:", dbCacheError);
      }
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

      CRITICAL REQUIREMENTS FOR VOCABULARY AND IDIOMS:
      1. Key Vocabulary: You MUST generate AT LEAST 10 to 12 advanced, highly relevant vocabulary words.
      2. Related Idioms: You MUST generate AT LEAST 5 to 7 idioms, phrasal verbs, or common expressions related to the topic.
      3. Maintain the exact JSON schema required below, just populate the vocabulary and idioms arrays with these larger amounts of items.

      Output the material strictly as a JSON object with the following structure:
      {
        "topic": "string",
        "ice_breakers": ["string", "string", "string"],
        "vocabulary": [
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

    const model = genAI.getGenerativeModel({
      model: "gemini-3-flash-preview",
      generationConfig: {
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
      }
    });

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const cleanedText = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();

    let content;
    try {
      let jsonStr = cleanedText;
      const startIndex = jsonStr.indexOf('{');
      const endIndex = jsonStr.lastIndexOf('}');
      if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
        jsonStr = jsonStr.substring(startIndex, endIndex + 1);
      }
      jsonStr = jsonStr.replace(/,\s*([}\]])/g, '$1');
      content = JSON.parse(jsonStr);
    } catch (e) {
      console.error("Failed to parse AI response. Raw text:", responseText, "Error details:", e);
      return NextResponse.json({ error: "The AI generated an invalid format. Please try generating again." }, { status: 500 });
    }

    let dbId = null;
    if (supabase) {
      try {
        // Save to Supabase (Backend Resilience)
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

    if (cache.size >= 100) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
    cache.set(cacheKey, responseData);

    return NextResponse.json(responseData);
  } catch (error: any) {
    console.error("API Route error:", error);

    // 2. Professional Error Handling for API Limits
    if (error.message?.includes("429") || error.status === 429) {
      return NextResponse.json({ error: "We're a bit busy! Please wait a moment or try again later." }, { status: 429 });
    }
    if (error.message?.includes("503") || error.status === 503) {
      return NextResponse.json({ error: "The AI service is temporarily down. Please try again later." }, { status: 503 });
    }

    return NextResponse.json({ error: `Internal server error: ${error.message || "Unknown error"}` }, { status: 500 });
  }
}

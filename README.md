# LingoSpark

LingoSpark is a frictionless web application built for English clubs and ESL teachers to automatically generate engaging discussion materials using AI.

## Tech Stack
- Next.js (App Router)
- Tailwind CSS & shadcn/ui
- Supabase (Database)
- Google Gemini API (AI)

## Getting Started

### 1. Environment Variables
Create a `.env.local` file in the root directory and add the following variables:

```env
# Gemini API Key (Required for AI generation)
GEMINI_API_KEY=your_gemini_api_key_here

# Supabase Configuration (Required for saving materials)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 2. Database Setup (Supabase)
In your Supabase project, execute the following SQL to create the necessary table:

```sql
CREATE TABLE materials (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  topic TEXT NOT NULL,
  level TEXT NOT NULL,
  duration TEXT NOT NULL,
  content JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Note: Ensure Row Level Security (RLS) is either disabled for testing or configured to allow inserts and reads.
-- To allow public access for demonstration:
-- ALTER TABLE materials DISABLE ROW LEVEL SECURITY;
```

### 3. Running the App
Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Features
- **Organizer View**: A clean form to input Topic, Level, and Duration.
- **AI Generation**: Leverages Google Gemini to structure discussion questions, vocabulary, idioms, and icebreakers strictly in JSON.
- **Member View**: A mobile-optimized, frictionless reader view for members to follow along.
- **QR Code Sharing**: Instantly share the unique room URL.

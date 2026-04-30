import { createClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { MaterialPreview } from "@/components/MaterialPreview";

export const revalidate = 0; // Disable caching for this route

interface RoomPageProps {
  params: {
    id: string;
  };
}

export default async function RoomPage({ params }: RoomPageProps) {
  // Initialize Supabase Client (server-side only)
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  
  if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Supabase environment variables are missing");
    return <div className="p-8 text-center text-red-500">Database configuration is missing.</div>;
  }
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data, error } = await supabase
    .from("materials")
    .select("*")
    .eq("id", params.id)
    .single();

  if (error || !data) {
    console.error("Failed to fetch material:", error);
    notFound();
  }

  const { level, duration, content } = data;
  const topic = content.topic || data.topic;

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 pt-8 pb-20">
      <div className="container mx-auto max-w-3xl px-4">
        <MaterialPreview 
          topic={topic}
          level={level}
          duration={duration}
          content={content}
        />
      </div>
    </main>
  );
}

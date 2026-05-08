import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { MaterialPreview } from "@/components/MaterialPreview";

export const revalidate = 3600; // ISR: re-fetch at most once per hour; lesson content is immutable after creation

interface RoomPageProps {
  params: {
    id: string;
  };
}

export default async function RoomPage({ params }: RoomPageProps) {
  if (!supabase) {
    console.error("Supabase environment variables are missing");
    return <div className="p-8 text-center text-red-500">Database configuration is missing.</div>;
  }

  const { data, error } = await supabase
    .from("materials")
    .select("id, topic, level, duration, content")
    .eq("id", params.id)
    .single();

  if (error || !data) {
    console.error("Failed to fetch material:", error);
    notFound();
  }

  const { level, duration, content } = data;
  const topic = content?.topic ?? data.topic;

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

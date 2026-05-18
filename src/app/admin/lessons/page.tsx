"use client";

import { useEffect, useState } from "react";
import {
  BookOpen, CheckCircle2, XCircle, Eye, ChevronLeft, ChevronRight,
  Search, X, Copy, Check, AlertCircle,
} from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type Lesson = {
  id: string;
  user_id: string | null;
  email: string;
  topic: string;
  level: string | null;
  duration: string | null;
  material_id: string | null;
  status: "success" | "failed";
  error: string | null;
  created_at: string;
};

function fmt(iso: string) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function AdminLessons() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage]       = useState(0);
  const [total, setTotal]     = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [filter, setFilter]   = useState<"all" | "success" | "failed">("all");
  const [search, setSearch]   = useState("");
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [lessonContent, setLessonContent]   = useState<any>(null);
  const [contentLoading, setContentLoading] = useState(false);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (!session) return;
      const res = await fetch(`/api/admin/lessons?page=${page}&filter=${filter}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLessons(data.lessons);
        setTotal(data.total);
        setHasMore(data.has_more);
      }
      setLoading(false);
    })();
  }, [page, filter]);

  const filtered = search
    ? lessons.filter(l =>
        l.topic.toLowerCase().includes(search.toLowerCase()) ||
        l.email.toLowerCase().includes(search.toLowerCase())
      )
    : lessons;

  const viewContent = async (lesson: Lesson) => {
    setSelectedLesson(lesson);
    if (lesson.status === "failed") return;
    setContentLoading(true);
    setLessonContent(null);
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) return;
    const res = await fetch(`/api/admin/lessons/${lesson.id}`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setLessonContent(data.content);
    }
    setContentLoading(false);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lessons</h1>
        <p className="text-sm text-slate-500 mt-1">{total.toLocaleString()} total lessons</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by topic or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none"
          />
        </div>
        {(["all", "success", "failed"] as const).map(f => (
          <button
            key={f}
            onClick={() => { setFilter(f); setPage(0); }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold capitalize transition-colors ${
              filter === f
                ? "bg-orange-500 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f === "all" ? "All" : f === "success" ? "Successful" : "Failed"}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-24 flex justify-center">
            <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">STATUS</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">USER</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">TOPIC</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">LEVEL</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">CREATED</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400">
                      No lessons match.
                    </td>
                  </tr>
                ) : (
                  filtered.map(lesson => (
                    <tr key={lesson.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        {lesson.status === "success" ? (
                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-500" />
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700 truncate max-w-[200px]">{lesson.email}</td>
                      <td className="px-4 py-3 text-slate-700 truncate max-w-[300px]">{lesson.topic}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{lesson.level ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{fmt(lesson.created_at)}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => viewContent(lesson)}
                          className="p-1.5 text-slate-300 hover:text-orange-500 transition-colors"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && total > 50 && (
          <div className="px-4 py-3 border-t border-slate-50 flex items-center justify-between text-xs text-slate-500">
            <span>Page {page + 1} · Showing {filtered.length} of {total}</span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                className="p-1.5 disabled:opacity-30 hover:bg-slate-100 rounded"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(p => p + 1)}
                disabled={!hasMore}
                className="p-1.5 disabled:opacity-30 hover:bg-slate-100 rounded"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail modal */}
      {selectedLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSelectedLesson(null)} />
          <div className="relative w-full max-w-3xl max-h-[85vh] overflow-auto bg-white rounded-2xl shadow-2xl">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {selectedLesson.status === "success"
                  ? <CheckCircle2 className="w-5 h-5 text-green-500" />
                  : <XCircle className="w-5 h-5 text-red-500" />
                }
                <h2 className="font-bold text-slate-900">{selectedLesson.topic}</h2>
              </div>
              <button onClick={() => setSelectedLesson(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400 mb-1">User</p>
                  <p className="text-slate-700">{selectedLesson.email}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400 mb-1">Created</p>
                  <p className="text-slate-700">{fmt(selectedLesson.created_at)}</p>
                </div>
                {selectedLesson.level && (
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400 mb-1">Level</p>
                    <p className="text-slate-700">{selectedLesson.level}</p>
                  </div>
                )}
                {selectedLesson.duration && (
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400 mb-1">Duration</p>
                    <p className="text-slate-700">{selectedLesson.duration}</p>
                  </div>
                )}
              </div>

              {selectedLesson.status === "failed" && selectedLesson.error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-xs font-bold uppercase text-red-700 mb-1">Error Reason</p>
                      <p className="text-sm text-red-800 font-mono break-all">{selectedLesson.error}</p>
                    </div>
                  </div>
                </div>
              )}

              {selectedLesson.status === "success" && (
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400 mb-2">Lesson Content</p>
                  {contentLoading ? (
                    <div className="py-8 flex justify-center">
                      <span className="w-6 h-6 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
                    </div>
                  ) : lessonContent ? (
                    <pre className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs overflow-x-auto whitespace-pre-wrap break-words">
                      {JSON.stringify(lessonContent, null, 2)}
                    </pre>
                  ) : (
                    <p className="text-sm text-slate-400 italic">Content not available (material may have been deleted)</p>
                  )}
                  {selectedLesson.material_id && (
                    <a
                      href={`/room/${selectedLesson.material_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 mt-3 text-xs font-semibold text-orange-500 hover:text-orange-600"
                    >
                      View in lesson room →
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { MessageSquare, ArrowRight, Code, Mail } from "lucide-react";

export default function AdminFeedback() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Feedback Inbox</h1>
        <p className="text-sm text-slate-500 mt-1">Collect and manage user feedback.</p>
      </div>

      {/* Coming soon card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-10 flex flex-col items-center text-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center">
          <MessageSquare className="w-7 h-7 text-orange-400" />
        </div>
        <div>
          <p className="text-lg font-extrabold text-slate-900">Feedback collection not yet enabled</p>
          <p className="text-sm text-slate-500 mt-1 max-w-sm">
            Add an in-app feedback form to start collecting responses here.
          </p>
        </div>
        <span className="px-3 py-1.5 bg-orange-50 border border-orange-200 text-orange-600 text-xs font-bold rounded-full tracking-wide">
          COMING SOON
        </span>
      </div>

      {/* Setup instructions */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <p className="text-sm font-bold text-slate-700">How to enable feedback collection</p>

        <div className="space-y-3">
          {[
            {
              icon: Code,
              step: "1. Add a feedback button",
              desc: 'Add a "Send feedback" button to your dashboard or lesson pages that opens a modal with a simple text form.',
            },
            {
              icon: ArrowRight,
              step: "2. Create the API route",
              desc: "Build POST /api/feedback that saves submissions to a feedback table in Supabase with the user ID, message, and rating.",
            },
            {
              icon: MessageSquare,
              step: "3. Display here",
              desc: "Update this page to fetch and paginate from the feedback table, grouped by date and rated by sentiment.",
            },
            {
              icon: Mail,
              step: "4. (Optional) Email digest",
              desc: "Set up a weekly cron that sends a summary of new feedback to the admin email using Resend.",
            },
          ].map(({ icon: Icon, step, desc }) => (
            <div key={step} className="flex gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-orange-500" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-700">{step}</p>
                <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

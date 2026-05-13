"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { Sparkles, Copy, Check, Link as LinkIcon, ArrowRight, Eye, Download, FileText, Printer, Loader2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { MaterialPreview } from "@/components/MaterialPreview";

const LOADING_MESSAGES = [
  "Analyzing topic...",
  "Crafting vocabulary...",
  "Building discussion questions...",
  "Almost ready...",
];

export default function Home() {
  const [topic, setTopic] = useState("");
  const [sourceType, setSourceType] = useState<'topic' | 'url' | 'text'>('topic');
  const [level, setLevel] = useState("CEFR B1 Intermediate");
  const [duration, setDuration] = useState("60 mins");
  const [sessionType, setSessionType] = useState("Group Discussion");
  const [tone, setTone] = useState("Standard");
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [generatedMaterial, setGeneratedMaterial] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [isDocCopied, setIsDocCopied] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [shareableLink, setShareableLink] = useState("");
  const [shortLink, setShortLink] = useState("");
  const [isDecoding, setIsDecoding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("text2talk_history");
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) { }
    }

    if (typeof window !== "undefined") {
      const searchParams = new URLSearchParams(window.location.search);
      const dataParam = searchParams.get("data");
      if (dataParam) {
        setIsDecoding(true);
        decompressFromEncodedURIComponent(dataParam)
          .then((jsonString) => {
            const decodedData = JSON.parse(jsonString);
            setGeneratedMaterial(decodedData);
            setTopic(decodedData.topic || "");
            setLevel(decodedData.level || "CEFR B1 Intermediate");
            setDuration(decodedData.duration || "60 mins");
            setSessionType(decodedData.sessionType || "Group Discussion");
            setTone(decodedData.tone || "Standard");
          })
          .catch((e) => {
            console.error("Failed to decode URL data:", e);
            setErrorMsg("Failed to load the shared material. The link might be invalid or broken.");
          })
          .finally(() => {
            setIsDecoding(false);
          });
      }
    }
  }, []);

  useEffect(() => {
    if (generatedMaterial) {
      const short = generatedMaterial.id ? `${window.location.origin}/room/${generatedMaterial.id}` : "";
      setShortLink(short);

      compressToEncodedURIComponent(JSON.stringify(generatedMaterial))
        .then((encoded) => {
          setShareableLink(`${window.location.origin}/?data=${encoded}`);
        })
        .catch(() => {
          if (short) {
            setShareableLink(short);
          }
        });
    } else {
      setShareableLink("");
      setShortLink("");
    }
  }, [generatedMaterial]);

  useEffect(() => {
    if (!isGenerating) { setLoadingStep(0); return; }
    const id = setInterval(() => setLoadingStep(s => (s + 1) % LOADING_MESSAGES.length), 2000);
    return () => clearInterval(id);
  }, [isGenerating]);

  const saveToHistory = (material: any) => {
    setHistory((prev) => {
      const filtered = prev.filter(item => item.id !== material.id);
      const newHistory = [material, ...filtered].slice(0, 10);
      localStorage.setItem("text2talk_history", JSON.stringify(newHistory));
      return newHistory;
    });
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic) return;

    setIsGenerating(true);
    setGeneratedMaterial(null);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, level, duration, sessionType, tone }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to generate material");
      }

      const data = await response.json();
      setGeneratedMaterial(data);
      saveToHistory(data);
    } catch (error: any) {
      console.error(error);
      setErrorMsg(error.message || "Something went wrong. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };



  const copyToClipboard = () => {
    const linkToCopy = shortLink || shareableLink;
    if (linkToCopy) {
      navigator.clipboard.writeText(linkToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyDocumentToClipboard = () => {
    if (!generatedMaterial) return;

    const { content, level, duration, topic } = generatedMaterial;
    const displayTopic = content.topic || topic;

    let md = `# Topic: ${displayTopic}\n`;
    md += `Level: ${level} | Duration: ${duration}\n\n`;

    if (content.ice_breakers && content.ice_breakers.length > 0) {
      md += `## Ice Breakers\n`;
      content.ice_breakers.forEach((item: string, idx: number) => {
        md += `${idx + 1}. ${item}\n`;
      });
      md += `\n`;
    }

    if (content.vocabulary && content.vocabulary.length > 0) {
      md += `## Key Vocabulary\n`;
      content.vocabulary.forEach((v: any) => {
        md += `- **${v.word}**: ${v.meaning}\n`;
        if (v.example) md += `  *Example: "${v.example}"*\n`;
      });
      md += `\n`;
    }

    if (content.idioms && content.idioms.length > 0) {
      md += `## Related Idioms\n`;
      content.idioms.forEach((i: any) => {
        md += `- **${i.idiom}**: ${i.meaning}\n`;
        if (i.example) md += `  *Example: "${i.example}"*\n`;
      });
      md += `\n`;
    }

    if (content.discussion_questions && content.discussion_questions.length > 0) {
      md += `## Discussion Questions\n`;
      content.discussion_questions.forEach((q: string, idx: number) => {
        md += `${idx + 1}. ${q}\n`;
      });
      md += `\n`;
    }

    if (content.role_play && content.role_play.scenario) {
      md += `## Role Play\n`;
      md += `Scenario: ${content.role_play.scenario}\n`;
      if (content.role_play.roles && content.role_play.roles.length > 0) {
        md += `Roles: ${content.role_play.roles.join(", ")}\n`;
      }
    }

    navigator.clipboard.writeText(md.trim());
    setIsDocCopied(true);
    setTimeout(() => setIsDocCopied(false), 2000);
  };

  if (isDecoding) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-blue-50 to-white dark:from-slate-950 dark:to-slate-900">
        <Sparkles className="w-12 h-12 text-blue-500 animate-pulse mb-6" />
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200 mb-2">Unpacking Shared Material...</h2>
        <p className="text-slate-500 dark:text-slate-400">Please wait a moment</p>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen bg-[radial-gradient(at_top_left,_var(--tw-gradient-stops))] from-blue-50 via-white to-indigo-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 pt-8 md:pt-12 pb-16 px-4 print:bg-white print:bg-none print:py-0 print:px-0 overflow-hidden">
      {/* Decorative glow blob */}
      <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full bg-blue-400/20 blur-[100px] z-0 print:hidden" />
      <div className="relative z-10 w-full max-w-4xl mx-auto print:max-w-none print:w-full">
        <div className="text-center space-y-0 mb-4 print:hidden">
          <Image
            src="/logo.png?v=3"
            alt="LingoSpark - AI ESL Lesson Planner"
            width={1448}
            height={1086}
            className="block w-full max-w-[80%] md:max-w-md h-auto mx-auto object-contain"
            priority
          />
          <p className="text-xl md:text-3xl font-extrabold bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-500 bg-clip-text text-transparent max-w-2xl mx-auto px-4 mt-[-10px] md:mt-[-15px] leading-tight animate-in fade-in slide-in-from-top-4 duration-1000">
            Instantly generate ready-to-teach ESL lesson plans for full classes or 1-on-1 sessions.
          </p>
        </div>

        {!generatedMaterial ? (
          <>
            <div className="max-w-2xl mx-auto bg-white/70 dark:bg-slate-800/80 backdrop-blur-xl rounded-[2rem] shadow-[0_20px_50px_rgba(8,_112,_184,_0.07)] border border-white/40 dark:border-slate-700 p-8">
              {errorMsg && (
                <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 flex items-start text-red-600 dark:text-red-400 text-sm animate-in fade-in slide-in-from-top-2">
                  <span className="text-xl mr-3">⚠️</span>
                  <p>{errorMsg}</p>
                </div>
              )}
              <form onSubmit={handleGenerate} className="space-y-6">
                <div className="space-y-4">
                  <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSourceType('topic')}
                      className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${sourceType === 'topic' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
                    >
                      Topic
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceType('url')}
                      className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${sourceType === 'url' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
                    >
                      News Link
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceType('text')}
                      className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${sourceType === 'text' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
                    >
                      Paste Text
                    </button>
                  </div>
                  
                  <div className="space-y-2">
                    <label htmlFor="topic" className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {sourceType === 'topic' && 'What would you like to discuss?'}
                      {sourceType === 'url' && 'Paste an article URL'}
                      {sourceType === 'text' && 'Paste your text here'}
                    </label>
                    {sourceType === 'text' ? (
                      <textarea
                        id="topic"
                        placeholder="Paste article, text, or transcript..."
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        required
                        rows={4}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200/60 dark:border-slate-600 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300 hover:border-slate-300 transition-all outline-none resize-none"
                      />
                    ) : (
                      <input
                        id="topic"
                        type={sourceType === 'url' ? 'url' : 'text'}
                        placeholder={sourceType === 'topic' ? 'e.g., Artificial Intelligence, Climate Change' : 'https://...'}
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        required
                        className="w-full px-4 py-3 rounded-xl border border-slate-200/60 dark:border-slate-600 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300 hover:border-slate-300 transition-all outline-none"
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="sessionType" className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Session Type
                    </label>
                    <select
                      id="sessionType"
                      value={sessionType}
                      onChange={(e) => setSessionType(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200/60 dark:border-slate-600 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300 hover:border-slate-300 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="Group Discussion">Group Discussion</option>
                      <option value="1-on-1 Tutoring">1-on-1 Tutoring</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="level" className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Level
                    </label>
                    <select
                      id="level"
                      value={level}
                      onChange={(e) => setLevel(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200/60 dark:border-slate-600 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300 hover:border-slate-300 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="CEFR A1 Beginner">CEFR A1 Beginner</option>
                      <option value="CEFR A2 Beginner">CEFR A2 Beginner</option>
                      <option value="CEFR B1 Intermediate">CEFR B1 Intermediate</option>
                      <option value="CEFR B2 Upper Intermediate">CEFR B2 Upper Intermediate</option>
                      <option value="CEFR C1 Advanced">CEFR C1 Advanced</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="duration" className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Duration
                    </label>
                    <select
                      id="duration"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200/60 dark:border-slate-600 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300 hover:border-slate-300 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="60 mins">60 mins</option>
                      <option value="90 mins">90 mins</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="tone" className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Tone of Voice
                    </label>
                    <select
                      id="tone"
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200/60 dark:border-slate-600 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300 hover:border-slate-300 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="Standard">Standard</option>
                      <option value="Humorous">Humorous</option>
                      <option value="Business/Corporate">Business/Corporate</option>
                      <option value="Academic">Academic</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isGenerating || !topic}
                  className="w-full py-4 px-6 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 hover:from-blue-500 hover:to-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-lg transition-all shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center group"
                >
                  {isGenerating ? (
                    <span className="flex items-center">
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      {LOADING_MESSAGES[loadingStep]}
                    </span>
                  ) : (
                    <span className="flex items-center">
                      Generate Material
                      <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                    </span>
                  )}
                </button>
              </form>
            </div>

            {history.length > 0 && (
              <div className="max-w-2xl mx-auto mt-4">
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4 px-2">Recent Materials</h3>
                <div className="space-y-3">
                  {history.map((item, idx) => (
                    <button
                      key={item.id || idx}
                      onClick={() => {
                        setTopic(item.topic);
                        setLevel(item.level);
                        setDuration(item.duration);
                        setSessionType(item.sessionType || "Group Discussion");
                        setTone(item.tone || "Standard");
                        setGeneratedMaterial(item);
                      }}
                      className="w-full text-left bg-white/70 dark:bg-slate-800/80 backdrop-blur-sm p-4 rounded-2xl shadow-sm border border-white/40 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-md hover:-translate-y-0.5 transition-all flex justify-between items-center group"
                    >
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{item.topic}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{item.level} • {item.duration}</div>
                      </div>
                      <div className="bg-slate-50 dark:bg-slate-900 p-2 rounded-full group-hover:bg-blue-50 dark:group-hover:bg-blue-900/50 transition-colors">
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-500 print:space-y-0">
            {/* Share Tools */}
            <div className="max-w-2xl mx-auto bg-white/70 dark:bg-slate-800/80 backdrop-blur-xl rounded-[2rem] shadow-[0_20px_50px_rgba(8,_112,_184,_0.07)] border border-white/40 dark:border-slate-700 p-8 text-center print:hidden">
              <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <Check className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Material Ready!</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-8">
                Scan the QR code or copy the link below to share with your members.
              </p>

              {shortLink ? (
                <div className="bg-white p-4 inline-block rounded-2xl shadow-sm border border-slate-100 mb-8">
                  <QRCodeSVG value={shortLink} size={220} />
                </div>
              ) : (
                <div className="bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 p-4 inline-block rounded-2xl shadow-sm border border-amber-200 dark:border-amber-800 mb-8 max-w-xs text-sm">
                  ⚠️ QR Code unavailable (Material not saved to database).
                </div>
              )}

              <div className="flex items-center max-w-sm mx-auto bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden mb-8">
                <div className="px-4 text-slate-400">
                  <LinkIcon className="w-5 h-5" />
                </div>
                <input
                  type="text"
                  readOnly
                  value={shortLink || shareableLink}
                  className="w-full py-3 bg-transparent text-sm text-slate-700 dark:text-slate-300 outline-none"
                />
                <button
                  onClick={copyToClipboard}
                  className="px-4 py-3 bg-blue-50 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 font-medium hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors flex items-center border-l border-slate-200 dark:border-slate-700"
                >
                  {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-8">
                <button
                  onClick={copyDocumentToClipboard}
                  className="px-6 py-3 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-medium rounded-xl transition-colors flex items-center shadow-sm print:hidden"
                >
                  {isDocCopied ? <Check className="w-5 h-5 mr-2" /> : <FileText className="w-5 h-5 mr-2" />}
                  {isDocCopied ? "Copied!" : "Copy as Text"}
                </button>

                <button
                  onClick={() => window.print()}
                  className="px-6 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-medium rounded-xl transition-colors flex items-center shadow-sm print:hidden"
                >
                  <Printer className="w-5 h-5 mr-2" />
                  Print / PDF
                </button>

                <button
                  onClick={() => {
                    setGeneratedMaterial(null);
                    setTopic("");
                  }}
                  className="px-6 py-3 text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 underline underline-offset-4"
                >
                  Create another material
                </button>
              </div>
            </div>

            {/* Live Preview Section */}
            <div className="max-w-3xl mx-auto pt-8 print:max-w-none print:w-full print:pt-0">
              <div className="flex items-center gap-3 mb-6 px-4 print:hidden">
                <Eye className="w-6 h-6 text-indigo-500" />
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Live Preview <span className="text-slate-500 text-lg font-normal ml-2">(What your members will see)</span>
                </h3>
              </div>
              <div className="p-2 sm:p-8 rounded-[2rem] bg-slate-100 dark:bg-slate-900/50 border-4 border-dashed border-slate-200 dark:border-slate-800 print:w-full print:max-w-none print:overflow-visible print:border-none print:shadow-none print:m-0 print:p-0 print:bg-transparent print:rounded-none">
                <MaterialPreview
                  topic={generatedMaterial.topic || topic}
                  level={generatedMaterial.level || level}
                  duration={generatedMaterial.duration || duration}
                  content={generatedMaterial.content}
                />
              </div>
            </div>

          </div>
        )}
      </div>
    </main>
  );
}


async function compressToEncodedURIComponent(str: string): Promise<string> {
  try {
    const stream = new Blob([str]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    const buffer = await new Response(stream).arrayBuffer();
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch (e) {
    // Fallback if CompressionStream fails
    return btoa(encodeURIComponent(str));
  }
}

async function decompressFromEncodedURIComponent(encodedStr: string): Promise<string> {
  try {
    // If it looks like old format or simple base64
    if (!encodedStr.includes('-') && !encodedStr.includes('_') && encodedStr.includes('%')) {
      return decodeURIComponent(atob(encodedStr));
    }
    let base64 = encodedStr.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(stream).text();
  } catch (e) {
    // Fallback attempt
    return decodeURIComponent(atob(encodedStr));
  }
}

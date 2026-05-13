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
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#FFDE59]">
        <Sparkles className="w-12 h-12 text-black animate-pulse mb-6" />
        <h2 className="text-2xl font-black uppercase tracking-tighter text-black mb-2">Unpacking Shared Material...</h2>
        <p className="text-black/70">Please wait a moment</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FFDE59] pt-8 md:pt-12 pb-16 px-4 print:bg-white print:py-0 print:px-0">
      <div className="w-full max-w-4xl mx-auto print:max-w-none print:w-full">
        <div className="text-center space-y-0 mb-4 print:hidden">
          <Image
            src="/logo.png?v=3"
            alt="LingoSpark - AI ESL Lesson Planner"
            width={1448}
            height={1086}
            className="block w-full max-w-[80%] md:max-w-md h-auto mx-auto object-contain"
            priority
          />
          <p className="text-2xl md:text-4xl font-black uppercase tracking-tighter text-black max-w-2xl mx-auto px-4 mt-[-10px] md:mt-[-15px] leading-tight">
            <span className="bg-[#00D1FF] px-4 py-2 border-2 border-black inline-block">Instantly generate</span> ready-to-teach ESL lesson plans for full classes or 1-on-1 sessions.
          </p>
        </div>

        {!generatedMaterial ? (
          <>
            <div className="max-w-2xl mx-auto bg-white border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-8">
              {errorMsg && (
                <div className="mb-6 p-4 bg-white border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-start text-black text-sm">
                  <span className="text-xl mr-3">⚠️</span>
                  <p>{errorMsg}</p>
                </div>
              )}
              <form onSubmit={handleGenerate} className="space-y-6">
                <div className="space-y-4">
                  <div className="flex border-2 border-black">
                    <button
                      type="button"
                      onClick={() => setSourceType('topic')}
                      className={`flex-1 py-2 text-sm font-black uppercase tracking-tighter transition-all duration-100 border-r-2 border-black ${sourceType === 'topic' ? 'bg-[#FFDE59] text-black' : 'bg-white text-black hover:bg-[#FFDE59]'}`}
                    >
                      Topic
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceType('url')}
                      className={`flex-1 py-2 text-sm font-black uppercase tracking-tighter transition-all duration-100 border-r-2 border-black ${sourceType === 'url' ? 'bg-[#FFDE59] text-black' : 'bg-white text-black hover:bg-[#FFDE59]'}`}
                    >
                      News Link
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceType('text')}
                      className={`flex-1 py-2 text-sm font-black uppercase tracking-tighter transition-all duration-100 ${sourceType === 'text' ? 'bg-[#FFDE59] text-black' : 'bg-white text-black hover:bg-[#FFDE59]'}`}
                    >
                      Paste Text
                    </button>
                  </div>
                  
                  <div className="space-y-2">
                    <label htmlFor="topic" className="block text-sm font-black uppercase tracking-tighter text-black">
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
                        className="w-full px-4 py-3 rounded-none border-2 border-black bg-white text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:shadow-none focus:translate-x-[2px] focus:translate-y-[2px] focus:ring-0 focus:outline-none transition-all duration-100 resize-none"
                      />
                    ) : (
                      <input
                        id="topic"
                        type={sourceType === 'url' ? 'url' : 'text'}
                        placeholder={sourceType === 'topic' ? 'e.g., Artificial Intelligence, Climate Change' : 'https://...'}
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        required
                        className="w-full px-4 py-3 rounded-none border-2 border-black bg-white text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:shadow-none focus:translate-x-[2px] focus:translate-y-[2px] focus:ring-0 focus:outline-none transition-all duration-100"
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="sessionType" className="block text-sm font-black uppercase tracking-tighter text-black">
                      Session Type
                    </label>
                    <select
                      id="sessionType"
                      value={sessionType}
                      onChange={(e) => setSessionType(e.target.value)}
                      className="w-full px-4 py-3 rounded-none border-2 border-black bg-white text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:shadow-none focus:translate-x-[2px] focus:translate-y-[2px] focus:ring-0 focus:outline-none transition-all duration-100 appearance-none cursor-pointer"
                    >
                      <option value="Group Discussion">Group Discussion</option>
                      <option value="1-on-1 Tutoring">1-on-1 Tutoring</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="level" className="block text-sm font-black uppercase tracking-tighter text-black">
                      Level
                    </label>
                    <select
                      id="level"
                      value={level}
                      onChange={(e) => setLevel(e.target.value)}
                      className="w-full px-4 py-3 rounded-none border-2 border-black bg-white text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:shadow-none focus:translate-x-[2px] focus:translate-y-[2px] focus:ring-0 focus:outline-none transition-all duration-100 appearance-none cursor-pointer"
                    >
                      <option value="CEFR A1 Beginner">CEFR A1 Beginner</option>
                      <option value="CEFR A2 Beginner">CEFR A2 Beginner</option>
                      <option value="CEFR B1 Intermediate">CEFR B1 Intermediate</option>
                      <option value="CEFR B2 Upper Intermediate">CEFR B2 Upper Intermediate</option>
                      <option value="CEFR C1 Advanced">CEFR C1 Advanced</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="duration" className="block text-sm font-black uppercase tracking-tighter text-black">
                      Duration
                    </label>
                    <select
                      id="duration"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className="w-full px-4 py-3 rounded-none border-2 border-black bg-white text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:shadow-none focus:translate-x-[2px] focus:translate-y-[2px] focus:ring-0 focus:outline-none transition-all duration-100 appearance-none cursor-pointer"
                    >
                      <option value="60 mins">60 mins</option>
                      <option value="90 mins">90 mins</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="tone" className="block text-sm font-black uppercase tracking-tighter text-black">
                      Tone of Voice
                    </label>
                    <select
                      id="tone"
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                      className="w-full px-4 py-3 rounded-none border-2 border-black bg-white text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:shadow-none focus:translate-x-[2px] focus:translate-y-[2px] focus:ring-0 focus:outline-none transition-all duration-100 appearance-none cursor-pointer"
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
                  className="w-full py-4 px-6 bg-[#FF5733] text-white text-xl font-black uppercase tracking-tighter border-4 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-[6px] hover:translate-y-[6px] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-100 flex items-center justify-center group cursor-pointer"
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
                <h3 className="text-sm font-black uppercase tracking-tighter text-black mb-4 px-2">Recent Materials</h3>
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
                      className="w-full text-left bg-white border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-[4px] hover:translate-y-[4px] p-4 transition-all duration-100 flex justify-between items-center group"
                    >
                      <div>
                        <div className="font-black uppercase tracking-tighter text-black">{item.topic}</div>
                        <div className="text-xs font-bold text-black/60 mt-1">{item.level} • {item.duration}</div>
                      </div>
                      <div className="bg-[#FFDE59] border-2 border-black p-2">
                        <ArrowRight className="w-4 h-4 text-black" />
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
            <div className="max-w-2xl mx-auto bg-white border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-8 text-center print:hidden">
              <div className="w-16 h-16 bg-[#FFDE59] border-4 border-black flex items-center justify-center mx-auto mb-6">
                <Check className="w-8 h-8 text-black" />
              </div>
              <h2 className="text-2xl font-black uppercase tracking-tighter text-black mb-2">Material Ready!</h2>
              <p className="text-black/70 mb-8">
                Scan the QR code or copy the link below to share with your members.
              </p>

              {shortLink ? (
                <div className="bg-white p-4 inline-block border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] mb-8">
                  <QRCodeSVG value={shortLink} size={220} />
                </div>
              ) : (
                <div className="bg-[#FFDE59] text-black p-4 inline-block border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] mb-8 max-w-xs text-sm font-bold">
                  ⚠️ QR Code unavailable (Material not saved to database).
                </div>
              )}

              <div className="flex items-center max-w-sm mx-auto bg-white border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] overflow-hidden mb-8">
                <div className="px-4 text-black/50">
                  <LinkIcon className="w-5 h-5" />
                </div>
                <input
                  type="text"
                  readOnly
                  value={shortLink || shareableLink}
                  className="w-full py-3 bg-transparent text-sm text-black outline-none font-bold"
                />
                <button
                  onClick={copyToClipboard}
                  className="px-4 py-3 bg-[#FFDE59] text-black font-black uppercase tracking-tighter hover:bg-[#00D1FF] transition-colors flex items-center border-l-2 border-black"
                >
                  {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-8">
                <button
                  onClick={copyDocumentToClipboard}
                  className="px-6 py-3 bg-[#00D1FF] text-black font-black uppercase tracking-tighter border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-[4px] hover:translate-y-[4px] transition-all duration-100 flex items-center print:hidden"
                >
                  {isDocCopied ? <Check className="w-5 h-5 mr-2" /> : <FileText className="w-5 h-5 mr-2" />}
                  {isDocCopied ? "Copied!" : "Copy as Text"}
                </button>

                <button
                  onClick={() => window.print()}
                  className="px-6 py-3 bg-white text-black font-black uppercase tracking-tighter border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-[4px] hover:translate-y-[4px] transition-all duration-100 flex items-center print:hidden"
                >
                  <Printer className="w-5 h-5 mr-2" />
                  Print / PDF
                </button>

                <button
                  onClick={() => {
                    setGeneratedMaterial(null);
                    setTopic("");
                  }}
                  className="px-6 py-3 text-sm font-black uppercase tracking-tighter text-black underline underline-offset-4 hover:text-black/60 transition-colors"
                >
                  Create another material
                </button>
              </div>
            </div>

            {/* Live Preview Section */}
            <div className="max-w-3xl mx-auto pt-8 print:max-w-none print:w-full print:pt-0">
              <div className="flex items-center gap-3 mb-6 px-4 print:hidden">
                <Eye className="w-6 h-6 text-indigo-500" />
                <h3 className="text-2xl font-black uppercase tracking-tighter text-black">
                  Live Preview <span className="text-black/50 text-lg font-bold ml-2">(What your members will see)</span>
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

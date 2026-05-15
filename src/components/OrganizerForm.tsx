// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Sparkles, Copy, ExternalLink, Check } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

export function OrganizerForm() {
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("CEFR B1 Intermediate");
  const [duration, setDuration] = useState("60 mins");
  const [sessionType, setSessionType] = useState("Group Discussion");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic) return;

    setIsGenerating(true);
    setGeneratedLink("");

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, level, duration, sessionType }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to generate material");
      }

      const data = await response.json();
      const origin = typeof window !== "undefined" && window.location.origin ? window.location.origin : "";
      setGeneratedLink(`${origin}/room/${data.id}`);
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Something went wrong. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    if (generatedLink) {
      navigator.clipboard.writeText(generatedLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto space-y-8">
      <Card className="border-border/50 shadow-lg bg-card/50 backdrop-blur-sm">
        <CardHeader className="text-center space-y-2">
          <CardTitle className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary to-blue-500 bg-clip-text text-transparent">
            Create Discussion
          </CardTitle>
          <CardDescription className="text-base">
            Enter your details below and let AI craft the perfect session.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="topic">Topic</Label>
              <Input
                id="topic"
                placeholder="e.g., Climate Change, Artificial Intelligence..."
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                required
                className="h-12"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="sessionType">Session Type</Label>
                <select
                  id="sessionType"
                  value={sessionType}
                  onChange={(e) => setSessionType(e.target.value)}
                  className="flex h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <option value="Group Discussion">Group Discussion</option>
                  <option value="1-on-1 Tutoring">1-on-1 Tutoring</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="level">Level</Label>
                <select
                  id="level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="flex h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <option value="CEFR A2 Beginner">CEFR A2 Beginner</option>
                  <option value="CEFR B1 Intermediate">CEFR B1 Intermediate</option>
                  <option value="CEFR B2 Upper Intermediate">CEFR B2 Upper Intermediate</option>
                  <option value="CEFR C1 Advanced">CEFR C1 Advanced</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Duration</Label>
                <select
                  id="duration"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="flex h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <option value="60 mins">60 mins</option>
                  <option value="90 mins">90 mins</option>
                </select>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-12 text-lg font-medium transition-all"
              disabled={isGenerating || !topic}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Generating Magic...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-5 w-5" />
                  Generate Material
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {generatedLink && (
        <Card className="border-primary/20 shadow-xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-primary/10 p-6 flex flex-col items-center justify-center space-y-6">
            <div className="text-center space-y-2">
              <h3 className="text-xl font-bold">Material Ready!</h3>
              <p className="text-sm text-muted-foreground">Share this QR code or link with your members</p>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-sm">
              <QRCodeSVG value={generatedLink} size={200} />
            </div>

            <div className="flex w-full max-w-sm items-center space-x-2 bg-background p-1.5 rounded-lg border">
              <Input value={generatedLink} readOnly className="border-0 focus-visible:ring-0 bg-transparent" />
              <Button size="icon" variant="secondary" onClick={copyToClipboard} title="Copy link">
                {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
              <Button size="icon" asChild>
                <a href={generatedLink} target="_blank" rel="noopener noreferrer" title="Open in new tab">
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

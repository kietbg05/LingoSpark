// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "LingoSpark — Gia sư AI tự học tiếng Anh",
  description: "Gia sư AI tự học tiếng Anh theo gói thuê bao, dựa trên khoa học ngôn ngữ và lộ trình cá nhân cho nghe, nói, đọc, viết.",
};

export default function LearnLandingLayout({ children }: { children: ReactNode }) {
  return children;
}

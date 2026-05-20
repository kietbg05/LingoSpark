"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { locales, defaultLocale, LOCALE_COOKIE } from "@/i18n/config";

export async function setLocale(locale: string) {
  const validated = locales.includes(locale as any) ? locale : defaultLocale;
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, validated, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  revalidatePath("/", "layout");
}

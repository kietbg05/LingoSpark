import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { getStripe } from "@/lib/stripe";
// Stripe types may not resolve in strict mode; use 'any' for invoice fields below

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const url    = new URL(req.url);
  const limit  = Math.min(Number(url.searchParams.get("limit") ?? "50"), 100);
  const cursor = url.searchParams.get("cursor") ?? undefined;

  const invoices = await getStripe().invoices.list({
    limit,
    ...(cursor ? { starting_after: cursor } : {}),
    expand: ["data.customer"],
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payments = invoices.data.map((inv: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const customer = inv.customer as any;
    return {
      id:             inv.id,
      amount:         inv.amount_paid,
      currency:       inv.currency,
      status:         inv.status,
      created:        inv.created,
      customer_email: customer?.email ?? inv.customer_email ?? "—",
      customer_id:    typeof inv.customer === "string" ? inv.customer : (inv.customer?.id ?? ""),
      description:    inv.description ?? (inv.lines.data[0]?.description ?? "Subscription"),
      invoice_pdf:    inv.invoice_pdf,
      hosted_invoice_url: inv.hosted_invoice_url,
      period_start:   inv.period_start,
      period_end:     inv.period_end,
    };
  });

  return NextResponse.json({
    payments,
    has_more:    invoices.has_more,
    next_cursor: invoices.data.at(-1)?.id ?? null,
  });
}

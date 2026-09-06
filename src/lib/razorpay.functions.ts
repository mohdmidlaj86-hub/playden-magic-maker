import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { createHmac, timingSafeEqual } from "crypto";

export const createRazorpayOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ bookingId: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: booking } = await supabase.from("bookings").select("id,total_amount,user_id").eq("id", data.bookingId).maybeSingle();
    if (!booking || booking.user_id !== userId) throw new Error("Booking not found");
    const amount = Math.round(Number(booking.total_amount) * 0.2 * 100);
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) return { mock: true as const, amount, keyId: null, orderId: null };
    try {
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: { Authorization: "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64"), "Content-Type": "application/json" },
        body: JSON.stringify({ amount, currency: "INR", receipt: booking.id }),
      });
      if (!res.ok) {
        const body = await res.text();
        console.error("Razorpay order creation failed", res.status, body);
        return { mock: true as const, amount, keyId: null, orderId: null };
      }
      const order = await res.json() as { id: string };
      return { mock: false as const, amount, keyId, orderId: order.id };
    } catch (err) {
      console.error("Razorpay request error", err);
      return { mock: true as const, amount, keyId: null, orderId: null };
    }

  });

export const verifyRazorpayPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({
    bookingId: z.string().uuid(), slotIds: z.array(z.string().uuid()),
    razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string(),
  }).parse(raw))
  .handler(async ({ data, context }) => {
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) throw new Error("Razorpay not configured");
    const expected = createHmac("sha256", secret).update(`${data.razorpay_order_id}|${data.razorpay_payment_id}`).digest("hex");
    const a = Buffer.from(expected), b = Buffer.from(data.razorpay_signature);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("Invalid signature");
    const { supabase, userId } = context;
    const { data: booking } = await supabase.from("bookings").select("total_amount,user_id").eq("id", data.bookingId).maybeSingle();
    if (!booking || booking.user_id !== userId) throw new Error("Booking not found");
    const advance = Math.round(Number(booking.total_amount) * 0.2);
    await supabase.from("bookings").update({
      advance_paid: advance, balance_amount: Number(booking.total_amount) - advance,
      payment_status: "partial", booking_status: "confirmed",
    }).eq("id", data.bookingId);
    await supabase.from("payments").insert({
      booking_id: data.bookingId, user_id: userId, amount: advance, method: "razorpay",
      status: "paid", razorpay_order_id: data.razorpay_order_id, razorpay_payment_id: data.razorpay_payment_id,
      razorpay_signature: data.razorpay_signature,
    });
    for (const sid of data.slotIds) await supabase.from("slots").update({ is_booked: true, booking_id: data.bookingId }).eq("id", sid);
    return { ok: true };
  });
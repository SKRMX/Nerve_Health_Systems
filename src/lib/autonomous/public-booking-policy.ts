import "server-only";
import { createHmac } from "node:crypto";

export const PUBLIC_BOOKING_MAX_PER_DAY = 2;
export const PUBLIC_BOOKING_RATE_MAX = 5;

export function normalizeBookingIdentity(emailValue: unknown, phoneValue: unknown) {
  if (typeof emailValue !== "string" || typeof phoneValue !== "string") {
    throw new Error("El correo electrónico y el teléfono son obligatorios");
  }
  const email = emailValue.trim().toLowerCase();
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Ingresa un correo electrónico válido");
  const digits = phoneValue.replace(/\D/g, "");
  const national = digits.startsWith("521") && digits.length === 13
    ? digits.slice(3) : digits.startsWith("52") && digits.length === 12
      ? digits.slice(2) : digits;
  if (!/^\d{10}$/.test(national)) throw new Error("Ingresa un teléfono mexicano de 10 dígitos");
  return { email, phone: national };
}

export function fingerprintBooking(secret: string, scope: string, value: string) {
  if (secret.length < 32 || !scope || !value) throw new Error("Missing booking secret or identity");
  return createHmac("sha256", secret).update("nerve-public-booking:v3:" + scope + ":" + value).digest("hex");
}

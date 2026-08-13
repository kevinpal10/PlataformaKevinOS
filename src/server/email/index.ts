import "server-only";
import { Resend } from "resend";
import { isResendConfigured } from "@/config/env";
import type { NotificationPrefs } from "@/types/database";

export type NotificationType = keyof NotificationPrefs;

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

// SPEC #3 Módulo 9: notificaciones transaccionales. Sin RESEND_API_KEY solo
// se registra en consola (útil en desarrollo/tests) en vez de fallar.
export async function sendEmail(input: SendEmailInput): Promise<{ simulated: boolean }> {
  if (!isResendConfigured) {
    console.info(`[email:simulado] to=${input.to} subject="${input.subject}"`);
    return { simulated: true };
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL ?? "notificaciones@example.com",
    to: input.to,
    subject: input.subject,
    html: input.html,
  });
  return { simulated: false };
}

// Respeta las preferencias por tipo de notificación del perfil antes de enviar.
export async function sendNotification(
  type: NotificationType,
  prefs: NotificationPrefs,
  input: SendEmailInput
): Promise<{ sent: boolean; simulated?: boolean }> {
  if (!prefs[type]) {
    return { sent: false };
  }
  const result = await sendEmail(input);
  return { sent: true, ...result };
}

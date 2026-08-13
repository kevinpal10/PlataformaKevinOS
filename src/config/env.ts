import "server-only";

// Centraliza qué integraciones externas están realmente configuradas. Los
// adaptadores en src/server/{payments,video,email} usan estos flags para
// decidir entre llamar al proveedor real o su implementación simulada, de
// forma que el resto de la app (Server Actions, páginas) no necesita saber
// si Stripe/Mux/Resend ya están conectados.
export const isStripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
export const isMuxConfigured = Boolean(process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET);
export const isResendConfigured = Boolean(process.env.RESEND_API_KEY);

export const platformFeePercent = Number(process.env.STRIPE_PLATFORM_FEE_PERCENT ?? "10");

export const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

import { z } from "zod";

// SPEC #4 Flujo 1: contraseña mínimo 8 caracteres, al menos 1 dígito.
export const passwordSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .regex(/\d/, "La contraseña debe incluir al menos un dígito");

export const signUpSchema = z.object({
  email: z.string().email("Introduce un email válido"),
  password: passwordSchema,
  fullName: z.string().min(2, "Introduce tu nombre").max(80),
  role: z.enum(["student", "instructor"]),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().email("Introduce un email válido"),
  password: z.string().min(1, "Introduce tu contraseña"),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const profileSchema = z.object({
  fullName: z.string().min(2).max(80),
  bio: z.string().max(500).optional().nullable(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import {
  getSecurityQuestion,
  login,
  logout,
  refreshToken,
  register,
  resetPassword,
} from "../controllers/auth.controller";
import { validate } from "../middlewares/validate.middleware";

const router = Router();

const authRecoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many password recovery attempts. Please try again later." },
});

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  email: z.string().trim().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  securityQuestion: z.string().trim().min(5, "Security question is required").max(200),
  securityAnswer: z.string().trim().min(2, "Security answer is required").max(120),
});

const loginSchema = z.object({
  email: z.string().trim().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

const forgotQuestionSchema = z.object({
  email: z.string().trim().email("Invalid email address"),
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email("Invalid email address"),
  securityAnswer: z.string().trim().min(2, "Security answer is required").max(120),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

// POST /api/v1/auth/register – register a new user
router.post("/register", validate(registerSchema), register);

// POST /api/v1/auth/login – authenticate existing user
router.post("/login", validate(loginSchema), login);

// POST /api/v1/auth/refresh – rotate refresh token (reads httpOnly cookie)
router.post("/refresh", refreshToken);

// POST /api/v1/auth/logout – clear cookie + invalidate DB token
router.post("/logout", logout);

// POST /api/v1/auth/forgot-password/question – fetch user's backup security question
router.post("/forgot-password/question", authRecoveryLimiter, validate(forgotQuestionSchema), getSecurityQuestion);

// POST /api/v1/auth/forgot-password/reset – verify security answer and set new password
router.post("/forgot-password/reset", authRecoveryLimiter, validate(resetPasswordSchema), resetPassword);

export default router;

import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, Lock, Mail } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks";
import {
  getSecurityQuestion,
  resetPasswordWithSecurityQuestion,
} from "@/services/auth.service";
import { APP_NAME, APP_TAGLINE } from "@/constants";

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Forgot Password flow state
  const [mode, setMode] = useState<"login" | "forgot-email" | "forgot-reset">("login");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [securityQuestion, setSecurityQuestion] = useState("");
  const [securityAnswer, setSecurityAnswer] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isRecovering, setIsRecovering] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await login({ email: email.trim(), password });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Sign-in failed. Please check your credentials.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleFetchQuestion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recoveryEmail.trim()) {
      setError("Please enter your email address.");
      return;
    }

    setIsRecovering(true);
    setError(null);
    try {
      const question = await getSecurityQuestion(recoveryEmail.trim());
      setSecurityQuestion(question);
      setSecurityAnswer("");
      setNewPassword("");
      setMode("forgot-reset");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not find a security question for this email.");
    } finally {
      setIsRecovering(false);
    }
  }

  async function handleResetPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!securityAnswer.trim()) {
      setError("Please enter your security answer.");
      return;
    }
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }

    setIsRecovering(true);
    setError(null);
    try {
      const msg = await resetPasswordWithSecurityQuestion({
        email: recoveryEmail.trim(),
        securityAnswer: securityAnswer.trim(),
        newPassword,
      });
      setEmail(recoveryEmail.trim());
      setPassword("");
      setMode("login");
      setSuccessMsg(msg);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Password reset failed. Please verify your answer.");
    } finally {
      setIsRecovering(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4">
      {/* Background glow */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 rounded-full bg-primary/5 blur-3xl"
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="relative w-full max-w-sm"
      >
        <div className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-[0_32px_80px_-20px_hsl(var(--primary)/0.12)]">
          <div className="h-1 w-full bg-gradient-to-r from-primary/60 via-primary to-primary/60" />

          <div className="px-7 py-9">
            {/* Header / Brand */}
            <div className="mb-6 flex flex-col items-center gap-3">
              <AppLogo size="lg" />
              <div className="text-center">
                <h1 className="text-xl font-semibold text-foreground">
                  {mode === "login" ? APP_NAME : "Reset Password"}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mode === "login"
                    ? APP_TAGLINE
                    : "Recover access using your backup security question"}
                </p>
              </div>
            </div>

            {successMsg && mode === "login" && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-brand-teal/30 bg-brand-teal/10 px-3.5 py-2.5 text-xs font-medium text-brand-teal">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === "login" && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Email Address</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9"
                      required
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password">Password</Label>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSuccessMsg(null);
                        setRecoveryEmail(email);
                        setMode("forgot-email");
                      }}
                      className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="login-password"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-9"
                      required
                      autoComplete="current-password"
                    />
                  </div>
                </div>

                {error && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-center text-xs font-medium text-destructive"
                  >
                    {error}
                  </motion.p>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="w-full gap-2 rounded-xl font-medium shadow-sm transition-all"
                  disabled={isLoading}
                >
                  {isLoading ? "Signing in…" : "Sign in"}
                  {!isLoading && <ArrowRight className="h-4 w-4" />}
                </Button>
              </form>
            )}

            {mode === "forgot-email" && (
              <form onSubmit={handleFetchQuestion} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="recovery-email">Account Email Address</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="recovery-email"
                      type="email"
                      placeholder="you@example.com"
                      value={recoveryEmail}
                      onChange={(e) => setRecoveryEmail(e.target.value)}
                      className="pl-9"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-center text-xs font-medium text-destructive">
                    {error}
                  </p>
                )}

                <Button type="submit" size="lg" className="w-full gap-2 rounded-xl" disabled={isRecovering}>
                  {isRecovering ? "Looking up..." : "Continue"}
                  {!isRecovering && <ArrowRight className="h-4 w-4" />}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode("login");
                  }}
                  className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sign in
                </button>
              </form>
            )}

            {mode === "forgot-reset" && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="rounded-xl border border-border/60 bg-brand-lavender/45 p-3 text-xs dark:bg-brand-lavender/25">
                  <p className="font-semibold text-primary">Security Question</p>
                  <p className="mt-1 text-foreground">{securityQuestion}</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="recovery-answer">Your Answer</Label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="recovery-answer"
                      type="text"
                      placeholder="Enter your security answer"
                      value={securityAnswer}
                      onChange={(e) => setSecurityAnswer(e.target.value)}
                      className="pl-9"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="recovery-new-password">New Password</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="recovery-new-password"
                      type="password"
                      placeholder="At least 6 characters"
                      value={newPassword}
                      minLength={6}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-center text-xs font-medium text-destructive">
                    {error}
                  </p>
                )}

                <Button type="submit" size="lg" className="w-full gap-2 rounded-xl" disabled={isRecovering}>
                  {isRecovering ? "Resetting..." : "Reset Password"}
                  {!isRecovering && <ArrowRight className="h-4 w-4" />}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode("login");
                  }}
                  className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sign in
                </button>
              </form>
            )}

            <div className="mt-6 text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link to="/register" className="font-semibold text-primary underline-offset-4 hover:underline">
                Create New User
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

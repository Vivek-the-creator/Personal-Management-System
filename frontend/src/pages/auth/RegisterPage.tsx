import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, HelpCircle, Lock, Mail, ShieldCheck, User } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks";
import { APP_NAME } from "@/constants";

const PRESET_SECURITY_QUESTIONS = [
  "What was the name of your first pet?",
  "In what city were you born?",
  "What was the name of your elementary school?",
  "What is your mother's maiden name?",
  "What is your favorite childhood memory?",
] as const;

export function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<string>(PRESET_SECURITY_QUESTIONS[0]);
  const [customQuestion, setCustomQuestion] = useState("");
  const [securityAnswer, setSecurityAnswer] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCustom = selectedPreset === "__custom__";
  const effectiveQuestion = isCustom ? customQuestion.trim() : selectedPreset;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !password) {
      setError("Please fill in all required fields.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (effectiveQuestion.length < 5) {
      setError("Please enter a security question (at least 5 characters).");
      return;
    }
    if (securityAnswer.trim().length < 2) {
      setError("Please provide a security answer (at least 2 characters).");
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        securityQuestion: effectiveQuestion,
        securityAnswer: securityAnswer.trim(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Registration failed. Please try again.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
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

          <div className="px-7 py-8">
            {/* Header / Brand */}
            <div className="mb-5 flex flex-col items-center gap-3">
              <AppLogo size="lg" />
              <div className="text-center">
                <h1 className="text-xl font-semibold text-foreground">Create Account</h1>
                <p className="mt-1 text-xs text-muted-foreground">Join {APP_NAME} to manage your calendar &amp; memories</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="register-name">Full Name</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-name"
                    type="text"
                    placeholder="Alex Morgan"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="pl-9"
                    required
                    autoComplete="name"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="register-email">Email Address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-email"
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
                <Label htmlFor="register-password">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-password"
                    type="password"
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9"
                    required
                    minLength={6}
                    autoComplete="new-password"
                  />
                </div>
              </div>

              {/* Backup Security Question for Forgot Password */}
              <div className="space-y-2 rounded-2xl border border-border/60 bg-brand-lavender/35 p-3 dark:bg-brand-lavender/20">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-teal" />
                  <span>Password Recovery Backup</span>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="register-security-question" className="text-xs">
                    Security Question
                  </Label>
                  <select
                    id="register-security-question"
                    value={selectedPreset}
                    onChange={(e) => setSelectedPreset(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {PRESET_SECURITY_QUESTIONS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                    <option value="__custom__">Write my own question...</option>
                  </select>
                </div>

                {isCustom && (
                  <div className="relative">
                    <HelpCircle className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Enter your custom security question"
                      value={customQuestion}
                      maxLength={200}
                      onChange={(e) => setCustomQuestion(e.target.value)}
                      className="h-9 bg-card pl-8 text-xs"
                      required
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <Label htmlFor="register-security-answer" className="text-xs">
                    Security Answer
                  </Label>
                  <Input
                    id="register-security-answer"
                    type="text"
                    placeholder="Your memorable answer"
                    value={securityAnswer}
                    maxLength={120}
                    onChange={(e) => setSecurityAnswer(e.target.value)}
                    className="h-9 bg-card text-xs"
                    required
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
                {isLoading ? "Creating Account…" : "Create Account"}
                {!isLoading && <ArrowRight className="h-4 w-4" />}
              </Button>
            </form>

            <div className="mt-5 text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

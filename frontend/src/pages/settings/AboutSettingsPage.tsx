import { motion } from "framer-motion";
import { AppLogo } from "@/components/AppLogo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_NAME, APP_TAGLINE, APP_VERSION } from "@/constants";

export function AboutSettingsPage() {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <Card className="border-border/60 bg-card shadow-xs">
        <CardHeader>
          <CardTitle>About {APP_NAME}</CardTitle>
          <CardDescription>Product information and version details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-border/60 bg-brand-lavender/35 p-5 dark:bg-brand-lavender/20">
            <AppLogo size="lg" />
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              v{APP_VERSION}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">{APP_TAGLINE}</p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

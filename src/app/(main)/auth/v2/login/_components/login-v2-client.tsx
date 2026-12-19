"use client";

import { type FormEvent, useEffect, useState } from "react";

import { useRouter } from "next/navigation";

import { Eye, EyeOff } from "lucide-react";

import BlurText from "@/components/reactbits/blur-text";
import LightRays from "@/components/reactbits/light-rays";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { OFFICIAL_STORE_LOGO_URL } from "@/lib/settings/settings-store";

const ADMIN_AUTH_ENDPOINT = "/api/auth/";

export function LoginV2Client() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmed = password.trim();
    if (!trimmed) {
      setError("يرجى إدخال كلمة المرور.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch(ADMIN_AUTH_ENDPOINT, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          action: "login",
          password: trimmed,
        }),
      });

      const result = (await response.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
      } | null;

      if (response.ok && result?.success) {
        setPassword("");
        if (typeof window !== "undefined") {
          localStorage.removeItem("orva_demo_session_active");
          localStorage.removeItem("orva_admin_token");
        }
        router.replace("/dashboard");
        router.refresh();
        return;
      }

      setError(result?.error || "تعذر تسجيل الدخول. يرجى المحاولة مرة أخرى.");
    } catch {
      setError("تعذر الاتصال بخادم الإدارة. تحقق من الاتصال ثم أعد المحاولة.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        <LightRays
          raysOrigin="top-center"
          raysColor="#fafafa"
          raysSpeed={prefersReducedMotion ? 0 : 0.35}
          lightSpread={1.15}
          rayLength={1.6}
          fadeDistance={1.0}
          saturation={0}
          followMouse={false}
          pulsating={false}
          clickPulse={false}
          intro={!prefersReducedMotion}
          opacity={0.14}
        />
      </div>

      <section
        dir="rtl"
        aria-labelledby="admin-login-heading"
        className="relative z-10 mx-auto flex w-full max-w-[380px] flex-col gap-8 px-6 py-12"
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex items-center gap-2.5" dir="ltr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={OFFICIAL_STORE_LOGO_URL}
              alt="SPEAR DZ"
              width={40}
              height={40}
              className="size-10 rounded-full border border-border object-contain"
            />
            <span className="font-semibold text-base text-foreground tracking-tight">SPEAR DZ</span>
          </div>

          <div className="flex flex-col items-center gap-1">
            {prefersReducedMotion ? (
              <h1
                id="admin-login-heading"
                className="font-semibold text-2xl text-foreground tracking-tight sm:text-3xl"
              >
                تسجيل الدخول
              </h1>
            ) : (
              <div id="admin-login-heading">
                <BlurText
                  as="h1"
                  text="تسجيل الدخول"
                  trigger="load"
                  loop={false}
                  animateBy="words"
                  direction="top"
                  delay={80}
                  stepDuration={0.3}
                  blur={6}
                  distance={16}
                  className="justify-center font-semibold text-2xl text-foreground tracking-tight sm:text-3xl"
                />
              </div>
            )}
            <span className="text-muted-foreground text-xs tracking-wide" dir="ltr">
              Admin Access
            </span>
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
          <FieldGroup className="gap-4">
            <Field className="gap-2" data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="admin-login-password" className="text-foreground/90 text-sm">
                كلمة المرور
              </FieldLabel>
              <div className="relative" dir="ltr">
                <Input
                  id="admin-login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  autoFocus
                  disabled={isSubmitting}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "admin-login-error" : undefined}
                  className="h-11 bg-card/60 pr-10 text-left text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={isSubmitting}
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex items-center justify-center rounded-md px-3 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                </button>
              </div>
              {error ? (
                <p id="admin-login-error" role="alert" className="text-destructive text-sm leading-relaxed">
                  {error}
                </p>
              ) : null}
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-11 w-full bg-primary font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {isSubmitting ? <Spinner data-icon="inline-start" /> : null}
            {isSubmitting ? "جارٍ التحقق..." : "تسجيل الدخول"}
          </Button>
        </form>
      </section>
    </>
  );
}

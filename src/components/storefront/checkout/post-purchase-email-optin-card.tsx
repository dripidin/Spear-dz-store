"use client";

import * as React from "react";

import { CheckCircle2, Loader2, Mail } from "lucide-react";

interface PostPurchaseEmailOptInCardProps {
  orderNumber: string;
  token: string;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function PostPurchaseEmailOptInCard({ orderNumber, token }: PostPurchaseEmailOptInCardProps) {
  const [email, setEmail] = React.useState("");
  const [marketingConsent, setMarketingConsent] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [errorText, setErrorText] = React.useState<string | null>(null);

  if (!orderNumber || !token) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorText(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!SIMPLE_EMAIL_REGEX.test(trimmedEmail)) {
      setErrorText("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }
    if (!marketingConsent) {
      setErrorText("يرجى الموافقة على تلقي العروض والتحديثات قبل الحفظ.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout/receipt-email/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          token,
          email: trimmedEmail,
          marketingConsent: true,
        }),
      });
      const data = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !data?.success) {
        setErrorText(data?.error ?? "تعذر حفظ البريد الإلكتروني حالياً.");
        return;
      }
      setSaved(true);
    } catch {
      setErrorText("تعذر الاتصال بالخادم لحفظ البريد الإلكتروني.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="post-purchase-email-optin-heading"
      className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4 text-slate-900"
      dir="rtl"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
          <Mail className="size-4" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 id="post-purchase-email-optin-heading" className="font-bold text-base text-slate-900">
            احصل على تحديثات العروض والخصومات (اختياري)
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            أضف بريدك الإلكتروني إذا رغبت بتلقي أكواد الخصم، العروض الترويجية، أو تحديثات الطلب عبر البريد الإلكتروني.
            يمكنك إلغاء الاشتراك في أي وقت.
          </p>
        </div>
      </div>

      {saved ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
        >
          <CheckCircle2 className="size-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>تم حفظ بريدك الإلكتروني بنجاح. شكراً لثقتك بمتجر SPEAR DZ!</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="receipt-email-input" className="block text-xs font-semibold text-slate-800">
              البريد الإلكتروني
            </label>
            <input
              id="receipt-email-input"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorText) setErrorText(null);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => {
                setMarketingConsent(e.target.checked);
                if (errorText) setErrorText(null);
              }}
              className="mt-0.5 size-4 rounded border-slate-300 accent-slate-900"
            />
            <span>
              أوافق بوضوح على استخدام بريدي الإلكتروني لإرسال العروض الترويجية والخصومات والتحديثات الخاصة بمتجر SPEAR
              DZ (التسويق عبر البريد الإلكتروني).
            </span>
          </label>

          {errorText && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorText}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              <span>حفظ البريد الإلكتروني</span>
            )}
          </button>
        </form>
      )}
    </section>
  );
}

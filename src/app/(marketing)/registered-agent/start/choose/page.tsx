import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Buildings, Sparkle } from "@phosphor-icons/react/dist/ssr";
import { PageIntro } from "@/components/marketing/section";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/surface";
import { getJurisdiction } from "@/lib/compliance/registry";
import { businessServicesPagesEnabled } from "@/lib/registered-agent/sales";
import { raStartHref } from "@/lib/registered-agent/start-path";

export const metadata: Metadata = {
  title: "Registered agent: existing or new business?",
  robots: { index: false, follow: false },
};

/**
 * Asked once after "Get started": a business that already exists is looked up in state
 * records, one still being formed has nothing to look up and goes to the new-business order.
 */
export default async function RegisteredAgentChoosePage(props: PageProps<"/registered-agent/start/choose">) {
  if (!businessServicesPagesEnabled()) notFound();
  const sp = await props.searchParams;
  const raw = typeof sp.state === "string" ? sp.state.toUpperCase() : "";
  const j = /^[A-Z]{2}$/.test(raw) ? getJurisdiction(raw) : undefined;
  const state = j ? raw : "";
  const where = j ? ` in ${j.name}` : "";
  return (
    <PageIntro
      title="Already have a business, or starting one?"
      lede={<p>Pick one so we take you to the right order. You see the full price before you pay.</p>}
    >
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
        <Card className="grid content-start gap-3 p-5 sm:p-6">
          <Buildings size={28} weight="duotone" aria-hidden className="text-accent" />
          <h2 className="text-lg font-semibold text-fg">I already have a business{where}</h2>
          <p className="text-[15px] text-muted">We find it in state records and fill in the order for you.</p>
          <Link href={raStartHref("existing", state)} prefetch={false} className={buttonClasses("primary", "lg", "mt-1")}>
            I already have a business
            <ArrowRight size={18} weight="bold" aria-hidden />
          </Link>
        </Card>
        <Card className="grid content-start gap-3 p-5 sm:p-6">
          <Sparkle size={28} weight="duotone" aria-hidden className="text-accent" />
          <h2 className="text-lg font-semibold text-fg">I&apos;m starting a business{where}</h2>
          <p className="text-[15px] text-muted">
            Nothing to look up. We give you our agent&apos;s name and address to put in your formation filing.
          </p>
          <Link href={raStartHref("new", state)} prefetch={false} className={buttonClasses("primary", "lg", "mt-1")}>
            I&apos;m starting a business
            <ArrowRight size={18} weight="bold" aria-hidden />
          </Link>
        </Card>
      </div>
    </PageIntro>
  );
}

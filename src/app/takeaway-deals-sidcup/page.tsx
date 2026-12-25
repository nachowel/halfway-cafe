import type { Metadata } from "next";
import Link from "next/link";
import ServerPublicImage from "@/components/ui/ServerPublicImage";
import { HALFWAY_CAFE_PHONE_DISPLAY, HALFWAY_CAFE_PHONE_TEL } from "@/lib/contact";
import { HALFWAY_CAFE_DIRECTIONS_URL } from "@/lib/maps";
import { BREAKFAST_HERO_IMAGE_URL } from "@/lib/storage";

const PAGE_URL = "https://halfwaycafe.co.uk/takeaway-deals-sidcup";
const PAGE_TITLE = "Takeaway Deals in Sidcup | Call & Collect";
const PAGE_DESCRIPTION =
  "Call Halfway Cafe on 020 3343 5303 and collect from Halfway Street, Sidcup. Save up to £3.60 on a set breakfast compared with our Just Eat price.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: { title: PAGE_TITLE, description: PAGE_DESCRIPTION, url: PAGE_URL },
};

// Compared with our Just Eat menu on 25 December 2026.
// Update these rows and the date below whenever a price changes on either menu.
const PRICES_CHECKED_ON = "25 December 2026";
const savings = [
  { item: "Set Breakfast 5", direct: 9.9, justEat: 12.75 },
  { item: "Set Breakfast 7", direct: 10.9, justEat: 14.5 },
  { item: "Lasagne, chips & salad", direct: 10.9, justEat: 14.95 },
  { item: "Shepherd's pie & vegetables", direct: 10.9, justEat: 14.95 },
  { item: "Jacket potato, cheese & beans", direct: 9, justEat: 11.2 },
];

const formatPrice = (value: number) => `£${value.toFixed(2)}`;

const steps = [
  { title: "1. Call us", description: "Ring 020 3343 5303 and tell us what you'd like." },
  { title: "2. We cook it fresh", description: "We'll tell you when your food will be ready." },
  { title: "3. Collect and pay", description: "Pick it up from 176 Halfway Street. Pay by card or cash." },
];

const faqs = [
  {
    question: "Is it cheaper to order direct?",
    answer:
      "Yes. Set breakfasts, lunches and jacket potatoes cost less when you call or walk in than they do on our Just Eat menu.",
  },
  {
    question: "Do I have to call first?",
    answer: "No, you can walk in and order at the counter. Calling ahead saves you waiting.",
  },
  {
    question: "Can I order anything on the menu?",
    answer: "Yes, everything on our menu is available to take away.",
  },
  {
    question: "Do you deliver?",
    answer:
      "We don't deliver ourselves. If you'd like your food delivered, you can order from us on Uber Eats or Just Eat.",
  },
  {
    question: "What if I have an allergy?",
    answer: "Please tell us when you call, before you place your order.",
  },
];

const relatedPages = [
  { href: "/takeaway-sidcup", title: "Takeaway in Sidcup", description: "What you can take away, from full English to burgers." },
  { href: "/lunch-sidcup", title: "Lunch in Sidcup", description: "Lasagne, shepherd's pie, roast dinners and more." },
  { href: "/breakfast-sidcup", title: "Breakfast in Sidcup", description: "Full English, bacon sandwiches and morning favourites." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://halfwaycafe.co.uk" },
        { "@type": "ListItem", position: 2, name: "Takeaway Deals in Sidcup", item: PAGE_URL },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ],
};

const sectionClass = "mx-auto mt-14 max-w-[84rem] px-4 md:mt-20 md:px-8";
const cardClass = "rounded-xl bg-white p-7 shadow-sm md:p-8";
const headingClass = "font-playfair text-3xl font-bold text-ink md:text-4xl";
const bodyClass = "mt-4 font-inter text-base leading-8 text-text-mid";
const primaryButtonClass =
  "rounded-full bg-accent px-6 py-3 text-center font-inter text-sm font-bold uppercase tracking-[0.12em] text-white no-underline transition-colors duration-200 hover:bg-accent-dark";
const secondaryButtonClass =
  "rounded-full border border-accent px-6 py-3 text-center font-inter text-sm font-bold uppercase tracking-[0.12em] text-accent no-underline transition-colors duration-200 hover:bg-accent hover:text-white";
const ctaButtonClass =
  "inline-flex min-h-[52px] w-full items-center justify-center rounded-full px-7 py-4 text-center font-inter text-sm font-bold uppercase tracking-[0.12em] no-underline transition-colors duration-200 md:min-w-[200px] md:w-auto";

export default function TakeawayDealsSidcupPage() {
  return (
    <main className="bg-[#FAF8F5] pb-20 pt-10 md:pb-28 md:pt-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="mx-auto max-w-[84rem] px-4 md:px-8">
        <div className="grid items-center gap-8 rounded-xl bg-white p-7 shadow-sm md:p-12 lg:grid-cols-2">
          <div>
            <h1 className="font-playfair text-4xl font-bold leading-tight text-ink md:text-5xl">
              Takeaway Deals in Sidcup
            </h1>
            <p className="mt-5 font-inter text-[17px] leading-8 text-text-mid md:text-lg md:leading-9">
              Order direct and save up to £3.60 on a set breakfast. Call us, collect your food from Halfway Street, and pay our cafe prices instead of delivery app prices.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a href={`tel:${HALFWAY_CAFE_PHONE_TEL}`} className={primaryButtonClass}>
                Call {HALFWAY_CAFE_PHONE_DISPLAY}
              </a>
              <Link href="/menu" className={secondaryButtonClass}>
                View Menu
              </Link>
            </div>
          </div>
          <div className="relative min-h-[300px] overflow-hidden rounded-xl">
            <ServerPublicImage
              source={BREAKFAST_HERO_IMAGE_URL}
              role="hero"
              alt="Cooked breakfast to take away from Halfway Cafe in Sidcup"
              fill
              priority
              className="object-cover"
              sizes="(max-width: 767px) calc(100vw - 88px), (max-width: 1023px) calc(100vw - 160px), (max-width: 1343px) calc(50vw - 96px), 576px"
            />
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>How It Works</h2>
        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {steps.map((step) => (
            <article key={step.title} className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="font-playfair text-2xl font-bold text-ink">{step.title}</h3>
              <p className="mt-3 font-inter text-base leading-7 text-text-mid">{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={sectionClass}>
        <div className={cardClass}>
          <h2 className={headingClass}>See What You Save</h2>
          <table className="mt-6 w-full border-collapse text-left font-inter text-sm text-text-mid md:text-base">
            <thead>
              <tr className="border-b border-border text-ink">
                <th scope="col" className="py-3 pr-3">Order</th>
                <th scope="col" className="px-2 py-3 text-right">Call &amp; collect</th>
                <th scope="col" className="px-2 py-3 text-right">Just Eat</th>
                <th scope="col" className="py-3 pl-2 text-right">You save</th>
              </tr>
            </thead>
            <tbody>
              {savings.map((row) => (
                <tr key={row.item} className="border-b border-border">
                  <th scope="row" className="py-4 pr-3 font-semibold text-ink">{row.item}</th>
                  <td className="px-2 py-4 text-right">{formatPrice(row.direct)}</td>
                  <td className="px-2 py-4 text-right">{formatPrice(row.justEat)}</td>
                  <td className="py-4 pl-2 text-right font-bold text-accent">
                    {formatPrice(row.justEat - row.direct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 font-inter text-sm leading-7 text-text-mid">
            Menu prices compared on {PRICES_CHECKED_ON}, before any delivery app fees.
          </p>
        </div>
      </section>

      <section className={sectionClass}>
        <div className={cardClass}>
          <h2 className={headingClass}>Want It Delivered?</h2>
          <p className={bodyClass}>
            We don&apos;t deliver ourselves, but you can find us on Uber Eats and Just Eat. Menu prices are higher there and the apps may add their own fees, so calling and collecting costs you less.
          </p>
        </div>
      </section>

      <section className={sectionClass}>
        <div className={cardClass}>
          <h2 className={headingClass}>Collection Times</h2>
          <div className="mt-5 space-y-3 font-inter text-base text-text-mid">
            <p>Mon – Fri: 7:00am – 3:00pm</p>
            <p>Saturday: 8:00am – 3:00pm</p>
            <p>Sunday: 9:00am – 2:00pm</p>
            <p>176 Halfway Street, Sidcup DA15 8DJ. Free street parking nearby.</p>
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className={cardClass}>
          <h2 className={headingClass}>Frequently Asked Questions</h2>
          <div className="mt-8 space-y-5">
            {faqs.map((faq) => (
              <article
                key={faq.question}
                className="rounded-xl border border-border bg-parchment-dark p-5 md:p-6"
              >
                <h3 className="font-playfair text-2xl font-bold leading-tight text-ink">
                  {faq.question}
                </h3>
                <p className="mt-3 font-inter text-base leading-8 text-text-mid">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className={cardClass}>
          <h2 className={headingClass}>More from Halfway Cafe</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3 md:gap-5">
            {relatedPages.map((page) => (
              <article key={page.href} className="rounded-xl bg-parchment-dark p-5">
                <Link
                  href={page.href}
                  className="font-playfair text-2xl font-bold text-accent no-underline transition-colors duration-200 hover:text-accent-dark"
                >
                  {page.title}
                </Link>
                <p className="mt-3 font-inter text-sm leading-7 text-text-mid">
                  {page.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="rounded-xl bg-accent p-7 text-center shadow-sm md:p-12">
          <h2 className="font-playfair text-3xl font-bold leading-tight text-white md:text-5xl">
            Hungry? Give us a call.
          </h2>
          <p className="mx-auto mt-5 max-w-[48rem] font-inter text-base leading-8 text-white/90 md:text-lg">
            Order by phone, collect from Halfway Street and pay our cafe prices.
          </p>
          <div className="mt-8 flex flex-col gap-3 md:flex-row md:justify-center md:gap-5">
            <a
              href={`tel:${HALFWAY_CAFE_PHONE_TEL}`}
              className={`${ctaButtonClass} bg-white text-accent hover:bg-[#FFF0E8]`}
            >
              Call {HALFWAY_CAFE_PHONE_DISPLAY}
            </a>
            <a
              href={HALFWAY_CAFE_DIRECTIONS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`${ctaButtonClass} border border-white text-white hover:bg-white/10`}
            >
              Get Directions
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}

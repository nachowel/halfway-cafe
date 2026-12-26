import type { Metadata } from "next";
import Link from "next/link";
import ServerPublicImage from "@/components/ui/ServerPublicImage";
import { HALFWAY_CAFE_PHONE_DISPLAY, HALFWAY_CAFE_PHONE_TEL } from "@/lib/contact";
import { HALFWAY_CAFE_DIRECTIONS_URL } from "@/lib/maps";
import { BREAKFAST_HERO_IMAGE_URL } from "@/lib/storage";

const PAGE_URL = "https://halfwaycafe.co.uk/lunch-sidcup";
const PAGE_TITLE = "Lunch in Sidcup | Lasagne, Pies & Roasts";
const PAGE_DESCRIPTION =
  "Hot cafe lunches at Halfway Cafe, 176 Halfway Street, Sidcup DA15. Lasagne, shepherd's pie, roast dinners and jacket potatoes. Walk in, no booking needed.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: { title: PAGE_TITLE, description: PAGE_DESCRIPTION, url: PAGE_URL },
};

// Keep these prices in step with the menu in the admin panel.
const lunches = [
  { name: "Lasagne", detail: "With chips and salad", price: "£10.90" },
  { name: "Shepherd's Pie", detail: "With mixed vegetables", price: "£10.90" },
  { name: "Roast Dinner", detail: "Lamb, beef or chicken with roast potatoes and veg", price: "£12.90" },
  { name: "Chicken Curry", detail: "With rice or chips", price: "£10.90" },
  { name: "Liver & Bacon", detail: "With mash, onion, peas and gravy", price: "£10.90" },
  { name: "Scampi", detail: "With chips and salad", price: "£9.90" },
  { name: "Spaghetti Bolognese", detail: "A cafe classic", price: "£9.90" },
  { name: "Bangers & Mash", detail: "With peas and gravy", price: "£8.50" },
];

const faqs = [
  {
    question: "What time do you serve lunch?",
    answer:
      "We serve our full menu from opening until close: 7am to 3pm Monday to Friday, 8am to 3pm on Saturday and 9am to 2pm on Sunday.",
  },
  {
    question: "Do you serve lasagne?",
    answer: "Yes. Our lasagne comes with chips and salad and costs £10.90.",
  },
  {
    question: "Do you serve roast dinners?",
    answer:
      "Yes, every day, including Sundays. Choose lamb, beef or chicken with roast potatoes and vegetables for £12.90.",
  },
  {
    question: "Do you have vegetarian lunches?",
    answer:
      "Yes. Try a cheese and beans jacket potato, a cheese or mushroom omelette, or a cheese salad.",
  },
  {
    question: "Do I need to book?",
    answer: "No, just walk in. You can also call 020 3343 5303 to order lunch for collection.",
  },
];

const relatedPages = [
  { href: "/takeaway-deals-sidcup", title: "Takeaway Deals in Sidcup", description: "Call, collect and pay less than on Just Eat." },
  { href: "/menu/jacket-potatoes", title: "Jacket Potatoes", description: "All served with salad, from £6.50." },
  { href: "/cafe-sidcup", title: "Cafe in Sidcup", description: "A proper local cafe on Halfway Street, open every day." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://halfwaycafe.co.uk" },
        { "@type": "ListItem", position: 2, name: "Lunch in Sidcup", item: PAGE_URL },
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

export default function LunchSidcupPage() {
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
              Lunch in Sidcup
            </h1>
            <p className="mt-5 font-inter text-[17px] leading-8 text-text-mid md:text-lg md:leading-9">
              Proper hot lunches on Halfway Street: lasagne, shepherd&apos;s pie, roast dinners, burgers and jacket potatoes. Walk in, no booking needed.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/menu/lunch" className={primaryButtonClass}>
                View Lunch Menu
              </Link>
              <a
                href={HALFWAY_CAFE_DIRECTIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={secondaryButtonClass}
              >
                Get Directions
              </a>
            </div>
          </div>
          <div className="relative min-h-[300px] overflow-hidden rounded-xl">
            <ServerPublicImage
              source={BREAKFAST_HERO_IMAGE_URL}
              role="hero"
              alt="Hot food served at Halfway Cafe in Sidcup"
              fill
              priority
              className="object-cover"
              sizes="(max-width: 767px) calc(100vw - 88px), (max-width: 1023px) calc(100vw - 160px), (max-width: 1343px) calc(50vw - 96px), 576px"
            />
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>Lunch Favourites</h2>
        <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {lunches.map((lunch) => (
            <article key={lunch.name} className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="font-playfair text-2xl font-bold text-ink">{lunch.name}</h3>
              <p className="mt-2 font-inter text-sm leading-7 text-text-mid">{lunch.detail}</p>
              <p className="mt-3 font-inter text-lg font-bold text-accent">{lunch.price}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={sectionClass}>
        <div className={cardClass}>
          <h2 className={headingClass}>Lasagne in Sidcup</h2>
          <p className={bodyClass}>
            Our lasagne is served hot with chips and a fresh salad for £10.90. Eat in, or call ahead on {HALFWAY_CAFE_PHONE_DISPLAY} and collect it.
          </p>
        </div>
      </section>

      <section className={sectionClass}>
        <div className={cardClass}>
          <h2 className={headingClass}>Roast Dinner in Sidcup</h2>
          <p className={bodyClass}>
            We serve roast dinners every day, not just on Sundays. Pick lamb, beef or chicken. It comes with roast potatoes and vegetables for £12.90. For Sunday roast, we&apos;re open from 9:00am to 2:00pm.
          </p>
        </div>
      </section>

      <section className={sectionClass}>
        <div className={cardClass}>
          <h2 className={headingClass}>Something Lighter</h2>
          <p className={bodyClass}>
            Not after a full plate? Try a{" "}
            <Link href="/menu/panini" className="text-accent underline hover:text-accent/80">panini</Link>, a{" "}
            <Link href="/menu/sandwiches" className="text-accent underline hover:text-accent/80">sandwich or baguette</Link>, a{" "}
            <Link href="/menu/salads" className="text-accent underline hover:text-accent/80">salad</Link> or a{" "}
            <Link href="/menu/jacket-potatoes" className="text-accent underline hover:text-accent/80">jacket potato</Link>. We
            handle allergens in our kitchen, so please tell us about any allergies before you order.
          </p>
        </div>
      </section>

      <section className={sectionClass}>
        <div className={cardClass}>
          <h2 className={headingClass}>Opening Hours</h2>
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
            Come in for a proper lunch
          </h2>
          <p className="mx-auto mt-5 max-w-[48rem] font-inter text-base leading-8 text-white/90 md:text-lg">
            Walk in and grab a table, or call ahead and collect.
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

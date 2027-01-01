/* LocationSection — Find us with info cards & map placeholder */

import { MapPin, Phone } from "lucide-react";
import {
  HALFWAY_CAFE_PHONE_DISPLAY,
  HALFWAY_CAFE_PHONE_TEL,
} from "@/lib/contact";
import { getLondonDate } from "@/lib/london-time";
import { HALFWAY_CAFE_PLACE_URL } from "@/lib/maps";
import { getHolidayHours } from "@/lib/queries";
import HolidayHoursNote from "@/components/ui/HolidayHoursNote";
import SectionHeader from "@/components/ui/SectionHeader";
import ScrollReveal from "@/components/ui/ScrollReveal";

const openingHours = [
  { label: "Mon – Fri:", value: "7:00am – 3:00pm" },
  { label: "Saturday:", value: "8:00am – 3:00pm" },
  { label: "Sunday:", value: "9:00am – 2:00pm" },
];

const goodToKnowItems = [
  "♿ Wheelchair accessible (entrance, seating & toilet)",
  "🚗 Free street parking nearby",
  "💳 Cards accepted (Visa, Mastercard, Amex & contactless)",
  "👨‍👩‍👧 Kids welcome · High chairs available",
  "🥡 Takeaway available",
];

export default async function LocationSection() {
  const holidays = await getHolidayHours();

  return (
    <section className="bg-parchment-dark pb-10 pt-5 md:py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left — Info */}
          <div>
            <ScrollReveal duration={700}>
              <div className="hidden md:block">
                <SectionHeader
                  kicker="Find Us"
                  title="Come In,"
                  titleItalic="Sit Down"
                  subtitle="We're easy to find and even easier to love. Pop in for a cuppa or stay for the full works."
                  centered={false}
                />
              </div>
            </ScrollReveal>

            <div className="space-y-4 md:mt-10 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
              <ScrollReveal
                as="a"
                href={HALFWAY_CAFE_PLACE_URL}
                target="_blank"
                rel="noopener noreferrer"
                duration={750}
                delay={0}
                className="block w-full cursor-pointer rounded-[14px] border border-border bg-white p-4 no-underline transition-colors duration-150 hover:bg-parchment active:bg-parchment md:rounded-none"
                style={{ borderTopWidth: "3px", borderTopColor: "var(--color-red)" }}
              >
                <span className="flex items-center gap-2 font-baskerville text-xs uppercase tracking-wider text-red">
                  <MapPin className="h-[14px] w-[14px] shrink-0" strokeWidth={1.8} />
                  <span>Address</span>
                </span>
                <div className="mt-2 whitespace-pre-line font-playfair text-base text-ink">
                  <div>176 Halfway St</div>
                  <div>Sidcup DA15 8DJ</div>
                </div>
              </ScrollReveal>

              <ScrollReveal
                as="a"
                href={`tel:${HALFWAY_CAFE_PHONE_TEL}`}
                duration={750}
                delay={100}
                className="block w-full cursor-pointer rounded-[14px] border border-border bg-white p-4 no-underline transition-colors duration-150 hover:bg-parchment active:bg-parchment md:rounded-none"
                style={{ borderTopWidth: "3px", borderTopColor: "var(--color-red)" }}
              >
                <span className="flex items-center gap-2 font-baskerville text-xs uppercase tracking-wider text-red">
                  <Phone className="h-[14px] w-[14px] shrink-0" strokeWidth={1.8} />
                  <span>Phone</span>
                </span>
                <span className="mt-2 block font-playfair text-base text-ink">
                  {HALFWAY_CAFE_PHONE_DISPLAY}
                </span>
              </ScrollReveal>

              <ScrollReveal
                duration={750}
                delay={200}
                className="w-full rounded-[14px] border border-border bg-white p-4 md:col-span-2 md:rounded-none"
                style={{ borderTopWidth: "3px", borderTopColor: "var(--color-red)" }}
              >
                <span className="flex items-center gap-2 font-baskerville text-xs uppercase tracking-wider text-red">
                  <span className="text-[14px] leading-none">🕒</span>
                  <span>Opening Hours</span>
                </span>

                <div className="mt-3 space-y-2">
                  {openingHours.map((entry) => (
                    <div
                      key={entry.label}
                      className="flex items-center justify-between gap-4 border-b pb-2 last:border-b-0 last:pb-0"
                      style={{ borderColor: "rgba(0,0,0,0.08)" }}
                    >
                      <span className="font-lora text-sm text-ink">{entry.label}</span>
                      <span className="font-playfair text-base text-ink">{entry.value}</span>
                    </div>
                  ))}
                </div>
                <HolidayHoursNote
                  holidays={holidays}
                  today={getLondonDate()}
                  className="mt-3 border-t border-border pt-3 text-ink"
                />
                <p className="mt-3 font-lora text-sm italic text-ink-light">
                  We serve breakfast in Sidcup Monday to Sunday with no booking needed.
                </p>

                <div className="mt-5">
                  <p className="font-baskerville text-xs uppercase tracking-wider text-red">
                    Good to Know
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {goodToKnowItems.map((item) => (
                      <li key={item} className="font-lora text-sm leading-6 text-ink-light">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </ScrollReveal>
            </div>

            <div className="mt-6 space-y-1.5 font-lora text-sm italic text-ink-light">
              <p>📍 On Halfway Street, Sidcup DA15</p>
            </div>
          </div>

          <ScrollReveal duration={850}>
            <div className="h-[280px] w-full overflow-hidden rounded-[16px] border border-border shadow-sm md:h-[450px] md:rounded-xl">
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1243.8!2d0.09854!3d51.44075!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x47d8a951f76511e5%3A0x80acf6d03005ae8c!2sHalfWay%20Cafe!5e0!3m2!1sen!2suk!4v1773275560534!5m2!1sen!2suk"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="Halfway Cafe location map"
              />
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}

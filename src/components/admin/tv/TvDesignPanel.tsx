"use client";

import type { TvAccent, TvConfig, TvTemplate } from "@/lib/tv/tv-config";
import { getTvTheme } from "@/lib/tv/tv-theme";
import { Choice, Panel } from "./controls";

const TEMPLATES: { value: TvTemplate; label: string }[] = [
  { value: "charcoal", label: "Charcoal" },
  { value: "green", label: "Dark Green" },
  { value: "black", label: "Black" },
];

const ACCENTS: { value: TvAccent; label: string }[] = [
  { value: "green", label: "Turquoise" },
  { value: "gold", label: "Gold" },
  { value: "orange", label: "Orange" },
];

function TemplateSwatch({ template, accent }: { template: TvTemplate; accent: TvAccent }) {
  const theme = getTvTheme({ template, accent });
  return (
    <span
      aria-hidden="true"
      className="flex aspect-video w-full overflow-hidden rounded border border-black/10"
      style={{ background: theme.background }}
    >
      <span className="flex flex-1 flex-col gap-1">
        <span className="h-1/4" style={{ background: theme.panel }} />
        <span className="mx-1.5 h-1 w-1/2" style={{ background: theme.heading }} />
        <span className="mx-1.5 h-0.5" style={{ background: theme.text }} />
        <span className="mx-1.5 h-0.5" style={{ background: theme.muted }} />
        <span className="mx-1.5 h-0.5" style={{ background: theme.text }} />
      </span>
    </span>
  );
}

export default function TvDesignPanel({
  config,
  update,
}: {
  config: TvConfig;
  update: (changes: Partial<TvConfig>) => void;
}) {
  return (
    <div className="space-y-4">
      <Panel title="Look" hint="Recommended: Charcoal with Turquoise headings on every TV.">
        <div className="space-y-5">
          <Choice
            legend="Template"
            name="tv-template"
            options={TEMPLATES.map((option) => ({
              ...option,
              detail: <TemplateSwatch template={option.value} accent={config.accent} />,
            }))}
            value={config.template}
            onChange={(template) => update({ template })}
          />
          <Choice
            legend="Heading colour"
            name="tv-accent"
            options={ACCENTS.map((option) => ({
              ...option,
              detail: (
                <span
                  aria-hidden="true"
                  className="h-5 w-5 rounded-full"
                  style={{
                    background: getTvTheme({ template: config.template, accent: option.value })
                      .heading,
                  }}
                />
              ),
            }))}
            value={config.accent}
            onChange={(accent) => update({ accent })}
          />
        </div>
      </Panel>

      <p className="px-1 text-xs text-neutral-600">
        Text is always as large as the chosen products allow. Move or hide products to make it
        larger.
      </p>
    </div>
  );
}

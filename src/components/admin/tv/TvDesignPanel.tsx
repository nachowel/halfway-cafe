"use client";

import type { TvAccent, TvConfig, TvSize, TvTemplate } from "@/lib/tv/tv-config";
import { getTvTheme } from "@/lib/tv/tv-theme";
import { Choice, Panel } from "./controls";

const TEMPLATES: { value: TvTemplate; label: string }[] = [
  { value: "green-gold", label: "Green & Gold" },
  { value: "cream", label: "Classic Cream" },
  { value: "dark", label: "Modern Dark" },
];

const ACCENTS: { value: TvAccent; label: string }[] = [
  { value: "gold", label: "Gold" },
  { value: "orange", label: "Orange" },
  { value: "green", label: "Green" },
];

const SIZES: { value: TvSize; label: string }[] = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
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
        <span
          className="h-1/4 border-b-2"
          style={{ background: theme.rail, borderColor: theme.line }}
        />
        <span className="mx-1.5 h-1 w-1/2" style={{ background: theme.heading }} />
        <span className="mx-1.5 h-0.5" style={{ background: theme.line }} />
        <span className="mx-1.5 h-0.5" style={{ background: theme.muted }} />
        <span className="mx-1.5 h-0.5" style={{ background: theme.muted }} />
      </span>
      <span
        className="w-1/5 border-l-2"
        style={{ background: theme.muted, borderColor: theme.line }}
      />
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
      <Panel title="Look">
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
            legend="Accent colour (prices and lines)"
            name="tv-accent"
            options={ACCENTS.map((option) => ({
              ...option,
              detail: (
                <span
                  aria-hidden="true"
                  className="h-5 w-5 rounded-full"
                  style={{
                    background: getTvTheme({ template: config.template, accent: option.value })
                      .line,
                  }}
                />
              ),
            }))}
            value={config.accent}
            onChange={(accent) => update({ accent })}
          />
        </div>
      </Panel>

      <Panel
        title="Text size"
        hint="The text shrinks slightly by itself when the chosen products need more room."
      >
        <div className="space-y-5">
          <Choice
            legend="Heading size"
            name="tv-heading-size"
            options={SIZES}
            value={config.headingSize}
            onChange={(headingSize) => update({ headingSize })}
          />
          <Choice
            legend="Product text size"
            name="tv-item-size"
            options={SIZES}
            value={config.itemSize}
            onChange={(itemSize) => update({ itemSize })}
          />
        </div>
      </Panel>
    </div>
  );
}

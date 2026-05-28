import { simulcastDestinations } from "@/config/live";
import { ExternalLink } from "lucide-react";

export function SimulcastRail() {
  return (
    <section className="border-y border-ink-800 bg-ink-900 py-8">
      <div className="max-w-7xl mx-auto px-6">
        <p className="font-mono tracking-[0.3em] text-[10px] text-ink-400 uppercase mb-5">
          Also broadcasting on
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {simulcastDestinations.map((d) => (
            <a
              key={d.id}
              href={d.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group border border-ink-800 hover:border-pink/60 bg-black p-4 flex items-center justify-between transition-colors"
              style={{ borderLeft: `3px solid ${d.color}` }}
            >
              <div className="min-w-0">
                <p className="font-mono tracking-widest text-[10px] text-ink-50 uppercase">
                  {d.name}
                </p>
                <p className="text-ink-300 text-xs truncate">{d.handle}</p>
              </div>
              <ExternalLink
                size={14}
                className="text-ink-400 group-hover:text-pink transition-colors flex-shrink-0 ml-3"
              />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

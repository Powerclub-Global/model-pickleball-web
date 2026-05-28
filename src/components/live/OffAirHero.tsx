import { Countdown } from "./Countdown";

export function OffAirHero({
  nextShow,
}: {
  nextShow: { title: string; starts_at: string } | null;
}) {
  return (
    <section className="pt-32 pb-12 px-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-ink-400" aria-hidden />
        <span className="font-mono tracking-widest text-[10px] uppercase bg-ink-800 text-ink-50 border border-ink-700 px-3 py-1">
          Off Air
        </span>
      </div>

      <p className="font-mono tracking-[0.3em] text-xs text-pink uppercase mb-3">
        Live broadcast hub
      </p>
      <h1 className="font-display font-light text-5xl md:text-7xl text-ink-50 leading-none mb-6">
        Up next on
        <br />
        <span className="text-pink">Model Pickleball</span>
      </h1>

      {nextShow ? (
        <>
          <p className="text-ink-300 text-sm max-w-xl leading-relaxed mb-8">
            <span className="text-ink-50">{nextShow.title}</span>
            {" · "}
            {new Date(nextShow.starts_at).toLocaleString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
          <Countdown targetIso={nextShow.starts_at} />
        </>
      ) : (
        <p className="text-ink-300 text-sm max-w-xl leading-relaxed">
          No upcoming broadcasts scheduled. Catch up on replays below or browse featured brands.
        </p>
      )}
    </section>
  );
}

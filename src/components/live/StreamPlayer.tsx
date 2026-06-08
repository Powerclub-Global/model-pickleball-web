// Cloudflare Stream iframe player. 16:9 aspect locked via padding-top trick.
//
// Local-dev simulation: if a `localBroadcastUrl` prop is set (sourced from
// import.meta.env.PUBLIC_LOCAL_BROADCAST_VIDEO_URL in live.astro), we render
// a native <video> element pointing at the local file instead of the CF
// iframe. Lets us walk through the live experience end-to-end without
// running OBS or talking to Cloudflare. Same DOM shape, same aspect, just a
// local file.
//
// Picture-in-picture, fullscreen, cast all delegated to the browser's
// native video controls (or to CF's hosted player in prod).

interface StreamPlayerProps {
  liveInputId: string;
  customerSubdomain: string;
  title?: string;
  /**
   * Path or URL to a local video file. When present, overrides the CF
   * iframe — used by the dev/simulation mode. Plain string so it can be
   * passed through .astro frontmatter without extra typing.
   */
  localBroadcastUrl?: string;
}

export function StreamPlayer({
  liveInputId,
  customerSubdomain,
  title,
  localBroadcastUrl,
}: StreamPlayerProps) {
  return (
    <div className="relative w-full bg-black border border-ink-800 overflow-hidden">
      <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
        {localBroadcastUrl ? (
          <video
            src={localBroadcastUrl}
            title={title ?? "Model Pickleball Live (local simulation)"}
            autoPlay
            muted
            loop
            playsInline
            controls
            className="absolute inset-0 h-full w-full bg-black"
          />
        ) : (
          <iframe
            src={`https://${customerSubdomain}/${liveInputId}/iframe`}
            title={title ?? "Model Pickleball Live"}
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
            allowFullScreen
            className="absolute inset-0 h-full w-full"
          />
        )}
      </div>
    </div>
  );
}

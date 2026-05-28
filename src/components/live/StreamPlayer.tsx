// Cloudflare Stream iframe player. 16:9 aspect locked via padding-top trick.
// Picture-in-picture, fullscreen, cast all delegated to CF's hosted player.

interface StreamPlayerProps {
  liveInputId: string;
  customerSubdomain: string;
  title?: string;
}

export function StreamPlayer({ liveInputId, customerSubdomain, title }: StreamPlayerProps) {
  const src = `https://${customerSubdomain}/${liveInputId}/iframe`;
  return (
    <div className="relative w-full bg-black border border-ink-800 overflow-hidden">
      <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
        <iframe
          src={src}
          title={title ?? "Model Pickleball Live"}
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </div>
    </div>
  );
}

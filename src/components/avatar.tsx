import Image from "next/image";

/** L'écureuil, avatar du coach. */
export function CoachAvatar({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-cream ring-1 ring-rust/20"
      style={{ width: size, height: size }}>
      <Image src="/gritgrove-mark.svg" alt="Le coach" width={Math.round(size * 0.7)} height={Math.round(size * 0.5)} />
    </span>
  );
}

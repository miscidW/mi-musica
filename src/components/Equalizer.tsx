export function Equalizer() {
  return (
    <span className="inline-flex h-4 items-end justify-center gap-[2px]">
      {[0, 1, 2].map((i) => (
        <span key={i} className="mm-eq w-[3px] rounded-full bg-fuchsia-400" style={{ animationDelay: `${i * 0.18}s` }} />
      ))}
    </span>
  );
}

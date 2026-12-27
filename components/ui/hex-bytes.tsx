/** Bytes in hex. Bytes that differ from `compare` are highlighted. */
export function HexBytes({ label, bytes, compare }: { label: string; bytes: Uint8Array; compare?: Uint8Array }) {
  return (
    <div>
      <p className="mb-1 text-sm text-soft">{label}</p>
      <p className="grid grid-cols-8 gap-1 font-mono text-sm sm:grid-cols-16 lg:grid-cols-8">
        {Array.from(bytes, (b, i) => (
          <span
            key={i}
            className={`py-0.5 text-center ${compare && compare[i] !== b ? "bg-hot/20 text-hot" : "bg-low text-paper"}`}
          >
            {b.toString(16).padStart(2, "0")}
          </span>
        ))}
      </p>
    </div>
  );
}

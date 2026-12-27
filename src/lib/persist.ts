type Load<T> = (url: string, ok: (data: T) => void, progress?: (e: ProgressEvent) => void, bad?: (e: unknown) => void) => unknown;

/** A dropped connection should cost a visitor a second, not the whole 3D scene. Tries again a few times before giving up. */
export function persist<T>(load: Load<T>, waits = [500, 1500, 4000]): Load<T> {
  return (url, ok, progress, bad) => {
    let done = 0;
    const go = () => load(url, ok, progress, (e) => { if (done < waits.length) setTimeout(go, waits[done++]); else bad?.(e); });
    go();
  };
}

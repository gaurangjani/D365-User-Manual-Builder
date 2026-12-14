import { useCallback, useRef, useState } from "react";

/** Tracks long-running actions so the UI can show "processing in progress". */
export const useBusy = (): {
  busyLabel: string;
  isBusy: boolean;
  run: <T>(label: string, task: () => Promise<T>) => Promise<T>;
} => {
  const [labels, setLabels] = useState<string[]>([]);
  const counter = useRef(0);

  const run = useCallback(async <T,>(label: string, task: () => Promise<T>): Promise<T> => {
    const entry = `${counter.current++}:${label}`;
    setLabels((current) => [...current, entry]);
    try {
      return await task();
    } finally {
      setLabels((current) => current.filter((item) => item !== entry));
    }
  }, []);

  const last = labels[labels.length - 1] ?? "";
  return { busyLabel: last.slice(last.indexOf(":") + 1), isBusy: labels.length > 0, run };
};

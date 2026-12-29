"use client";
import { type ReactNode, useSyncExternalStore } from "react";

const never = () => () => {};

/** The server sends buttons and fields before the browser has loaded the code behind them. On a slow
 *  connection a click in that moment would do nothing and say nothing. Until the code runs, everything
 *  in here is switched off, so a control that looks usable is usable. */
export function Ready({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(never, () => true, () => false);
  return <fieldset disabled={!ready} className="contents">{children}</fieldset>;
}

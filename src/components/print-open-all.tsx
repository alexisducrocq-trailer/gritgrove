"use client";
import { useEffect } from "react";

/** Ouvre tous les volets le temps de l'impression, puis referme ceux qui étaient fermés. */
export function PrintOpenAll() {
  useEffect(() => {
    let closed: HTMLDetailsElement[] = [];
    const before = () => {
      closed = [...document.querySelectorAll<HTMLDetailsElement>("details:not([open])")];
      closed.forEach((d) => { d.open = true; });
    };
    const after = () => { closed.forEach((d) => { d.open = false; }); closed = []; };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  return null;
}

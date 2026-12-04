"use client";
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState } from "react";
import { assetPath } from "../lib/auth";
const Scene = dynamic(() => import("./CoinScene"), { ssr: false });
class Boundary extends Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function CoinHeader() {
  const ref = useRef<HTMLDivElement>(null),
    [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const unavailable = useCallback(() => setFailed(true), []);
  useEffect(() => {
    if (
      typeof IntersectionObserver === "undefined" ||
      typeof matchMedia === "undefined"
    )
      return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let inside = false;
    const sync = () =>
      setVisible(inside && !motion.matches && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inside = entry.isIntersecting;
      sync();
    });
    observer.observe(ref.current!);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return (
    <div className="coin-header" ref={ref} aria-hidden="true">
      <img src={assetPath("/images/daymark-dial.svg")} alt="" />
      {visible && !failed && (
        <Boundary>
          <Scene unavailable={unavailable} />
        </Boundary>
      )}
    </div>
  );
}

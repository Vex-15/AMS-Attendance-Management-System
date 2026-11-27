"use client";
import { useEffect, useRef, useState } from "react";
function Reveal({
  children,
  delay = 0,
  className = "",
  once = true
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            setVisible(false);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -48px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [once]);
  return <div
    ref={ref}
    className={`reveal ${visible ? "is-visible" : ""} ${className}`}
    style={{ transitionDelay: `${delay}ms` }}
  >
      {children}
    </div>;
}
export {
  Reveal as default
};

import * as React from "react";

// A reusable React hook that reports whether the current browser width is
// narrow enough for the mobile layout. Other components can call this helper.
const MOBILE_BREAKPOINT = 768;

export function useIsMobile() {
  // `undefined` means the browser width has not been checked yet.
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined);

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    // Re-check when the window is resized, and remove the listener on cleanup.
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };
    mql.addEventListener("change", onChange);
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return !!isMobile;
}

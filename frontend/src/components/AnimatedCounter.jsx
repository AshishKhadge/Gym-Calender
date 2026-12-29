import { useEffect, useState } from "react";
import { animate, useMotionValue } from "framer-motion";

export default function AnimatedCounter({ value, suffix = "" }) {
  const motionValue = useMotionValue(0);
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const controls = animate(motionValue, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplayValue(Math.round(latest));
      },
    });

    return () => controls.stop();
  }, [value, motionValue]);

  return (
    <span className="font-mono-num">
      {displayValue.toLocaleString()}
      {suffix}
    </span>
  );
}

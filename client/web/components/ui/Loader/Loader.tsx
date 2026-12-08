import { forwardRef, type CSSProperties, type HTMLAttributes } from "react";
import "@circadium/shared/brand/loader/circadium-loader.css";
import { themed } from "./Loader.css";

const SIZES = { sm: 24, md: 40, lg: 64 } as const;

const PETAL_ANGLES = [0, 60, 120, 180, 240, 300];
const INNER_ANGLES = [30, 90, 150, 210, 270, 330];

type Props = HTMLAttributes<HTMLDivElement> & {
  // A preset ("sm", "md", "lg"), a px number, or any CSS length (the
  // full-screen loading overlay sizes by viewport height).
  size?: number | string;
  label?: string;
};

// The brand loader (shared/src/brand/loader): six petals that slide open and
// closed, and a second flower inside six nested clips that cut it to the gap
// in the middle. The markup is the brand's circadium-loader.html; the class
// names are what its stylesheet animates.
export const Loader = forwardRef<HTMLDivElement, Props>(function Loader(
  { size = "md", label = "Loading", className, style, ...rest },
  ref,
) {
  const length =
    typeof size === "number"
      ? `${size}px`
      : size === "sm" || size === "md" || size === "lg"
        ? `${SIZES[size]}px`
        : size;
  const cls = `circadium-loader ${themed}`;
  return (
    <div
      ref={ref}
      role="status"
      aria-label={label}
      className={className ? `${cls} ${className}` : cls}
      style={{ "--circadium-loader-size": length, ...style } as CSSProperties}
      {...rest}
    >
      {PETAL_ANGLES.map((angle) => (
        <div
          key={angle}
          className="cl-layer"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <div className="cl-petal" />
        </div>
      ))}
      <div className="cl-clip0">
        <div className="cl-clip1">
          <div className="cl-clip2">
            <div className="cl-clip3">
              <div className="cl-clip4">
                <div className="cl-clip5">
                  <div className="cl-core">
                    {INNER_ANGLES.map((angle) => (
                      <div
                        key={angle}
                        className="cl-layer"
                        style={{ transform: `rotate(${angle}deg)` }}
                      >
                        <div className="cl-inner" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

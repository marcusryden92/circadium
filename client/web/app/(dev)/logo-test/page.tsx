import { Loader, Logo, themeDark, themeLight } from "@/components/ui";
import { panel, row } from "./page.css";

// Spans the 24px switch from coin to bare flower.
const MARK_SIZES = [16, 19, 21, 23, 24, 30, 48, 100];
const LOCKUP_SIZES = [19, 30, 64];

const LogoTest = () => {
  return (
    <>
      {[themeLight, themeDark].map((theme) => (
        <section key={theme} className={`${theme} ${panel}`}>
          <div className={row}>
            {MARK_SIZES.map((size) => (
              <Logo key={size} size={size} wordmark={false} />
            ))}
          </div>
          <div className={row}>
            {LOCKUP_SIZES.map((size) => (
              <Logo key={size} size={size} />
            ))}
          </div>
          <div className={row}>
            <Loader size="sm" />
            <Loader size="md" />
            <Loader size="lg" />
            <Loader size={160} />
          </div>
        </section>
      ))}
    </>
  );
};

export default LogoTest;

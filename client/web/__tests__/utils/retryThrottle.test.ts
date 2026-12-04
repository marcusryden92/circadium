import { shouldRetryOnce } from "@/utils/retryThrottle";

describe("shouldRetryOnce", () => {
  beforeEach(() => {
    sessionStorage.clear();
    jest.useFakeTimers().setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });
  afterEach(() => jest.useRealTimers());

  it("allows the first attempt and records it", () => {
    expect(shouldRetryOnce("k", 15_000)).toBe(true);
    expect(sessionStorage.getItem("k")).toBe(String(Date.now()));
  });

  it("refuses a second attempt inside the window", () => {
    shouldRetryOnce("k", 15_000);
    jest.advanceTimersByTime(15_000);
    expect(shouldRetryOnce("k", 15_000)).toBe(false);
  });

  it("allows again once the window has passed", () => {
    shouldRetryOnce("k", 15_000);
    jest.advanceTimersByTime(15_001);
    expect(shouldRetryOnce("k", 15_000)).toBe(true);
  });

  it("keeps keys independent", () => {
    shouldRetryOnce("a", 15_000);
    expect(shouldRetryOnce("b", 15_000)).toBe(true);
  });
});

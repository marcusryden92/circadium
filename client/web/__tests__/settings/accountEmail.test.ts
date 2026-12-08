import {
  isPrivateRelayEmail,
  providerEmailNote,
} from "@/app/(protected)/settings/_utils/accountEmail";

describe("isPrivateRelayEmail", () => {
  it("recognises a Hide My Email address in any casing", () => {
    expect(isPrivateRelayEmail("abc123@privaterelay.appleid.com")).toBe(true);
    expect(isPrivateRelayEmail(" ABC123@PrivateRelay.AppleID.com ")).toBe(true);
  });

  it("leaves ordinary addresses alone", () => {
    expect(isPrivateRelayEmail("someone@icloud.com")).toBe(false);
    expect(isPrivateRelayEmail("privaterelay.appleid.com@example.com")).toBe(false);
    expect(isPrivateRelayEmail(undefined)).toBe(false);
    expect(isPrivateRelayEmail("")).toBe(false);
  });
});

describe("providerEmailNote", () => {
  it("names the provider the account signs in with", () => {
    expect(providerEmailNote(["apple"])).toBe(
      "You sign in with Apple, so your email comes from Apple and can't be changed here.",
    );
  });

  it("never says OAuth when the provider is unknown", () => {
    for (const providers of [undefined, [], ["facebook"]]) {
      const note = providerEmailNote(providers);
      expect(note).not.toMatch(/oauth/i);
      expect(note).toBe(
        "Your email comes from the account you sign in with and can't be changed here.",
      );
    }
  });
});

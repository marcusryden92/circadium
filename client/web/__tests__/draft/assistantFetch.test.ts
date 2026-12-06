import { assistantFetch } from "@/utils/draft/assistantEngine/anthropicClient";
import { ensureFreshSession, refreshSession } from "@/lib/session/refresh";

jest.mock("../../lib/session/refresh", () => ({
  ensureFreshSession: jest.fn().mockResolvedValue(true),
  refreshSession: jest.fn(),
}));
jest.mock("../../lib/session/config", () => ({ apiUrl: () => "http://api.test" }));

const fetchMock = jest.fn();
const reply = (status: number) => ({ status }) as Response;

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock;
});

const sdkInit = (): RequestInit => ({
  method: "POST",
  body: "{}",
  headers: {
    "x-api-key": "placeholder",
    "anthropic-version": "2023-06-01",
    "x-stainless-lang": "js",
    accept: "application/json",
    "content-type": "application/json",
  },
});

describe("assistantFetch", () => {
  it("sends credentials and only Content-Type and Accept", async () => {
    fetchMock.mockResolvedValue(reply(200));

    await assistantFetch("http://api.test/ai/v1/messages", sdkInit());

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.credentials).toBe("include");
    const headers = new Headers(init.headers);
    expect([...headers.keys()].sort()).toEqual(["accept", "content-type"]);
    expect(ensureFreshSession).toHaveBeenCalled();
  });

  it("refreshes the session and retries once after a 401", async () => {
    fetchMock
      .mockResolvedValueOnce(reply(401))
      .mockResolvedValueOnce(reply(200));
    (refreshSession as jest.Mock).mockResolvedValue("refreshed");

    const response = await assistantFetch("http://api.test/ai/v1/messages", sdkInit());

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(refreshSession).toHaveBeenCalledWith({ force: true });
  });

  it("returns the 401 when the refresh fails, without retrying", async () => {
    fetchMock.mockResolvedValue(reply(401));
    (refreshSession as jest.Mock).mockResolvedValue("signed-out");

    const response = await assistantFetch("http://api.test/ai/v1/messages", sdkInit());

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

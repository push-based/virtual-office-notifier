import { HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { describe, expect, it } from "vite-plus/test";

import { BODY_LIMIT, describeGatewayFailure } from "./gateway-failures.ts";

describe("describeGatewayFailure", () => {
  it("keeps the status, the headers that say who answered, and the start of the body", () => {
    const details = describeGatewayFailure(
      new HttpErrorResponse({
        status: 503,
        headers: new HttpHeaders({
          "retry-after": "5",
          "cf-ray": "8f00000000000000-FRA",
          server: "cloudflare",
          "content-type": "text/plain",
          authorization: "Bearer secret",
          "set-cookie": "session=secret",
        }),
        error: `upstream connect error ${"x".repeat(500)}`,
      }),
    );

    expect(details).toEqual({
      status: "503",
      "retry-after": "5",
      "cf-ray": "8f00000000000000-FRA",
      server: "cloudflare",
      "content-type": "text/plain",
      body: `upstream connect error ${"x".repeat(BODY_LIMIT - 23)}`,
    });
  });

  it("writes out a body the Worker sent as JSON, and leaves it out when nothing came back", () => {
    expect(
      describeGatewayFailure(
        new HttpErrorResponse({ status: 503, error: { message: "Too busy" } }),
      )["body"],
    ).toBe('{"message":"Too busy"}');
    expect(
      describeGatewayFailure(
        new HttpErrorResponse({ status: 0, error: new TypeError("Failed to fetch") }),
      ),
    ).toEqual({ status: "0" });
  });
});

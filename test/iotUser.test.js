const assert = require("node:assert/strict");
const test = require("node:test");

const { requestedUserEmail } = require("../src/middleware/iotUser");

test("uses a normalised user email as the IoT association value", () => {
  assert.equal(
    requestedUserEmail({ body: { userEmail: "  Asha.Perera+Box@Example.COM " } }),
    "asha.perera+box@example.com",
  );
  assert.equal(requestedUserEmail({ body: { userEmail: "not-an-email" } }), null);
});

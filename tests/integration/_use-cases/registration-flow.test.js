import webserver from "infra/webserver.js";
import orchestrator from "tests/orchestrator.js";
import activationModel from "models/activation.js";
import userModel from "models/user.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
  await orchestrator.deleteAllEmails();
});

describe("Use case: Registration Flow (successful path)", () => {
  let createUserResponseBody;
  let activationTokenId;
  let createSessionsResponseBody;

  test("creates a new user account with valid data", async () => {
    const createUserResponse = await fetch(`${webserver.origin}/api/v1/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username: "RegistrationFlow",
        email: "registration.flow@email.com",
        password: "password123",
      }),
    });
    expect(createUserResponse.status).toBe(201);

    createUserResponseBody = await createUserResponse.json();

    expect(createUserResponseBody).toEqual({
      id: createUserResponseBody.id,
      username: "RegistrationFlow",
      features: ["read:activation_token"],
      created_at: createUserResponseBody.created_at,
      updated_at: createUserResponseBody.updated_at,
    });
  });

  test("sends account activation `email` after registration", async () => {
    const lastEmail = await orchestrator.getLastEmail();

    expect(lastEmail.sender).toBe("<contact@marcopagno.com.br>");
    expect(lastEmail.recipients[0]).toBe("<registration.flow@email.com>");
    expect(lastEmail.subject).toBe("Ative seu registro no Lumen!");
    expect(lastEmail.text).toContain("RegistrationFlow");

    activationTokenId = orchestrator.extractUUID(lastEmail.text);

    expect(lastEmail.text).toContain(
      `${webserver.origin}/cadastro/ativar/${activationTokenId}`,
    );

    const activationTokenObject =
      await activationModel.findValidTokenById(activationTokenId);

    expect(activationTokenObject.user_id).toBe(createUserResponseBody.id);
    expect(activationTokenObject.used_at).toBeNull();
  });

  test("activates user account with valid token", async () => {
    const activationResponse = await fetch(
      `${webserver.origin}/api/v1/activations/${activationTokenId}`,
      {
        method: "PATCH",
      },
    );
    expect(activationResponse.status).toBe(200);

    const activationResponseBody = await activationResponse.json();

    expect(Date.parse(activationResponseBody.used_at)).not.toBeNaN();

    const activatedUser =
      await userModel.findUserByUsername("RegistrationFlow");
    expect(activatedUser.features).toEqual([
      "create:session",
      "read:session",
      "update:user:self",
      "create:topic",
      "read:topic:self",
      "create:review",
      "read:queue:self",
      "read:review_session:self",
      "read:reading",
      "create:reading",
      "update:reading_favorite:self",
      "create:diary_entry",
      "read:diary_entry:self",
      "update:diary_entry:self",
      "delete:diary_entry:self",
      "create:reading_log",
      "read:reading_log:self",
      "create:book",
      "read:book:self",
      "update:book:self",
      "create:reading_goal",
      "read:reading_goal:self",
      "update:reading_goal:self",
      "read:penance:self",
      "update:penance:self",
      "read:routine:self",
      "update:routine:self",
    ]);
  });

  test("creates session after successful login", async () => {
    const createSessionsResponse = await fetch(
      `${webserver.origin}/api/v1/sessions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "registration.flow@email.com",
          password: "password123",
        }),
      },
    );
    expect(createSessionsResponse.status).toBe(201);

    createSessionsResponseBody = await createSessionsResponse.json();

    expect(createSessionsResponseBody.user_id).toBe(createUserResponseBody.id);
  });

  test("returns user data for authenticated user", async () => {
    const userResponse = await fetch(`${webserver.origin}/api/v1/user`, {
      headers: {
        cookie: `session_id=${createSessionsResponseBody.token}`,
      },
    });
    expect(userResponse.status).toBe(200);

    const userResponseBody = await userResponse.json();
    expect(userResponseBody.id).toBe(createUserResponseBody.id);
  });

  test("returns session data for logout user", async () => {
    const deleteSessionsResponse = await fetch(
      `${webserver.origin}/api/v1/sessions`,
      {
        method: "DELETE",
        headers: {
          cookie: `session_id=${createSessionsResponseBody.token}`,
        },
      },
    );
    expect(deleteSessionsResponse.status).toBe(200);

    const deleteSessionsResponseBody = await deleteSessionsResponse.json();
    expect(deleteSessionsResponseBody.user_id).toBe(createUserResponseBody.id);

    const loggedOutUser = await userModel.findUserById(
      deleteSessionsResponseBody.user_id,
    );
    expect(loggedOutUser.features).toEqual([
      "create:session",
      "read:session",
      "update:user:self",
      "create:topic",
      "read:topic:self",
      "create:review",
      "read:queue:self",
      "read:review_session:self",
      "read:reading",
      "create:reading",
      "update:reading_favorite:self",
      "create:diary_entry",
      "read:diary_entry:self",
      "update:diary_entry:self",
      "delete:diary_entry:self",
      "create:reading_log",
      "read:reading_log:self",
      "create:book",
      "read:book:self",
      "update:book:self",
      "create:reading_goal",
      "read:reading_goal:self",
      "update:reading_goal:self",
      "read:penance:self",
      "update:penance:self",
      "read:routine:self",
      "update:routine:self",
    ]);
  });

  test("recreates session after successful relogin", async () => {
    const recreateSessionsResponse = await fetch(
      `${webserver.origin}/api/v1/sessions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "registration.flow@email.com",
          password: "password123",
        }),
      },
    );
    expect(recreateSessionsResponse.status).toBe(201);

    createSessionsResponseBody = await recreateSessionsResponse.json();

    expect(createSessionsResponseBody.user_id).toBe(createUserResponseBody.id);
  });
});

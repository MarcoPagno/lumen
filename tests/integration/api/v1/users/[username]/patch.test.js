import { version as uuidVersion } from "uuid";
import orchestrator from "tests/orchestrator.js";
import user from "models/user.js";
import passwordModel from "models/password.js";
import webserver from "infra/webserver.js";
import userModel from "models/user.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

describe("PATCH /api/v1/users/[username]", () => {
  describe("Anonymous user", () => {
    test("fails when user do not have permission", async () => {
      await orchestrator.createUser({
        username: "newUser1",
      });

      const response = await fetch(
        `${webserver.origin}/api/v1/users/newUser1`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: "newUser2",
          }),
        },
      );
      expect(response.status).toBe(403);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Insufficient permissions to perform this action",
        action: 'Ensure the user has the required feature: "update:user:self"',
        status_code: 403,
      });
    });
  });

  describe("Authenticated user", () => {
    test("fails when to be updated `username` is not found", async () => {
      const { session } =
        await orchestrator.createUserActivateAndReturnSession();

      const response = await fetch(
        `${webserver.origin}/api/v1/users/userUnexistent`,
        {
          method: "PATCH",
          headers: {
            Cookie: `session_id=${session.token}`,
          },
        },
      );
      expect(response.status).toBe(404);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "NotFoundError",
        message: "User not found",
        action: "Check for typos or verify the identifier",
        status_code: 404,
      });
    });

    test("fails when updated `username` is already in use", async () => {
      await orchestrator.createUser({
        username: "user1",
      });

      const createdUser2 = await orchestrator.createUser({
        username: "user2",
      });
      const activatedUser2 = await orchestrator.activateUser(createdUser2);
      const sessionObject2 = await orchestrator.createSession(activatedUser2);

      const response = await fetch(`${webserver.origin}/api/v1/users/user2`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session_id=${sessionObject2.token}`,
        },
        body: JSON.stringify({
          username: "user1",
        }),
      });
      expect(response.status).toBe(400);

      const response2Body = await response.json();
      expect(response2Body).toEqual({
        name: "ValidationError",
        message: "Username already in use",
        action: "Choose a different username",
        status_code: 400,
      });
    });

    test("fails when updated `email` is already in use", async () => {
      await orchestrator.createUser({
        email: "email1@email.com",
      });

      const createdUser2 = await orchestrator.createUser({
        email: "email2@email.com",
      });
      const activatedUser2 = await orchestrator.activateUser(createdUser2);
      const sessionObject2 = await orchestrator.createSession(activatedUser2);

      const response = await fetch(
        `${webserver.origin}/api/v1/users/${createdUser2.username}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${sessionObject2.token}`,
          },
          body: JSON.stringify({
            email: "email1@email.com",
          }),
        },
      );
      expect(response.status).toBe(400);

      const response2Body = await response.json();
      expect(response2Body).toEqual({
        name: "ValidationError",
        message: "Email already in use",
        action: "Use a different email address",
        status_code: 400,
      });
    });

    test("returns 403 when authenticated user attempts to update another user", async () => {
      await orchestrator.createUser({
        username: "userA",
      });

      const createdUser2 = await orchestrator.createUser({
        username: "userB",
      });

      const activatedUser2 = await orchestrator.activateUser(createdUser2);
      const sessionObject2 = await orchestrator.createSession(activatedUser2);

      const response = await fetch(`${webserver.origin}/api/v1/users/userA`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session_id=${sessionObject2.token}`,
        },
        body: JSON.stringify({
          username: "userC",
        }),
      });
      expect(response.status).toBe(403);

      const response2Body = await response.json();
      expect(response2Body).toEqual({
        name: "ForbiddenError",
        message: "Insufficient permissions to update another user",
        action:
          "Ensure the user has the required feature to update other users",
        status_code: 403,
      });
    });

    test("updates user with new valid `username`", async () => {
      const { session, user } =
        await orchestrator.createUserActivateAndReturnSession();

      const response = await fetch(
        `${webserver.origin}/api/v1/users/${user.username}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${session.token}`,
          },
          body: JSON.stringify({
            username: "newUser2",
          }),
        },
      );
      expect(response.status).toBe(200);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        id: responseBody.id,
        username: "newUser2",
        features: [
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
        ],
        created_at: responseBody.created_at,
        updated_at: responseBody.updated_at,
      });
      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(Date.parse(responseBody.created_at)).not.toBeNaN();
      expect(Date.parse(responseBody.updated_at)).not.toBeNaN();
      expect(responseBody.updated_at > responseBody.created_at).toBe(true);
    });

    test("updates user with new valid `email`", async () => {
      const createdUser = await orchestrator.createUser({
        email: "newEmail1@email.com",
      });
      const activatedUser = await orchestrator.activateUser(createdUser);
      const sessionObject = await orchestrator.createSession(activatedUser);

      const response = await fetch(
        `${webserver.origin}/api/v1/users/${createdUser.username}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${sessionObject.token}`,
          },
          body: JSON.stringify({
            email: "newEmail2@email.com",
          }),
        },
      );
      expect(response.status).toBe(200);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        id: responseBody.id,
        username: createdUser.username,
        features: [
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
        ],
        created_at: responseBody.created_at,
        updated_at: responseBody.updated_at,
      });
      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(Date.parse(responseBody.created_at)).not.toBeNaN();
      expect(Date.parse(responseBody.updated_at)).not.toBeNaN();
      expect(responseBody.updated_at > responseBody.created_at).toBe(true);

      const userInDatabase = await userModel.findUserByUsername(
        createdUser.username,
      );

      expect(userInDatabase.email).toBe("newEmail2@email.com");
    });

    test("updates user with new valid `password`", async () => {
      const createdUser = await orchestrator.createUser({
        password: "password123",
      });
      const activatedUser = await orchestrator.activateUser(createdUser);
      const sessionObject = await orchestrator.createSession(activatedUser);

      const response = await fetch(
        `${webserver.origin}/api/v1/users/${createdUser.username}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${sessionObject.token}`,
          },
          body: JSON.stringify({
            password: "321password",
          }),
        },
      );
      expect(response.status).toBe(200);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        id: responseBody.id,
        username: createdUser.username,
        features: [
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
        ],
        created_at: responseBody.created_at,
        updated_at: responseBody.updated_at,
      });
      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(Date.parse(responseBody.created_at)).not.toBeNaN();
      expect(Date.parse(responseBody.updated_at)).not.toBeNaN();
      expect(responseBody.updated_at > responseBody.created_at).toBe(true);

      const userInDatabase = await user.findUserByUsername(
        createdUser.username,
      );
      expect(userInDatabase.password).not.toBe("321password");

      const incorrectPasswordMatch = await passwordModel.compare(
        "password123",
        userInDatabase.password,
      );
      expect(incorrectPasswordMatch).toBe(false);

      const correctPasswordMatch = await passwordModel.compare(
        "321password",
        userInDatabase.password,
      );

      expect(correctPasswordMatch).toBe(true);
    });
  });

  describe("Privileged user", () => {
    test("updates another user when authenticated user has 'update:user:others' permission", async () => {
      const defaultUser = await orchestrator.createUser({
        username: "defaultUser",
      });

      const privilegedUser = await orchestrator.createUser({
        username: "privilegedUser",
      });
      const activatedPrivilegedUser =
        await orchestrator.activateUser(privilegedUser);

      await orchestrator.addFeaturesToUser(privilegedUser, [
        "update:user:others",
      ]);

      const privilegedUserSession = await orchestrator.createSession(
        activatedPrivilegedUser,
      );

      const response = await fetch(
        `${webserver.origin}/api/v1/users/defaultUser`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${privilegedUserSession.token}`,
          },
          body: JSON.stringify({
            username: "renamedDefaultUser",
          }),
        },
      );
      expect(response.status).toBe(200);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        id: defaultUser.id,
        username: "renamedDefaultUser",
        features: ["read:activation_token"],
        created_at: responseBody.created_at,
        updated_at: responseBody.updated_at,
      });
      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(Date.parse(responseBody.created_at)).not.toBeNaN();
      expect(Date.parse(responseBody.updated_at)).not.toBeNaN();
      expect(responseBody.updated_at > responseBody.created_at).toBe(true);
    });
  });
});

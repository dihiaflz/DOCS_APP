import { cookies } from "next/headers";
import { SEED_USERS } from "../../../lib/db";
import { AppError } from "../../../lib/errors";
import { currentUser, handle, readJson, SESSION_COOKIE } from "../../../lib/http";

export const GET = () => handle(async () => ({ user: await currentUser(), users: SEED_USERS }));

export const POST = (req: Request) =>
  handle(async () => {
    const { userId } = await readJson(req);
    const user = SEED_USERS.find((u) => u.id === userId);
    if (!user) throw new AppError(400, "Unknown user");
    (await cookies()).set(SESSION_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
    return { user };
  });

export const DELETE = () =>
  handle(async () => {
    (await cookies()).delete(SESSION_COOKIE);
  });

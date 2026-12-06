import { route } from "@/lib/server/http";
import { getSettings, publicSettings } from "@/lib/server/settings";

export const GET = route({ roles: "public" }, async () => publicSettings(await getSettings()));

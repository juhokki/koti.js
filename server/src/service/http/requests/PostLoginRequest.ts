import type { LoginRequest } from "../../../../../shared/api.ts";
import type { AuthenticatedRequest } from "./AuthenticatedRequest.ts";

export type PostLoginRequest = AuthenticatedRequest<
	object,
	object,
	LoginRequest,
	object,
	Record<string, unknown>
>;

import type { ControlValueRequest } from "../../../../../shared/api.ts";
import type { AuthenticatedRequest } from "./AuthenticatedRequest.ts";

export type PutValueRequest = AuthenticatedRequest<
	object,
	object,
	ControlValueRequest,
	object,
	Record<string, unknown>
>;

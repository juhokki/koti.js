import type { PostValuesRequest as PostValuesRequestBody } from "../../../../../shared/api.ts";
import type { AuthenticatedRequest } from "./AuthenticatedRequest.ts";

export type PostValuesRequest = AuthenticatedRequest<
	object,
	object,
	PostValuesRequestBody,
	object,
	Record<string, unknown>
>;

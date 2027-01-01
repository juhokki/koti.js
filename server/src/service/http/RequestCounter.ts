import type { NextFunction, Request, Response } from "express";
import { HTTP_BAD_REQUEST } from "../../constants/Http.ts";

export interface RequestCounts {
	requests: number;
	// Requests with a status of 400 or higher.
	failedRequests: number;
	// Total duration of the requests.
	durationMs: number;
}

function createCounts(): RequestCounts {
	return { requests: 0, failedRequests: 0, durationMs: 0 };
}

export default class RequestCounter {
	private counts = createCounts();

	readonly middleware = (
		req: Request,
		res: Response,
		next: NextFunction
	): void => {
		const startedAt = performance.now();

		res.once("finish", () => {
			this.counts.requests++;
			this.counts.durationMs += performance.now() - startedAt;

			if (res.statusCode >= HTTP_BAD_REQUEST) {
				this.counts.failedRequests++;
			}
		});
		next();
	};

	/** Counts since the previous call. */
	takeCounts(): RequestCounts {
		const counts = this.counts;
		this.counts = createCounts();

		return counts;
	}
}

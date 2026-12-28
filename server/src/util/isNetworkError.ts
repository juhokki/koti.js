// True for errors of the system or the network, e.g. ECONNREFUSED or
// ETIMEDOUT. Errors of Node.js itself have codes that start with ERR_.
export default function isNetworkError(error: unknown): boolean {
	if (!(error instanceof Error) || !("code" in error)) {
		return false;
	}

	const { code } = error;

	return (
		typeof code === "string" &&
		code.startsWith("E") &&
		!code.startsWith("ERR_")
	);
}

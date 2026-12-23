// Validation message for the ID of a new asset or device. The case is kept,
// since integrations such as Shelly match devices by their own upper case IDs,
// but IDs that differ only by case are not allowed. "new" is reserved for the
// creation page.
export function idError(id: string, existingIds: string[]) {
	const lowerCaseId = id.toLowerCase();
	if (!id) {
		return "ID on pakollinen.";
	}
	if (!/^[a-z0-9-]+$/i.test(id)) {
		return "ID:ssä saa olla vain kirjaimia a-z ja A-Z, numeroita ja viivoja (-).";
	}
	if (
		lowerCaseId === "new" ||
		existingIds.some((existing) => existing.toLowerCase() === lowerCaseId)
	) {
		return "ID on jo käytössä.";
	}
	return "";
}

// URL friendly ID from a name: lower case ASCII letters and digits separated
// by dashes, e.g. "Sähkö ja vesi" -> "sahko-ja-vesi".
export function idFromName(name: string) {
	return name
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

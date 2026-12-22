// Validation message for the ID of a new asset or device. "new" is reserved
// for the creation page.
export function idError(id: string, existingIds: string[]) {
	if (id === "new" || existingIds.includes(id)) {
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

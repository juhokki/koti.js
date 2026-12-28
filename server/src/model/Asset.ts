import type { Asset as SharedAsset } from "../../../shared/model.ts";
import type { AssetSummary } from "../../../shared/model.ts";

export default class Asset implements SharedAsset {
	id: string;
	name: string;
	icon: string;
	links: string[];
	deviceIds: string[];
	summary: AssetSummary | null;

	constructor(
		id: string,
		name: string,
		icon: string,
		links: string[],
		deviceIds: string[],
		summary: AssetSummary | null
	) {
		this.id = id;
		this.name = name;
		this.icon = icon;
		this.links = links;
		this.deviceIds = deviceIds;
		this.summary = summary;
	}
}

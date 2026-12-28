import { useTranslation } from "react-i18next";
import SaveIcon from "@mui/icons-material/Save";
import DisabledTooltip from "./DisabledTooltip";

interface SaveButtonProps {
	// Why saving is not possible. The button is disabled and the reason is
	// shown as its tooltip.
	disabledReason?: string;
	// Disabled without a reason, e.g. while saving.
	disabled?: boolean;
}

// Submit button of a form.
export default function SaveButton({
	disabledReason,
	disabled = false
}: SaveButtonProps) {
	const { t } = useTranslation();
	const button = (
		<button type="submit" disabled={disabled || Boolean(disabledReason)}>
			<SaveIcon />
			<span>{t("common.save")}</span>
		</button>
	);
	if (!disabledReason) {
		return button;
	}
	return <DisabledTooltip title={disabledReason}>{button}</DisabledTooltip>;
}

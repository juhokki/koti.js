import { useTranslation } from "react-i18next";
import DeleteIcon from "@mui/icons-material/Delete";
import DisabledTooltip from "./DisabledTooltip";

interface DeleteButtonProps {
	onClick: () => void;
	// Why deleting is not possible. The button is disabled and the reason is
	// shown as its tooltip.
	disabledReason?: string;
	// Disabled without a reason, e.g. while deleting.
	disabled?: boolean;
}

export default function DeleteButton({
	onClick,
	disabledReason,
	disabled = false
}: DeleteButtonProps) {
	const { t } = useTranslation();
	const button = (
		<button
			type="button"
			className="danger"
			disabled={disabled || Boolean(disabledReason)}
			onClick={onClick}
		>
			<DeleteIcon />
			<span>{t("common.delete")}</span>
		</button>
	);
	if (!disabledReason) {
		return button;
	}
	return <DisabledTooltip title={disabledReason}>{button}</DisabledTooltip>;
}

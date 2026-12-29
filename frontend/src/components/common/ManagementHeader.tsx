import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import Icon from "@mui/material/Icon";
import IconAction from "./IconAction";
import useGoBack from "../../hooks/useGoBack";

interface ManagementHeaderProps {
	icon?: string;
	title: string;
	// Where to go when there is no previous screen.
	backPath: string;
}

export default function ManagementHeader({
	icon,
	title,
	backPath
}: ManagementHeaderProps) {
	const { t } = useTranslation();
	const goBack = useGoBack();
	return (
		<section className="header">
			<h2>
				<div className="left">
					<IconAction
						label={t("common.back")}
						onClick={() => {
							goBack(backPath);
						}}
					>
						<ChevronLeftIcon />
					</IconAction>
				</div>
				<div>
					{icon && <Icon>{icon}</Icon>}
					<span>{title}</span>
				</div>
				<div className="right"></div>
			</h2>
		</section>
	);
}

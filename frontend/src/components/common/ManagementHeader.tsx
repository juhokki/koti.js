import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import Icon from "@mui/material/Icon";
import IconAction from "./IconAction";

interface ManagementHeaderProps {
	icon?: string;
	title: string;
	backPath: string;
}

export default function ManagementHeader({
	icon,
	title,
	backPath
}: ManagementHeaderProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	return (
		<section className="header">
			<h2>
				<div className="left">
					<IconAction
						label={t("common.back")}
						onClick={() => {
							Promise.resolve(navigate(backPath)).catch(
								console.log
							);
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

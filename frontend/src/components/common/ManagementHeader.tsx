import { useNavigate } from "react-router-dom";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import Icon from "@mui/material/Icon";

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
	const navigate = useNavigate();
	return (
		<section className="header">
			<h2>
				<div className="left">
					<ChevronLeftIcon
						className="clickable"
						titleAccess="Takaisin"
						onClick={() => {
							Promise.resolve(navigate(backPath)).catch(
								console.log
							);
						}}
					/>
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

import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import ManagementHeader from "./ManagementHeader";

interface DeleteConfirmationProps {
	title: string;
	backPath: string;
	// Where to go after deleting. Defaults to backPath.
	donePath?: string;
	// Content asking for confirmation, or undefined if the item cannot be
	// deleted.
	children?: ReactNode;
	// Shown instead of the confirmation, e.g. when the item was not found.
	unavailable: string;
	// True while the item is being loaded.
	loading?: boolean;
	// Deletes the item. Without it deleting is not available.
	onDelete?: () => void | Promise<void>;
	// Shown when onDelete fails.
	errorMessage?: string;
}

// Generic confirmation page for deleting an item.
export default function DeleteConfirmation({
	title,
	backPath,
	donePath = backPath,
	children,
	unavailable,
	loading = false,
	onDelete,
	errorMessage = "Poistaminen epäonnistui."
}: DeleteConfirmationProps) {
	const navigate = useNavigate();
	const [deleting, setDeleting] = useState(false);
	const [error, setError] = useState(false);
	const go = (path: string) => {
		Promise.resolve(navigate(path)).catch(console.log);
	};
	const remove = () => {
		if (!onDelete || deleting) {
			return;
		}
		setDeleting(true);
		setError(false);
		Promise.resolve(onDelete())
			.then(() => {
				go(donePath);
			})
			.catch((e: unknown) => {
				console.log(e);
				setError(true);
				setDeleting(false);
			});
	};
	const loader = (
		<div className="loader-container">
			<div className="loader"></div>
		</div>
	);
	let content: ReactNode;
	if (loading) {
		content = loader;
	} else if (children) {
		content = (
			<div className="grid">
				<section className="grid-item full-width">
					<h3 className="centered underline">Vahvista poisto</h3>
					{children}
					{error && (
						<div role="alert" className="message error">
							{errorMessage}
						</div>
					)}
					{deleting && loader}
				</section>
				<div className="buttons">
					<button
						type="button"
						onClick={() => {
							go(backPath);
						}}
					>
						<CloseIcon />
						<span>Peruuta</span>
					</button>
					<button
						type="button"
						className="danger"
						disabled={!onDelete || deleting}
						onClick={remove}
					>
						<DeleteIcon />
						<span>Poista</span>
					</button>
				</div>
			</div>
		);
	} else {
		content = (
			<div className="grid">
				<div className="grid-item full-width centered">
					{unavailable}
				</div>
			</div>
		);
	}
	return (
		<section>
			<ManagementHeader icon="delete" title={title} backPath={backPath} />
			<section className="content">{content}</section>
		</section>
	);
}

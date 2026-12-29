import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import ConflictError from "../../api/ConflictError";
import DeleteButton from "./DeleteButton";
import ManagementHeader from "./ManagementHeader";
import useGoBack from "../../hooks/useGoBack";

interface DeleteConfirmationProps {
	title: string;
	// The screen of the item, which opens this one.
	backPath: string;
	// The screen before that, returned to after deleting.
	donePath: string;
	// Content asking for confirmation, or undefined if the item cannot be
	// deleted.
	children?: ReactNode;
	// Shown instead of the confirmation, e.g. when the item was not found.
	unavailable: string;
	// True while the item is being loaded.
	loading?: boolean;
	// Deletes the item. Without it deleting is not available.
	onDelete?: () => void | Promise<void>;
	// Shown when onDelete fails. Defaults to a general message.
	errorMessage?: string;
}

// Generic confirmation page for deleting an item.
export default function DeleteConfirmation({
	title,
	backPath,
	donePath,
	children,
	unavailable,
	loading = false,
	onDelete,
	errorMessage
}: DeleteConfirmationProps) {
	const { t } = useTranslation();
	const goBack = useGoBack();
	const [deleting, setDeleting] = useState(false);
	const [error, setError] = useState("");
	const remove = () => {
		if (!onDelete || deleting) {
			return;
		}
		setDeleting(true);
		setError("");
		Promise.resolve(onDelete())
			.then(() => {
				// Skips also the screen of the deleted item.
				goBack(donePath, 2);
			})
			.catch((e: unknown) => {
				console.log(e);
				const message = errorMessage ?? t("common.deleteFailed");
				setError(
					e instanceof ConflictError
						? `${message} ${t("assets.conflict")}`
						: message
				);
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
					<h3 className="centered underline">
						{t("common.confirmDelete")}
					</h3>
					{children}
					{error && (
						<div role="alert" className="message error">
							{error}
						</div>
					)}
					{deleting && loader}
				</section>
				<div className="buttons">
					<DeleteButton
						disabled={deleting}
						disabledReason={
							onDelete ? undefined : t("common.deleteUnavailable")
						}
						onClick={remove}
					/>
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

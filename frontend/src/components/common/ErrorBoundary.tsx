import { useTranslation } from "react-i18next";
import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
	// The content is shown again when this changes, e.g. on navigation.
	resetKey: string;
	children: ReactNode;
}

interface ErrorBoundaryState {
	failed: boolean;
}

function ViewError() {
	const { t } = useTranslation();
	return (
		<section className="content">
			<div className="grid">
				<div
					role="alert"
					className="message error grid-item full-width"
				>
					{t("common.viewFailed")}
				</div>
				<div className="buttons">
					<button
						type="button"
						onClick={() => {
							window.location.assign("/");
						}}
					>
						<span>{t("common.home")}</span>
					</button>
				</div>
			</div>
		</section>
	);
}

// Shows an error instead of its content when rendering the content fails.
// React supports this only in class components.
export default class ErrorBoundary extends Component<
	ErrorBoundaryProps,
	ErrorBoundaryState
> {
	override state: ErrorBoundaryState = { failed: false };

	static getDerivedStateFromError(): ErrorBoundaryState {
		return { failed: true };
	}

	override componentDidUpdate(previous: ErrorBoundaryProps) {
		if (this.state.failed && previous.resetKey !== this.props.resetKey) {
			this.setState({ failed: false });
		}
	}

	override render() {
		if (!this.state.failed) {
			return this.props.children;
		}

		return <ViewError />;
	}
}

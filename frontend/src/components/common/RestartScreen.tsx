import { useContext } from "react";
import { AssetsContext } from "../../context/AssetsContext";

// Covers the app while the server restarts to take saved configuration into
// use.
export default function RestartScreen() {
	const { restarting } = useContext(AssetsContext);
	if (!restarting) {
		return null;
	}
	return (
		<div className="loader-screen" role="status">
			<div className="loader"></div>
			<p>Tallennettu. Palvelin käynnistyy uudelleen.</p>
		</div>
	);
}

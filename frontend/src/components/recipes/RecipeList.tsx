import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import RestaurantMenuIcon from "@mui/icons-material/RestaurantMenu";
import AddIcon from "@mui/icons-material/Add";
import RecipesApi from "../../api/RecipesApi";
import { Recipe } from "../../../../shared/model";

export default function RecipeList() {
	const navigate = useNavigate();
	const [recipes, setRecipes] = useState<Recipe[] | null>(null);
	const [error, setError] = useState(false);

	const go = (path: string) => {
		Promise.resolve(navigate(path)).catch(console.log);
	};

	useEffect(() => {
		RecipesApi.getRecipes()
			.then((r) => {
				setRecipes(
					[...r].sort((a, b) => a.title.localeCompare(b.title, "fi"))
				);
			})
			.catch(() => {
				setError(true);
			});
	}, []);

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label="Takaisin"
							onClick={() => {
								go("/");
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<RestaurantMenuIcon />
						<span>Reseptit</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					{error && <p>Reseptien haku epäonnistui.</p>}
					{!recipes && !error && (
						<div className="loader-container">
							<div className="loader"></div>
						</div>
					)}
					{recipes?.length === 0 && (
						<div className="grid-item full-width centered">
							Ei reseptejä.
						</div>
					)}
					{recipes?.map((recipe) => (
						<div
							key={recipe.id}
							className="grid-item full-width clickable"
							onClick={() => {
								go(`/recipes/${recipe.id}`);
							}}
						>
							<span>{recipe.title}</span>
							<span
								style={{
									display: "inline-block",
									float: "right",
									fontStyle: "italic",
									color: "var(--background-color)"
								}}
							>
								{recipe.owner}
							</span>
						</div>
					))}
					<div className="buttons full-width">
						<button
							type="button"
							onClick={() => {
								go("/recipes/new");
							}}
						>
							<AddIcon />
							<span>Uusi resepti</span>
						</button>
					</div>
				</div>
			</section>
		</section>
	);
}

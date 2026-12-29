import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import RestaurantMenuIcon from "@mui/icons-material/RestaurantMenu";
import AddIcon from "@mui/icons-material/Add";
import RecipesApi from "../../api/RecipesApi";
import { Recipe } from "../../../../shared/model";
import useGoBack from "../../hooks/useGoBack";

export default function RecipeList() {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const goBack = useGoBack();
	const [recipes, setRecipes] = useState<Recipe[] | null>(null);
	const [error, setError] = useState(false);

	const go = (path: string) => {
		Promise.resolve(navigate(path)).catch(console.log);
	};

	useEffect(() => {
		RecipesApi.getRecipes()
			.then((r) => {
				setRecipes(r);
			})
			.catch(() => {
				setError(true);
			});
	}, []);

	const sortedRecipes = [...(recipes ?? [])].sort((a, b) =>
		a.title.localeCompare(b.title, i18n.language)
	);

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label={t("common.back")}
							onClick={() => {
								goBack("/");
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<RestaurantMenuIcon />
						<span>{t("recipes.title")}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					{error && <p>{t("recipes.fetchFailed")}</p>}
					{!recipes && !error && (
						<div className="loader-container">
							<div className="loader"></div>
						</div>
					)}
					{recipes?.length === 0 && (
						<div className="grid-item full-width centered">
							{t("recipes.empty")}
						</div>
					)}
					{sortedRecipes.map((recipe) => (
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
							<span>{t("recipes.new")}</span>
						</button>
					</div>
				</div>
			</section>
		</section>
	);
}

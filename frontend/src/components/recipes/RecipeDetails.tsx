import { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import RestaurantMenuIcon from "@mui/icons-material/RestaurantMenu";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import RecipesApi from "../../api/RecipesApi";
import { Recipe } from "../../../../shared/model";
import { UserContext } from "../../context/UserContext";
import { unitLabel } from "./units";
import useGoBack from "../../hooks/useGoBack";

export default function RecipeDetails() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const goBack = useGoBack();
	const user = useContext(UserContext).user;
	const { recipeId } = useParams();
	const [recipe, setRecipe] = useState<Recipe | null>(null);
	const [error, setError] = useState(false);

	const go = (path: string) => {
		Promise.resolve(navigate(path)).catch(console.log);
	};

	useEffect(() => {
		if (!recipeId) {
			return;
		}

		RecipesApi.getRecipe(recipeId)
			.then(setRecipe)
			.catch(() => {
				setError(true);
			});
	}, [recipeId]);

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label={t("common.back")}
							onClick={() => {
								goBack("/recipes");
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<RestaurantMenuIcon />
						<span>
							{recipe ? recipe.title : t("recipes.recipe")}
						</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					{error && <p>{t("recipes.notFound")}</p>}
					{!recipe && !error && (
						<div className="loader-container">
							<div className="loader"></div>
						</div>
					)}
					{recipe && (
						<>
							<div className="grid-item full-width">
								<h3 className="centered underline">
									{t("recipes.ingredients")}
								</h3>
								<ul>
									{recipe.ingredients.map((ingredient, i) => (
										<li key={i}>
											<span
												style={{
													marginRight:
														"var(--spacing)",
													display: "inline-block",
													width: "80px"
												}}
											>
												{ingredient.amount}{" "}
												{unitLabel(
													ingredient.unit,
													t,
													ingredient.amount
												)}
											</span>
											{ingredient.name}
										</li>
									))}
								</ul>
							</div>
							<div className="grid-item full-width">
								<h3 className="centered underline">
									{t("recipes.steps")}
								</h3>
								<ol>
									{recipe.steps.map((step, i) => (
										<li key={i}>
											<span
												style={{
													marginRight:
														"var(--spacing)",
													display: "inline-block",
													width: "40px"
												}}
											>
												{`${(i + 1).toString()}.`}
											</span>
											{step}
										</li>
									))}
								</ol>
							</div>
							<div className="buttons full-width">
								<button
									type="button"
									onClick={() => {
										go(
											`/recipes/${recipe.id}/shoppinglist`
										);
									}}
								>
									<AddShoppingCartIcon />
									<span>
										{t("recipes.addToShoppingList")}
									</span>
								</button>
								{user?.username === recipe.owner && (
									<>
										<button
											type="button"
											onClick={() => {
												go(
													`/recipes/${recipe.id}/edit`
												);
											}}
										>
											<EditIcon />
											<span>{t("common.edit")}</span>
										</button>
										<button
											type="button"
											className="danger"
											onClick={() => {
												go(
													`/recipes/${recipe.id}/delete`
												);
											}}
										>
											<DeleteIcon />
											<span>{t("common.delete")}</span>
										</button>
									</>
								)}
							</div>
						</>
					)}
				</div>
			</section>
		</section>
	);
}

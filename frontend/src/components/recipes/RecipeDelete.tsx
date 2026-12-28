import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import RecipesApi from "../../api/RecipesApi";
import { Recipe } from "../../../../shared/model";
import DeleteConfirmation from "../common/DeleteConfirmation";

export default function RecipeDelete() {
	const { t } = useTranslation();
	const { recipeId } = useParams();
	const [recipe, setRecipe] = useState<Recipe | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!recipeId) {
			setLoading(false);
			return;
		}

		RecipesApi.getRecipe(recipeId)
			.then((result) => {
				setRecipe(result);
				setLoading(false);
			})
			.catch(() => {
				setLoading(false);
			});
	}, [recipeId]);

	return (
		<DeleteConfirmation
			title={t("recipes.delete")}
			backPath={
				recipeId
					? `/recipes/${encodeURIComponent(recipeId)}`
					: "/recipes"
			}
			donePath="/recipes"
			unavailable={t("recipes.notFound")}
			loading={loading}
			errorMessage={t("recipes.deleteFailed")}
			onDelete={
				recipe ? () => RecipesApi.deleteRecipe(recipe.id) : undefined
			}
		>
			{recipe && (
				<p>{t("recipes.confirmDelete", { name: recipe.title })}</p>
			)}
		</DeleteConfirmation>
	);
}

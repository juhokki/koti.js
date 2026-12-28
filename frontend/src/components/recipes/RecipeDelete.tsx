import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import RecipesApi from "../../api/RecipesApi";
import { Recipe } from "../../../../shared/model";
import DeleteConfirmation from "../common/DeleteConfirmation";

export default function RecipeDelete() {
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
			title="Poista resepti"
			backPath={
				recipeId
					? `/recipes/${encodeURIComponent(recipeId)}`
					: "/recipes"
			}
			donePath="/recipes"
			unavailable="Reseptiä ei löytynyt."
			loading={loading}
			errorMessage="Reseptin poistaminen epäonnistui."
			onDelete={
				recipe ? () => RecipesApi.deleteRecipe(recipe.id) : undefined
			}
		>
			{recipe && (
				<p>Haluatko varmasti poistaa reseptin {recipe.title}?</p>
			)}
		</DeleteConfirmation>
	);
}

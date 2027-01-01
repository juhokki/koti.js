import { randomUUID } from "crypto";
import ServiceBase from "../ServiceBase.ts";
import Recipe from "../../model/Recipe.ts";
import RecipeIngredient from "../../model/RecipeIngredient.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type RecipeServiceSettings from "./RecipeServiceSettings.ts";
import type RecipeConfig from "./RecipeConfig.ts";
import { readConfigFile, writeConfigFile } from "../../util/FileUtil.ts";
import logger from "../../util/log/logger.ts";
import type { Parameter } from "../../../../shared/api.ts";

export type RecipeInput = Omit<Recipe, "id" | "owner">;

export default class RecipeService extends ServiceBase {
	options: RecipeServiceSettings;
	recipes: Recipe[];

	constructor(services: ServiceLocator, options: RecipeServiceSettings) {
		super(services);

		this.options = options;
		this.recipes = this.readRecipesFromFile();
	}

	override getParameters(): Parameter[] {
		return [{ name: "Recipes count", value: this.recipes.length }];
	}

	readRecipesFromFile(): Recipe[] {
		const config = readConfigFile<RecipeConfig>(this.options.file);

		return config.recipes.map(
			(recipe) =>
				new Recipe(
					recipe.id,
					recipe.title,
					recipe.ingredients.map(
						(i) => new RecipeIngredient(i.amount, i.unit, i.name)
					),
					recipe.steps,
					recipe.owner
				)
		);
	}

	getAll(): Recipe[] {
		return this.recipes;
	}

	get(id: string): Recipe | undefined {
		return this.recipes.find((recipe) => recipe.id === id);
	}

	create(input: RecipeInput, owner: string): Recipe {
		const recipe = new Recipe(
			randomUUID(),
			input.title,
			input.ingredients,
			input.steps,
			owner
		);

		this.recipes.push(recipe);
		this.writeRecipesToFile();
		logger.debug({ id: recipe.id, owner }, "Recipe created.");

		return recipe;
	}

	update(id: string, input: RecipeInput): Recipe | undefined {
		const index = this.recipes.findIndex((recipe) => recipe.id === id);

		if (index === -1) {
			return undefined;
		}
		const existing = this.recipes[index];

		if (!existing) {
			return undefined;
		}

		const recipe = new Recipe(
			id,
			input.title,
			input.ingredients,
			input.steps,
			existing.owner
		);

		this.recipes[index] = recipe;
		this.writeRecipesToFile();
		logger.debug({ id }, "Recipe updated.");

		return recipe;
	}

	delete(id: string): boolean {
		const index = this.recipes.findIndex((recipe) => recipe.id === id);

		if (index === -1) {
			return false;
		}

		this.recipes.splice(index, 1);
		this.writeRecipesToFile();
		logger.debug({ id }, "Recipe deleted.");

		return true;
	}

	/** Moves all recipes of a user to another user. */
	changeOwner(from: string, to: string): void {
		if (!this.recipes.some((recipe) => recipe.owner === from)) {
			return;
		}

		const recipes = this.recipes.map((recipe) =>
			recipe.owner === from
				? new Recipe(
						recipe.id,
						recipe.title,
						recipe.ingredients,
						recipe.steps,
						to
					)
				: recipe
		);

		// The recipes are taken into use only after they have been saved.
		this.writeRecipesToFile(recipes);
		this.recipes = recipes;
		logger.debug({ from, to }, "Changed the owner of recipes.");
	}

	writeRecipesToFile(recipes = this.recipes) {
		const config: RecipeConfig = { recipes };

		writeConfigFile(this.options.file, JSON.stringify(config, null, "\t"));
		logger.debug("Wrote recipes to file.");
	}
}
